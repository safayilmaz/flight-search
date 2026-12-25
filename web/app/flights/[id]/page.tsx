import type { Metadata } from "next";
import { FlightDetails } from "./flight-details";

export const metadata: Metadata = { title: "Flight details" };

export default async function FlightPage({
  params,
  searchParams,
}: PageProps<"/flights/[id]">) {
  const { id } = await params;
  const { passengers, sort } = await searchParams;

  return (
    <FlightDetails
      id={id}
      passengers={Number(passengers ?? 1)}
      sort={sort === "departure" ? sort : undefined}
    />
  );
}
