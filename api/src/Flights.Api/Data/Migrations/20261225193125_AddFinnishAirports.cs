using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace Flights.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddFinnishAirports : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.InsertData(
                schema: "flight_search",
                table: "airports",
                columns: new[] { "iata_code", "city", "country", "name", "time_zone" },
                values: new object[,]
                {
                    { "KUO", "Kuopio", "Finland", "Kuopio Airport", "Europe/Helsinki" },
                    { "OUL", "Oulu", "Finland", "Oulu Airport", "Europe/Helsinki" },
                    { "RVN", "Rovaniemi", "Finland", "Rovaniemi Airport", "Europe/Helsinki" },
                    { "TKU", "Turku", "Finland", "Turku Airport", "Europe/Helsinki" },
                    { "TMP", "Tampere", "Finland", "Tampere Airport", "Europe/Helsinki" }
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                schema: "flight_search",
                table: "airports",
                keyColumn: "iata_code",
                keyValue: "KUO");

            migrationBuilder.DeleteData(
                schema: "flight_search",
                table: "airports",
                keyColumn: "iata_code",
                keyValue: "OUL");

            migrationBuilder.DeleteData(
                schema: "flight_search",
                table: "airports",
                keyColumn: "iata_code",
                keyValue: "RVN");

            migrationBuilder.DeleteData(
                schema: "flight_search",
                table: "airports",
                keyColumn: "iata_code",
                keyValue: "TKU");

            migrationBuilder.DeleteData(
                schema: "flight_search",
                table: "airports",
                keyColumn: "iata_code",
                keyValue: "TMP");
        }
    }
}
