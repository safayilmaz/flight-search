using Flights.Api.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Flights.Api.Features.Flights;

public static class FlightEndpoints
{
    private const int PageSize = 20;

    public static void MapFlights(this IEndpointRouteBuilder endpoints) =>
        endpoints.MapGet("/api/flights", SearchAsync);

    private static async Task<Results<Ok<FlightPage>, ValidationProblem>> SearchAsync(
        [AsParameters] FlightRequest request,
        FlightsDbContext database,
        TimeProvider timeProvider,
        CancellationToken cancellationToken)
    {
        var now = timeProvider.GetUtcNow();
        var airports = await database.Airports.AsNoTracking().ToListAsync(cancellationToken);
        if (!request.TryParse(airports, now, out var query, out var errors))
        {
            return TypedResults.ValidationProblem(errors);
        }

        var found = FlightSearch.Find(database.Flights.AsNoTracking(), query, now);
        var totalCount = await found.CountAsync(cancellationToken);
        var flights = await found
            .Skip((query.Page - 1) * PageSize)
            .Take(PageSize)
            .ToListAsync(cancellationToken);

        return TypedResults.Ok(new FlightPage(
            [.. flights.Select(flight => FlightResponse.Create(flight, airports))], query.Page, PageSize, totalCount));
    }
}
