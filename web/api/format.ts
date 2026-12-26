// The mobile app uses these too, so no React or browser code here
import { type Airport, ApiError, type Flight } from "./client";

export const sorts = [
  { sort: undefined, title: "Lowest price" },
  { sort: "departure", title: "Earliest departure" },
] as const;

// Flights every day, and a week ahead still with free seats
export const sampleSearches = [
  {
    from: { iataCode: "OSL", city: "Oslo" },
    to: { iataCode: "HEL", city: "Helsinki" },
  },
  {
    from: { iataCode: "OSL", city: "Oslo" },
    to: { iataCode: "TOS", city: "Tromsø" },
  },
  {
    from: { iataCode: "CPH", city: "Copenhagen" },
    to: { iataCode: "LHR", city: "London" },
  },
];

export function getSampleDate() {
  return getDateInDays(7);
}

// Same rules as AirportSearch in the API, but one letter is enough
export function filterAirports(airports: Airport[], text: string) {
  const start = simplify(text);
  if (text && !start) {
    return [];
  }

  const hasWord = (words: string) =>
    ` ${simplify(words)}`.includes(` ${start}`);
  const getRank = ({ iataCode, city, name }: Airport) => {
    if (iataCode === start) {
      return 0;
    }
    if (hasWord(city)) {
      return 1;
    }
    return hasWord(iataCode) || hasWord(name) ? 2 : 3;
  };

  return airports
    .map((airport) => ({ airport, rank: getRank(airport) }))
    .filter(({ rank }) => rank < 3)
    .sort((one, other) => one.rank - other.rank)
    .map(({ airport }) => airport);
}

// Unicode splits "í" into a letter and an accent, but not "ø"
function simplify(text: string) {
  return text
    .normalize("NFD")
    .replace(/[^\p{L}\p{Nd} ]/gu, "")
    .toUpperCase()
    .replaceAll("Ø", "O")
    .trim();
}

export function getDateInDays(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  // The airline flies from Oslo, the server runs in UTC. Swedish dates look like 2027-01-31
  return date.toLocaleDateString("sv-SE", { timeZone: "Europe/Oslo" });
}

export function formatDay(time: string) {
  return new Date(time.slice(0, 10)).toLocaleDateString("en-GB", {
    dateStyle: "full",
    timeZone: "UTC",
  });
}

export function formatTimeZone(time: string, { timeZone }: Airport) {
  const name = new Date(time)
    .toLocaleDateString("en-GB", { timeZone, timeZoneName: "long" })
    // Not formatToParts, the iPhone app cuts the name into words
    .replace(/^[\d/, ]+/, "");
  return `${name}, UTC${time.slice(19)}`;
}

export function formatPart(date: string, part: Intl.DateTimeFormatOptions) {
  return new Date(date).toLocaleDateString("en-GB", {
    ...part,
    timeZone: "UTC",
  });
}

export function addDays(date: string, count: number) {
  const day = new Date(date);
  if (Number.isNaN(day.getTime())) {
    return "";
  }

  day.setUTCDate(day.getUTCDate() + count);
  return day.toISOString().slice(0, 10);
}

export function formatDuration({ departsAt, arrivesAt }: Flight) {
  const minutes = (Date.parse(arrivesAt) - Date.parse(departsAt)) / 60_000;
  const hours = Math.floor(minutes / 60);
  return [hours && `${hours} h`, minutes % 60 && `${minutes % 60} min`]
    .filter(Boolean)
    .join(" ");
}

export function formatPrice(
  { price, currency }: Pick<Flight, "price" | "currency">,
  passengers = 1,
  currencyDisplay: "symbol" | "name" = "symbol",
) {
  const total = price * passengers;
  return total.toLocaleString("en-GB", {
    style: "currency",
    currency,
    currencyDisplay,
    // Not trailingZeroDisplay, the iPhone app does not know it
    minimumFractionDigits: Number.isInteger(total) ? 0 : undefined,
  });
}

export function getSeatText({ seatsAvailable }: Flight, passengers: number) {
  if (seatsAvailable === 0) {
    return "Sold out";
  }

  return seatsAvailable < passengers
    ? `Only ${seatsAvailable} ${seatsAvailable === 1 ? "seat" : "seats"} left`
    : "";
}

export function getErrorText(error: unknown) {
  return error instanceof ApiError && error.status === 429
    ? "You sent many requests in a short time. Wait a minute and try again."
    : "Something went wrong. Please try again.";
}

export const demoText = "This is a demo, so you can't book this flight.";
