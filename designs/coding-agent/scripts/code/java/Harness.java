/*
 * Runs an attached Java file's static method on cases, for scripts/code-run.mjs: reads one request on stdin and writes what the method returned
 * or threw on each case to stdout, as JSON. Compiled beside the file with -parameters, so arguments are matched by name:
 *
 *   javac -parameters -d <dir> Harness.java <File.java>  &&  java -cp <dir> Harness < request.json
 *   { "file": "<File.java>", "entry": "advise", "cases": [{ "id": "...", "args": { ... }, "deps": { "<parameter>": { "answer": ..., "gives": "/value", "raises": { "path": "status", "unless": ["READ"] } } } }] }
 *
 * The class is the file's own (its package and its name); the method is the public static overload of that name whose arguments the case gives
 * all of, the most of them. Each dependency is handed in by its parameter's name, answering with the capability's simulated answer the way the
 * code's own client reads it: a java.sql.Connection answers each statement with the rows at "gives", and throws SQLException where the answer's
 * value at "raises.path" is not one it accepts. A record returned is its components, an enum its name; what it throws, its class's simple name.
 */
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.lang.reflect.Parameter;
import java.lang.reflect.Proxy;
import java.lang.reflect.RecordComponent;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class Harness {

    public static void main(String[] argv) throws Exception {
        Map<String, Object> req = obj(new Json(new String(System.in.readAllBytes(), StandardCharsets.UTF_8)).value());
        Path file = Path.of((String) req.get("file"));
        Matcher pkg = Pattern.compile("(?m)^package\\s+([\\w.]+)\\s*;").matcher(Files.readString(file));
        String name = file.getFileName().toString().replaceFirst("\\.java$", "");
        Class<?> type = Class.forName(pkg.find() ? pkg.group(1) + "." + name : name);
        String entry = (String) req.get("entry");
        Map<String, Object> results = new LinkedHashMap<>();
        for (Object c : (List<?>) req.get("cases")) {
            Map<String, Object> kase = obj(c), args = obj(kase.get("args")), deps = obj(kase.get("deps"));
            Map<String, Object> out = new LinkedHashMap<>();
            try {
                Method m = Arrays.stream(type.getMethods())
                        .filter(x -> x.getName().equals(entry) && java.lang.reflect.Modifier.isStatic(x.getModifiers()))
                        .filter(x -> Arrays.stream(x.getParameters()).allMatch(p -> args.containsKey(p.getName()) || deps.containsKey(p.getName())))
                        .max(Comparator.comparingInt(Method::getParameterCount))
                        .orElseThrow(() -> new IllegalStateException("no overload of " + entry + " takes " + args.keySet()));
                Object[] values = new Object[m.getParameterCount()];
                Parameter[] ps = m.getParameters();
                for (int i = 0; i < ps.length; i++) {
                    values[i] = args.containsKey(ps[i].getName()) ? convert(args.get(ps[i].getName()), ps[i].getType()) : dependency(ps[i].getType(), obj(deps.get(ps[i].getName())));
                }
                out.put("returned", plain(m.invoke(null, values)));
            } catch (InvocationTargetException e) {
                out.put("raised", e.getCause().getClass().getSimpleName());
                out.put("message", String.valueOf(e.getCause().getMessage()));
            }
            results.put((String) kase.get("id"), out);
        }
        Map<String, Object> answer = new LinkedHashMap<>();
        answer.put("runtime", "Java " + System.getProperty("java.version"));
        answer.put("results", results);
        System.out.print(Json.write(answer));
    }

    /** What a dependency of the code's own type answers with. */
    static Object dependency(Class<?> type, Map<String, Object> dep) {
        if (type == Connection.class) return connection(dep);
        throw new UnsupportedOperationException("no answer for a dependency of type " + type.getName());
    }

    /** A connection whose every statement answers with the answer's rows, or throws as the reader's failure. */
    static Connection connection(Map<String, Object> dep) {
        return proxy(Connection.class, (method, args) -> switch (method) {
            case "prepareStatement" -> proxy(PreparedStatement.class, (m, a) -> switch (m) {
                case "executeQuery" -> {
                    Map<?, ?> raises = (Map<?, ?>) dep.get("raises");
                    Object at = raises == null ? null : dotted(dep.get("answer"), (String) raises.get("path"));
                    if (raises != null && !((List<?>) raises.get("unless")).contains(at)) throw new SQLException("answered " + at);
                    Object rows = pointer(dep.get("answer"), (String) dep.getOrDefault("gives", ""));
                    yield resultSet(rows instanceof List<?> l ? l : List.of());
                }
                case "close", "setString", "setInt", "setLong", "setObject" -> null;
                default -> throw new UnsupportedOperationException(m);
            });
            case "close" -> null;
            default -> throw new UnsupportedOperationException(method);
        });
    }

    static ResultSet resultSet(List<?> rows) {
        int[] at = { -1 };
        Object[] last = { null };
        return proxy(ResultSet.class, (m, a) -> {
            if (m.equals("next")) return ++at[0] < rows.size();
            if (m.equals("close")) return null;
            if (m.equals("wasNull")) return last[0] == null;
            Map<?, ?> row = (Map<?, ?>) rows.get(at[0]);
            if (!row.containsKey(a[0])) throw new SQLException("no column " + a[0]);
            Object v = last[0] = row.get(a[0]);
            return switch (m) {
                case "getString" -> v == null ? null : String.valueOf(v);
                case "getInt" -> v == null ? 0 : ((Number) v).intValue();
                case "getLong" -> v == null ? 0L : ((Number) v).longValue();
                case "getBoolean" -> v != null && (Boolean) v;
                case "getBigDecimal" -> v == null ? null : new BigDecimal(v.toString());
                case "getObject" -> v;
                default -> throw new UnsupportedOperationException(m);
            };
        });
    }

    interface Answer { Object call(String method, Object[] args) throws Exception; }

    @SuppressWarnings("unchecked")
    static <T> T proxy(Class<T> type, Answer answer) {
        return (T) Proxy.newProxyInstance(Harness.class.getClassLoader(), new Class<?>[] { type }, (self, method, args) -> {
            if (method.getDeclaringClass() == Object.class) return method.getName().equals("hashCode") ? System.identityHashCode(self) : method.getName().equals("equals") ? self == args[0] : type.getSimpleName();
            return answer.call(method.getName(), args == null ? new Object[0] : args);
        });
    }

    static Object convert(Object v, Class<?> t) {
        if (v == null) return null;
        if (t == int.class || t == Integer.class) return ((Number) v).intValue();
        if (t == long.class || t == Long.class) return ((Number) v).longValue();
        if (t == double.class || t == Double.class) return ((Number) v).doubleValue();
        if (t == boolean.class || t == Boolean.class) return v;
        if (t == BigDecimal.class) return new BigDecimal(v.toString());
        return v;
    }

    static Object plain(Object v) throws Exception {
        if (v == null || v instanceof String || v instanceof Boolean || v instanceof Number) return v;
        if (v instanceof Enum<?> e) return e.name();
        if (v instanceof List<?> l) { List<Object> out = new ArrayList<>(); for (Object x : l) out.add(plain(x)); return out; }
        if (v.getClass().isRecord()) {
            Map<String, Object> out = new LinkedHashMap<>();
            for (RecordComponent rc : v.getClass().getRecordComponents()) { rc.getAccessor().setAccessible(true); out.put(rc.getName(), plain(rc.getAccessor().invoke(v))); }
            return out;
        }
        return String.valueOf(v);
    }

    @SuppressWarnings("unchecked")
    static Map<String, Object> obj(Object v) { return v == null ? Map.of() : (Map<String, Object>) v; }

    static Object pointer(Object doc, String p) {
        for (String k : p.isEmpty() ? new String[0] : p.substring(1).split("/")) doc = doc instanceof List<?> l ? l.get(Integer.parseInt(k)) : doc instanceof Map<?, ?> m ? m.get(k) : null;
        return doc;
    }

    static Object dotted(Object doc, String path) {
        for (String k : path.split("\\.")) doc = doc instanceof Map<?, ?> m ? m.get(k) : null;
        return doc;
    }

    /** JSON, read and written: objects keep their order, whole numbers are longs and the rest BigDecimal. */
    static final class Json {
        private final String s;
        private int i;

        Json(String s) { this.s = s; }

        Object value() {
            ws();
            char c = s.charAt(i);
            if (c == '{') { i++; Map<String, Object> m = new LinkedHashMap<>(); ws(); if (s.charAt(i) == '}') { i++; return m; } do { ws(); String k = str(); ws(); i++; m.put(k, value()); ws(); } while (s.charAt(i++) == ','); return m; }
            if (c == '[') { i++; List<Object> l = new ArrayList<>(); ws(); if (s.charAt(i) == ']') { i++; return l; } do { l.add(value()); ws(); } while (s.charAt(i++) == ','); return l; }
            if (c == '"') return str();
            if (s.startsWith("true", i)) { i += 4; return true; }
            if (s.startsWith("false", i)) { i += 5; return false; }
            if (s.startsWith("null", i)) { i += 4; return null; }
            int j = i; while (i < s.length() && "+-0123456789.eE".indexOf(s.charAt(i)) >= 0) i++;
            BigDecimal n = new BigDecimal(s.substring(j, i));
            return n.scale() <= 0 && n.abs().compareTo(BigDecimal.valueOf(Long.MAX_VALUE)) <= 0 ? (Object) n.longValueExact() : n;
        }

        private String str() {
            StringBuilder b = new StringBuilder(); i++;
            while (s.charAt(i) != '"') {
                char c = s.charAt(i++);
                if (c != '\\') { b.append(c); continue; }
                char e = s.charAt(i++);
                switch (e) {
                    case 'n' -> b.append('\n'); case 't' -> b.append('\t'); case 'r' -> b.append('\r'); case 'b' -> b.append('\b'); case 'f' -> b.append('\f');
                    case 'u' -> { b.append((char) Integer.parseInt(s.substring(i, i + 4), 16)); i += 4; }
                    default -> b.append(e);
                }
            }
            i++;
            return b.toString();
        }

        private void ws() { while (i < s.length() && Character.isWhitespace(s.charAt(i))) i++; }

        static String write(Object v) {
            if (v == null) return "null";
            if (v instanceof String t) {
                StringBuilder b = new StringBuilder("\"");
                for (char c : t.toCharArray()) { if (c == '"' || c == '\\') b.append('\\').append(c); else if (c < 0x20) b.append(String.format("\\u%04x", (int) c)); else b.append(c); }
                return b.append('"').toString();
            }
            if (v instanceof BigDecimal d) return d.toPlainString();
            if (v instanceof Number || v instanceof Boolean) return v.toString();
            if (v instanceof Map<?, ?> m) { List<String> out = new ArrayList<>(); m.forEach((k, x) -> out.add(write(String.valueOf(k)) + ":" + write(x))); return "{" + String.join(",", out) + "}"; }
            if (v instanceof List<?> l) { List<String> out = new ArrayList<>(); for (Object x : l) out.add(write(x)); return "[" + String.join(",", out) + "]"; }
            return write(String.valueOf(v));
        }
    }
}
