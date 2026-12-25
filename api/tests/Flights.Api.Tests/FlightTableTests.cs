using Flights.Api.Features.Flights;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Xunit;

namespace Flights.Api.Tests;

public class FlightTableTests(TestDatabase database) : IClassFixture<TestDatabase>
{
    private static readonly DateTimeOffset Departure = new(2027, 1, 15, 8, 0, 0, TimeSpan.Zero);

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public Task Rejects_a_price_that_is_not_positive(int price) =>
        AssertRejected("ck_flights_price", CreateFlight(price: price));

    [Fact]
    public Task Rejects_the_same_origin_and_destination() =>
        AssertRejected("ck_flights_route", CreateFlight(origin: "OSL", destination: "OSL"));

    [Fact]
    public Task Rejects_an_arrival_that_is_not_after_the_departure() =>
        AssertRejected("ck_flights_times", CreateFlight(departsAt: Departure, arrivesAt: Departure));

    [Fact]
    public Task Rejects_a_negative_number_of_seats() =>
        AssertRejected("ck_flights_seats_available", CreateFlight(seatsAvailable: -1));

    [Fact]
    public Task Rejects_a_lower_case_currency() =>
        AssertRejected("ck_flights_currency", CreateFlight(currency: "eur"));

    [Fact]
    public Task Rejects_a_flight_number_without_letters() =>
        AssertRejected("ck_flights_flight_number", CreateFlight(flightNumber: "1234"));

    [Fact]
    public Task Rejects_an_unknown_origin() =>
        AssertRejected("fk_flights_origin", CreateFlight(origin: "XXX"));

    [Fact]
    public Task Rejects_an_unknown_destination() =>
        AssertRejected("fk_flights_destination", CreateFlight(destination: "XXX"));

    private async Task AssertRejected(string constraint, Flight flight)
    {
        await using var context = database.CreateContext();
        context.Add(flight);

        var exception = await Assert.ThrowsAsync<DbUpdateException>(
            () => context.SaveChangesAsync(TestContext.Current.CancellationToken));

        var databaseError = Assert.IsType<PostgresException>(exception.InnerException);
        Assert.Equal(constraint, databaseError.ConstraintName);
    }

    private static Flight CreateFlight(
        string flightNumber = "ZZ101",
        string origin = "OSL",
        string destination = "HEL",
        DateTimeOffset? departsAt = null,
        DateTimeOffset? arrivesAt = null,
        decimal price = 100m,
        string currency = "EUR",
        int seatsAvailable = 10) =>
        new()
        {
            // Tests share a database, and a repeated ID would hide the rule that a test checks.
            Id = Guid.NewGuid().ToString("N")[..20],
            FlightNumber = flightNumber,
            Origin = origin,
            Destination = destination,
            DepartsAt = departsAt ?? Departure,
            ArrivesAt = arrivesAt ?? Departure.AddMinutes(85),
            Price = price,
            Currency = currency,
            SeatsAvailable = seatsAvailable,
        };
}
