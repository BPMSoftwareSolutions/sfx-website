// The C# host of the proof (scripts/prove/prove.mjs builds and runs it).
//
//   dotnet Host.dll kernel <plan.json> <program.json> <profile.json>
//   dotnet Host.dll projection <plan.json>
//   dotnet Host.dll admit <plan.json> <program.json> <profile.json>
//
// One JSON line in per run, { input, database }, and one line out. kernel: the circuit's SEJ runs on the C# kernel (SDA's
// SemanticTransformationProgram, admitted at load) and each provider call on its C# implementation, against that run's own database:
// { steps: [{ name, skipped? | request?, answer }], outcome, result } or { error: { step, code } }. projection: the circuit projected into
// C# runs as written, with the same implementations: { outcome, result } or { error }. Nothing here names a circuit: the plan does.
using System.Reflection;
using System.Text.Json;
using System.Text.Json.Nodes;
using ScenarioKernel.Adapters.Consumer;

var camel = new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };
var plan = JsonNode.Parse(File.ReadAllText(args[1]))!.AsObject();
if (args[0] == "admit")
{
    // the program is only loaded, and the kernel's admission answers: { admitted: true } or { refused: code }
    JsonObject answer;
    try
    {
        _ = new SemanticTransformationProgram(JsonNode.Parse(File.ReadAllText(args[2]))!, JsonNode.Parse(File.ReadAllText(args[3]))!);
        answer = new JsonObject { ["admitted"] = true };
    }
    catch (Exception refusal)
    {
        answer = new JsonObject { ["refused"] = refusal.Message };
    }
    Console.WriteLine(answer.ToJsonString());
    return;
}
var program = args[0] == "kernel" ? new SemanticTransformationProgram(JsonNode.Parse(File.ReadAllText(args[2]))!, JsonNode.Parse(File.ReadAllText(args[3]))!) : null;
string? line;
while ((line = Console.ReadLine()) != null)
{
    if (string.IsNullOrWhiteSpace(line)) continue;
    var run = JsonNode.Parse(line)!.AsObject();
    Console.WriteLine((program != null ? Kernel(program, run) : Projection(run)).ToJsonString());
}

JsonObject Kernel(SemanticTransformationProgram program, JsonObject run)
{
    var scope = run["input"]!.DeepClone().AsObject();
    var steps = new JsonArray();
    var result = new JsonObject();
    var ports = new Dictionary<string, object>();
    string? at = null;
    try
    {
        ports = Open((string)run["database"]!);
        JsonNode? last = null;
        foreach (var s in plan["steps"]!.AsArray())
        {
            var name = (string)s!["name"]!;
            at = name;
            var record = new JsonObject { ["name"] = name };
            if (s["when"] is JsonNode when && !True(program.Execute((string)when!, scope)))
            {
                scope[name] = null;
                record["skipped"] = true;
                steps.Add(record);
                continue;
            }
            var value = program.Execute((string)s["expression"]!, scope);
            var answer = value?.DeepClone();
            if (s["port"] is JsonNode port)
            {
                record["request"] = value?.DeepClone();
                var request = value!.AsObject();
                var called = Call(ports[(string)port!], (string)s["method"]!, s["args"]!.AsArray().Select(a => request[(string)a!]).ToList());
                answer = JsonSerializer.SerializeToNode(called, called?.GetType() ?? typeof(object), camel);
            }
            record["answer"] = answer?.DeepClone();
            steps.Add(record);
            scope[name] = answer?.DeepClone();
            last = answer;
        }
        at = null;
        string? outcome = null;
        foreach (var o in plan["outcomes"]!.AsArray())
        {
            if (o!["entry"] is not JsonNode entry || True(program.Execute((string)entry!, scope)))
            {
                outcome = (string)o["id"]!;
                break;
            }
        }
        result["outcome"] = outcome;
        result["result"] = last?.DeepClone();
    }
    catch (Exception error)
    {
        result["error"] = Error(at, error);
    }
    finally
    {
        Close(ports);
    }
    result["steps"] = steps;
    return result;
}

JsonObject Projection(JsonObject run)
{
    var circuit = plan["circuit"]!;
    var result = new JsonObject();
    var ports = new Dictionary<string, object>();
    try
    {
        ports = Open((string)run["database"]!);
        var type = TypeOf((string)circuit["class"]!);
        var bound = ports;
        var instance = Activator.CreateInstance(type, plan["ports"]!.AsArray().Select(p => bound[(string)p!["port"]!]).ToArray())!;
        var requestType = TypeOf((string)circuit["request"]!);
        var make = requestType.GetConstructors().OrderByDescending(c => c.GetParameters().Length).First();
        var input = run["input"]!.AsObject();
        var request = make.Invoke(make.GetParameters().Select(p => Value(input.FirstOrDefault(f => string.Equals(f.Key, p.Name, StringComparison.OrdinalIgnoreCase)).Value, p.ParameterType)).ToArray());
        var ended = type.GetMethod((string)circuit["run"]!)!.Invoke(instance, [request])!;
        var node = JsonSerializer.SerializeToNode(ended, ended.GetType(), camel)!.AsObject();
        result["outcome"] = node["id"]?.DeepClone();
        result["result"] = node["result"]?.DeepClone();
    }
    catch (Exception error)
    {
        result["error"] = Error(null, error);
    }
    finally
    {
        Close(ports);
    }
    return result;
}

Dictionary<string, object> Open(string database) =>
    plan["ports"]!.AsArray().ToDictionary(p => (string)p!["port"]!, p => Activator.CreateInstance(TypeOf((string)p!["class"]!), database)!);

void Close(Dictionary<string, object> ports)
{
    foreach (var port in ports.Values) (port as IDisposable)?.Dispose();
}

object? Call(object target, string method, List<JsonNode?> arguments)
{
    var m = target.GetType().GetMethods().First(x => x.Name == method && x.GetParameters().Length == arguments.Count);
    var types = m.GetParameters();
    return m.Invoke(target, arguments.Select((a, i) => Value(a, types[i].ParameterType)).ToArray());
}

static object? Value(JsonNode? node, Type type) => node?.Deserialize(type);

static bool True(JsonNode? node) => node is JsonValue v && v.TryGetValue<bool>(out var b) && b;

static Type TypeOf(string name) => Assembly.GetExecutingAssembly().GetType(name) ?? throw new TypeLoadException(name);

static JsonObject Error(string? step, Exception error)
{
    var cause = error;
    while (cause is TargetInvocationException && cause.InnerException != null) cause = cause.InnerException;
    return new JsonObject { ["step"] = step, ["code"] = cause.Message };
}
