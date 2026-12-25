import { headers } from "next/headers";
import { FlightSearch } from "./flight-search";
import { Intro } from "./intro";

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const params = await searchParams;
  const hasSearch = "from" in params || "to" in params;

  // The link on the "not found" page loads the whole site again, so the intro itself cannot see this.
  const request = await headers();
  const isFromOurSite =
    URL.parse(request.get("referer") ?? "")?.host === request.get("host");

  return (
    <>
      {!hasSearch && !isFromOurSite && <Intro />}
      <main className="mx-auto w-full max-w-5xl grow px-4 py-10 sm:py-16">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Flight search
        </h1>
        <p className="mt-3 text-muted">
          A demo with a made-up airline. All flights and prices are sample data.
        </p>
        <FlightSearch
          tomorrow={getDateInDays(1)}
          sampleDate={getDateInDays(7)}
        />
      </main>
    </>
  );
}

function getDateInDays(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  // The server runs in UTC, but the airline flies from Oslo. Swedish dates look like 2027-01-31.
  return date.toLocaleDateString("sv-SE", { timeZone: "Europe/Oslo" });
}
