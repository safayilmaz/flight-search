import {
  act,
  cleanup,
  type Screen,
  render,
  screen,
} from "@testing-library/react";
import axe from "axe-core";
import { afterEach, beforeEach, expect, vi } from "vitest";
import type { Airport, Flight } from "../../shared/client";

export const oslo: Airport = {
  iataCode: "OSL",
  name: "Oslo Airport",
  city: "Oslo",
  country: "Norway",
  timeZone: "Europe/Oslo",
};
export const newYork: Airport = {
  iataCode: "JFK",
  name: "John F. Kennedy International Airport",
  city: "New York",
  country: "United States",
  timeZone: "America/New_York",
};
export const tromso: Airport = {
  iataCode: "TOS",
  name: "Tromsø Airport",
  city: "Tromsø",
  country: "Norway",
  timeZone: "Europe/Oslo",
};
export const airports = [newYork, oslo, tromso];
export const flight: Flight = {
  id: "ZZ101-2027-07-15",
  flightNumber: "ZZ101",
  from: oslo,
  to: newYork,
  departsAt: "2027-07-15T00:30:00+02:00",
  arrivesAt: "2027-07-15T02:35:00-04:00",
  price: 412.5,
  currency: "EUR",
  seatsAvailable: 9,
};
export const flightBack: Flight = {
  ...flight,
  id: "ZZ102-2027-07-22",
  flightNumber: "ZZ102",
  from: newYork,
  to: oslo,
  departsAt: "2027-07-22T18:00:00-04:00",
  arrivesAt: "2027-07-23T07:30:00+02:00",
};

export async function openPage(address = "/") {
  window.history.replaceState(null, "", address);
  const { default: Page } = await import("../app/page");
  const { container } = render(await Page());
  await wait(600);
  return container;
}

export const wait = (milliseconds: number) =>
  act(() => vi.advanceTimersByTimeAsync(milliseconds));

export function readForm() {
  const form = document.querySelector("form") ?? undefined;
  return Object.fromEntries(new FormData(form));
}

export const roundTrip =
  "/?from=OSL&to=JFK&date=2027-07-15&returnDate=2027-07-22&passengers=1";

export const fetchMock = vi.fn<(url: URL) => Promise<Response>>();

beforeEach(() => {
  // The page keeps the airports, so every test loads it again
  vi.resetModules();
  // Already 26 December in Oslo
  vi.stubEnv("TZ", "UTC");
  vi.useFakeTimers({ now: new Date("2026-12-25T23:30:00Z") });
  vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.example.com");
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

export const daysPath = "/api/flights/cheapest-days";

export function answerFlights(
  answer: (url: URL) => Response | Promise<Response>,
  answerDays = (url: URL): Response | Promise<Response> =>
    Response.json({ days: getDays(url, () => 100) }),
) {
  fetchMock.mockImplementation(async (url) => {
    if (url.pathname === "/api/airports") {
      return Response.json(airports);
    }
    return url.pathname === daysPath ? answerDays(url) : answer(url);
  });
}

export function getDays(url: URL, getPrice: (date: string) => number | null) {
  const days = [];
  for (
    const day = new Date(url.searchParams.get("startDate") ?? "");
    day <= new Date(url.searchParams.get("endDate") ?? "");
    day.setUTCDate(day.getUTCDate() + 1)
  ) {
    const date = day.toISOString().slice(0, 10);
    // Like the API: no past days, at most 330 days ahead
    if (date >= "2026-12-26" && date <= "2027-11-21") {
      const price = getPrice(date);
      days.push({ date, price, currency: price === null ? null : "EUR" });
    }
  }
  return days;
}

export function pageOf(...items: Flight[]) {
  return () =>
    Response.json({ items, page: 1, pageSize: 20, totalCount: items.length });
}

export function answerRoundTrip(
  outbound: () => Response | Promise<Response>,
  back: () => Response | Promise<Response>,
) {
  answerFlights((url) =>
    url.searchParams.get("from") === "OSL" ? outbound() : back(),
  );
}

export function readTitles() {
  return screen
    .getAllByRole("heading", { level: 2 })
    .filter((title) => title.textContent !== "Try one of these searches")
    .map((title) => title.parentElement?.textContent);
}

export function readLinks(area: Pick<Screen, "queryAllByRole">) {
  return area
    .queryAllByRole("link")
    .map((link) => [link.textContent, link.getAttribute("href")]);
}

export async function expectNoViolations(container: HTMLElement) {
  vi.useRealTimers();
  // jsdom does not draw the page, so axe cannot measure the contrast
  const { violations } = await axe.run(container, {
    rules: { "color-contrast": { enabled: false } },
  });
  expect(violations).toEqual([]);
}
