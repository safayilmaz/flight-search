// The mobile app uses these too, so no React or browser code here
import type { Airport } from "./client";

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
