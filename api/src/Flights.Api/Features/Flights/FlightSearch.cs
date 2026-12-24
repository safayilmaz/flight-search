namespace Flights.Api.Features.Flights;

public static class FlightSearch
{
    // Builds the query, but does not run it. The database does the filtering and the sorting.
    public static IQueryable<Flight> Find(IQueryable<Flight> flights, FlightQuery query, DateTimeOffset now)
    {
        // The day is local to the departure airport. It has 23 or 25 hours when the clocks change.
        var originTimeZone = TimeZoneInfo.FindSystemTimeZoneById(query.From.TimeZone);
        var dayStart = GetStartOfDay(query.Date, originTimeZone);
        var dayEnd = GetStartOfDay(query.Date.AddDays(1), originTimeZone);

        var bySeats = flights
            .Where(flight => flight.Origin == query.From.IataCode && flight.Destination == query.To.IataCode)
            .Where(flight => flight.DepartsAt >= dayStart && flight.DepartsAt < dayEnd && flight.DepartsAt > now)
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

    private static DateTimeOffset GetStartOfDay(DateOnly date, TimeZoneInfo timeZone) =>
        new(TimeZoneInfo.ConvertTimeToUtc(date.ToDateTime(TimeOnly.MinValue), timeZone));
}
