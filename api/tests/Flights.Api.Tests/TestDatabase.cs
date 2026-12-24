using Flights.Api.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Npgsql;
using Xunit;

namespace Flights.Api.Tests;

public sealed class TestDatabase : IAsyncLifetime
{
    private readonly string _connectionString = CreateConnectionString();

    public FlightsDbContext CreateContext() =>
        new(new DbContextOptionsBuilder<FlightsDbContext>().UseNpgsql(_connectionString).Options);

    public async ValueTask InitializeAsync()
    {
        try
        {
            await using var context = CreateContext();
            await context.Database.EnsureCreatedAsync(TestContext.Current.CancellationToken);
        }
        catch
        {
            // xUnit does not dispose a fixture that failed to start.
            await DisposeAsync();
            throw;
        }
    }

    public async ValueTask DisposeAsync()
    {
        await using var context = CreateContext();
        // No cancellation token, so a cancelled test run still deletes its database.
        await context.Database.EnsureDeletedAsync(CancellationToken.None);
    }

    private static string CreateConnectionString()
    {
        var configuration = new ConfigurationBuilder()
            .AddUserSecrets<FlightsDbContext>()
            .AddEnvironmentVariables()
            .Build();
        var connectionString = configuration.GetConnectionString("Flights")
            ?? throw new InvalidOperationException("The connection string 'Flights' is missing. The README explains how to set it.");

        // The tests delete their database, so they must never use the name from the configuration.
        return new NpgsqlConnectionStringBuilder(connectionString)
        {
            Database = $"flights_test_{Guid.NewGuid():N}",
        }.ConnectionString;
    }
}
