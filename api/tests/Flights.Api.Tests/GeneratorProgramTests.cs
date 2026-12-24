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
        var (exitCode, _) = await RunProgramAsync(_database.ConnectionString);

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

        var (exitCode, _) = await RunProgramAsync(_database.ConnectionString);

        Assert.NotEqual(0, exitCode);
        Assert.Equal(0, await CountFlightsAsync());
    }

    [Theory]
    [MemberData(nameof(WrongConnectionStrings.All), MemberType = typeof(WrongConnectionStrings))]
    public async Task Does_not_show_a_wrong_connection_string(string connectionString)
    {
        var (exitCode, output) = await RunProgramAsync(connectionString);

        Assert.NotEqual(0, exitCode);
        Assert.NotEmpty(output);
        Assert.DoesNotContain(WrongConnectionStrings.Secret, output, StringComparison.OrdinalIgnoreCase);
    }

    private async Task<int> CountFlightsAsync()
    {
        await using var context = _database.CreateContext();
        return await context.Flights.CountAsync(TestContext.Current.CancellationToken);
    }

    private static async Task<(int ExitCode, string Output)> RunProgramAsync(string connectionString)
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        var program = typeof(Timetable).Assembly.Location;
        var startInfo = new ProcessStartInfo("dotnet", [program])
        {
            RedirectStandardOutput = true,
            RedirectStandardError = true,
        };
        startInfo.Environment["ConnectionStrings__Flights"] = connectionString;

        using var process = Process.Start(startInfo) ?? throw new InvalidOperationException("The generator did not start.");
        // Both are read at the same time. A full pipe would block the program.
        var output = await Task.WhenAll(
            process.StandardOutput.ReadToEndAsync(cancellationToken),
            process.StandardError.ReadToEndAsync(cancellationToken));
        await process.WaitForExitAsync(cancellationToken);
        return (process.ExitCode, string.Concat(output));
    }
}
