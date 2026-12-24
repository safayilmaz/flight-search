using Flights.Api.Features.Flights;
using Flights.Generator;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Flights.Api.Tests;

public sealed class FlightUpdateTests : IAsyncLifetime
{
    private static readonly DateOnly Today = new(2027, 1, 15);

    // Every test needs an empty table, so each one has its own database.
    private readonly TestDatabase _database = new();

    public ValueTask InitializeAsync() => _database.InitializeAsync();

    public ValueTask DisposeAsync() => _database.DisposeAsync();

    [Fact]
    public async Task Fills_today_and_the_next_332_days_and_changes_nothing_the_second_time()
    {
        var firstRun = await RunAsync(Today);
        var secondRun = await RunAsync(Today);

        Assert.Equal(new FlightUpdateResult(Added: 72 * 333, Updated: 0, Deleted: 0), firstRun);
        Assert.Equal(new FlightUpdateResult(Added: 0, Updated: 0, Deleted: 0), secondRun);
        await using var context = _database.CreateContext();
        var ids = await context.Flights.Where(flight => flight.FlightNumber == "ZZ241").Select(flight => flight.Id)
            .ToListAsync(TestContext.Current.CancellationToken);
        Assert.Contains("ZZ241-2027-01-15", ids);
        Assert.Contains("ZZ241-2027-12-13", ids);
    }

    [Fact]
    public async Task Adds_one_day_and_updates_flights_that_get_closer_on_the_next_day()
    {
        await RunAsync(Today);

        var nextDay = await RunAsync(Today.AddDays(1));

        // Each of the 72 daily flights reaches a new booking stage on 5 dates.
        Assert.Equal(new FlightUpdateResult(Added: 72, Updated: 72 * 5, Deleted: 0), nextDay);
    }

    [Fact]
    public async Task Deletes_flights_older_than_30_days_and_flights_that_left_the_timetable()
    {
        var startOfToday = new DateTimeOffset(Today.ToDateTime(TimeOnly.MinValue), TimeSpan.Zero);
        await using (var context = _database.CreateContext())
        {
            context.AddRange(
                CreateFlight("older than 30 days", startOfToday.AddDays(-30).AddMinutes(-1)),
                CreateFlight("30 days old", startOfToday.AddDays(-30)),
                CreateFlight("leaves today", startOfToday.AddHours(1)),
                CreateFlight("not in timetable", startOfToday.AddDays(1)));
            await context.SaveChangesAsync(TestContext.Current.CancellationToken);
        }

        var result = await RunAsync(Today);

        Assert.Equal(2, result.Deleted);
        await using var readContext = _database.CreateContext();
        var left = await readContext.Flights.Where(flight => flight.FlightNumber == "ZZ999").Select(flight => flight.Id)
            .ToListAsync(TestContext.Current.CancellationToken);
        Assert.Equivalent(new[] { "30 days old", "leaves today" }, left, strict: true);
    }

    private async Task<FlightUpdateResult> RunAsync(DateOnly today)
    {
        await using var context = _database.CreateContext();
        return await FlightUpdate.RunAsync(context, today, TestContext.Current.CancellationToken);
    }

    private static Flight CreateFlight(string id, DateTimeOffset departsAt) => new()
    {
        Id = id,
        FlightNumber = "ZZ999",
        Origin = "OSL",
        Destination = "HEL",
        DepartsAt = departsAt,
        ArrivesAt = departsAt.AddMinutes(90),
        Price = 100m,
        Currency = "EUR",
        SeatsAvailable = 10,
    };
}
