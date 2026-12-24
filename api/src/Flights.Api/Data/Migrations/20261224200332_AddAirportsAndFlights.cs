using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace Flights.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddAirportsAndFlights : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.EnsureSchema(
                name: "flight_search");

            migrationBuilder.CreateTable(
                name: "airports",
                schema: "flight_search",
                columns: table => new
                {
                    iata_code = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    city = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    country = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    time_zone = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_airports", x => x.iata_code);
                    table.CheckConstraint("ck_airports_iata_code", "iata_code ~ '^[A-Z]{3}$'");
                });

            migrationBuilder.CreateTable(
                name: "flights",
                schema: "flight_search",
                columns: table => new
                {
                    id = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    flight_number = table.Column<string>(type: "character varying(6)", maxLength: 6, nullable: false),
                    origin = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    destination = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    departs_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    arrives_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    price = table.Column<decimal>(type: "numeric(10,2)", precision: 10, scale: 2, nullable: false),
                    currency = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    seats_available = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_flights", x => x.id);
                    table.CheckConstraint("ck_flights_currency", "currency ~ '^[A-Z]{3}$'");
                    table.CheckConstraint("ck_flights_flight_number", "flight_number ~ '^[A-Z]{2}[0-9]{1,4}$'");
                    table.CheckConstraint("ck_flights_price", "price > 0");
                    table.CheckConstraint("ck_flights_route", "origin <> destination");
                    table.CheckConstraint("ck_flights_seats_available", "seats_available >= 0");
                    table.CheckConstraint("ck_flights_times", "arrives_at > departs_at");
                    table.ForeignKey(
                        name: "fk_flights_destination",
                        column: x => x.destination,
                        principalSchema: "flight_search",
                        principalTable: "airports",
                        principalColumn: "iata_code",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_flights_origin",
                        column: x => x.origin,
                        principalSchema: "flight_search",
                        principalTable: "airports",
                        principalColumn: "iata_code",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.InsertData(
                schema: "flight_search",
                table: "airports",
                columns: new[] { "iata_code", "city", "country", "name", "time_zone" },
                values: new object[,]
                {
                    { "AMS", "Amsterdam", "Netherlands", "Amsterdam Airport Schiphol", "Europe/Amsterdam" },
                    { "ARN", "Stockholm", "Sweden", "Stockholm Arlanda Airport", "Europe/Stockholm" },
                    { "ATH", "Athens", "Greece", "Athens International Airport", "Europe/Athens" },
                    { "BGO", "Bergen", "Norway", "Bergen Airport", "Europe/Oslo" },
                    { "CPH", "Copenhagen", "Denmark", "Copenhagen Airport", "Europe/Copenhagen" },
                    { "FCO", "Rome", "Italy", "Rome Fiumicino Airport", "Europe/Rome" },
                    { "HEL", "Helsinki", "Finland", "Helsinki Airport", "Europe/Helsinki" },
                    { "IST", "Istanbul", "Türkiye", "Istanbul Airport", "Europe/Istanbul" },
                    { "JFK", "New York", "United States", "John F. Kennedy International Airport", "America/New_York" },
                    { "KEF", "Reykjavík", "Iceland", "Keflavík International Airport", "Atlantic/Reykjavik" },
                    { "LHR", "London", "United Kingdom", "Heathrow Airport", "Europe/London" },
                    { "LIS", "Lisbon", "Portugal", "Lisbon Airport", "Europe/Lisbon" },
                    { "OSL", "Oslo", "Norway", "Oslo Airport", "Europe/Oslo" },
                    { "TOS", "Tromsø", "Norway", "Tromsø Airport", "Europe/Oslo" },
                    { "TRD", "Trondheim", "Norway", "Trondheim Airport", "Europe/Oslo" }
                });

            migrationBuilder.CreateIndex(
                name: "ix_flights_origin_destination_departs_at",
                schema: "flight_search",
                table: "flights",
                columns: new[] { "origin", "destination", "departs_at" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "flights",
                schema: "flight_search");

            migrationBuilder.DropTable(
                name: "airports",
                schema: "flight_search");
        }
    }
}
