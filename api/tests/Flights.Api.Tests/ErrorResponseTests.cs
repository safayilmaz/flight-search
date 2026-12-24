using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Npgsql;
using Xunit;

namespace Flights.Api.Tests;

public class ErrorResponseTests(WebApplicationFactory<Program> factory, TestDatabase database)
    : IClassFixture<WebApplicationFactory<Program>>, IClassFixture<TestDatabase>
{
    [Theory]
    [InlineData("GET", "/unknown", HttpStatusCode.NotFound)]
    [InlineData("POST", "/api/airports", HttpStatusCode.MethodNotAllowed)]
    public async Task Answers_with_Problem_Details(string method, string address, HttpStatusCode expected)
    {
        using var client = factory.CreateClient();
        using var request = new HttpRequestMessage(new HttpMethod(method), address);

        using var response = await client.SendAsync(request, TestContext.Current.CancellationToken);

        await AssertProblemAsync(expected, response);
    }

    [Fact]
    public async Task Hides_the_reason_when_the_database_is_down()
    {
        // Nothing listens on port 1.
        using var api = CreateApi("Host=127.0.0.1;Port=1;Database=secret_name;Username=secret_name");
        using var client = api.CreateClient();
        client.DefaultRequestHeaders.Add("Origin", "https://safa-flight-search.vercel.app");

        using var response = await client.GetAsync("/api/airports?query=oslo", TestContext.Current.CancellationToken);

        var problem = await AssertProblemAsync(HttpStatusCode.InternalServerError, response);
        Assert.Equal(["status", "title", "traceId", "type"], problem.EnumerateObject().Select(field => field.Name).Order());
        Assert.Equal("An error occurred while processing your request.", problem.GetProperty("title").GetString());
        // Without this header the web app cannot see that the API answered.
        Assert.True(response.Headers.Contains("Access-Control-Allow-Origin"));
    }

    [Fact]
    public async Task Still_answers_after_the_database_closed_the_connection()
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        using var api = CreateApi(database.ConnectionString);
        using var client = api.CreateClient();
        using var first = await client.GetAsync("/api/airports?query=oslo", cancellationToken);
        await CloseConnectionsAsync(cancellationToken);

        using var second = await client.GetAsync("/api/airports?query=oslo", cancellationToken);

        Assert.Equal((HttpStatusCode.OK, HttpStatusCode.OK), (first.StatusCode, second.StatusCode));
    }

    private async Task CloseConnectionsAsync(CancellationToken cancellationToken)
    {
        // Without pooling this is a new connection and not the one that the API used.
        await using var connection = new NpgsqlConnection($"{database.ConnectionString};Pooling=false");
        await connection.OpenAsync(cancellationToken);
        await using var command = new NpgsqlCommand(
            "SELECT count(pg_terminate_backend(pid)) FROM pg_stat_activity WHERE datname = current_database() AND pid <> pg_backend_pid()",
            connection);
        Assert.NotEqual(0L, await command.ExecuteScalarAsync(cancellationToken));
    }

    private WebApplicationFactory<Program> CreateApi(string connectionString) =>
        factory.WithWebHostBuilder(builder => builder
            .UseEnvironment("Production")
            .UseSetting("ConnectionStrings:Flights", connectionString));

    private static async Task<JsonElement> AssertProblemAsync(HttpStatusCode expected, HttpResponseMessage response)
    {
        var body = JsonElement.Parse(await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
        Assert.Equal(expected, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.Equal((int)expected, body.GetProperty("status").GetInt32());
        return body;
    }
}
