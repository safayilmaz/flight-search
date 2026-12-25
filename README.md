# Flight search demo

This is a small flight search app for a made-up airline. All flights and prices are sample data. I'm still building it. So far there is an API that finds airports and flights, a program that creates sample flights and a web app that searches them.

Try it at https://safa-flight-search.vercel.app. When nobody has used it for a while, the first search takes a few seconds, because the API has to start. The API describes itself at https://uknzjegffiw6ifbikcj3ksprh40sagky.lambda-url.eu-north-1.on.aws/openapi/v1.json.

## Run the API

You need the .NET 10 SDK.

```
cd api
dotnet run --project src/Flights.Api
```

Then open http://localhost:5080/health. It should say `Healthy`.

### Set up the database

You need PostgreSQL 17 on your computer. The API starts without it, but the tests need it.

First create a database user for this project. The command asks for a new password for `flights_dev` and then for the password of `postgres`. Use only letters and digits in the new password. On Windows, `createuser` is in `C:\Program Files\PostgreSQL\17\bin`.

```
createuser --username=postgres --createdb --pwprompt flights_dev
```

Then save the connection string with `dotnet user-secrets`, which keeps it outside the repository. Run these PowerShell lines one by one in `api/src/Flights.Api`:

```powershell
$secure = Read-Host "flights_dev password" -AsSecureString
$plain = [System.Net.NetworkCredential]::new('', $secure).Password
@{ 'ConnectionStrings:Flights' = "Host=localhost;Database=flights;Username=flights_dev;Password=$plain" } | ConvertTo-Json | dotnet user-secrets set
Remove-Variable plain, secure
```

Next, create the `flights` database in the `api` folder:

```
dotnet tool restore
dotnet ef database update --project src/Flights.Api
```

It has two tables and 15 airports. Run the second command again when there is a new migration.

Last, add the sample flights. This command also runs in the `api` folder:

```
dotnet run --project src/Flights.Generator
```

It adds flights for today and the next 332 days. Run it again on another day to add the new days, update prices and seats, and delete flights older than 30 days.

Now start the API again and open http://localhost:5080/api/airports?query=oslo. It should show Oslo Airport.

You can also search for flights. Change the date to a day in the next 330 days: http://localhost:5080/api/flights?from=OSL&to=HEL&date=2027-02-01&passengers=2

### Run the API tests

Run `dotnet test` in the `api` folder. The tests create their own temporary databases and delete them at the end, so they never change `flights`.

### Change the API

The API describes itself at http://localhost:5080/openapi/v1.json. The repository has a copy in `api/openapi.json`, and the web app gets its TypeScript types from it. When you change an endpoint, a test fails until the copy is up to date. CI also checks the types.

1. Start the API and save the address above as `api/openapi.json`.
2. Create the types again. You need Node.js 24.15 or a later 24 version.

```
cd tools/api-types
npm install
npm run generate
```

## Run the web app

You need Node.js 24.15 or a later 24 version. Start the API first.

In the `web` folder, copy `.env.example` to `.env.local`. This file tells the web app where the API is. Then run:

```
cd web
npm install
npm run dev
```

Then open http://localhost:3000.

To run the tests, use `npm test` in the `web` folder.
