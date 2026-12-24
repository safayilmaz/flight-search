using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace Flights.Api.Tests;

public class ErrorResponseTests(WebApplicationFactory<Program> factory) : IClassFixture<WebApplicationFactory<Program>>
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
