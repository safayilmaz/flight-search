using Microsoft.EntityFrameworkCore;
using Npgsql;
using Xunit;

namespace Flights.Api.Tests;

public class TestDatabaseTests(TestDatabase database) : IClassFixture<TestDatabase>
{
    [Fact]
    public async Task Runs_on_PostgreSQL_17()
    {
        await using var context = database.CreateContext();
        await context.Database.OpenConnectionAsync(TestContext.Current.CancellationToken);

        var connection = Assert.IsType<NpgsqlConnection>(context.Database.GetDbConnection());

        Assert.Equal(17, connection.PostgreSqlVersion.Major);
    }

    [Fact]
    public void Never_uses_the_configured_database()
    {
        using var context = database.CreateContext();

        Assert.StartsWith("flights_test_", context.Database.GetDbConnection().Database);
    }

    [Fact]
    public async Task Is_deleted_at_the_end()
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        var temporary = new TestDatabase();
        await using var context = temporary.CreateContext();

        await temporary.InitializeAsync();
        Assert.True(await context.Database.CanConnectAsync(cancellationToken));

        await temporary.DisposeAsync();
        Assert.False(await context.Database.CanConnectAsync(cancellationToken));
    }
}
