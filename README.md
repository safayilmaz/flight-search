# Flight search demo

This is a small flight search app for a made-up airline. All flights and prices are sample data. I'm still building it. So far there is an API that finds airports and flights, a program that creates sample flights, a web app that searches them and an MCP server, so that AI apps can search too.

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
dotnet restore
dotnet tool restore
dotnet ef database update --project src/Flights.Api
```

It has two tables and 15 airports. Run the last command again when there is a new migration.

Last, add the sample flights. This command also runs in the `api` folder:

```
dotnet run --project src/Flights.Generator
```

It adds flights for today and the next 332 days. Run it again on another day to add the new days, update prices and seats, and delete flights older than 30 days.

Now start the API again and open http://localhost:5080/api/airports?query=oslo. It should show Oslo Airport.

You can also search for flights. Change the date to a day in the next 330 days: http://localhost:5080/api/flights?from=OSL&to=HEL&date=2027-02-01&passengers=2

### Run the API tests

Run `dotnet test` in the `api` folder. The tests create their own temporary databases and delete them at the end, so they never change `flights`.

## Use it from an AI app

The API is also an MCP server. AI apps that support MCP can use its two tools, `search_airports` and `search_flights`. The tools only read, and there is no login. In Claude Code, add it with this command:

```
claude mcp add --transport http flight-search https://uknzjegffiw6ifbikcj3ksprh40sagky.lambda-url.eu-north-1.on.aws/mcp
```

Then ask for example: "What is the cheapest flight from Oslo to Helsinki next Friday?"

To use your own API, start it and take the address http://localhost:5080/mcp.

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

There are also tests that use the web app in a real browser. They need the `flights` database with its sample flights. They build the web app and start it themselves, so stop `npm run dev` first. The first command downloads the browser and is needed only once:

```
npx playwright install chromium
npm run test:e2e
```
