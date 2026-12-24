using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace Flights.Api.Tests;

public class ApiDocumentTests(WebApplicationFactory<Program> factory) : IClassFixture<WebApplicationFactory<Program>>
{
    [Fact]
    public async Task The_copy_in_the_repository_is_up_to_date()
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        using var api = factory.WithWebHostBuilder(builder => builder.UseEnvironment("Production"));
        using var client = api.CreateClient();

        var document = await client.GetStringAsync("/openapi/v1.json", cancellationToken);
        var copy = await File.ReadAllTextAsync(Path.Combine(AppContext.BaseDirectory, "openapi.json"), cancellationToken);

        Assert.True(
            JsonElement.DeepEquals(JsonElement.Parse(copy), JsonElement.Parse(document)),
            "api/openapi.json is out of date. The README explains how to update it.");
    }
}
