using System.Text.Json.Serialization;
using Microsoft.OpenApi;

namespace Flights.Api;

public static class ApiDocument
{
    public static IServiceCollection AddApiDocument(this IServiceCollection services) => services
        // By default the API also reads numbers from text, and then the document says that every number can be text.
        .ConfigureHttpJsonOptions(options => options.SerializerOptions.NumberHandling = JsonNumberHandling.Strict)
        .AddOpenApi(options => options.AddDocumentTransformer((document, _, _) =>
        {
            document.Info.Title = "Flight search API";
            // The address is different on every computer, but the copy in the repository has to stay the same.
            document.Servers = null;
            return Task.CompletedTask;
        }));

    // The endpoints read text and check it on their own, so ASP.NET Core does not know the rules of a parameter.
    public static void DescribeParameter(
        this OpenApiOperation operation, string name, string description, OpenApiSchema schema, bool isRequired = false)
    {
        var parameter = (operation.Parameters ?? [])
            .OfType<OpenApiParameter>()
            .Single(parameter => string.Equals(parameter.Name, name, StringComparison.OrdinalIgnoreCase));
        parameter.Name = name;
        parameter.Description = description;
        parameter.Schema = schema;
        parameter.Required = isRequired;
    }
}
