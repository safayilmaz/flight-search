// By hand, change together with the API. The mobile app uses this file too
export type Airport = {
  iataCode: string;
  name: string;
  city: string;
  country: string;
  timeZone: string;
};

export type Flight = {
  id: string;
  flightNumber: string;
  from: Airport;
  to: Airport;
  departsAt: string;
  arrivesAt: string;
  price: number;
  currency: string;
  seatsAvailable: number;
};

export type FlightPage = {
  items: Flight[];
  page: number;
  pageSize: number;
  totalCount: number;
};

// No price: no flight has enough seats
export type DayPrice = { date: string } & (
  { price: number; currency: string } | { price: null; currency: null }
);

export type FlightSearch = {
  from: string;
  to: string;
  date: string;
  passengers?: number;
  sort?: "price" | "departure" | "duration";
};

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly fieldErrors: Record<string, string[]>,
  ) {
    super(`The API answered with status ${status}`);
  }
}

export function getAirports() {
  return get<Airport[]>("/api/airports", {});
}

export function searchFlights(search: FlightSearch, signal?: AbortSignal) {
  return get<FlightPage>("/api/flights", search, signal);
}

export function findCheapestDays(
  search: Pick<FlightSearch, "from" | "to" | "passengers"> & {
    startDate: string;
    endDate: string;
  },
  signal?: AbortSignal,
) {
  return get<{ days: DayPrice[] }>(
    "/api/flights/cheapest-days",
    search,
    signal,
  );
}

export function getFlight(id: string, signal?: AbortSignal) {
  return get<Flight>(`/api/flights/${encodeURIComponent(id)}`, {}, signal);
}

async function get<Answer>(
  path: string,
  query: Record<string, string | number | undefined>,
  signal?: AbortSignal,
): Promise<Answer> {
  const apiUrl =
    process.env.NEXT_PUBLIC_API_URL ?? process.env.EXPO_PUBLIC_API_URL;
  if (!apiUrl) {
    throw new Error(
      "Set NEXT_PUBLIC_API_URL or EXPO_PUBLIC_API_URL, as in .env.example",
    );
  }

  const url = new URL(path, apiUrl);
  for (const [name, value] of Object.entries(query)) {
    if (value !== undefined) {
      url.searchParams.set(name, String(value));
    }
  }

  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new ApiError(response.status, await readFieldErrors(response));
  }

  return response.json();
}

async function readFieldErrors(response: Response) {
  // Lambda errors have another format or no JSON at all
  const contentType = response.headers.get("Content-Type") ?? "";
  if (!contentType.startsWith("application/problem+json")) {
    return {};
  }

  const problem: { errors?: Record<string, string[]> } = await response.json();
  return problem.errors ?? {};
}
