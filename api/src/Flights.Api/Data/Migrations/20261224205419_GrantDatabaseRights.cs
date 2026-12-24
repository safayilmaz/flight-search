using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Flights.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class GrantDatabaseRights : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // A local database has only one user, so these two may not exist.
            migrationBuilder.Sql("""
                DO $$
                BEGIN
                    IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'flights_api') THEN
                        GRANT USAGE ON SCHEMA flight_search TO flights_api;
                        GRANT SELECT ON flight_search.airports, flight_search.flights TO flights_api;
                    END IF;

                    IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'flights_generator') THEN
                        GRANT USAGE ON SCHEMA flight_search TO flights_generator;
                        GRANT SELECT ON flight_search.airports TO flights_generator;
                        GRANT SELECT, INSERT, UPDATE, DELETE ON flight_search.flights TO flights_generator;
                    END IF;
                END $$;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DO $$
                BEGIN
                    IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'flights_api') THEN
                        REVOKE ALL ON flight_search.airports, flight_search.flights FROM flights_api;
                        REVOKE ALL ON SCHEMA flight_search FROM flights_api;
                    END IF;

                    IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'flights_generator') THEN
                        REVOKE ALL ON flight_search.airports, flight_search.flights FROM flights_generator;
                        REVOKE ALL ON SCHEMA flight_search FROM flights_generator;
                    END IF;
                END $$;
                """);
        }
    }
}
