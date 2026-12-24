namespace Flights.Api.Features.Airports;

public class Airport
{
    public required string IataCode { get; init; }

    public required string Name { get; init; }

    public required string City { get; init; }

    public required string Country { get; init; }

    public required string TimeZone { get; init; }

    public DateTimeOffset ToLocalTime(DateTimeOffset time) =>
        TimeZoneInfo.ConvertTime(time, TimeZoneInfo.FindSystemTimeZoneById(TimeZone));
}
