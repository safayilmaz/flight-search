import type { Trip } from "./flight-results";
import type { FlightSearch as Search } from "../../../shared/client";

export function readSearch(query: string, tomorrow: string): Trip | null {
  const params = new URLSearchParams(query);
  if (!params.has("from") && !params.has("to")) {
    return null;
  }

  return {
    from: params.get("from") ?? "",
    to: params.get("to") ?? "",
    date: params.get("date") ?? tomorrow,
    returnDate: params.get("returnDate") ?? undefined,
    passengers: Number(params.get("passengers") ?? 1),
    sort: params.get("sort") === "departure" ? "departure" : undefined,
  };
}

export function isReturnTooEarly({ date, returnDate = "" }: Trip) {
  return Date.parse(returnDate) < Date.parse(date);
}

export function getOrders(search: Search): Search[] {
  return [search, { ...search, sort: search.sort ? undefined : "departure" }];
}
