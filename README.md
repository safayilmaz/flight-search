# Flight search demo

This is a small flight search app for a made-up airline. All flights and prices are sample data. I'm still building it. So far there is only an API with a health check.

## Run the API

You need the .NET 10 SDK.

```
cd api
dotnet run --project src/Flights.Api
```

Then open http://localhost:5080/health. It should say `Healthy`.

To run the tests, use `dotnet test` in the `api` folder.
