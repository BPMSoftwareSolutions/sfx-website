// The Java host of the proof (scripts/prove/prove.mjs builds and runs it).
//
//   java -cp <kernel classes>:<sqlite-jdbc>:<this build> Host kernel <plan.json> <program.json> <profile.json>
//   java -cp <kernel classes>:<sqlite-jdbc>:<this build> Host projection <plan.json>
//   java -cp <kernel classes>:<sqlite-jdbc>:<this build> Host admit <plan.json> <program.json> <profile.json>
//
// One JSON line in per run, { input, database }, and one line out. kernel: the circuit's SEJ runs on the Java kernel (SDA's
// SemanticTransformationProgram, admitted at load) and each provider call on its Java implementation, against that run's own database:
// { steps: [{ name, skipped? | request?, answer }], outcome, result } or { error: { step, code } }. projection: the circuit projected into
// Java runs as written, with the same implementations: { outcome, result } or { error }. Nothing here names a circuit: the plan does.
import static java.nio.charset.StandardCharsets.UTF_8;

import java.io.BufferedReader;
import java.io.FileDescriptor;
import java.io.FileOutputStream;
import java.io.InputStreamReader;
import java.io.PrintStream;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.RecordComponent;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import scenario.kernel.adapters.JsonDocuments;
import scenario.kernel.adapters.SemanticTransformationProgram;

public final class Host {
    public static void main(String[] args) throws Exception {
        var plan = map(JsonDocuments.read(Path.of(args[1])));
        if (args[0].equals("admit")) {
            // the program is only loaded, and the kernel's admission answers: { admitted: true } or { refused: code }
            var answer = new LinkedHashMap<String, Object>();
            try {
                new SemanticTransformationProgram(JsonDocuments.read(Path.of(args[2])), JsonDocuments.read(Path.of(args[3])));
                answer.put("admitted", true);
            } catch (RuntimeException refusal) {
                answer.put("refused", refusal.getMessage());
            }
            System.out.println(JsonDocuments.canonicalize(answer));
            return;
        }
        var program = args[0].equals("kernel") ? new SemanticTransformationProgram(JsonDocuments.read(Path.of(args[2])), JsonDocuments.read(Path.of(args[3]))) : null;
        var in = new BufferedReader(new InputStreamReader(System.in, UTF_8));
        var out = new PrintStream(new FileOutputStream(FileDescriptor.out), true, UTF_8);
        for (String line; (line = in.readLine()) != null;) {
            if (line.isBlank()) continue;
            var run = map(JsonDocuments.parse(line));
            out.println(JsonDocuments.canonicalize(program != null ? kernel(program, plan, run) : projection(plan, run)));
        }
    }

    static Map<String, Object> kernel(SemanticTransformationProgram program, Map<String, Object> plan, Map<String, Object> run) {
        var scope = new LinkedHashMap<String, Object>(map(run.get("input")));
        var steps = new ArrayList<Object>();
        var result = new LinkedHashMap<String, Object>();
        Map<String, Object> ports = new LinkedHashMap<>();
        String at = null;
        try {
            ports = open(plan, (String) run.get("database"));
            Object last = null;
            for (var s : list(plan.get("steps"))) {
                var step = map(s);
                var name = (String) step.get("name");
                at = name;
                var record = new LinkedHashMap<String, Object>();
                record.put("name", name);
                if (step.get("when") != null && !Boolean.TRUE.equals(program.execute((String) step.get("when"), scope))) {
                    scope.put(name, null);
                    record.put("skipped", true);
                    steps.add(record);
                    continue;
                }
                Object value = program.execute((String) step.get("expression"), scope), answer = value;
                if (step.get("port") != null) {
                    record.put("request", value);
                    var request = map(value);
                    answer = json(call(ports.get(step.get("port")), (String) step.get("method"), list(step.get("args")).stream().map(request::get).toList()));
                }
                record.put("answer", answer);
                steps.add(record);
                scope.put(name, answer);
                last = answer;
            }
            at = null;
            String outcome = null;
            for (var o : list(plan.get("outcomes"))) {
                var entry = (String) map(o).get("entry");
                if (entry == null || Boolean.TRUE.equals(program.execute(entry, scope))) {
                    outcome = (String) map(o).get("id");
                    break;
                }
            }
            result.put("outcome", outcome);
            result.put("result", last);
        } catch (Exception error) {
            result.put("error", error(at, error));
        } finally {
            close(ports);
        }
        result.put("steps", steps);
        return result;
    }

