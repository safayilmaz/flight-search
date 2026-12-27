import type {
  FlightPage,
  FlightSearch as Search,
} from "../../../shared/client";
import { getDirections, getSearchAddress } from "./flight-results";
import { readSearch } from "./search-query";

export let savedAnswers: Record<string, Result | undefined> = {};
export type Result = { page?: FlightPage; error?: unknown };

export function save(direction: Search, result?: Result) {
  savedAnswers = { ...savedAnswers, [getSearchAddress(direction)]: result };
  return savedAnswers;
}

export function findSavedFlight(id: string, query: string) {
  const search = readSearch(query, "");
  return (search ? getDirections(search) : [])
    .flatMap(
      (direction) =>
        savedAnswers[getSearchAddress(direction)]?.page?.items ?? [],
    )
    .find((flight) => flight.id === id);
}

export function hasFlights(result?: Result) {
  return result?.page !== undefined && result.page.items.length > 0;
}
