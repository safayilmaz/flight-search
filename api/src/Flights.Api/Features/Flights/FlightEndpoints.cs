using Flights.Api.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace Flights.Api.Features.Flights;

public static class FlightEndpoints
{
    private const int PageSize = 20;

    public static void MapFlights(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapGet("/api/flights", SearchAsync);
        endpoints.MapGet("/api/flights/cheapest-days", FindCheapestDaysAsync);
        // The pattern stops characters that PostgreSQL does not accept, like %00.
        endpoints.MapGet("/api/flights/{id:regex(^[A-Z0-9-]+$):maxlength(20)}", GetAsync);
    }

    public static async Task<Results<Ok<FlightPage>, ValidationProblem>> SearchAsync(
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

    public static async Task<Results<Ok<CheapestDays>, ValidationProblem>> FindCheapestDaysAsync(
        [AsParameters] CheapestDaysRequest request,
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

        var found = await FlightSearch.FindCheapestDays(database.Flights.AsNoTracking(), query, now)
            .ToListAsync(cancellationToken);
        var days = Enumerable.Range(0, query.EndDate.DayNumber - query.StartDate.DayNumber + 1)
            .Select(query.StartDate.AddDays)
            .Select(date => found.Find(day => day.Date == date) ?? new DayPrice(date, Price: null, Currency: null));

        return TypedResults.Ok(new CheapestDays([.. days]));
    }

    private static async Task<Results<Ok<FlightResponse>, NotFound>> GetAsync(
        string id, FlightsDbContext database, CancellationToken cancellationToken)
    {
        var flight = await database.Flights.AsNoTracking()
            .SingleOrDefaultAsync(flight => flight.Id == id, cancellationToken);
        if (flight is null)
        {
            return TypedResults.NotFound();
        }

        var airports = await database.Airports.AsNoTracking().ToListAsync(cancellationToken);
        return TypedResults.Ok(FlightResponse.Create(flight, airports));
    }
}
