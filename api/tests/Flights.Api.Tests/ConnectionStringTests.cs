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
    private const string Secret = "never-show-this";

    public static TheoryData<string> WrongConnectionStrings { get; } =
    [
        // Nothing listens on port 1.
        $"Host=127.0.0.1;Port=1;Username=nobody;Password={Secret}",
        // The Supabase dashboard shows this format. Npgsql repeats all of it in its own error.
        $"postgresql://nobody:{Secret}@127.0.0.1:1/postgres?pgbouncer=true",
        // A semicolon in the password starts a new setting.
        $"Host=127.0.0.1;Port=1;Username=nobody;Password=a;{Secret}=b",
    ];

    [Theory]
    [MemberData(nameof(WrongConnectionStrings))]
    public async Task Is_not_shown_in_errors_or_logs(string connectionString)
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        using var logs = new LogCollector();
        using var api = factory.WithWebHostBuilder(builder => builder
            .UseEnvironment("Production")
            .UseSetting("ConnectionStrings:Flights", connectionString)
            // Only a filter for one provider is stronger than the levels in appsettings.json.
            .ConfigureLogging(logging => logging.AddProvider(logs).AddFilter<LogCollector>(null, LogLevel.Trace)));
        await using var scope = api.Services.CreateAsyncScope();
        // The API can be ready before it has written all lines of its start.
        await logs.HostStarted.WaitAsync(TimeSpan.FromSeconds(30), cancellationToken);

        var error = await Assert.ThrowsAnyAsync<Exception>(async () =>
            await scope.ServiceProvider.GetRequiredService<FlightsDbContext>().Flights
                .AnyAsync(cancellationToken));
        // The MCP server catches errors itself and writes them to its answer.
        using var client = api.CreateClient();
        using var response = await McpTests.PostAsync(
            client, "tools/call", """{ "name": "search_airports", "arguments": { "query": "oslo" } }""");
        var answer = await response.Content.ReadAsStringAsync(cancellationToken);

        Assert.Contains("An error occurred", answer, StringComparison.Ordinal);
        Assert.DoesNotContain("127.0.0.1", answer, StringComparison.Ordinal);
        Assert.NotEmpty(logs.Lines);
        Assert.All([.. logs.Lines, error.ToString(), answer], line =>
            Assert.DoesNotContain(Secret, line, StringComparison.OrdinalIgnoreCase));
    }

    private sealed class LogCollector : ILoggerProvider, ILogger
    {
        private readonly TaskCompletionSource _hostStarted = new(TaskCreationOptions.RunContinuationsAsynchronously);

        public ConcurrentQueue<string> Lines { get; } = [];

        // .NET writes this line at Debug level when the start is complete.
        public Task HostStarted => _hostStarted.Task;

        public ILogger CreateLogger(string categoryName) => this;

        public IDisposable? BeginScope<TState>(TState state)
            where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(
            LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
        {
            var message = formatter(state, exception);
            Lines.Enqueue($"{message} {exception}");
            if (message == "Hosting started")
            {
                _hostStarted.TrySetResult();
            }
        }

        public void Dispose()
        {
        }
    }
}
