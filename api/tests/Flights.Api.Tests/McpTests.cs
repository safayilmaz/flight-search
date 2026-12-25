using System.Net;
using System.Text;
using System.Text.Json;
using Flights.Api.Features.Flights;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using ModelContextProtocol.Client;
using ModelContextProtocol.Protocol;
using Xunit;

namespace Flights.Api.Tests;

public sealed class McpTests(WebApplicationFactory<Program> factory, TestDatabase database)
    : IClassFixture<WebApplicationFactory<Program>>, IClassFixture<TestDatabase>, IDisposable
{
    private readonly WebApplicationFactory<Program> _api = factory.WithWebHostBuilder(builder => builder
        .UseEnvironment("Production")
        .UseSetting("ConnectionStrings:Flights", database.ConnectionString));

    public void Dispose() => _api.Dispose();

    // The first request of a client without a session. It lists the tools.
    public static async Task<HttpResponseMessage> PostAsync(
        HttpClient client, string method = "tools/list", string parameters = "{}")
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, "/mcp");
        request.Headers.Add("Accept", "application/json, text/event-stream");
        request.Content = new StringContent(
            $$"""{ "jsonrpc": "2.0", "id": 1, "method": "{{method}}", "params": {{parameters}} }""",
            Encoding.UTF8,
            "application/json");
        return await client.SendAsync(request, TestContext.Current.CancellationToken);
    }

    [Fact]
    public async Task Has_a_name_and_three_tools_that_only_read_demo_data()
    {
        await using var client = await ConnectAsync();

        var tools = await client.ListToolsAsync(cancellationToken: TestContext.Current.CancellationToken);

        Assert.Equal("flight-search", client.ServerInfo?.Name);
        Assert.Equal("Flight search demo", client.ServerInfo?.Title);
        Assert.Equal(["find_cheapest_days", "search_airports", "search_flights"], tools.Select(tool => tool.Name).Order());
        Assert.All(tools, tool =>
        {
            Assert.True(tool.ProtocolTool.Annotations?.ReadOnlyHint);
            Assert.Contains("not real", tool.Description, StringComparison.Ordinal);
        });
    }

    [Fact]
    public async Task Gives_the_same_answers_as_the_API()
    {
        var date = DateTime.UtcNow.Date.AddDays(10);
        await using (var context = database.CreateContext())
        {
            // With the right order, the flight with only one seat comes last and the cheapest one is not the first.
            context.AddRange(
                CreateFlight("ZZ101", date.AddHours(8), price: 300, seats: 1),
                CreateFlight("ZZ103", date.AddHours(10), price: 200, seats: 9),
                CreateFlight("ZZ105", date.AddHours(12), price: 100, seats: 9));
            await context.SaveChangesAsync(TestContext.Current.CancellationToken);
        }

        var airports = await CallAsync("search_airports", new() { ["query"] = "tromso" });
        var flights = await CallAsync("search_flights", new()
        {
            ["from"] = "osl",
            ["to"] = "tos",
            ["date"] = $"{date:yyyy-MM-dd}",
            ["passengers"] = 2,
            ["sort"] = "departure",
        });
        var days = await CallAsync("find_cheapest_days", new()
        {
            ["from"] = "osl",
            ["to"] = "tos",
            ["startDate"] = $"{date:yyyy-MM-dd}",
            ["endDate"] = $"{date.AddDays(30):yyyy-MM-dd}",
            ["passengers"] = 2,
        });

        AssertSame(await GetAsync("/api/airports?query=tromso"), JsonElement.Parse(airports.Text));
        AssertDemoAnswer(
            await GetAsync($"/api/flights?from=OSL&to=TOS&date={date:yyyy-MM-dd}&passengers=2&sort=departure"), flights.Text);
        AssertDemoAnswer(
            await GetAsync(
                $"/api/flights/cheapest-days?from=OSL&to=TOS&startDate={date:yyyy-MM-dd}&endDate={date.AddDays(30):yyyy-MM-dd}&passengers=2"),
            days.Text);
    }

    [Fact]
    public async Task Explains_wrong_input_with_the_words_of_the_API()
    {
        var (isError, text) = await CallAsync("search_flights", new()
        {
            ["from"] = "XXX",
            ["to"] = "OSL",
            ["date"] = "soon",
            ["passengers"] = 12,
        });

        var body = await GetAsync("/api/flights?from=XXX&to=OSL&date=soon&passengers=12");
        var errors = body.GetProperty("errors").EnumerateObject().ToList();
        Assert.True(isError);
        Assert.Equal(3, errors.Count);
        Assert.All(errors, error =>
            Assert.Contains($"{error.Name}: {error.Value[0].GetString()}", text, StringComparison.Ordinal));
    }

    [Fact]
    public async Task Keeps_no_session()
    {
        using var client = _api.CreateClient();

        using var start = await PostAsync(
            client,
            "initialize",
            """{ "protocolVersion": "2025-11-25", "capabilities": {}, "clientInfo": { "name": "test", "version": "1" } }""");
        using var later = await PostAsync(client);

        Assert.Equal(HttpStatusCode.OK, start.StatusCode);
        Assert.False(start.Headers.Contains("Mcp-Session-Id"));
        Assert.Equal(HttpStatusCode.OK, later.StatusCode);
    }

    [Fact]
    public async Task Has_the_same_limit_as_the_API()
    {
        using var client = _api.CreateClient();
        for (var i = 0; i < RequestLimit.RequestsPerMinute; i++)
        {
            using var response = await PostAsync(client);
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        }

        using var stopped = await PostAsync(client);

        Assert.Equal(HttpStatusCode.TooManyRequests, stopped.StatusCode);
    }

    private async Task<McpClient> ConnectAsync()
    {
        var transport = new HttpClientTransport(
            new() { Endpoint = new Uri("http://localhost/mcp"), TransportMode = HttpTransportMode.StreamableHttp },
            _api.CreateClient(),
            ownsHttpClient: true);
        return await McpClient.CreateAsync(transport, cancellationToken: TestContext.Current.CancellationToken);
    }

    private async Task<(bool IsError, string Text)> CallAsync(string tool, Dictionary<string, object?> arguments)
    {
        await using var client = await ConnectAsync();
        var result = await client.CallToolAsync(
            tool, arguments, cancellationToken: TestContext.Current.CancellationToken);
        return (result.IsError is true, Assert.IsType<TextContentBlock>(Assert.Single(result.Content)).Text);
    }

    private async Task<JsonElement> GetAsync(string address)
    {
        using var client = _api.CreateClient();
        using var response = await client.GetAsync(address, TestContext.Current.CancellationToken);
        return JsonElement.Parse(await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
    }

    private static void AssertDemoAnswer(JsonElement expected, string text)
    {
        var answer = JsonElement.Parse(text);
        AssertSame(expected, answer.GetProperty("result"));
        Assert.Contains("not real", answer.GetProperty("note").GetString(), StringComparison.Ordinal);
    }

    private static void AssertSame(JsonElement expected, JsonElement actual) =>
        Assert.True(JsonElement.DeepEquals(expected, actual), $"{expected}\n{actual}");

    private static Flight CreateFlight(string flightNumber, DateTime departsAt, decimal price, int seats) => new()
    {
        Id = $"{flightNumber}-{departsAt:yyyy-MM-dd}",
        FlightNumber = flightNumber,
        Origin = "OSL",
        Destination = "TOS",
        DepartsAt = departsAt,
        ArrivesAt = departsAt.AddMinutes(110),
        Price = price,
        Currency = "EUR",
        SeatsAvailable = seats,
    };
}
