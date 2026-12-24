using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Flights.Api.Tests;

public class AirportTableTests(TestDatabase database) : IClassFixture<TestDatabase>
{
    [Fact]
    public async Task Holds_15_airports_with_a_known_time_zone()
    {
        await using var context = database.CreateContext();

        var airports = await context.Airports.ToListAsync(TestContext.Current.CancellationToken);

        Assert.Equal(15, airports.Count);
        Assert.All(airports, airport =>
        {
            Assert.True(TimeZoneInfo.TryFindSystemTimeZoneById(airport.TimeZone, out var timeZone), airport.TimeZone);
            Assert.True(timeZone.HasIanaId, airport.TimeZone);
        });
    }
}
