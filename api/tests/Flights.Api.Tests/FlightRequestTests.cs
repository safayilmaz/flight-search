using System.Globalization;
using Flights.Api.Features.Airports;
using Flights.Api.Features.Flights;
using Xunit;

namespace Flights.Api.Tests;

public class FlightRequestTests
{
    // In Oslo it is already 11 January, in New York it is still 10 January.
    private static readonly DateTimeOffset Now = new(2027, 1, 10, 23, 30, 0, TimeSpan.Zero);

    private static readonly Airport[] Airports =
    [
        Create("OSL", "Europe/Oslo"),
        Create("JFK", "America/New_York"),
        Create("IST", "Europe/Istanbul"),
    ];

    private static readonly FlightRequest Valid = new("OSL", "JFK", "2027-02-01", "2", "duration", "3");

    [Fact]
    public void Reads_all_values()
    {
        var query = Parse(Valid);

        Assert.Equal(
            new FlightQuery(Airports[0], Airports[1], new DateOnly(2027, 2, 1), 2, FlightSort.Duration, 3), query);
    }

    [Fact]
    public void Uses_one_passenger_the_price_and_the_first_page_by_default()
    {
        var query = Parse(Valid with { Passengers = null, Sort = null, Page = null });

        Assert.Equal((1, FlightSort.Price, 1), (query.Passengers, query.Sort, query.Page));
    }

    [Fact]
    public void Accepts_a_lower_case_code_on_a_Turkish_computer()
    {
        var culture = CultureInfo.CurrentCulture;
        try
        {
            CultureInfo.CurrentCulture = new CultureInfo("tr-TR");

            Assert.Equal("IST", Parse(Valid with { From = "ist" }).From.IataCode);
        }
        finally
        {
            CultureInfo.CurrentCulture = culture;
        }
    }

    [Theory]
    [InlineData("OSL", "2027-01-10", false)]
    [InlineData("OSL", "2027-01-11", true)]
    [InlineData("OSL", "2027-12-07", true)]
    [InlineData("OSL", "2027-12-08", false)]
    [InlineData("JFK", "2027-01-09", false)]
    [InlineData("JFK", "2027-01-10", true)]
    [InlineData("JFK", "2027-12-06", true)]
    [InlineData("JFK", "2027-12-07", false)]
    public void Counts_330_days_from_today_at_the_departure_airport(string from, string date, bool isValid)
    {
        var request = Valid with { From = from, To = "IST", Date = date };

        Assert.Equal(isValid, request.TryParse(Airports, Now, out _, out var errors));
        Assert.Equal(isValid ? [] : ["date"], errors.Keys);
    }

    [Theory]
    [InlineData("1", true)]
    [InlineData("9", true)]
    [InlineData("0", false)]
    [InlineData("10", false)]
    [InlineData("-1", false)]
    [InlineData("1.5", false)]
    [InlineData("two", false)]
    [InlineData("", false)]
    [InlineData("99999999999", false)]
    public void Allows_1_to_9_passengers(string passengers, bool isValid)
    {
        Assert.Equal(isValid, (Valid with { Passengers = passengers }).TryParse(Airports, Now, out _, out var errors));
        Assert.Equal(isValid ? [] : ["passengers"], errors.Keys);
    }

    [Theory]
    [InlineData("100", true)]
    [InlineData("0", false)]
    [InlineData("101", false)]
    public void Allows_page_1_to_100(string page, bool isValid)
    {
        Assert.Equal(isValid, (Valid with { Page = page }).TryParse(Airports, Now, out _, out var errors));
        Assert.Equal(isValid ? [] : ["page"], errors.Keys);
    }

    [Theory]
    [InlineData("01.02.2027")]
    [InlineData("2027-02-30")]
    [InlineData("2027-2-1")]
    [InlineData("2027-02-01T10:00")]
    public void Needs_a_real_date_in_the_right_format(string date)
    {
        Assert.False((Valid with { Date = date }).TryParse(Airports, Now, out _, out var errors));
        Assert.Equal(["date"], errors.Keys);
    }

    [Fact]
    public void Needs_two_different_airports()
    {
        Assert.False((Valid with { To = "osl" }).TryParse(Airports, Now, out _, out var errors));
        Assert.Equal(["to"], errors.Keys);
    }

    [Fact]
    public void Lists_every_wrong_field()
    {
        var request = new FlightRequest("XXX", null, "tomorrow", "0", "name", "0");

        Assert.False(request.TryParse(Airports, Now, out var query, out var errors));
        Assert.Null(query);
        Assert.Equal(["from", "to", "date", "passengers", "page", "sort"], errors.Keys);
    }

    [Theory]
    [InlineData("2027-03-01", "2027-03-31", "2027-03-01", "2027-03-31")]
    [InlineData("2027-03-01", "2027-03-01", "2027-03-01", "2027-03-01")]
    // Today is 11 January, the last day is 7 December
    [InlineData("2027-01-01", "2027-01-31", "2027-01-11", "2027-01-31")]
    [InlineData("2026-12-20", "2027-01-11", "2027-01-11", "2027-01-11")]
    [InlineData("2027-12-01", "2027-12-31", "2027-12-01", "2027-12-07")]
    public void Leaves_out_days_that_nobody_can_search(string start, string end, string expectedStart, string expectedEnd)
    {
        var request = new CheapestDaysRequest("osl", "IST", start, end, Passengers: null);

        Assert.True(request.TryParse(Airports, Now, out var query, out var errors), string.Join(", ", errors.Keys));
        Assert.Equal(
            new CheapestDaysQuery(Airports[0], Airports[2], ParseDate(expectedStart), ParseDate(expectedEnd), Passengers: 1),
            query);
    }

    [Theory]
    [InlineData("2027-03-01", "2027-04-01", "endDate")]
    [InlineData("2027-03-02", "2027-03-01", "endDate")]
    [InlineData("2027-01-01", "2027-01-10", "startDate")]
    [InlineData("2027-12-08", "2027-12-31", "startDate")]
    [InlineData("0001-01-01", "9999-12-31", "endDate")]
    public void Needs_1_to_31_days_that_people_can_search(string start, string end, string wrongField)
    {
        var request = new CheapestDaysRequest("OSL", "IST", start, end, Passengers: null);

        Assert.False(request.TryParse(Airports, Now, out _, out var errors));
        Assert.Equal([wrongField], errors.Keys);
    }

    private static DateOnly ParseDate(string date) => DateOnly.Parse(date, CultureInfo.InvariantCulture);

    private static FlightQuery Parse(FlightRequest request)
    {
        Assert.True(request.TryParse(Airports, Now, out var query, out var errors), string.Join(", ", errors.Keys));
        return query;
    }

    private static Airport Create(string iataCode, string timeZone) =>
        new() { IataCode = iataCode, City = iataCode, Name = iataCode, Country = "Test", TimeZone = timeZone };
}
