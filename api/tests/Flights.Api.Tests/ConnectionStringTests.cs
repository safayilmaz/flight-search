using System.Collections.Concurrent;
using Flights.Api.Data;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Xunit;

namespace Flights.Api.Tests;

public sealed class ConnectionStringTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    [Theory]
    [MemberData(nameof(WrongConnectionStrings.All), MemberType = typeof(WrongConnectionStrings))]
    public async Task Is_not_shown_in_errors_or_logs(string connectionString)
    {
        using var logs = new LogCollector();
        using var api = factory.WithWebHostBuilder(builder => builder
            .UseEnvironment("Production")
            .UseSetting("ConnectionStrings:Flights", connectionString)
            .ConfigureLogging(logging => logging.SetMinimumLevel(LogLevel.Trace).AddProvider(logs)));
        await using var scope = api.Services.CreateAsyncScope();

        var error = await Assert.ThrowsAnyAsync<Exception>(async () =>
            await scope.ServiceProvider.GetRequiredService<FlightsDbContext>().Flights
                .AnyAsync(TestContext.Current.CancellationToken));

        Assert.NotEmpty(logs.Lines);
        Assert.All(logs.Lines.Append(error.ToString()), line =>
            Assert.DoesNotContain(WrongConnectionStrings.Secret, line, StringComparison.OrdinalIgnoreCase));
    }

    private sealed class LogCollector : ILoggerProvider, ILogger
    {
        public ConcurrentQueue<string> Lines { get; } = [];

        public ILogger CreateLogger(string categoryName) => this;

        public IDisposable? BeginScope<TState>(TState state)
            where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(
            LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter) =>
            Lines.Enqueue($"{formatter(state, exception)} {exception}");

        public void Dispose()
        {
        }
    }
}
