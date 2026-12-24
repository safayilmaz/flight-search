using System.Text.Json;
using Amazon.SimpleSystemsManagement.Model;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Xunit;

namespace Flights.Api.Tests;

public sealed class ParameterStoreTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>, IAsyncLifetime
{
    private const string KnownParameter = "/test/connection-string";

    private readonly WebApplication _parameterStore = CreateParameterStore();

    public async ValueTask InitializeAsync()
    {
        await _parameterStore.StartAsync(TestContext.Current.CancellationToken);

        // The AWS SDK reads these variables. No other test calls AWS.
        Environment.SetEnvironmentVariable("AWS_ENDPOINT_URL_SSM", _parameterStore.Urls.Single());
        Environment.SetEnvironmentVariable("AWS_REGION", "eu-north-1");
        Environment.SetEnvironmentVariable("AWS_ACCESS_KEY_ID", "test");
        Environment.SetEnvironmentVariable("AWS_SECRET_ACCESS_KEY", "test");
    }

    public ValueTask DisposeAsync() => _parameterStore.DisposeAsync();

    [Fact]
    public void Gives_the_API_its_connection_string()
    {
        using var api = CreateApi(KnownParameter);

        Assert.Equal("Host=decrypted", api.Services.GetRequiredService<IConfiguration>().GetConnectionString("Flights"));
    }

    [Fact]
    public void Stops_the_API_when_the_parameter_is_missing()
    {
        using var api = CreateApi("/test/missing");

        Assert.Throws<ParameterNotFoundException>(() => api.Services);
    }

    private WebApplicationFactory<Program> CreateApi(string parameterName) =>
        factory.WithWebHostBuilder(builder => builder
            .UseEnvironment("Production")
            .UseSetting("ConnectionStringParameter", parameterName));

    // Answers like the real Parameter Store: only a request with decryption gets the readable value.
    private static WebApplication CreateParameterStore()
    {
        var builder = WebApplication.CreateSlimBuilder();
        builder.Logging.ClearProviders();
        builder.WebHost.UseUrls("http://127.0.0.1:0");
        var app = builder.Build();
        app.MapPost("/", async (HttpRequest request) =>
        {
            using var body = await JsonDocument.ParseAsync(request.Body);
            if (body.RootElement.GetProperty("Name").GetString() != KnownParameter)
            {
                return Results.Json(new { __type = "ParameterNotFound" }, statusCode: StatusCodes.Status400BadRequest);
            }

            var isDecrypted = body.RootElement.GetProperty("WithDecryption").GetBoolean();
            return Results.Json(
                new { Parameter = new { Value = isDecrypted ? "Host=decrypted" : "encrypted" } },
                new JsonSerializerOptions());
        });
        return app;
    }
}
