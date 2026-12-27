# Flight search demo

Flight search for a made-up airline: website, mobile app and API. Built with .NET, Next.js, React Native and AWS, with MCP support. Try it at https://safa-flight-search.vercel.app.

![The website with four flights from Oslo to Bergen on 8 January 2027 for 2 passengers](docs/site.webp)

## Parts

| Folder | What it does | Built with |
| --- | --- | --- |
| `web` | The website | Next.js, React, TypeScript, Tailwind CSS |
| `web/e2e` | Tests the website in a real browser | Playwright, axe |
| `mobile` | The app for iPhone and Android, so far only tried on an iPhone | Expo, React Native, TypeScript |
| `shared` | The code for the API, dates and prices that the website and the app both use | TypeScript |
| `api/src/Flights.Api` | Finds airports and flights for the website, the mobile app and AI apps | .NET 10, ASP.NET Core, EF Core, PostgreSQL, MCP |
| `api/src/Flights.Generator` | Creates the sample flights | .NET 10, EF Core |
| `api/tests` | Tests the API and the sample flights | xUnit |
| `infra` | Sets up AWS and the users of the live database | CloudFormation, SQL |
| `.github/workflows` | Tests every change, updates the live API and the live flights | GitHub Actions |

## How it works

The website runs in your browser and asks the API for flights. The API checks the input and reads the flights from a PostgreSQL database. The API can only read, it never changes a flight. Its [OpenAPI description](https://uknzjegffiw6ifbikcj3ksprh40sagky.lambda-url.eu-north-1.on.aws/openapi/v1.json) shows what you can ask.

All flights and prices are sample data. Once a day, a program adds a new day, changes prices and free seats, and deletes old flights. You can search and open a flight, but you can't book it.

The website runs on Vercel, the API on AWS Lambda and the database on Supabase. When nobody has used the API for a while, the first search takes a few seconds.

After a merge, GitHub Actions updates the live API, but only when all tests pass.

## Use it from Claude

The API is also an MCP server, so Claude and other AI apps can search the flights. They can only read, and there is no login. In Claude Code, add it with this command:

```
claude mcp add --transport http flight-search https://uknzjegffiw6ifbikcj3ksprh40sagky.lambda-url.eu-north-1.on.aws/mcp
```

Then ask for example: "Use the flight search demo: what is the cheapest flight from Oslo to Bergen next Friday for two people, and what are the other options that day?"

Or ask about a whole month: "Use the flight search demo: when is the cheapest day to fly from Oslo to Tromsø next month?"

![Claude names the cheapest flight from Oslo to Bergen and lists the three other flights](web/public/claude.webp)

The website shows the same flights for the search in the picture.

## Mobile app

The app finds one-way flights with the same API as the website. You choose the airports, the date and the number of passengers. Then you see the cheapest price of seven days and the flights of one day, and a tap opens the details of a flight. The app and the website share the code for the API, dates and prices.

<p>
  <img src="web/public/mobile-search.webp" alt="The app with a search from Oslo to Helsinki on 2 January 2027 for 1 passenger" width="32%">
  <img src="web/public/mobile-flights.webp" alt="The two flights of this search, below the lowest prices of the days around it" width="32%">
  <img src="web/public/mobile-details.webp" alt="The flight at 08:00, with its airports, free seats and price" width="32%">
</p>

The pictures show a search from Oslo to Helsinki on 2 January 2027 for one passenger.

The code is for iPhone and Android, but so far I have only tried the app on an iPhone. It is not in an app store. To start it, see [Start the mobile app](#4-start-the-mobile-app).

## Run it on your computer

You need the .NET 10 SDK, PostgreSQL 17 and Node.js 24.15 or a later 24 version. Then get the code:

```
git clone https://github.com/safayilmaz/flight-search.git
cd flight-search
```

### 1. Create the database

Use PowerShell for this part. On Windows, first tell it where the PostgreSQL programs are:

```powershell
$env:Path += ";C:\Program Files\PostgreSQL\17\bin"
```

Create a database user for this project. The command asks twice for a new password for `flights_dev`, and then for the password of `postgres`. Use only letters and digits in the new password.

```powershell
createuser --username=postgres --createdb --pwprompt flights_dev
```

Save the connection string with `dotnet user-secrets`, which keeps it outside the repository. Run these lines one by one and type the password of `flights_dev` again:

```powershell
cd api
$secure = Read-Host "flights_dev password" -AsSecureString
$plain = [System.Net.NetworkCredential]::new('', $secure).Password
@{ 'ConnectionStrings:Flights' = "Host=localhost;Database=flights;Username=flights_dev;Password=$plain" } | ConvertTo-Json | dotnet user-secrets set --project src/Flights.Api
Remove-Variable plain, secure
```

Stay in the `api` folder. Create the database and add the sample flights:

```
dotnet restore
dotnet tool restore
dotnet ef database update --project src/Flights.Api
dotnet run --project src/Flights.Generator
```

The third command first shows a `fail` line, because the database `flights` does not exist yet. That is normal. It creates the database and ends with `Done.`

The last command adds flights for today and the next 332 days. Run it again on another day to add the new days.

### 2. Start the API

Run this in the `api` folder:

```
dotnet run --project src/Flights.Api
```

Then open http://localhost:5080/api/airports?query=oslo. It should show Oslo Airport.

### 3. Start the website

Open a second terminal in the `web` folder:

```
cp .env.example .env.local
npm install
npm run dev
```

Then open http://localhost:3000. The file `.env.local` tells the website where the API is.

### 4. Start the mobile app

You need the [Expo Go](https://expo.dev/go) app on your phone and an Expo account. The app uses the live API, so it only needs Node.js and the code, not steps 1 to 3. Run this in the `mobile` folder:

```
cp .env.example .env.local
npm install
npx expo login
npx expo start
```

Log in to Expo Go with the same account. The phone and the computer must be in the same network. Then scan the QR code in the terminal with the camera of the phone.

## Tests

- `dotnet test` in the `api` folder. It needs the database user from step 1. The tests create their own databases and delete them at the end.
- `npm test` in the `web` folder and in the `mobile` folder. The tests of the app run twice: as on an iPhone and as on Android.
- `npm run test:e2e` in the `web` folder. It uses the website in a real browser and needs the sample flights. It builds and starts the website itself, so stop `npm run dev` first. Run `npx playwright install chromium` once before the first time.
