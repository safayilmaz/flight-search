using System.Globalization;
using Flights.Api.Features.Flights;
using Flights.Generator;
using Xunit;

namespace Flights.Api.Tests;

public class FlightFactoryTests
{
    private static readonly TimeZoneInfo Oslo = TimeZoneInfo.FindSystemTimeZoneById("Europe/Oslo");
    private static readonly DateOnly Friday = new(2027, 6, 18);

    [Theory]
    [InlineData("ZZ101", 60)]
    [InlineData("ZZ241", 90)]
    [InlineData("ZZ301", 125)]
    [InlineData("ZZ501", 480)]
    public void Has_a_flight_time_that_fits_the_distance(string flightNumber, int expectedMinutes)
    {
        var flight = Create(flightNumber, Friday, daysLeft: 90);

        Assert.Equal(TimeSpan.FromMinutes(expectedMinutes), flight.ArrivesAt - flight.DepartsAt);
    }

    [Theory]
    [InlineData("2027-03-27", 7)]
    [InlineData("2027-03-28", 6)]
    [InlineData("2027-10-30", 6)]
    [InlineData("2027-10-31", 7)]
    public void Leaves_at_8_in_Oslo_before_and_after_the_clocks_change(string date, int expectedUtcHour)
    {
        var flight = Create("ZZ241", DateOnly.Parse(date, CultureInfo.InvariantCulture), daysLeft: 90);

        Assert.Equal(TimeSpan.Zero, flight.DepartsAt.Offset);
        Assert.Equal(new TimeSpan(expectedUtcHour, 0, 0), flight.DepartsAt.TimeOfDay);
        Assert.Equal(new TimeSpan(8, 0, 0), TimeZoneInfo.ConvertTime(flight.DepartsAt, Oslo).TimeOfDay);
    }

    // Fixed values show that the result does not depend on the computer or on the day of the test run.
    [Theory]
    [InlineData(90, 102, 126)]
    [InlineData(45, 112, 90)]
    [InlineData(20, 127, 54)]
    [InlineData(10, 148, 27)]
    [InlineData(4, 173, 9)]
    [InlineData(1, 194, 0)]
    public void Costs_more_and_has_fewer_seats_closer_to_the_departure(int daysLeft, int expectedPrice, int expectedSeats)
    {
        var flight = Create("ZZ241", Friday, daysLeft);

        Assert.Equal(expectedPrice, flight.Price);
        Assert.Equal("EUR", flight.Currency);
        Assert.Equal(expectedSeats, flight.SeatsAvailable);
    }

    [Fact]
    public void Keeps_its_ID_and_times_when_the_departure_gets_closer()
    {
        var early = Create("ZZ241", Friday, daysLeft: 90);
        var late = Create("ZZ241", Friday, daysLeft: 1);

        Assert.Equal("ZZ241-2027-06-18", early.Id);
        Assert.Equal((early.Id, early.DepartsAt, early.ArrivesAt), (late.Id, late.DepartsAt, late.ArrivesAt));
    }

    [Fact]
    public void Costs_more_on_a_Friday_than_on_a_Tuesday()
    {
        var tuesday = Create("ZZ241", Friday.AddDays(-3), daysLeft: 90);
        var friday = Create("ZZ241", Friday, daysLeft: 90);

        Assert.True(friday.Price > tuesday.Price, $"Friday {friday.Price}, Tuesday {tuesday.Price}");
    }

    [Theory]
    [InlineData("tr-TR")]
    [InlineData("th-TH")]
    public void Is_the_same_in_every_culture(string culture)
    {
        var original = CultureInfo.CurrentCulture;
        try
        {
            CultureInfo.CurrentCulture = CultureInfo.GetCultureInfo(culture);

            Assert.Equal("ZZ241-2027-06-18", Create("ZZ241", Friday, daysLeft: 90).Id);
        }
        finally
        {
            CultureInfo.CurrentCulture = original;
        }
    }

    private static Flight Create(string flightNumber, DateOnly date, int daysLeft) =>
        FlightFactory.Create(
            Timetable.Flights.Single(entry => entry.FlightNumber == flightNumber), date, date.AddDays(-daysLeft), Oslo);
}
