using System.Globalization;
using Flights.Api.Features.Airports;
using Xunit;

namespace Flights.Api.Tests;

public class AirportSearchTests
{
    private static readonly Airport[] Airports =
    [
        Create("TRD", "Trondheim", "Trondheim Airport"),
        Create("TOS", "Tromsø", "Tromsø Airport"),
        Create("KEF", "Reykjavík", "Keflavík International Airport"),
        Create("JFK", "New York", "John F. Kennedy International Airport"),
        Create("LHR", "London", "Heathrow Airport"),
        Create("IST", "Istanbul", "Istanbul Airport"),
        Create("BGO", "Bergen", "Bergen Airport"),
        Create("BER", "Berlin", "Berlin Brandenburg Airport"),
    ];

    [Theory]
    [InlineData("Tromso", "TOS")]
    [InlineData("TROMSØ", "TOS")]
    [InlineData("Reykjavik", "KEF")]
    [InlineData("reykjavi\u0301k", "KEF")]
    [InlineData("keflavik", "KEF")]
    [InlineData("york", "JFK")]
    [InlineData("  new york ", "JFK")]
    [InlineData("john f kennedy", "JFK")]
    [InlineData("jf", "JFK")]
    [InlineData("heath", "LHR")]
    [InlineData("İstanbul", "IST")]
    [InlineData("ıst", "IST")]
    public void Finds_an_airport_by_code_city_or_name(string query, string expected)
    {
        Assert.Equal([expected], FindCodes(query));
    }

    [Theory]
    [InlineData("ondon")]
    [InlineData("paris")]
    [InlineData("東京")]
    public void Finds_nothing_when_no_word_starts_with_the_text(string query)
    {
        Assert.Empty(FindCodes(query));
    }

    [Fact]
    public void Finds_IST_on_a_Turkish_computer()
    {
        var culture = CultureInfo.CurrentCulture;
        try
        {
            CultureInfo.CurrentCulture = new CultureInfo("tr-TR");
            // Shows that the test really runs with the Turkish rules.
            Assert.Equal("İST", "ist".ToUpper(CultureInfo.CurrentCulture));

            Assert.Equal(["IST"], FindCodes("ist"));
        }
        finally
        {
            CultureInfo.CurrentCulture = culture;
        }
    }

    [Fact]
    public void Puts_the_exact_code_first_then_cities_then_names()
    {
        Airport[] airports =
        [
            Create("AAA", "Aberdeen", "Bergen Road Airport"),
            Create("BGO", "Bergen", "Bergen Airport"),
            Create("BRN", "Bern", "Bern Airport"),
            Create("BER", "Zurich", "Zurich Airport"),
        ];

        Assert.Equal(["BER", "BGO", "BRN", "AAA"], AirportSearch.Find(airports, "ber").Select(airport => airport.IataCode));
    }

    [Fact]
    public void Returns_at_most_10_airports()
    {
        var airports = Enumerable.Range(0, 11).Select(i => Create($"X{i}", $"City {i}", "Airport"));

        Assert.Equal(10, AirportSearch.Find(airports, "city").Count);
    }

    [Theory]
    [InlineData("os", true)]
    [InlineData("o", false)]
    [InlineData("", false)]
    [InlineData(" o ", false)]
    [InlineData("!!", false)]
    [InlineData("\uFFFE\uFFFE", false)]
    [InlineData("\uD800\uD800", false)]
    public void Needs_two_letters_or_digits(string query, bool isValid)
    {
        Assert.Equal(isValid, AirportSearch.IsValid(query));
    }

    [Theory]
    [InlineData(50, true)]
    [InlineData(51, false)]
    public void Has_a_maximum_length(int length, bool isValid)
    {
        Assert.Equal(isValid, AirportSearch.IsValid(new string('a', length)));
    }

    private static IEnumerable<string> FindCodes(string query) =>
        AirportSearch.Find(Airports, query).Select(airport => airport.IataCode);

    private static Airport Create(string iataCode, string city, string name) =>
        new() { IataCode = iataCode, City = city, Name = name, Country = "Test", TimeZone = "UTC" };
}
