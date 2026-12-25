using Flights.Api.Features.Airports;

namespace Flights.Api.Features.Flights;

// The times are local to their airport and carry its offset, so they are still exact.
public record FlightResponse(
    string Id,
    string FlightNumber,
    Airport From,
    Airport To,
    DateTimeOffset DepartsAt,
    DateTimeOffset ArrivesAt,
    decimal Price,
    string Currency,
    int SeatsAvailable)
{
    public static FlightResponse Create(Flight flight, IReadOnlyCollection<Airport> airports)
    {
        var from = airports.Single(airport => airport.IataCode == flight.Origin);
        var to = airports.Single(airport => airport.IataCode == flight.Destination);
        return new FlightResponse(
            flight.Id,
            flight.FlightNumber,
            from,
            to,
            from.ToLocalTime(flight.DepartsAt),
            to.ToLocalTime(flight.ArrivesAt),
            flight.Price,
            flight.Currency,
            flight.SeatsAvailable);
    }
}

public record FlightPage(IReadOnlyList<FlightResponse> Items, int Page, int PageSize, int TotalCount);

public record CheapestDays(IReadOnlyList<DayPrice> Days);

public record DayPrice(DateOnly Date, decimal? Price, string? Currency);
