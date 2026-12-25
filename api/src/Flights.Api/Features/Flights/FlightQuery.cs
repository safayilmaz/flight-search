using Flights.Api.Features.Airports;

namespace Flights.Api.Features.Flights;

public record FlightQuery(Airport From, Airport To, DateOnly Date, int Passengers, FlightSort Sort, int Page);

public record CheapestDaysQuery(Airport From, Airport To, DateOnly StartDate, DateOnly EndDate, int Passengers);

public enum FlightSort
{
    Price,
    Departure,
    Duration,
}
