using System.Diagnostics.CodeAnalysis;
using System.Globalization;
using Flights.Api.Features.Airports;

namespace Flights.Api.Features.Flights;

// All values are text, so that one answer can list every wrong field.
public record FlightRequest(string? From, string? To, string? Date, string? Passengers, string? Sort, string? Page)
{
    // The flight generator fills two days more than this.
    private const int MaxDaysAhead = 330;
    private const int MaxPassengers = 9;
    private const int MaxPage = 100;

    public bool TryParse(
        IReadOnlyCollection<Airport> airports,
        DateTimeOffset now,
        [NotNullWhen(true)] out FlightQuery? query,
        out Dictionary<string, string[]> errors)
    {
        errors = [];
        query = null;

        var from = FindAirport(From, airports);
        if (from is null)
        {
            errors["from"] = ["Use the code of an airport from the airport search, like OSL."];
        }

        var to = FindAirport(To, airports);
        if (to is null)
        {
            errors["to"] = ["Use the code of an airport from the airport search, like HEL."];
        }
        else if (to == from)
        {
            errors["to"] = ["Use a different airport than the departure airport."];
        }

        if (!DateOnly.TryParseExact(Date, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var date))
        {
            errors["date"] = ["Use a date in the format 2027-01-31."];
        }
        else if (from is not null && !IsInRange(date, from, now))
        {
            errors["date"] = [$"Use a date from today to {MaxDaysAhead} days ahead. Today is the date at the departure airport."];
        }

        if (!TryParseNumber(Passengers, MaxPassengers, out var passengers))
        {
            errors["passengers"] = [$"Use a number from 1 to {MaxPassengers}."];
        }

        if (!TryParseNumber(Page, MaxPage, out var page))
        {
            errors["page"] = [$"Use a number from 1 to {MaxPage}."];
        }

        if (!TryParseSort(Sort, out var sort))
        {
            errors["sort"] = ["Use price, departure or duration."];
        }

        if (errors.Count > 0 || from is null || to is null)
        {
            return false;
        }

        query = new FlightQuery(from, to, date, passengers, sort, page);
        return true;
    }

    private static Airport? FindAirport(string? code, IReadOnlyCollection<Airport> airports)
    {
        var iataCode = code?.ToUpperInvariant();
        return airports.FirstOrDefault(airport => airport.IataCode == iataCode);
    }

    private static bool IsInRange(DateOnly date, Airport from, DateTimeOffset now)
    {
        var today = DateOnly.FromDateTime(from.ToLocalTime(now).DateTime);
        return date >= today && date <= today.AddDays(MaxDaysAhead);
    }

    private static bool TryParseNumber(string? text, int max, out int number)
    {
        if (text is null)
        {
            number = 1;
            return true;
        }

        return int.TryParse(text, NumberStyles.None, CultureInfo.InvariantCulture, out number) && number >= 1 && number <= max;
    }

    private static bool TryParseSort(string? text, out FlightSort sort)
    {
        (var isKnown, sort) = text switch
        {
            null or "price" => (true, FlightSort.Price),
            "departure" => (true, FlightSort.Departure),
            "duration" => (true, FlightSort.Duration),
            _ => (false, default),
        };
        return isKnown;
    }
}
