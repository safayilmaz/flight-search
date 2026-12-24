using Flights.Api.Data;
using Flights.Api.Features.Flights;
using Microsoft.EntityFrameworkCore;

namespace Flights.Generator;

public record FlightUpdateResult(int Added, int Updated, int Deleted);

public static class FlightUpdate
{
    // The search allows 330 days. Two more days keep the last ones filled when a daily run is late.
    private const int DaysAhead = 332;
    private const int DaysKept = 30;

    public static async Task<FlightUpdateResult> RunAsync(
        FlightsDbContext context, DateOnly today, CancellationToken cancellationToken)
    {
        var timeZones = await context.Airports.ToDictionaryAsync(
            airport => airport.IataCode,
            airport => TimeZoneInfo.FindSystemTimeZoneById(airport.TimeZone),
            cancellationToken);
        var stored = await context.Flights.ToDictionaryAsync(flight => flight.Id, cancellationToken);
        var planned = CreateFlights(today, timeZones).ToDictionary(flight => flight.Id);

        foreach (var flight in planned.Values)
        {
            if (stored.TryGetValue(flight.Id, out var existing))
            {
                context.Entry(existing).CurrentValues.SetValues(flight);
            }
            else
            {
                context.Add(flight);
            }
        }

        context.RemoveRange(stored.Values.Where(flight => !planned.ContainsKey(flight.Id) && IsOutdated(flight, today)));

        var changes = context.ChangeTracker.Entries<Flight>().CountBy(entry => entry.State).ToDictionary();

        // SaveChanges uses one transaction, so a run that fails saves nothing.
        await context.SaveChangesAsync(cancellationToken);

        return new FlightUpdateResult(
            changes.GetValueOrDefault(EntityState.Added),
            changes.GetValueOrDefault(EntityState.Modified),
            changes.GetValueOrDefault(EntityState.Deleted));
    }

    private static IEnumerable<Flight> CreateFlights(DateOnly today, Dictionary<string, TimeZoneInfo> timeZones) =>
        from entry in Timetable.Flights
        from day in Enumerable.Range(0, DaysAhead + 1)
        select FlightFactory.Create(entry, today.AddDays(day), today, timeZones[entry.Origin]);

    private static bool IsOutdated(Flight flight, DateOnly today)
    {
        var startOfToday = new DateTimeOffset(today.ToDateTime(TimeOnly.MinValue), TimeSpan.Zero);
        var isOld = flight.DepartsAt < startOfToday.AddDays(-DaysKept);

        // From tomorrow on, a flight that is not planned was removed from the timetable. Today is left alone,
        // because yesterday's late flights from New York can leave today in UTC.
        var isRemovedFromTimetable = flight.DepartsAt >= startOfToday.AddDays(1);

        return isOld || isRemovedFromTimetable;
    }
}
