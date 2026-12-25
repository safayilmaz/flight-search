using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Flights.Api.Features.Airports;

public class AirportConfiguration : IEntityTypeConfiguration<Airport>
{
    public void Configure(EntityTypeBuilder<Airport> builder)
    {
        builder.ToTable("airports", table =>
            table.HasCheckConstraint("ck_airports_iata_code", "iata_code ~ '^[A-Z]{3}$'"));

        builder.HasKey(airport => airport.IataCode).HasName("pk_airports");

        builder.Property(airport => airport.IataCode).HasColumnName("iata_code").HasMaxLength(3);
        builder.Property(airport => airport.Name).HasColumnName("name").HasMaxLength(100);
        builder.Property(airport => airport.City).HasColumnName("city").HasMaxLength(100);
        builder.Property(airport => airport.Country).HasColumnName("country").HasMaxLength(100);
        builder.Property(airport => airport.TimeZone).HasColumnName("time_zone").HasMaxLength(50);

        builder.HasData(
            Create("AMS", "Amsterdam Airport Schiphol", "Amsterdam", "Netherlands", "Europe/Amsterdam"),
            Create("ARN", "Stockholm Arlanda Airport", "Stockholm", "Sweden", "Europe/Stockholm"),
            Create("ATH", "Athens International Airport", "Athens", "Greece", "Europe/Athens"),
            Create("BGO", "Bergen Airport", "Bergen", "Norway", "Europe/Oslo"),
            Create("CPH", "Copenhagen Airport", "Copenhagen", "Denmark", "Europe/Copenhagen"),
            Create("FCO", "Rome Fiumicino Airport", "Rome", "Italy", "Europe/Rome"),
            Create("HEL", "Helsinki Airport", "Helsinki", "Finland", "Europe/Helsinki"),
            Create("IST", "Istanbul Airport", "Istanbul", "Türkiye", "Europe/Istanbul"),
            Create("JFK", "John F. Kennedy International Airport", "New York", "United States", "America/New_York"),
            Create("KEF", "Keflavík International Airport", "Reykjavík", "Iceland", "Atlantic/Reykjavik"),
            Create("KUO", "Kuopio Airport", "Kuopio", "Finland", "Europe/Helsinki"),
            Create("LHR", "Heathrow Airport", "London", "United Kingdom", "Europe/London"),
            Create("LIS", "Lisbon Airport", "Lisbon", "Portugal", "Europe/Lisbon"),
            Create("OSL", "Oslo Airport", "Oslo", "Norway", "Europe/Oslo"),
            Create("OUL", "Oulu Airport", "Oulu", "Finland", "Europe/Helsinki"),
            Create("RVN", "Rovaniemi Airport", "Rovaniemi", "Finland", "Europe/Helsinki"),
            Create("TKU", "Turku Airport", "Turku", "Finland", "Europe/Helsinki"),
            Create("TMP", "Tampere Airport", "Tampere", "Finland", "Europe/Helsinki"),
            Create("TOS", "Tromsø Airport", "Tromsø", "Norway", "Europe/Oslo"),
            Create("TRD", "Trondheim Airport", "Trondheim", "Norway", "Europe/Oslo"));
    }

    private static Airport Create(string iataCode, string name, string city, string country, string timeZone) =>
        new() { IataCode = iataCode, Name = name, City = city, Country = country, TimeZone = timeZone };
}
