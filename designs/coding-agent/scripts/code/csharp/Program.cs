// Runs an attached C# file's static method on cases, for scripts/code-run.mjs: reads one request on stdin and writes what the method returned
// or threw on each case to stdout, as JSON. Built beside the file by Harness.csproj.
//
//   { "entry": "AssessAsync", "cases": [{ "id": "...", "args": { ... }, "deps": { "<parameter>": { "answer": ... } } }] }
//
// The method is the public static one of that name the file declares. Each argument is given by its parameter's name, and one not given takes
// its default. Each dependency is handed in by its parameter's name, answering with the capability's simulated answer the way the code's own
// client reads it: an HttpClient answers every request with the answer's statusCode and body, as the http-exchange answer carries them. A Task
// is awaited. What it returns is written as System.Text.Json writes it, an enum by its name; what it throws, by the exception's type name.
using System.Net;
using System.Reflection;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;

namespace CodeRun;

public static class Program
{
    static readonly JsonSerializerOptions Written = new() { Converters = { new JsonStringEnumConverter() } };

    public static async Task Main()
    {
        var req = JsonNode.Parse(Console.In.ReadToEnd())!.AsObject();
        var name = req["entry"]!.GetValue<string>();
        var entry = typeof(Program).Assembly.GetTypes()
            .Where(t => t.Namespace != typeof(Program).Namespace)
            .SelectMany(t => t.GetMethods(BindingFlags.Public | BindingFlags.Static))
            .Single(m => m.Name == name);
        var results = new JsonObject();
        foreach (var c in req["cases"]!.AsArray())
        {
            var args = c!["args"]!.AsObject();
            var deps = c["deps"]!.AsObject();
            try
            {
                var values = entry.GetParameters().Select(p =>
                    args.ContainsKey(p.Name!) ? args[p.Name!].Deserialize(p.ParameterType)
                    : deps.ContainsKey(p.Name!) ? Dependency(p.ParameterType, deps[p.Name!]!)
                    : p.HasDefaultValue ? p.DefaultValue
                    : throw new ArgumentException($"no value for {p.Name}")).ToArray();
                var got = entry.Invoke(null, values);
                if (got is Task task)
                {
                    await task;
                    got = task.GetType().GetProperty("Result")?.GetValue(task);
                }
                results[c["id"]!.GetValue<string>()] = new JsonObject { ["returned"] = JsonSerializer.SerializeToNode(got, got?.GetType() ?? typeof(object), Written) };
            }
            catch (Exception e)
            {
                var thrown = e is TargetInvocationException { InnerException: { } inner } ? inner : e;
                results[c["id"]!.GetValue<string>()] = new JsonObject { ["raised"] = thrown.GetType().Name, ["message"] = thrown.Message };
            }
        }
        Console.Out.Write(new JsonObject { ["runtime"] = $".NET {Environment.Version}", ["results"] = results }.ToJsonString());
    }

    /// <summary>What a dependency of the code's own type answers with.</summary>
    static object Dependency(Type type, JsonNode dep)
    {
        if (type == typeof(HttpClient)) return new HttpClient(new Answering(dep["answer"])) { BaseAddress = new Uri("https://answer.invalid/") };
        throw new NotSupportedException($"no answer for a dependency of type {type.Name}");
    }

    /// <summary>Answers every request with the http-exchange answer's status code and body.</summary>
    sealed class Answering(JsonNode? answer) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            Task.FromResult(new HttpResponseMessage((HttpStatusCode)(answer?["statusCode"]?.GetValue<int>() ?? 200))
            {
                RequestMessage = request,
                Content = new StringContent(answer?["body"]?.GetValue<string>() ?? "", Encoding.UTF8, answer?["contentType"]?.GetValue<string>() ?? "application/json"),
            });
    }
}
