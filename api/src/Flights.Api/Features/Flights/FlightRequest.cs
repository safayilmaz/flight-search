using System.Diagnostics.CodeAnalysis;
using System.Globalization;
using Flights.Api.Features.Airports;
using Microsoft.OpenApi;

namespace Flights.Api.Features.Flights;

// All values are text, so that one answer can list every wrong field.
public record FlightRequest(string? From, string? To, string? Date, string? Passengers, string? Sort, string? Page)
{
    // The flight generator fills two days more than this.
    private const int MaxDaysAhead = 330;
    private const int MaxPassengers = 9;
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

    public static void Describe(OpenApiOperation operation)
    {
        operation.DescribeParameter("from", "IATA code of the departure airport, like OSL.", AirportCode(), isRequired: true);
        operation.DescribeParameter("to", "IATA code of the arrival airport, like HEL.", AirportCode(), isRequired: true);
        operation.DescribeParameter(
            "date",
            $"Local date at the departure airport, from today to {MaxDaysAhead} days ahead.",
            new OpenApiSchema { Type = JsonSchemaType.String, Format = "date" },
            isRequired: true);
        operation.DescribeParameter(
            "passengers", "Flights with enough seats for all passengers come first.", NumberUpTo(MaxPassengers));
        operation.DescribeParameter(
            "sort",
            "The order of flights with the same availability.",
            new OpenApiSchema
            {
                Type = JsonSchemaType.String,
                Enum = [.. Sorts.Keys],
                Default = DefaultSort,
            });
        operation.DescribeParameter("page", "The first page is 1.", NumberUpTo(MaxPage));
    }

    private static OpenApiSchema AirportCode() => new() { Type = JsonSchemaType.String, Pattern = "^[A-Za-z]{3}$" };

    private static OpenApiSchema NumberUpTo(int max) => new()
    {
        Type = JsonSchemaType.Integer,
        Minimum = "1",
        Maximum = max.ToString(CultureInfo.InvariantCulture),
        Default = 1,
    };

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
}
