using Flights.Api.Features.Airports;

namespace Flights.Api.Features.Flights;

public static class FlightSearch
{
    // Builds the query, but does not run it. The database does the filtering and the sorting.
    public static IQueryable<Flight> Find(IQueryable<Flight> flights, FlightQuery query, DateTimeOffset now)
    {
        var bySeats = FindOnRoute(flights, query.From, query.To, query.Date, query.Date, now)
            // Enough seats for everyone, then too few seats, then sold out.
            .OrderBy(flight => flight.SeatsAvailable >= query.Passengers ? 0 : flight.SeatsAvailable > 0 ? 1 : 2);

        var byChosenSort = query.Sort switch
        {
            FlightSort.Price => bySeats.ThenBy(flight => flight.Price),
            FlightSort.Departure => bySeats.ThenBy(flight => flight.DepartsAt),
            FlightSort.Duration => bySeats.ThenBy(flight => flight.ArrivesAt - flight.DepartsAt),
            _ => throw new ArgumentOutOfRangeException(nameof(query)),
        };

        // The ID comes last, so that flights with equal values keep their order from page to page.
        return byChosenSort.ThenBy(flight => flight.DepartsAt).ThenBy(flight => flight.Id);
    }

    public static IQueryable<DayPrice> FindCheapestDays(
        IQueryable<Flight> flights, CheapestDaysQuery query, DateTimeOffset now)
    {
        return FindOnRoute(flights, query.From, query.To, query.StartDate, query.EndDate, now)
            .Where(flight => flight.SeatsAvailable >= query.Passengers)
            .GroupBy(flight => new
            {
                Date = DateOnly.FromDateTime(
                    TimeZoneInfo.ConvertTimeBySystemTimeZoneId(flight.DepartsAt.UtcDateTime, query.From.TimeZone)),
                flight.Currency,
            })
            .Select(day => new DayPrice(day.Key.Date, day.Min(flight => flight.Price), day.Key.Currency));
    }

    // No time zone conversion in the filter, so PostgreSQL can use the index
    private static IQueryable<Flight> FindOnRoute(
        IQueryable<Flight> flights, Airport from, Airport to, DateOnly firstDay, DateOnly lastDay, DateTimeOffset now)
    {
        // Not 24 hours per day: it has 23 or 25 when the clocks change
        var originTimeZone = TimeZoneInfo.FindSystemTimeZoneById(from.TimeZone);
        var start = GetStartOfDay(firstDay, originTimeZone);
        var end = GetStartOfDay(lastDay.AddDays(1), originTimeZone);

        return flights
            .Where(flight => flight.Origin == from.IataCode && flight.Destination == to.IataCode)
            .Where(flight => flight.DepartsAt >= start && flight.DepartsAt < end && flight.DepartsAt > now);
    }

    private static DateTimeOffset GetStartOfDay(DateOnly date, TimeZoneInfo timeZone) =>
        new(TimeZoneInfo.ConvertTimeToUtc(date.ToDateTime(TimeOnly.MinValue), timeZone));
}
