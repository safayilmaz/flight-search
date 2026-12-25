using System.Globalization;

namespace Flights.Generator;

public record TimetableEntry(string FlightNumber, string Origin, string Destination, int DistanceKm, TimeOnly Departure);

public static class Timetable
{
    // A code that no real airline uses.
    private const string AirlineCode = "ZZ";

    // Times are local at the airport of departure.
    public static IReadOnlyList<TimetableEntry> Flights { get; } =
    [
        .. Route(101, "OSL", "BGO", 320, "07:00 10:30 15:00 19:30", "08:40 12:10 16:40 21:10"),
        .. Route(121, "OSL", "TRD", 360, "07:15 11:00 15:30 20:00", "08:55 12:40 17:10 21:40"),
        .. Route(141, "OSL", "TOS", 1120, "07:30 12:45 18:00", "10:15 15:30 20:45"),
        .. Route(201, "OSL", "ARN", 380, "07:10 13:00 18:20", "08:55 14:45 20:05"),
        .. Route(221, "OSL", "CPH", 520, "06:50 12:20 17:40", "08:45 14:15 19:35"),
        .. Route(241, "OSL", "HEL", 760, "08:00 16:30", "11:15 19:45"),
        .. Route(261, "OSL", "KEF", 1780, "14:00", "16:45"),
        .. Route(301, "OSL", "LHR", 1210, "07:45 16:00", "09:45 18:00"),
        .. Route(321, "OSL", "AMS", 960, "09:00 17:15", "11:30 19:45"),
        .. Route(341, "OSL", "FCO", 2050, "10:00", "14:00"),
        .. Route(361, "OSL", "LIS", 2770, "12:30", "16:30"),
        .. Route(381, "OSL", "ATH", 2640, "18:30", "00:30"),
        .. Route(401, "OSL", "IST", 2430, "20:45", "06:30"),
        .. Route(501, "OSL", "JFK", 5920, "13:00", "18:30"),
        .. Route(601, "ARN", "HEL", 400, "09:00 17:00", "12:00 20:00"),
        .. Route(621, "ARN", "CPH", 550, "08:00 16:00", "10:00 18:00"),
        .. Route(641, "CPH", "LHR", 980, "08:30 17:00", "10:15 18:45"),
        .. Route(661, "HEL", "LHR", 1850, "07:50", "09:45"),
        .. Route(701, "HEL", "RVN", 700, "08:10 17:30", "10:20 19:40"),
        .. Route(721, "HEL", "OUL", 510, "07:30 16:40", "09:25 18:35"),
        .. Route(741, "HEL", "KUO", 330, "09:10 18:10", "10:50 19:50"),
        .. Route(761, "OSL", "RVN", 1020, "09:20 15:40", "12:55 19:10"),
        .. Route(781, "ARN", "TMP", 370, "07:40 16:20", "10:20 19:00"),
        .. Route(801, "ARN", "TKU", 260, "08:40 17:30", "11:10 20:00"),
    ];

    // Outbound flights have odd numbers and return flights even numbers.
    private static IEnumerable<TimetableEntry> Route(
        int firstNumber, string home, string away, int distanceKm, string outbound, string inbound) =>
        OneWay(firstNumber, home, away, distanceKm, outbound)
            .Concat(OneWay(firstNumber + 1, away, home, distanceKm, inbound));

    private static IEnumerable<TimetableEntry> OneWay(
        int firstNumber, string origin, string destination, int distanceKm, string departures) =>
        departures.Split(' ').Select((departure, index) => new TimetableEntry(
            $"{AirlineCode}{firstNumber + (2 * index)}",
            origin,
            destination,
            distanceKm,
            TimeOnly.ParseExact(departure, "HH:mm", CultureInfo.InvariantCulture)));
}
