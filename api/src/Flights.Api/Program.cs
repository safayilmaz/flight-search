using Amazon.SimpleSystemsManagement;
using Amazon.SimpleSystemsManagement.Model;
using Flights.Api;
using Flights.Api.Data;
using Flights.Api.Features.Airports;
using Flights.Api.Features.Flights;
using Microsoft.EntityFrameworkCore;
using Microsoft.Net.Http.Headers;
using ModelContextProtocol.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

// Only infra/api.yaml sets this name, so the API needs an AWS account only on Lambda.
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
    .WithMethods(HttpMethods.Get)
    .WithExposedHeaders(HeaderNames.RetryAfter)));

// Lambda can send every request to another instance, so the server must not remember its clients.
builder.Services.AddMcpServer(options => options.ServerInfo = new()
{
    Name = "flight-search",
    Title = "Flight search demo",
    Version = "1.0.0",
})
    .WithHttpTransport(options => options.SessionMode = HttpServerSessionMode.Stateless)
    .WithTools<McpTools>();

// Without a connection string the API still starts. Only a request that needs the database fails.
builder.Services.AddDbContext<FlightsDbContext>(options =>
{
    FlightsDbContext.Configure(options, builder.Configuration.GetConnectionString("Flights"));
    // The database can close an open connection while Lambda waits for the next request.
    options.UseNpgsql(npgsql => npgsql.EnableRetryOnFailure(maxRetryCount: 2));
});

// Lambda function URLs send the same events as an API Gateway HTTP API. Outside Lambda this does nothing.
builder.Services.AddAWSLambdaHosting(LambdaEventSource.HttpApi);

var app = builder.Build();

// Errors and unknown addresses also answer with Problem Details.
app.UseExceptionHandler();
app.UseStatusCodePages();

// CORS comes before the limit, so that the web app can also read a 429 answer.
app.UseCors();
app.UseRateLimiter();

app.MapHealthChecks("/health");
app.MapOpenApi();
app.MapAirports();
app.MapFlights();
app.MapMcp("/mcp");

app.Run();
