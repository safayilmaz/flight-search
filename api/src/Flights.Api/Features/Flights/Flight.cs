namespace Flights.Api.Features.Flights;

public class Flight
{
    public required string Id { get; init; }

    public required string FlightNumber { get; init; }

    public required string Origin { get; init; }

    public required string Destination { get; init; }

    public required DateTimeOffset DepartsAt { get; init; }

    public required DateTimeOffset ArrivesAt { get; init; }

    public required decimal Price { get; init; }

    public required string Currency { get; init; }

    public required int SeatsAvailable { get; init; }
}
