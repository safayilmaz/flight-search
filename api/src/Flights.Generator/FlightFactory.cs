using System.Buffers.Binary;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using Flights.Api.Features.Flights;

namespace Flights.Generator;

public static class FlightFactory
{
    public static Flight Create(TimetableEntry entry, DateOnly date, DateOnly today, TimeZoneInfo originTimeZone)
    {
        var id = $"{entry.FlightNumber}-{date.ToString("O", CultureInfo.InvariantCulture)}";
        var departsAt = new DateTimeOffset(TimeZoneInfo.ConvertTimeToUtc(date.ToDateTime(entry.Departure), originTimeZone));
        var stage = BookingStage.For(date.DayNumber - today.DayNumber);

        // string.GetHashCode changes with every start of the program. SHA-256 always gives the same bytes for an ID.
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(id));

        return new Flight
        {
            Id = id,
            FlightNumber = entry.FlightNumber,
            Origin = entry.Origin,
            Destination = entry.Destination,
            DepartsAt = departsAt,
            ArrivesAt = departsAt + Duration(entry.DistanceKm),
            Price = Price(entry.DistanceKm, date.DayOfWeek, stage, ToFraction(hash.AsSpan(0, 4))),
            Currency = "EUR",
            SeatsAvailable = SeatsAvailable(entry.DistanceKm, stage, ToFraction(hash.AsSpan(4, 4))),
        };
    }

    // 35 minutes for taxi, climb and landing, then 800 km an hour, rounded to 5 minutes.
    private static TimeSpan Duration(int distanceKm) =>
        TimeSpan.FromMinutes((int)Math.Round((35 + (distanceKm * 60 / 800m)) / 5) * 5);

    private static decimal Price(int distanceKm, DayOfWeek day, BookingStage stage, decimal fraction)
    {
        var basePrice = 40 + (0.065m * distanceKm);
        var flightFactor = 0.92m + (0.16m * fraction);
        return Math.Round(basePrice * DayFactor(day) * stage.PriceFactor * flightFactor);
    }

    private static decimal DayFactor(DayOfWeek day) => day switch
    {
        DayOfWeek.Monday => 1.05m,
        DayOfWeek.Tuesday or DayOfWeek.Wednesday => 0.92m,
        DayOfWeek.Friday => 1.18m,
        DayOfWeek.Saturday => 0.95m,
        DayOfWeek.Sunday => 1.15m,
        _ => 1.00m,
    };

    private static int SeatsAvailable(int distanceKm, BookingStage stage, decimal fraction)
    {
        var capacity = distanceKm > 4000 ? 300 : 180;
        // Between 78% and 102% of the seats find a buyer in the end, so some flights sell out.
        var demand = Math.Min(1, 0.78m + (0.24m * fraction));
        return capacity - (int)Math.Round(capacity * demand * stage.SoldShare);
    }

    private static decimal ToFraction(ReadOnlySpan<byte> bytes) =>
        BinaryPrimitives.ReadUInt32LittleEndian(bytes) / (decimal)uint.MaxValue;
}
