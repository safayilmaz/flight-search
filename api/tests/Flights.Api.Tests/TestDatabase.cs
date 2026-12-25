using Flights.Api.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Npgsql;
using Xunit;

namespace Flights.Api.Tests;

public sealed class TestDatabase : IAsyncLifetime
{
    public string ConnectionString { get; } = CreateConnectionString();

    public FlightsDbContext CreateContext()
    {
        var options = new DbContextOptionsBuilder<FlightsDbContext>();
        FlightsDbContext.Configure(options, ConnectionString);
        return new FlightsDbContext(options.Options);
    }

    public async ValueTask InitializeAsync()
    {
        try
        {
            await using var context = CreateContext();
            await context.Database.MigrateAsync(TestContext.Current.CancellationToken);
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
        for (var attempt = 1; ; attempt++)
        {
            try
            {
                await using var context = CreateContext();
                // No cancellation token, so a cancelled test run still deletes its database.
                await context.Database.EnsureDeletedAsync(CancellationToken.None);
                return;
            }
            // Autovacuum can be busy in the database, and only a superuser may stop it. It leaves after a moment.
            catch (PostgresException exception)
                when (exception.SqlState == PostgresErrorCodes.InsufficientPrivilege && attempt < 10)
            {
                await Task.Delay(200, CancellationToken.None);
            }
        }
    }

    private static string CreateConnectionString()
    {
        var configuration = new ConfigurationBuilder()
            .AddUserSecrets<FlightsDbContext>()
            // The API does not read variables with this prefix, so CI can also test it without a connection string.
            .AddEnvironmentVariables("TEST_")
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
