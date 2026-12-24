using Flights.Api.Data;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddHealthChecks();

// Without a connection string the API still starts. Only a request that needs the database fails.
builder.Services.AddDbContext<FlightsDbContext>(options =>
    FlightsDbContext.Configure(options, builder.Configuration.GetConnectionString("Flights")));

// Lambda function URLs send the same events as an API Gateway HTTP API. Outside Lambda this does nothing.
builder.Services.AddAWSLambdaHosting(LambdaEventSource.HttpApi);

var app = builder.Build();

app.MapHealthChecks("/health");

app.Run();
