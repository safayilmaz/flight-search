using System.Globalization;
using Flights.Api.Data;
using Flights.Api.Features.Airports;
using Flights.Api.Features.Flights;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Flights.Api.Tests;

// These tests use PostgreSQL, because the search runs there and not in C#.
public class FlightSearchTests(TestDatabase database) : IClassFixture<TestDatabase>
{
    private static readonly DateTimeOffset LongAgo = Utc("2026-01-01T00:00");

    public static TheoryData<string, string, string, string> LocalDays => new()
    {
        // Two hours ahead of UTC
        { "OSL", "2027-07-15", "2027-07-14T22:00", "2027-07-15T21:59" },
        // Behind UTC
        { "JFK", "2027-01-15", "2027-01-15T05:00", "2027-01-16T04:59" },
        // The clocks change: 23 hours and 25 hours
        { "OSL", "2027-03-28", "2027-03-27T23:00", "2027-03-28T21:59" },
        { "OSL", "2027-10-31", "2027-10-30T22:00", "2027-10-31T22:59" },
    };

    [Theory]
    [MemberData(nameof(LocalDays))]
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

    [Theory]
    [MemberData(nameof(LocalDays))]
    public async Task Finds_the_lowest_price_of_every_local_day(
        string origin, string date, string firstMinute, string lastMinute)
    {
        var first = Utc(firstMinute);
        var last = Utc(lastMinute);
        var day = DateOnly.Parse(date, CultureInfo.InvariantCulture);
        Flight[] flights =
        [
            CreateFlight("before", origin: origin, departsAt: first.AddMinutes(-1), price: 10),
            CreateFlight("first", origin: origin, departsAt: first, price: 30),
            CreateFlight("last", origin: origin, departsAt: last, price: 20.50m),
            CreateFlight("after", origin: origin, departsAt: last.AddMinutes(1), price: 15),
        ];

        var allDays = await FindCheapestDaysAsync(flights, origin, day.AddDays(-1), day.AddDays(1));
        var oneDay = await FindCheapestDaysAsync(flights, origin, day, day);

        Assert.Equal(
            [
                new DayPrice(day.AddDays(-1), 10, "EUR"),
                new DayPrice(day, 20.50m, "EUR"),
                new DayPrice(day.AddDays(1), 15, "EUR"),
            ],
            allDays);
        Assert.Equal([new DayPrice(day, 20.50m, "EUR")], oneDay);
    }

    [Fact]
    public async Task Counts_only_flights_of_the_route_that_people_can_still_take()
    {
        var now = Utc("2027-01-15T12:00");
        var day = new DateOnly(2027, 1, 15);
        Flight[] flights =
        [
            CreateFlight("left", departsAt: now, price: 10),
            CreateFlight("sold-out", departsAt: now.AddHours(1), price: 20, seats: 0),
            CreateFlight("too-few-seats", departsAt: now.AddHours(1), price: 30, seats: 2),
            CreateFlight("other-origin", origin: "BGO", departsAt: now.AddHours(1), price: 40),
            CreateFlight("other-destination", destination: "ARN", departsAt: now.AddHours(1), price: 50),
            CreateFlight("exactly-enough", departsAt: now.AddHours(1), price: 60, seats: 3),
            CreateFlight("next-day", departsAt: now.AddDays(1), price: 70, seats: 2),
        ];

        var found = await FindCheapestDaysAsync(flights, "OSL", day, day.AddDays(1), passengers: 3, now: now);

        Assert.Equal([new DayPrice(day, 60, "EUR")], found);
    }

    private async Task<string[]> FindAsync(
        IEnumerable<Flight> flights,
        string origin = "OSL",
        string date = "2027-01-15",
        int passengers = 1,
        FlightSort sort = FlightSort.Price,
        DateTimeOffset? now = null)
    {
        return await RunAsync(flights, (context, airports) =>
        {
            var query = new FlightQuery(
                airports[origin], airports["HEL"], DateOnly.Parse(date, CultureInfo.InvariantCulture), passengers, sort, Page: 1);
            return FlightSearch.Find(context.Flights, query, now ?? LongAgo).Select(flight => flight.Id);
        });
    }

    private async Task<DayPrice[]> FindCheapestDaysAsync(
        IEnumerable<Flight> flights,
        string origin,
        DateOnly startDate,
        DateOnly endDate,
        int passengers = 1,
        DateTimeOffset? now = null)
    {
        var days = await RunAsync(flights, (context, airports) => FlightSearch.FindCheapestDays(
            context.Flights,
            new CheapestDaysQuery(airports[origin], airports["HEL"], startDate, endDate, passengers),
            now ?? LongAgo));
        return [.. days.OrderBy(day => day.Date)];
    }

    private async Task<T[]> RunAsync<T>(
        IEnumerable<Flight> flights, Func<FlightsDbContext, Dictionary<string, Airport>, IQueryable<T>> search)
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        await using var context = database.CreateContext();
        // The transaction is never committed, so every test starts with an empty table.
        await using var transaction = await context.Database.BeginTransactionAsync(cancellationToken);
        context.AddRange(flights);
        await context.SaveChangesAsync(cancellationToken);

        var airports = await context.Airports.ToDictionaryAsync(airport => airport.IataCode, cancellationToken);
        return await search(context, airports).ToArrayAsync(cancellationToken);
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
