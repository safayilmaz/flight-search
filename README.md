# Flight search demo

This is a small flight search app for a made-up airline. All flights and prices are sample data. I'm still building it. So far there is an API with a health check and a web app with one page.

## Run the API

You need the .NET 10 SDK.

```
cd api
dotnet run --project src/Flights.Api
```

Then open http://localhost:5080/health. It should say `Healthy`.

To run the tests, use `dotnet test` in the `api` folder.

## Run the web app

You need Node.js 24.15 or a later 24 version.

```
cd web
npm install
npm run dev
```

Then open http://localhost:3000.

To run the tests, use `npm test` in the `web` folder.
