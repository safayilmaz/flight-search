var builder = WebApplication.CreateBuilder(args);

builder.Services.AddHealthChecks();

// Lambda function URLs send the same events as an API Gateway HTTP API. Outside Lambda this does nothing.
builder.Services.AddAWSLambdaHosting(LambdaEventSource.HttpApi);

var app = builder.Build();

app.MapHealthChecks("/health");

app.Run();
