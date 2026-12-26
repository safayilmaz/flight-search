// The mobile app uses these too, so no React or browser code here
import { type DayPrice, type FlightSearch, findCheapestDays } from "./client";
import { addDays } from "./format";

// 31 days in one request, so most clicks need no new one
const daysAround = 15;
// Asks early, so the next click already has its prices
const minDaysAround = 6;

// The API can send fewer days than we asked for, so the dates are saved too
export type Period = { startDate: string; endDate: string; days: DayPrice[] };

export function isCovered(date: string, period?: Period) {
  return (
    period !== undefined &&
    addDays(date, -minDaysAround) >= period.startDate &&
    addDays(date, minDaysAround) <= period.endDate
  );
}

export async function loadPeriod(
  { from, to, date, passengers }: FlightSearch,
  old: Period | undefined,
  signal: AbortSignal,
): Promise<Period> {
  const startDate = addDays(date, -daysAround);
  const endDate = addDays(date, daysAround);
  return (
    findCheapestDays({ from, to, startDate, endDate, passengers }, signal)
      .then(({ days }) => days)
      // Everything else works without prices, so no error message
      .catch(() => old?.days ?? [])
      .then((days) => ({ startDate, endDate, days }))
  );
}

// Seven days with the chosen one in the middle, if there are enough before it
export function getWeek(days: DayPrice[], chosen: string) {
  const position = days.findIndex(({ date }) => date === chosen);
  const start = Math.max(0, Math.min(position - 3, days.length - 7));
  const week = position < 0 ? [] : days.slice(start, start + 7);

  const prices = week.flatMap(({ price }) => price ?? []);
  const lowest = Math.min(...prices);
  const hasCheapest = prices.some((price) => price > lowest);
  return week.map((day) => ({
    ...day,
    isCheapest: hasCheapest && day.price === lowest,
  }));
}
