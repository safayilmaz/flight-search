using Microsoft.EntityFrameworkCore;

namespace Flights.Api.Data;

public class FlightsDbContext(DbContextOptions<FlightsDbContext> options) : DbContext(options);
