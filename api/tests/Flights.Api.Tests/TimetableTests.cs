using Flights.Generator;
using Xunit;

namespace Flights.Api.Tests;

public class TimetableTests
{
    [Fact]
    public void Has_72_flights_a_day_with_their_own_flight_numbers()
    {
        Assert.Equal(72, Timetable.Flights.Count);
        Assert.Distinct(Timetable.Flights.Select(flight => flight.FlightNumber));
    }

    [Fact]
    public void Flies_every_route_as_often_back_as_out()
    {
        var flightsPerRoute = Timetable.Flights.CountBy(flight => (flight.Origin, flight.Destination)).ToDictionary();

        Assert.All(flightsPerRoute, route =>
            Assert.Equal(route.Value, flightsPerRoute[(route.Key.Destination, route.Key.Origin)]));
    }

    // Clocks change at night. A departure in that hour would not exist on one day of the year.
    [Fact]
    public void Has_no_departure_while_the_clocks_change() =>
        Assert.DoesNotContain(Timetable.Flights, flight => flight.Departure.IsBetween(new TimeOnly(1, 0), new TimeOnly(5, 0)));
}
