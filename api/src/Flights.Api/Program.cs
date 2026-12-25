using Amazon.SimpleSystemsManagement;
using Amazon.SimpleSystemsManagement.Model;
using Flights.Api;
using Flights.Api.Data;
using Flights.Api.Features.Airports;
using Flights.Api.Features.Flights;
using Microsoft.EntityFrameworkCore;
using ModelContextProtocol.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

// Only set on Lambda, so the API runs without an AWS account everywhere else
if (builder.Configuration["ConnectionStringParameter"] is { } parameterName)
{
    using var parameterStore = new AmazonSimpleSystemsManagementClient();
    var response = await parameterStore.GetParameterAsync(
        new GetParameterRequest { Name = parameterName, WithDecryption = true });
    builder.Configuration["ConnectionStrings:Flights"] = response.Parameter.Value;
}

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddProblemDetails();
builder.Services.AddHealthChecks();
builder.Services.AddOpenApi();
builder.Services.AddRequestLimit();
builder.Services.AddCors(options => options.AddDefaultPolicy(policy => policy
    .WithOrigins(builder.Configuration.GetSection("AllowedOrigins").Get<string[]>() ?? [])
    .WithMethods(HttpMethods.Get)));

// Lambda can send every request to another instance
builder.Services.AddMcpServer(options => options.ServerInfo = new()
{
    Name = "flight-search",
    Title = "Flight search demo",
    Version = "1.0.0",
})
    .WithHttpTransport(options => options.SessionMode = HttpServerSessionMode.Stateless)
    .WithTools<McpTools>();

builder.Services.AddDbContext<FlightsDbContext>(options =>
{
    FlightsDbContext.Configure(options, builder.Configuration.GetConnectionString("Flights"));
    // The database can close idle connections while Lambda waits
    options.UseNpgsql(npgsql => npgsql.EnableRetryOnFailure(maxRetryCount: 2));
});

// Function URLs send the same events as an HTTP API. Does nothing outside Lambda
builder.Services.AddAWSLambdaHosting(LambdaEventSource.HttpApi);

var app = builder.Build();

app.UseExceptionHandler();
app.UseStatusCodePages();

// Before the limit, so the web app can read a 429
app.UseCors();
app.UseRateLimiter();

app.MapHealthChecks("/health");
app.MapOpenApi();
app.MapAirports();
app.MapFlights();
app.MapMcp("/mcp");

app.Run();
