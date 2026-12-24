using System.Net;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Npgsql;
using Xunit;

namespace Flights.Api.Tests;

// When another test deletes its database, EF Core closes all free connections, also the one that this test needs.
[CollectionDefinition(DisableParallelization = true)]
public class RunsAlone;

[Collection(typeof(RunsAlone))]
public class ClosedConnectionTests(WebApplicationFactory<Program> factory, TestDatabase database)
    : IClassFixture<WebApplicationFactory<Program>>, IClassFixture<TestDatabase>
{
    [Fact]
    public async Task Still_answers_after_the_database_closed_the_connection()
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        using var api = factory.WithWebHostBuilder(builder => builder
            .UseEnvironment("Production")
            .UseSetting("ConnectionStrings:Flights", database.ConnectionString));
        using var client = api.CreateClient();
        using var first = await client.GetAsync("/api/airports?query=oslo", cancellationToken);
        await CloseConnectionsAsync(cancellationToken);

        using var second = await client.GetAsync("/api/airports?query=oslo", cancellationToken);

        Assert.Equal((HttpStatusCode.OK, HttpStatusCode.OK), (first.StatusCode, second.StatusCode));
    }

    private async Task CloseConnectionsAsync(CancellationToken cancellationToken)
    {
        // Without pooling this is a new connection and not the one that the API used.
        await using var connection = new NpgsqlConnection($"{database.ConnectionString};Pooling=false");
        await connection.OpenAsync(cancellationToken);
        await using var command = new NpgsqlCommand(
            "SELECT count(pg_terminate_backend(pid)) FROM pg_stat_activity WHERE datname = current_database() AND pid <> pg_backend_pid()",
            connection);
        Assert.NotEqual(0L, await command.ExecuteScalarAsync(cancellationToken));
    }
}
