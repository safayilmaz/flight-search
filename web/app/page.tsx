import { headers } from "next/headers";
import { FlightSearch } from "./flight-search";
import { Intro } from "./intro";

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const params = await searchParams;
  const read = (name: string) => [params[name]].flat()[0];
  const tomorrow = getDateInDays(1);

  const hasSearch = "from" in params || "to" in params;
  const search = hasSearch
    ? {
        from: read("from") ?? "",
        to: read("to") ?? "",
        date: read("date") ?? tomorrow,
        returnDate: read("returnDate"),
        passengers: Number(read("passengers") ?? 1),
        sort: read("sort") === "departure" ? ("departure" as const) : undefined,
        page: read("page") ? Number(read("page")) : undefined,
      }
    : null;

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
          search={search}
          tomorrow={tomorrow}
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
