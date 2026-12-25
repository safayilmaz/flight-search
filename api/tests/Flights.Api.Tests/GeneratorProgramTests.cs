using System.Diagnostics;
using Flights.Generator;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Flights.Api.Tests;

public sealed class GeneratorProgramTests : IAsyncLifetime
{
    private readonly TestDatabase _database = new();

    public ValueTask InitializeAsync() => _database.InitializeAsync();

    public ValueTask DisposeAsync() => _database.DisposeAsync();

    [Fact]
    public async Task Fills_the_database_and_ends_without_an_error()
    {
        var exitCode = await RunProgramAsync(_database.ConnectionString);

        Assert.Equal(0, exitCode);
        Assert.Equal(72 * 333, await CountFlightsAsync());
    }

    [Fact]
    public async Task Saves_nothing_and_ends_with_an_error_when_one_flight_is_rejected()
    {
        await using (var context = _database.CreateContext())
        {
            await context.Database.ExecuteSqlAsync(
                $"ALTER TABLE flight_search.flights ADD CONSTRAINT ck_test CHECK (flight_number <> 'ZZ662')",
                TestContext.Current.CancellationToken);
        }

        var exitCode = await RunProgramAsync(_database.ConnectionString);

        Assert.NotEqual(0, exitCode);
        Assert.Equal(0, await CountFlightsAsync());
    }

    private async Task<int> CountFlightsAsync()
    {
        await using var context = _database.CreateContext();
        return await context.Flights.CountAsync(TestContext.Current.CancellationToken);
    }

    private static async Task<int> RunProgramAsync(string connectionString)
    {
        var startInfo = new ProcessStartInfo("dotnet", [typeof(Timetable).Assembly.Location]);
        startInfo.Environment["ConnectionStrings__Flights"] = connectionString;

        using var process = Process.Start(startInfo) ?? throw new InvalidOperationException("The generator did not start.");
        await process.WaitForExitAsync(TestContext.Current.CancellationToken);
        return process.ExitCode;
    }
}
