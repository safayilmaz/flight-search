import type { FlightSearch as Search } from "../../../shared/client";

// The API knows only one direction, so a round trip is two searches
export type Trip = Search & { returnDate?: string };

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

export function getSearchAddress(search: Trip, path = "/") {
  const { from, to, date, returnDate, passengers = 1, sort } = search;
  const query = new URLSearchParams({
    from,
    to,
    date,
    ...(returnDate !== undefined && { returnDate }),
    passengers: String(passengers),
    ...(sort && { sort }),
  });
  return `${path}?${query}`;
}

export function getDirections({ returnDate, ...search }: Trip): Search[] {
  if (returnDate === undefined) {
    return [search];
  }

  const { from, to } = search;
  return [search, { ...search, from: to, to: from, date: returnDate }];
}
