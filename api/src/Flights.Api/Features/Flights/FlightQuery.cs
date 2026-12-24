using Flights.Api.Features.Airports;

namespace Flights.Api.Features.Flights;

public record FlightQuery(Airport From, Airport To, DateOnly Date, int Passengers, FlightSort Sort, int Page);

public enum FlightSort
{
    Price,
    Departure,
    Duration,
}
