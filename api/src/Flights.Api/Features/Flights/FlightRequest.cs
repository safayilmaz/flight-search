using System.Diagnostics.CodeAnalysis;
using System.Globalization;
using Flights.Api.Features.Airports;

namespace Flights.Api.Features.Flights;

// All values are text, so that one answer can list every wrong field.
public record FlightRequest(string? From, string? To, string? Date, string? Passengers, string? Sort, string? Page)
{
    private const int MaxPage = 100;
    private const string DefaultSort = "price";

    private static readonly Dictionary<string, FlightSort> Sorts = new()
    {
        [DefaultSort] = FlightSort.Price,
        ["departure"] = FlightSort.Departure,
        ["duration"] = FlightSort.Duration,
    };

    public bool TryParse(
        IReadOnlyCollection<Airport> airports,
        DateTimeOffset now,
        [NotNullWhen(true)] out FlightQuery? query,
        out Dictionary<string, string[]> errors)
    {
        errors = [];
        query = null;

        var (from, to) = Input.ReadRoute(From, To, airports, errors);

        if (Input.TryReadDate("date", Date, errors, out var date) && from is not null)
        {
            var (firstDay, lastDay) = Input.GetSearchableDays(from, now);
            if (date < firstDay || date > lastDay)
            {
                errors["date"] = [Input.OutsideSearchableDays];
            }
        }

        var passengers = Input.ReadPassengers(Passengers, errors);

        if (!Input.TryReadNumber(Page, MaxPage, out var page))
        {
            errors["page"] = [$"Use a number from 1 to {MaxPage}."];
        }

        if (!Sorts.TryGetValue(Sort ?? DefaultSort, out var sort))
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
}

public record CheapestDaysRequest(string? From, string? To, string? StartDate, string? EndDate, string? Passengers)
{
    // Enough for a whole month
    private const int MaxDays = 31;

    public bool TryParse(
        IReadOnlyCollection<Airport> airports,
        DateTimeOffset now,
        [NotNullWhen(true)] out CheapestDaysQuery? query,
        out Dictionary<string, string[]> errors)
    {
        errors = [];
        query = null;

        var (from, to) = Input.ReadRoute(From, To, airports, errors);
        var hasStart = Input.TryReadDate("startDate", StartDate, errors, out var startDate);
        var hasEnd = Input.TryReadDate("endDate", EndDate, errors, out var endDate);
        if (hasStart && hasEnd)
        {
            if (endDate < startDate)
            {
                errors["endDate"] = ["Choose the start date or a later day."];
            }
            else if (endDate.DayNumber - startDate.DayNumber >= MaxDays)
            {
                errors["endDate"] = [$"Choose at most {MaxDays} days."];
            }
            else if (from is not null)
            {
                // "In January" is still a normal question on 11 January
                var (firstDay, lastDay) = Input.GetSearchableDays(from, now);
                startDate = startDate < firstDay ? firstDay : startDate;
                endDate = endDate > lastDay ? lastDay : endDate;
                if (endDate < startDate)
                {
                    errors["startDate"] = [Input.OutsideSearchableDays];
                }
            }
        }

        var passengers = Input.ReadPassengers(Passengers, errors);

        if (errors.Count > 0 || from is null || to is null)
        {
            return false;
        }

        query = new CheapestDaysQuery(from, to, startDate, endDate, passengers);
        return true;
    }
}

file static class Input
{
    // The flight generator fills two days more than this.
    private const int MaxDaysAhead = 330;
    private const int MaxPassengers = 9;

    public static readonly string OutsideSearchableDays = $"Choose a date in the next {MaxDaysAhead} days.";

    public static (Airport? From, Airport? To) ReadRoute(
        string? fromCode, string? toCode, IReadOnlyCollection<Airport> airports, Dictionary<string, string[]> errors)
    {
        var from = FindAirport(fromCode, airports);
        if (from is null)
        {
            errors["from"] = ["Choose an airport from the list."];
        }

        var to = FindAirport(toCode, airports);
        if (to is null)
        {
            errors["to"] = ["Choose an airport from the list."];
        }
        else if (to == from)
        {
            errors["to"] = ["Choose a different airport."];
        }

        return (from, to);
    }

    public static bool TryReadDate(string name, string? text, Dictionary<string, string[]> errors, out DateOnly date)
    {
        if (DateOnly.TryParseExact(text, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out date))
        {
            return true;
        }

        errors[name] = ["Use a date in the format 2027-01-31."];
        return false;
    }

    public static (DateOnly First, DateOnly Last) GetSearchableDays(Airport from, DateTimeOffset now)
    {
        var today = DateOnly.FromDateTime(from.ToLocalTime(now).DateTime);
        return (today, today.AddDays(MaxDaysAhead));
    }

    public static int ReadPassengers(string? text, Dictionary<string, string[]> errors)
    {
        if (!TryReadNumber(text, MaxPassengers, out var passengers))
        {
            errors["passengers"] = [$"Use a number from 1 to {MaxPassengers}."];
        }

        return passengers;
    }

    public static bool TryReadNumber(string? text, int max, out int number)
    {
        if (text is null)
        {
            number = 1;
            return true;
        }

        return int.TryParse(text, NumberStyles.None, CultureInfo.InvariantCulture, out number) && number >= 1 && number <= max;
    }

    private static Airport? FindAirport(string? code, IReadOnlyCollection<Airport> airports)
    {
        var iataCode = code?.ToUpperInvariant();
        return airports.FirstOrDefault(airport => airport.IataCode == iataCode);
    }
}
