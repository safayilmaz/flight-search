using Flights.Api.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Flights.Api.Features.Airports;

public static class AirportEndpoints
{
    public static void MapAirports(this IEndpointRouteBuilder endpoints) =>
        endpoints.MapGet("/api/airports", FindAsync);

    private static async Task<Results<Ok<IReadOnlyList<Airport>>, ValidationProblem>> FindAsync(
        string? query, FlightsDbContext database, CancellationToken cancellationToken)
    {
        query ??= "";
        if (query != "" && !AirportSearch.IsValid(query))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]>
            {
                ["query"] = [$"Use at least {AirportSearch.MinLetters} letters or digits and at most {AirportSearch.MaxLength} characters."],
            });
        }

        // The table is small, and in C# the search does not depend on the language settings of the database.
        var airports = await database.Airports.AsNoTracking().ToListAsync(cancellationToken);
        return TypedResults.Ok(AirportSearch.Find(airports, query));
    }
}
