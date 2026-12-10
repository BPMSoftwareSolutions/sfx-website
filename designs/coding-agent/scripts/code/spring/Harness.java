/*
 * Runs an attached Spring Boot repository's use cases on cases, for scripts/code-run.mjs: reads one request on stdin, starts the
 * repository's own application once (its own classes, its own configuration, an in-memory H2 database its own schema.sql makes), and
 * writes what each use case returned or raised on each case to stdout, as JSON. Built beside the repository's classes:
 *
 *   javac -parameters -cp <classes;dependencies> -d <dir> Harness.java  &&  java -cp <dir;classes;dependencies> Harness < request.json
 *   { "application": "<its @SpringBootApplication class>", "tables": ["stock", ...], "supplierProperty": "supplier.base-url", "supplierPath": "/v2",
 *     "properties": { "<key>": "<value>" },
 *     "cases": [{ "program": "...", "id": "...", "entry": { "trigger": "route", "method": "POST", "path": "/orders" }
 *                                             | { "trigger": "schedule" | "function", "class": "...", "method": "..." },
 *                 "args": { "body": { ... } } | { "query": { ... } } | { "<parameter>": ... },
 *                 "seed": { "<table>": [ { "<column>": ... } ] }, "down": false, "http": { "statusCode": 201, "contentType": "...", "body": "..." } }] }
 *
 * Each case starts from empty tables holding only the case's seed. A route is called over HTTP on the application's own port, so its
 * validation, its JSON and its status are the application's own: a 2xx is what it returned, anything else what it raised ("HTTP 409",
 * with the problem's code as the message). A schedule or a function is its bean's method called directly. The database is down for a case
 * that says so: every statement fails, as a database that can't be reached fails it. Whatever the code sends over HTTP goes to a local
 * server standing in for the remote one, which answers with the case's answer and keeps what it was sent; and what the code wrote is the
 * rows of each table that differ from the seed.
 */
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.lang.reflect.Parameter;
import java.lang.reflect.Proxy;
import java.lang.reflect.RecordComponent;
import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import javax.sql.DataSource;

import com.sun.net.httpserver.HttpServer;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.SpringBootVersion;
import org.springframework.boot.web.context.WebServerApplicationContext;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;

public final class Harness {

    /** Whether the database answers: every statement fails while it is down. */
    static volatile boolean down = false;

    public static void main(String[] argv) throws Exception {
        Map<String, Object> req = obj(new Json(new String(System.in.readAllBytes(), StandardCharsets.UTF_8)).value());
        Remote remote = new Remote();
        List<String> args = new ArrayList<>(List.of(
                "--server.port=0",
                "--spring.main.banner-mode=off",
                "--logging.level.root=OFF",
                "--spring.datasource.url=jdbc:h2:mem:sfx-harness;DB_CLOSE_DELAY=-1",
                "--spring.datasource.username=sa",
                "--spring.datasource.password=",
                "--" + req.get("supplierProperty") + "=http://127.0.0.1:" + remote.port() + req.getOrDefault("supplierPath", "")));
        obj(req.get("properties")).forEach((k, v) -> args.add("--" + k + "=" + v));

        SpringApplication app = new SpringApplication(Class.forName((String) req.get("application")));
        DataSource[] raw = { null };
        app.addInitializers(ctx -> ctx.getBeanFactory().addBeanPostProcessor(new BeanPostProcessor() {
            @Override
            public Object postProcessAfterInitialization(Object bean, String name) {
                if (bean instanceof DataSource ds && raw[0] == null) { raw[0] = ds; return reachable(ds); }
                return bean;
            }
        }));
        ConfigurableApplicationContext ctx = app.run(args.toArray(String[]::new));
        int port = ((WebServerApplicationContext) ctx).getWebServer().getPort();
        JdbcTemplate db = new JdbcTemplate(raw[0]);
        HttpClient http = HttpClient.newHttpClient();
        List<String> tables = ((List<?>) req.get("tables")).stream().map(String::valueOf).toList();

        Map<String, Object> results = new LinkedHashMap<>();
        for (Object c : (List<?>) req.get("cases")) {
            Map<String, Object> kase = obj(c), entry = obj(kase.get("entry")), args1 = obj(kase.get("args")), seed = obj(kase.get("seed"));
            for (String t : tables) db.update("DELETE FROM " + t);
            for (Map.Entry<String, Object> t : seed.entrySet()) for (Object row : (List<?>) t.getValue()) insert(db, t.getKey(), obj(row));
            Map<String, List<Map<String, Object>>> before = snapshot(db, tables);
            remote.answer(obj(kase.get("http")));
            down = Boolean.TRUE.equals(kase.get("down"));
            Map<String, Object> out = new LinkedHashMap<>();
            try {
                switch (String.valueOf(entry.get("trigger"))) {
                    case "route" -> route(http, port, entry, args1, out);
                    default -> call(ctx, entry, args1, out);
                }
            } finally {
                down = false;
            }
            if (!remote.sent.isEmpty()) out.put("sent", new ArrayList<>(remote.sent));
            Map<String, Object> wrote = new LinkedHashMap<>();
            snapshot(db, tables).forEach((t, rows) -> { if (!rows.equals(before.get(t))) wrote.put(t, rows); });
            if (!wrote.isEmpty()) out.put("wrote", wrote);
            obj(results.computeIfAbsent((String) kase.get("program"), k -> new LinkedHashMap<String, Object>())).put((String) kase.get("id"), out);
        }
        ctx.close();
        remote.stop();
        Map<String, Object> answer = new LinkedHashMap<>();
        answer.put("runtime", "Java " + System.getProperty("java.version") + " · Spring Boot " + SpringBootVersion.getVersion());
        answer.put("results", results);
        System.out.write(Json.write(answer).getBytes(StandardCharsets.UTF_8));
        System.out.flush();
        System.exit(0);
    }

