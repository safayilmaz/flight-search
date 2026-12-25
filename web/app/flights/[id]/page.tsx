import type { Metadata } from "next";
import { FlightDetails } from "./flight-details";

export const metadata: Metadata = { title: "Flight details" };

export default async function FlightPage({
  params,
  searchParams,
}: PageProps<"/flights/[id]">) {
  const { id } = await params;
  const query = new URLSearchParams(
    Object.entries(await searchParams).map(([name, value]) => [
      name,
      String(value),
    ]),
  );

  return <FlightDetails id={id} query={query.toString()} />;
}
