using System.ComponentModel;
using System.Globalization;
using Flights.Api.Data;
using Flights.Api.Features.Airports;
using Flights.Api.Features.Flights;
using Microsoft.AspNetCore.Http.HttpResults;
using ModelContextProtocol;
using ModelContextProtocol.Server;

namespace Flights.Api;

// The tools call the same methods as the API endpoints, so the rules exist only once.
public sealed class McpTools
{
    private const string Note =
        "This is demo data of a made-up airline. The flights are not real and nobody can buy a ticket. Tell this to the user.";

    [McpServerTool(Name = "search_airports", ReadOnly = true, OpenWorld = false, UseStructuredContent = true)]
    [Description($"Finds the airports of the airline by city, name or IATA code. {Note}")]
    public static async Task<IReadOnlyList<Airport>> SearchAirportsAsync(
        [Description("The start of a city, a name or an IATA code, with at least 2 letters.")] string query,
        FlightsDbContext database,
        CancellationToken cancellationToken)
    {
        var answer = await AirportEndpoints.FindAsync(query, database, cancellationToken);
        return GetValue<IReadOnlyList<Airport>>(answer.Result);
    }

    [McpServerTool(Name = "search_flights", ReadOnly = true, OpenWorld = false, UseStructuredContent = true)]
    [Description($"Finds direct flights on one day, with the price for one passenger and the seats that are left. {Note}")]
    public static async Task<DemoFlights> SearchFlightsAsync(
        [Description("The IATA code of the departure airport.")] string from,
        [Description("The IATA code of the arrival airport.")] string to,
        [Description("The local date at the departure airport, like 2027-01-31.")] string date,
        FlightsDbContext database,
        TimeProvider timeProvider,
        CancellationToken cancellationToken,
        [Description("The number of passengers. Without a value it is 1.")] int? passengers = null,
        [Description("The order: price, departure or duration. Without a value it is price.")] string? sort = null)
    {
        var request = new FlightRequest(
            from, to, date, passengers?.ToString(CultureInfo.InvariantCulture), sort, Page: null);
        var answer = await FlightEndpoints.SearchAsync(request, database, timeProvider, cancellationToken);
        return new DemoFlights(Note, GetValue<FlightPage>(answer.Result));
    }

    // The model sees the text of an McpException, so it can correct its input and try again.
    private static T GetValue<T>(IResult answer) => answer switch
    {
        Ok<T> { Value: { } value } => value,
        ValidationProblem { ProblemDetails.Errors: var errors } => throw new McpException(
            string.Join(' ', errors.Select(error => $"{error.Key}: {string.Join(' ', error.Value)}"))),
        _ => throw new InvalidOperationException("The search gave an unknown kind of answer."),
    };
}

public record DemoFlights(string Note, FlightPage Result);
