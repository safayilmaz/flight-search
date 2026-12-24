using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace Flights.Api.Tests;

public class CorsTests(WebApplicationFactory<Program> factory) : IClassFixture<WebApplicationFactory<Program>>
{
    private const string LiveWebApp = "https://safa-flight-search.vercel.app";
    private const string LocalWebApp = "http://localhost:3000";

    [Theory]
    [InlineData("Production", LiveWebApp, true)]
    [InlineData("Production", LocalWebApp, false)]
    [InlineData("Production", "https://safa-flight-search.vercel.app.example.com", false)]
    [InlineData("Production", "null", false)]
    [InlineData("Development", LocalWebApp, true)]
    [InlineData("Development", LiveWebApp, false)]
    public async Task Only_our_web_app_can_read_the_answers(string environment, string origin, bool isAllowed)
    {
        using var api = factory.WithWebHostBuilder(builder => builder.UseEnvironment(environment));
        using var client = api.CreateClient();
        using var request = new HttpRequestMessage(HttpMethod.Get, "/health");
        request.Headers.Add("Origin", origin);

        using var response = await client.SendAsync(request, TestContext.Current.CancellationToken);

        var hasHeader = response.Headers.TryGetValues("Access-Control-Allow-Origin", out var allowedOrigins);
        Assert.Equal(isAllowed, hasHeader);
        Assert.Equal(isAllowed ? [origin] : [], allowedOrigins ?? []);
    }

    [Fact]
    public async Task Allows_only_GET()
    {
        using var client = factory.CreateClient();
        using var request = new HttpRequestMessage(HttpMethod.Options, "/health");
        request.Headers.Add("Origin", LocalWebApp);
        request.Headers.Add("Access-Control-Request-Method", "DELETE");

        using var response = await client.SendAsync(request, TestContext.Current.CancellationToken);

        Assert.Equal(["GET"], response.Headers.GetValues("Access-Control-Allow-Methods"));
    }
}
