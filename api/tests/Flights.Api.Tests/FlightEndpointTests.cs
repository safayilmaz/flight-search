using System.Net;
using System.Text.Json;
using Flights.Api.Features.Flights;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Flights.Api.Tests;

// The tests share a database, so each test uses its own route.
public sealed class FlightEndpointTests(WebApplicationFactory<Program> factory, TestDatabase database)
    : IClassFixture<WebApplicationFactory<Program>>, IClassFixture<TestDatabase>, IDisposable
{
    private const string SummerFlight =
        """
        {
          "id": "ZZ101-2027-07-15",
          "flightNumber": "ZZ101",
          "from": {
            "iataCode": "OSL",
            "name": "Oslo Airport",
            "city": "Oslo",
            "country": "Norway",
            "timeZone": "Europe/Oslo"
          },
          "to": {
            "iataCode": "JFK",
            "name": "John F. Kennedy International Airport",
            "city": "New York",
            "country": "United States",
            "timeZone": "America/New_York"
          },
          "departsAt": "2027-07-15T00:30:00+02:00",
          "arrivesAt": "2027-07-15T02:35:00-04:00",
          "price": 412.50,
          "currency": "EUR",
          "seatsAvailable": 2
        }
        """;

    // In Oslo it is already 11 January, in New York it is still 10 January.
    private static readonly DateTimeOffset Now = new(2027, 1, 10, 23, 30, 0, TimeSpan.Zero);

    private readonly WebApplicationFactory<Program> _api = factory.WithWebHostBuilder(builder => builder
        .UseEnvironment("Production")
        .UseSetting("ConnectionStrings:Flights", database.ConnectionString)
        .ConfigureTestServices(services => services.AddSingleton<TimeProvider>(new FixedTimeProvider(Now))));

    public void Dispose() => _api.Dispose();

    [Fact]
    public async Task Returns_a_flight_with_local_times_in_the_search_and_in_the_details()
    {
        await AddAsync(CreateFlight(
            "ZZ101-2027-07-15", "OSL", "JFK", new DateTimeOffset(2027, 7, 14, 22, 30, 0, TimeSpan.Zero), minutes: 485, price: 412.50m, seats: 2));

        var search = await GetAsync("/api/flights?from=osl&to=jfk&date=2027-07-15&passengers=3");
        var details = await GetAsync("/api/flights/ZZ101-2027-07-15");

        Assert.Equal(HttpStatusCode.OK, search.Status);
        AssertJson($$"""{ "items": [{{SummerFlight}}], "page": 1, "pageSize": 20, "totalCount": 1 }""", search.Body);
        Assert.Equal(HttpStatusCode.OK, details.Status);
        AssertJson(SummerFlight, details.Body);
    }

    [Fact]
    public async Task Splits_the_flights_into_pages_of_20()
    {
        var departsAt = new DateTimeOffset(2027, 2, 1, 6, 0, 0, TimeSpan.Zero);
        await AddAsync([.. Enumerable.Range(10, 21).Select(i => CreateFlight($"PAGE-{i}", "BGO", "ARN", departsAt))]);

        var pages = new List<JsonElement>();
        foreach (var page in new[] { 1, 2, 3 })
        {
            pages.Add((await GetAsync($"/api/flights?from=BGO&to=ARN&date=2027-02-01&page={page}")).Body);
        }

        Assert.Equal([20, 1, 0], pages.Select(page => page.GetProperty("items").GetArrayLength()));
        Assert.All(pages, page => Assert.Equal(21, page.GetProperty("totalCount").GetInt32()));
        Assert.Equal(
            Enumerable.Range(10, 21).Select(i => $"PAGE-{i}"),
            pages.SelectMany(page => page.GetProperty("items").EnumerateArray()).Select(item => item.GetProperty("id").GetString()));
    }

    [Fact]
    public async Task Hides_a_flight_that_left_earlier_today()
    {
        await AddAsync(
            CreateFlight("LEFT", "JFK", "LHR", Now.AddHours(-1)),
            CreateFlight("LATER", "JFK", "LHR", Now.AddHours(1)));

        var (_, body) = await GetAsync("/api/flights?from=JFK&to=LHR&date=2027-01-10");

        Assert.Equal("LATER", Assert.Single(body.GetProperty("items").EnumerateArray()).GetProperty("id").GetString());
    }

    [Fact]
    public async Task Explains_every_wrong_field()
    {
        var (status, body) = await GetAsync("/api/flights?from=XXX&date=2027-01-10&passengers=0&sort=name&page=0");

        Assert.Equal(HttpStatusCode.BadRequest, status);
        Assert.Equal(
            ["from", "to", "passengers", "page", "sort"],
            body.GetProperty("errors").EnumerateObject().Select(error => error.Name));
    }

    [Fact]
    public async Task Returns_the_lowest_price_of_every_day()
    {
        // Still 28 February in UTC
        var firstOfMarch = new DateTimeOffset(2027, 2, 28, 23, 0, 0, TimeSpan.Zero);
        await AddAsync(
            CreateFlight("DAY-1", "OSL", "BGO", firstOfMarch, price: 99.50m, seats: 2),
            CreateFlight("DAY-2", "OSL", "BGO", firstOfMarch.AddHours(9), price: 120),
            CreateFlight("DAY-3", "OSL", "BGO", firstOfMarch.AddDays(2), price: 80, seats: 1));

        var (status, body) = await GetAsync(
            "/api/flights/cheapest-days?from=osl&to=bgo&startDate=2027-03-01&endDate=2027-03-03&passengers=2");

        Assert.Equal(HttpStatusCode.OK, status);
        AssertJson(
            """
            {
              "days": [
                { "date": "2027-03-01", "price": 99.50, "currency": "EUR" },
                { "date": "2027-03-02", "price": null, "currency": null },
                { "date": "2027-03-03", "price": null, "currency": null }
              ]
            }
            """,
            body);
    }

    [Fact]
    public async Task Explains_every_wrong_field_of_the_cheapest_days()
    {
        var (status, body) = await GetAsync("/api/flights/cheapest-days?from=XXX&startDate=soon&passengers=0");

        Assert.Equal(HttpStatusCode.BadRequest, status);
        Assert.Equal(
            ["from", "to", "startDate", "endDate", "passengers"],
            body.GetProperty("errors").EnumerateObject().Select(error => error.Name));
    }

    [Theory]
    [InlineData("ZZ999-2027-07-15")]
    [InlineData("ZZ101-2027-07-15-and-more")]
    public async Task Answers_404_when_there_is_no_flight_with_the_ID(string id)
    {
        var (status, body) = await GetAsync($"/api/flights/{id}");

        Assert.Equal(HttpStatusCode.NotFound, status);
        Assert.Equal(404, body.GetProperty("status").GetInt32());
    }

    [Fact]
    public async Task Answers_404_for_a_character_that_PostgreSQL_does_not_accept()
    {
        // HttpClient cannot send this path, but Lambda passes it on.
        var context = await _api.Server.SendAsync(
            context => context.Request.Path = "/api/flights/\0", TestContext.Current.CancellationToken);

        Assert.Equal(StatusCodes.Status404NotFound, context.Response.StatusCode);
    }

    private async Task AddAsync(params Flight[] flights)
    {
        await using var context = database.CreateContext();
        context.AddRange(flights);
        await context.SaveChangesAsync(TestContext.Current.CancellationToken);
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

    private static Flight CreateFlight(
        string id, string origin, string destination, DateTimeOffset departsAt, int minutes = 85, decimal price = 100, int seats = 9) =>
        new()
        {
            Id = id,
            FlightNumber = "ZZ101",
            Origin = origin,
            Destination = destination,
            DepartsAt = departsAt,
            ArrivesAt = departsAt.AddMinutes(minutes),
            Price = price,
            Currency = "EUR",
            SeatsAvailable = seats,
        };

    private sealed class FixedTimeProvider(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }
}