    /** A route, called over HTTP as a client calls it. */
    static void route(HttpClient http, int port, Map<String, Object> entry, Map<String, Object> args, Map<String, Object> out) throws Exception {
        StringBuilder uri = new StringBuilder("http://127.0.0.1:" + port + entry.get("path"));
        Map<String, Object> query = obj(args.get("query"));
        if (!query.isEmpty()) {
            List<String> q = new ArrayList<>();
            query.forEach((k, v) -> q.add(URLEncoder.encode(k, StandardCharsets.UTF_8) + "=" + URLEncoder.encode(String.valueOf(v), StandardCharsets.UTF_8)));
            uri.append('?').append(String.join("&", q));
        }
        HttpRequest.BodyPublisher body = args.containsKey("body") ? HttpRequest.BodyPublishers.ofString(Json.write(args.get("body"))) : HttpRequest.BodyPublishers.noBody();
        HttpRequest r = HttpRequest.newBuilder(URI.create(uri.toString())).method(String.valueOf(entry.get("method")), body)
                .header("Content-Type", "application/json").header("Accept", "application/json").build();
        HttpResponse<String> got = http.send(r, HttpResponse.BodyHandlers.ofString());
        Object parsed = got.body() == null || got.body().isBlank() ? null : new Json(got.body()).value();
        if (got.statusCode() / 100 == 2) {
            out.put("returned", parsed);
        } else {
            out.put("raised", "HTTP " + got.statusCode());
            // The problem's code where the application gives one, else its detail, else the status's own words.
            Map<?, ?> problem = parsed instanceof Map<?, ?> m ? m : Map.of();
            Object words = problem.get("code") != null ? problem.get("code") : problem.get("detail") != null ? problem.get("detail") : problem.get("error");
            out.put("message", String.valueOf(words));
        }
    }

    /** A bean's method, called as the scheduler or another bean calls it. */
    static void call(ConfigurableApplicationContext ctx, Map<String, Object> entry, Map<String, Object> args, Map<String, Object> out) throws Exception {
        Class<?> type = Class.forName((String) entry.get("class"));
        Object bean = ctx.getBean(type);
        Method m = Arrays.stream(type.getMethods())
                .filter(x -> x.getName().equals(entry.get("method")))
                .filter(x -> Arrays.stream(x.getParameters()).allMatch(p -> args.containsKey(p.getName())))
                .findFirst().orElseThrow(() -> new IllegalStateException("no " + entry.get("method") + " takes " + args.keySet()));
        Parameter[] ps = m.getParameters();
        Object[] values = new Object[ps.length];
        for (int i = 0; i < ps.length; i++) values[i] = convert(args.get(ps[i].getName()), ps[i].getType());
        try {
            out.put("returned", plain(m.invoke(bean, values)));
        } catch (InvocationTargetException e) {
            out.put("raised", e.getCause().getClass().getSimpleName());
            out.put("message", String.valueOf(e.getCause().getMessage()));
        }
    }

