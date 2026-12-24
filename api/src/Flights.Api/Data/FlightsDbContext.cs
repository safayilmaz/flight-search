using Flights.Api.Features.Airports;
using Flights.Api.Features.Flights;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Conventions;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql;

namespace Flights.Api.Data;

public class FlightsDbContext(DbContextOptions<FlightsDbContext> options) : DbContext(options)
{
    private const string Schema = "flight_search";

    public DbSet<Airport> Airports => Set<Airport>();

    public DbSet<Flight> Flights => Set<Flight>();

    // The API and the tests share these options, so both keep the migrations history in our schema.
    public static void Configure(DbContextOptionsBuilder options, string? connectionString)
    {
        CheckFormat(connectionString);
        options.UseNpgsql(connectionString, npgsql =>
            npgsql.MigrationsHistoryTable(HistoryRepository.DefaultTableName, Schema));
    }

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        // Airports are never deleted, so an extra index for every foreign key only costs space.
        configurationBuilder.Conventions.Remove(typeof(ForeignKeyIndexConvention));
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasDefaultSchema(Schema);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(FlightsDbContext).Assembly);
    }

    private static void CheckFormat(string? connectionString)
    {
        try
        {
            _ = new NpgsqlConnectionStringBuilder(connectionString);
        }
        catch (ArgumentException)
        {
            // The original error can repeat a part of the connection string, even the password, so it is left out.
            throw new InvalidOperationException(
                "The connection string 'Flights' has a wrong format. It should look like 'Host=...;Database=...'.");
        }
    }
}
