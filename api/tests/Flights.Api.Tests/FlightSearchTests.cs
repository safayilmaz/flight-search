using System.Globalization;
using Flights.Api.Features.Airports;
using Flights.Api.Features.Flights;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Flights.Api.Tests;

// These tests use PostgreSQL, because the search runs there and not in C#.
public class FlightSearchTests(TestDatabase database) : IClassFixture<TestDatabase>
{
    private static readonly DateTimeOffset LongAgo = Utc("2026-01-01T00:00");

    [Theory]
    // In summer Oslo is two hours ahead of UTC, so the day starts at 22:00 UTC on the day before.
    [InlineData("OSL", "2027-07-15", "2027-07-14T22:00", "2027-07-15T21:59")]
    // New York is behind UTC, so the day ends on the next UTC day.
    [InlineData("JFK", "2027-01-15", "2027-01-15T05:00", "2027-01-16T04:59")]
    // The clocks change on these days: one has 23 hours and one has 25.
    [InlineData("OSL", "2027-03-28", "2027-03-27T23:00", "2027-03-28T21:59")]
    [InlineData("OSL", "2027-10-31", "2027-10-30T22:00", "2027-10-31T22:59")]
    public async Task Uses_the_local_day_of_the_departure_airport(
        string origin, string date, string firstMinute, string lastMinute)
    {
        var first = Utc(firstMinute);
        var last = Utc(lastMinute);
        Flight[] flights =
        [
            CreateFlight("before", origin: origin, departsAt: first.AddMinutes(-1)),
            CreateFlight("first", origin: origin, departsAt: first),
            CreateFlight("last", origin: origin, departsAt: last),
            CreateFlight("after", origin: origin, departsAt: last.AddMinutes(1)),
        ];

        var found = await FindAsync(flights, origin: origin, date: date, sort: FlightSort.Departure);

        Assert.Equal(["first", "last"], found);
    }

    [Fact]
    public async Task Finds_only_flights_of_the_route()
    {
        Flight[] flights =
        [
            CreateFlight("right"),
            CreateFlight("other-origin", origin: "BGO"),
            CreateFlight("other-destination", destination: "ARN"),
            CreateFlight("way-back", origin: "HEL", destination: "OSL"),
        ];

        Assert.Equal(["right"], await FindAsync(flights));
    }

    [Fact]
    public async Task Hides_flights_that_have_already_left()
    {
        var now = Utc("2027-01-15T12:00");
        Flight[] flights =
        [
            CreateFlight("left", departsAt: now.AddMinutes(-1)),
            CreateFlight("leaves-now", departsAt: now),
            CreateFlight("leaves-soon", departsAt: now.AddMinutes(1)),
        ];

        Assert.Equal(["leaves-soon"], await FindAsync(flights, now: now));
    }

    [Fact]
    public async Task Shows_flights_with_enough_seats_first_and_sold_out_flights_last()
    {
        // The cheapest flights have too few seats, so the price alone would give another order.
        Flight[] flights =
        [
            CreateFlight("sold-out", price: 10, seats: 0),
            CreateFlight("one-seat", price: 20, seats: 1),
            CreateFlight("two-seats", price: 30, seats: 2),
            CreateFlight("exactly-enough", price: 40, seats: 3),
            CreateFlight("many-seats", price: 50, seats: 100),
        ];

        var found = await FindAsync(flights, passengers: 3);

        Assert.Equal(["exactly-enough", "many-seats", "one-seat", "two-seats", "sold-out"], found);
    }

    [Theory]
    [InlineData(FlightSort.Price, "a", "b", "c")]
    [InlineData(FlightSort.Departure, "b", "c", "a")]
    [InlineData(FlightSort.Duration, "c", "a", "b")]
    public async Task Uses_the_chosen_sort_inside_every_seat_group(
        FlightSort sort, string first, string second, string third)
    {
        var flights = new[] { 9, 1, 0 }.SelectMany(seats => new[]
        {
            CreateFlight($"a{seats}", price: 100, departsAt: Utc("2027-01-15T18:00"), minutes: 90, seats: seats),
            CreateFlight($"b{seats}", price: 200, departsAt: Utc("2027-01-15T06:00"), minutes: 95, seats: seats),
            CreateFlight($"c{seats}", price: 300, departsAt: Utc("2027-01-15T12:00"), minutes: 85, seats: seats),
        });

        var found = await FindAsync(flights, passengers: 2, sort: sort);

        string[] expected =
        [
            $"{first}9", $"{second}9", $"{third}9",
            $"{first}1", $"{second}1", $"{third}1",
            $"{first}0", $"{second}0", $"{third}0",
        ];
        Assert.Equal(expected, found);
    }

    [Theory]
    [InlineData(FlightSort.Price)]
    [InlineData(FlightSort.Departure)]
    [InlineData(FlightSort.Duration)]
    public async Task Sorts_equal_flights_by_departure_and_then_by_ID(FlightSort sort)
    {
        Flight[] flights =
        [
            CreateFlight("a", departsAt: Utc("2027-01-15T18:00")),
            CreateFlight("d", departsAt: Utc("2027-01-15T06:00")),
            CreateFlight("c", departsAt: Utc("2027-01-15T06:00")),
            CreateFlight("b", departsAt: Utc("2027-01-15T12:00")),
        ];

        Assert.Equal(["c", "d", "b", "a"], await FindAsync(flights, sort: sort));
    }

    [Fact]
    public async Task Returns_nothing_when_there_are_no_flights_on_the_day()
    {
        Assert.Empty(await FindAsync([CreateFlight("next-day", departsAt: Utc("2027-01-16T12:00"))]));
    }

    private async Task<string[]> FindAsync(
        IEnumerable<Flight> flights,
        string origin = "OSL",
        string date = "2027-01-15",
        int passengers = 1,
        FlightSort sort = FlightSort.Price,
        DateTimeOffset? now = null)
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        await using var context = database.CreateContext();
        // The transaction is never committed, so every test starts with an empty table.
        await using var transaction = await context.Database.BeginTransactionAsync(cancellationToken);
        context.AddRange(flights);
        await context.SaveChangesAsync(cancellationToken);

        var airports = await context.Airports.ToDictionaryAsync(airport => airport.IataCode, cancellationToken);
        var query = new FlightQuery(
            airports[origin], airports["HEL"], DateOnly.Parse(date, CultureInfo.InvariantCulture), passengers, sort, Page: 1);
        return await FlightSearch.Find(context.Flights, query, now ?? LongAgo)
            .Select(flight => flight.Id)
            .ToArrayAsync(cancellationToken);
    }

    private static Flight CreateFlight(
        string id,
        string origin = "OSL",
        string destination = "HEL",
        DateTimeOffset? departsAt = null,
        int minutes = 85,
        decimal price = 100,
        int seats = 9)
    {
        var departure = departsAt ?? Utc("2027-01-15T12:00");
        return new Flight
        {
            Id = id,
            FlightNumber = "ZZ101",
            Origin = origin,
            Destination = destination,
            DepartsAt = departure,
            ArrivesAt = departure.AddMinutes(minutes),
            Price = price,
            Currency = "EUR",
            SeatsAvailable = seats,
        };
    }

    private static DateTimeOffset Utc(string time) =>
        DateTimeOffset.Parse(time, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal);
}
