using Amazon.SimpleSystemsManagement;
using Amazon.SimpleSystemsManagement.Model;
using Flights.Api.Data;

var builder = WebApplication.CreateBuilder(args);

// Only infra/api.yaml sets this name, so the API needs an AWS account only on Lambda.
if (builder.Configuration["ConnectionStringParameter"] is { } parameterName)
{
    using var parameterStore = new AmazonSimpleSystemsManagementClient();
    var response = await parameterStore.GetParameterAsync(
        new GetParameterRequest { Name = parameterName, WithDecryption = true });
    builder.Configuration["ConnectionStrings:Flights"] = response.Parameter.Value;
}

builder.Services.AddHealthChecks();

// Without a connection string the API still starts. Only a request that needs the database fails.
builder.Services.AddDbContext<FlightsDbContext>(options =>
    FlightsDbContext.Configure(options, builder.Configuration.GetConnectionString("Flights")));

// Lambda function URLs send the same events as an API Gateway HTTP API. Outside Lambda this does nothing.
builder.Services.AddAWSLambdaHosting(LambdaEventSource.HttpApi);

var app = builder.Build();

app.MapHealthChecks("/health");

app.Run();
