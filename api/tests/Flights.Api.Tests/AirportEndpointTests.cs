using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace Flights.Api.Tests;

public sealed class AirportEndpointTests(WebApplicationFactory<Program> factory, TestDatabase database)
    : IClassFixture<WebApplicationFactory<Program>>, IClassFixture<TestDatabase>, IDisposable
{
    private readonly WebApplicationFactory<Program> _api = factory.WithWebHostBuilder(builder => builder
        .UseEnvironment("Production")
        .UseSetting("ConnectionStrings:Flights", database.ConnectionString));

    public void Dispose() => _api.Dispose();

    [Fact]
    public async Task Returns_the_airport_from_the_database()
    {
        var (status, body) = await GetAsync("/api/airports?query=Tromso");

        Assert.Equal(HttpStatusCode.OK, status);
        AssertJson(
            """
            [{
              "iataCode": "TOS",
              "name": "Tromsø Airport",
              "city": "Tromsø",
              "country": "Norway",
              "timeZone": "Europe/Oslo"
            }]
            """,
            body);
    }

    [Fact]
    public async Task Returns_an_empty_list_when_nothing_matches()
    {
        var (status, body) = await GetAsync("/api/airports?query=paris");

        Assert.Equal(HttpStatusCode.OK, status);
        AssertJson("[]", body);
    }

    [Theory]
    [InlineData("/api/airports")]
    [InlineData("/api/airports?query=")]
    public async Task Returns_all_airports_by_city_without_a_query(string address)
    {
        var (status, body) = await GetAsync(address);

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal(
            ["AMS", "ATH", "BGO", "CPH", "HEL", "IST", "LIS", "LHR", "JFK", "OSL", "KEF", "FCO", "ARN", "TOS", "TRD"],
            body.EnumerateArray().Select(airport => airport.GetProperty("iataCode").GetString()));
    }

    [Theory]
    [InlineData("/api/airports?query=o")]
    [InlineData("/api/airports?query=%EF%BF%BE%EF%BF%BE")]
    [InlineData("/api/airports?query=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa")]
    public async Task Explains_a_wrong_query(string address)
    {
        var (status, body) = await GetAsync(address);

        Assert.Equal(HttpStatusCode.BadRequest, status);
        Assert.Equal(400, body.GetProperty("status").GetInt32());
        Assert.Equal(
            "Use at least 2 letters or digits and at most 50 characters.",
            body.GetProperty("errors").GetProperty("query")[0].GetString());
    }

    private async Task<(HttpStatusCode Status, JsonElement Body)> GetAsync(string address)
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        using var client = _api.CreateClient();
        using var response = await client.GetAsync(address, cancellationToken);
        var body = await response.Content.ReadAsStringAsync(cancellationToken);
        return (response.StatusCode, JsonElement.Parse(body));
    }

    private static void AssertJson(string expected, JsonElement actual) =>
        Assert.True(JsonElement.DeepEquals(JsonElement.Parse(expected), actual), actual.ToString());
}
