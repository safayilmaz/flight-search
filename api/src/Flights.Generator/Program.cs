using Flights.Api.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace Flights.Generator;

internal static class Program
{
    private static async Task Main()
    {
        var configuration = new ConfigurationBuilder()
            .AddUserSecrets<FlightsDbContext>()
            .AddEnvironmentVariables()
            .Build();
        var connectionString = configuration.GetConnectionString("Flights")
            ?? throw new InvalidOperationException("The connection string 'Flights' is missing. The README explains how to set it.");

        var options = new DbContextOptionsBuilder<FlightsDbContext>();
        FlightsDbContext.Configure(options, connectionString);
        await using var context = new FlightsDbContext(options.Options);

        var result = await FlightUpdate.RunAsync(context, DateOnly.FromDateTime(DateTime.UtcNow), CancellationToken.None);
        Console.WriteLine($"Flights added: {result.Added}, updated: {result.Updated}, deleted: {result.Deleted}.");
    }
}