    static Map<String, Object> projection(Map<String, Object> plan, Map<String, Object> run) {
        var circuit = map(plan.get("circuit"));
        var result = new LinkedHashMap<String, Object>();
        Map<String, Object> ports = new LinkedHashMap<>();
        try {
            ports = open(plan, (String) run.get("database"));
            var type = Class.forName((String) circuit.get("class"));
            var constructor = type.getDeclaredConstructors()[0];
            constructor.setAccessible(true);
            var bound = ports;
            var instance = constructor.newInstance(list(plan.get("ports")).stream().map(p -> bound.get(map(p).get("port"))).toArray());
            // The request is a record the circuit declares, nested in it or beside it.
            Class<?> requestType;
            try {
                requestType = Class.forName(type.getName() + "$" + circuit.get("request"));
            } catch (ClassNotFoundException beside) {
                requestType = Class.forName((String) circuit.get("request"));
            }
            var components = requestType.getRecordComponents();
            var input = map(run.get("input"));
            var make = requestType.getDeclaredConstructor(Arrays.stream(components).map(RecordComponent::getType).toArray(Class[]::new));
            make.setAccessible(true);
            var request = make.newInstance(Arrays.stream(components).map(c -> coerce(input.get(c.getName()), c.getType())).toArray());
            var method = Arrays.stream(type.getDeclaredMethods()).filter(m -> m.getName().equals(circuit.get("run"))).findFirst().orElseThrow();
            method.setAccessible(true);
            var ended = map(json(method.invoke(instance, request)));
            result.put("outcome", ended.get("id"));
            result.put("result", ended.get("result"));
        } catch (Exception error) {
            result.put("error", error(null, error));
        } finally {
            close(ports);
        }
        return result;
    }

    static Map<String, Object> open(Map<String, Object> plan, String database) throws Exception {
        var ports = new LinkedHashMap<String, Object>();
        for (var p : list(plan.get("ports"))) {
            var port = map(p);
            ports.put((String) port.get("port"), Class.forName((String) port.get("class")).getConstructor(String.class).newInstance(database));
        }
        return ports;
    }

    static void close(Map<String, Object> ports) {
        for (var port : ports.values()) {
            try {
                if (port instanceof AutoCloseable c) c.close();
            } catch (Exception ignored) {
                // a port that fails to close leaves nothing the run reads
            }
        }
    }

    static Object call(Object target, String method, List<Object> args) throws Exception {
        for (var m : target.getClass().getMethods()) {
            if (!m.getName().equals(method) || m.getParameterCount() != args.size()) continue;
            var types = m.getParameterTypes();
            var actual = new Object[args.size()];
            for (int i = 0; i < actual.length; i++) actual[i] = coerce(args.get(i), types[i]);
            return m.invoke(target, actual);
        }
        throw new NoSuchMethodException(method);
    }

    static Object coerce(Object value, Class<?> type) {
        if (value == null) return null;
        if (type == long.class || type == Long.class) return ((Number) value).longValue();
        if (type == int.class || type == Integer.class) return ((Number) value).intValue();
        if (type == double.class || type == Double.class) return ((Number) value).doubleValue();
        return value;
    }

    static Object json(Object value) throws Exception {
        if (value instanceof Record record) {
            var out = new LinkedHashMap<String, Object>();
            for (var c : record.getClass().getRecordComponents()) {
                var accessor = c.getAccessor();
                accessor.setAccessible(true);
                out.put(c.getName(), json(accessor.invoke(record)));
            }
            return out;
        }
        if (value instanceof Integer i) return i.longValue();
        return value;
    }

    static Map<String, Object> error(String step, Throwable error) {
        var cause = error;
        while (cause instanceof InvocationTargetException && cause.getCause() != null) cause = cause.getCause();
        var out = new LinkedHashMap<String, Object>();
        out.put("step", step);
        out.put("code", cause.getMessage() == null ? cause.getClass().getSimpleName() : cause.getMessage());
        return out;
    }

    @SuppressWarnings("unchecked")
    static Map<String, Object> map(Object value) {
        return value == null ? new LinkedHashMap<>() : (Map<String, Object>) value;
    }

    @SuppressWarnings("unchecked")
    static List<Object> list(Object value) {
        return value == null ? List.of() : (List<Object>) value;
    }
}