    /** The application's data source, failing every statement while the database is down. */
    static DataSource reachable(DataSource ds) {
        return (DataSource) Proxy.newProxyInstance(Harness.class.getClassLoader(), new Class<?>[] { DataSource.class }, (self, method, a) -> {
            Object got = invoke(ds, method, a);
            if (!(got instanceof Connection conn)) return got;
            return Proxy.newProxyInstance(Harness.class.getClassLoader(), new Class<?>[] { Connection.class }, (s2, m2, a2) -> {
                if (down && (m2.getName().startsWith("prepare") || m2.getName().equals("createStatement"))) throw new SQLException("the warehouse database can't be reached", "08S01");
                return invoke(conn, m2, a2);
            });
        });
    }

    static Object invoke(Object target, Method method, Object[] a) throws Throwable {
        try { return method.invoke(target, a); } catch (InvocationTargetException e) { throw e.getCause(); }
    }

    static void insert(JdbcTemplate db, String table, Map<String, Object> row) {
        List<String> cols = new ArrayList<>(row.keySet());
        db.update("INSERT INTO " + table + " (" + String.join(", ", cols) + ") VALUES (" + String.join(", ", cols.stream().map(c -> "?").toList()) + ")",
                cols.stream().map(row::get).toArray());
    }

    static Map<String, List<Map<String, Object>>> snapshot(JdbcTemplate db, List<String> tables) {
        Map<String, List<Map<String, Object>>> out = new LinkedHashMap<>();
        for (String t : tables) {
            List<Map<String, Object>> rows = new ArrayList<>();
            for (Map<String, Object> r : db.queryForList("SELECT * FROM " + t + " ORDER BY 1")) {
                Map<String, Object> lower = new LinkedHashMap<>();
                r.forEach((k, v) -> lower.put(k.toLowerCase(), v instanceof Number n && !(v instanceof BigDecimal) ? n.longValue() : v));
                rows.add(lower);
            }
            out.put(t, rows);
        }
        return out;
    }

    /** The remote end the code calls over HTTP, answering with the case's answer and keeping what it was sent. */
    static final class Remote {
        final HttpServer server;
        final List<Map<String, Object>> sent = new ArrayList<>();
        volatile Map<String, Object> answer = Map.of();

        Remote() throws Exception {
            server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            server.createContext("/", ex -> {
                String body = new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
                Map<String, Object> got = new LinkedHashMap<>();
                got.put("method", ex.getRequestMethod());
                got.put("path", ex.getRequestURI().getPath());
                got.put("credentialHeader", ex.getRequestHeaders().containsKey("X-api-key") ? "X-Api-Key" : null);
                got.put("body", body.isBlank() ? null : new Json(body).value());
                sent.add(got);
                int status = answer.get("statusCode") instanceof Number n ? n.intValue() : 503;
                byte[] out = String.valueOf(answer.getOrDefault("body", "")).getBytes(StandardCharsets.UTF_8);
                ex.getResponseHeaders().add("Content-Type", String.valueOf(answer.getOrDefault("contentType", "application/json")));
                ex.sendResponseHeaders(status, out.length == 0 ? -1 : out.length);
                if (out.length > 0) ex.getResponseBody().write(out);
                ex.close();
            });
            server.start();
        }

        int port() { return server.getAddress().getPort(); }
        void answer(Map<String, Object> a) { answer = a; sent.clear(); }
        void stop() { server.stop(0); }
    }

    static Object convert(Object v, Class<?> t) {
        if (v == null) return null;
        if (t == int.class || t == Integer.class) return ((Number) v).intValue();
        if (t == long.class || t == Long.class) return ((Number) v).longValue();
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
