using Flights.Api.Features.Airports;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Flights.Api.Features.Flights;

public class FlightConfiguration : IEntityTypeConfiguration<Flight>
{
    public void Configure(EntityTypeBuilder<Flight> builder)
    {
        builder.ToTable("flights", table =>
        {
            table.HasCheckConstraint("ck_flights_flight_number", "flight_number ~ '^[A-Z]{2}[0-9]{1,4}$'");
            table.HasCheckConstraint("ck_flights_route", "origin <> destination");
            table.HasCheckConstraint("ck_flights_times", "arrives_at > departs_at");
            table.HasCheckConstraint("ck_flights_price", "price > 0");
            table.HasCheckConstraint("ck_flights_currency", "currency ~ '^[A-Z]{3}$'");
            table.HasCheckConstraint("ck_flights_seats_available", "seats_available >= 0");
        });

        builder.HasKey(flight => flight.Id).HasName("pk_flights");

        builder.Property(flight => flight.Id).HasColumnName("id").HasMaxLength(20);
        builder.Property(flight => flight.FlightNumber).HasColumnName("flight_number").HasMaxLength(6);
        builder.Property(flight => flight.Origin).HasColumnName("origin").HasMaxLength(3);
        builder.Property(flight => flight.Destination).HasColumnName("destination").HasMaxLength(3);
        builder.Property(flight => flight.DepartsAt).HasColumnName("departs_at");
        builder.Property(flight => flight.ArrivesAt).HasColumnName("arrives_at");
        builder.Property(flight => flight.Price).HasColumnName("price").HasPrecision(10, 2);
        builder.Property(flight => flight.Currency).HasColumnName("currency").HasMaxLength(3);
        builder.Property(flight => flight.SeatsAvailable).HasColumnName("seats_available");

        builder.HasOne<Airport>().WithMany().HasForeignKey(flight => flight.Origin)
            .HasConstraintName("fk_flights_origin").OnDelete(DeleteBehavior.Restrict);
        builder.HasOne<Airport>().WithMany().HasForeignKey(flight => flight.Destination)
            .HasConstraintName("fk_flights_destination").OnDelete(DeleteBehavior.Restrict);

        // A search has one origin, one destination and a range of departure times. The range comes last,
        // because PostgreSQL cannot use the columns after it to narrow the search.
        builder.HasIndex(flight => new { flight.Origin, flight.Destination, flight.DepartsAt })
            .HasDatabaseName("ix_flights_origin_destination_departs_at");
    }
}
