using Flights.Generator;
using Xunit;

namespace Flights.Api.Tests;

public class BookingStageTests
{
    [Theory]
    [InlineData(332, 1.00)]
    [InlineData(60, 1.00)]
    [InlineData(59, 1.10)]
    [InlineData(30, 1.10)]
    [InlineData(29, 1.25)]
    [InlineData(14, 1.25)]
    [InlineData(13, 1.45)]
    [InlineData(7, 1.45)]
    [InlineData(6, 1.70)]
    [InlineData(3, 1.70)]
    [InlineData(2, 1.90)]
    [InlineData(0, 1.90)]
    public void Has_a_price_factor_for_the_days_left(int daysLeft, decimal expected) =>
        Assert.Equal(expected, BookingStage.For(daysLeft).PriceFactor);
}
