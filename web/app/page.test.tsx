import {
  act,
  cleanup,
  fireEvent,
  type Screen,
  render,
  screen,
  within,
} from "@testing-library/react";
import axe from "axe-core";
import type * as NextServer from "next/server";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Airport, Flight } from "../api/client";
import { proxy } from "../proxy";
import { filterAirports } from "./fields";

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof NextServer>()),
  connection: async () => {},
}));
vi.mock("next/navigation", () => ({
  usePathname: () => window.location.pathname,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

const oslo: Airport = {
  iataCode: "OSL",
  name: "Oslo Airport",
  city: "Oslo",
  country: "Norway",
  timeZone: "Europe/Oslo",
};
const newYork: Airport = {
  iataCode: "JFK",
  name: "John F. Kennedy International Airport",
  city: "New York",
  country: "United States",
  timeZone: "America/New_York",
};
const tromso: Airport = {
  iataCode: "TOS",
  name: "Tromsø Airport",
  city: "Tromsø",
  country: "Norway",
  timeZone: "Europe/Oslo",
};
const airports = [newYork, oslo, tromso];
const flight: Flight = {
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
const flightBack: Flight = {
  ...flight,
  id: "ZZ102-2027-07-22",
  flightNumber: "ZZ102",
  from: newYork,
  to: oslo,
  departsAt: "2027-07-22T18:00:00-04:00",
  arrivesAt: "2027-07-23T07:30:00+02:00",
};
const roundTrip =
  "/?from=OSL&to=JFK&date=2027-07-15&returnDate=2027-07-22&passengers=1";

const fetchMock = vi.fn<(url: URL) => Promise<Response>>();

beforeEach(() => {
  // The page keeps the airports until the visitor closes the site, so every test loads it again.
  vi.resetModules();
  // The server runs in UTC. In Oslo it is already 26 December.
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

const daysPath = "/api/flights/cheapest-days";

function answerFlights(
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

function getDays(url: URL, getPrice: (date: string) => number | null) {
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

function pageOf(...items: Flight[]) {
  return () =>
    Response.json({ items, page: 1, pageSize: 20, totalCount: items.length });
}

function answerRoundTrip(
  outbound: () => Response | Promise<Response>,
  back: () => Response | Promise<Response>,
) {
  answerFlights((url) =>
    url.searchParams.get("from") === "OSL" ? outbound() : back(),
  );
}

async function openPage(address = "/") {
  window.history.replaceState(null, "", address);
  const { default: Page } = await import("./page");
  const { container } = render(await Page());
  // The plane stays for 600 ms.
  await wait(600);
  return container;
}

const wait = (milliseconds: number) =>
  act(() => vi.advanceTimersByTimeAsync(milliseconds));

function readForm() {
  const form = document.querySelector("form") ?? undefined;
  return Object.fromEntries(new FormData(form));
}

// The number of passengers also has options, so this looks only in the list of airports.
function readOptions(filter = {}) {
  return within(screen.getByRole("listbox"))
    .getAllByRole("option", filter)
    .map((option) => option.textContent);
}

// Every title together with the text below it.
function readTitles() {
  return screen
    .getAllByRole("heading", { level: 2 })
    .filter((title) => title.textContent !== "Try one of these searches")
    .map((title) => title.parentElement?.textContent);
}

function readError(field: HTMLElement) {
  const id = field.getAttribute("aria-describedby");
  return id ? document.getElementById(id)?.textContent : undefined;
}

function readLinks(area: Pick<Screen, "queryAllByRole">) {
  return area
    .queryAllByRole("link")
    .map((link) => [link.textContent, link.getAttribute("href")]);
}

async function expectNoViolations(container: HTMLElement) {
  vi.useRealTimers();
  // jsdom does not draw the page, so axe cannot measure the contrast here.
  const { violations } = await axe.run(container, {
    rules: { "color-contrast": { enabled: false } },
  });
  expect(violations).toEqual([]);
}

test("starts with tomorrow, one passenger and three searches to try", async () => {
  answerFlights(pageOf());

  const container = await openPage();

  expect(readForm()).toEqual({
    from: "",
    to: "",
    date: "2026-12-27",
    passengers: "1",
  });
  expect(
    screen.getAllByRole("link").map((link) => link.getAttribute("href")),
  ).toEqual([
    "/?from=OSL&to=HEL&date=2027-01-02&passengers=1",
    "/?from=OSL&to=TOS&date=2027-01-02&passengers=1",
    "/?from=CPH&to=LHR&date=2027-01-02&passengers=1",
  ]);
  expect(fetchMock.mock.calls.map(([url]) => url.href)).toEqual([
    "https://api.example.com/api/airports",
  ]);
  await expectNoViolations(container);
});

test.each([
  ["Tromso", ["TOS"]],
  ["TROMSØ", ["TOS"]],
  ["reykjavi\u0301k", ["KEF"]],
  ["keflavik", ["KEF"]],
  ["  new york ", ["JFK"]],
  ["john f kennedy", ["JFK"]],
  ["İstanbul", ["IST"]],
  ["ıst", ["IST"]],
  ["o", ["OSL"]],
  ["ber", ["BER", "BGO", "AAA"]],
  ["ondon", []],
  ["!!", []],
  ["", ["AAA", "BGO", "IST", "JFK", "OSL", "KEF", "TOS", "BER"]],
])("finds the same airports as the API for %j", (text, expected) => {
  const all = [
    { ...oslo, iataCode: "AAA", city: "Aberdeen", name: "Bergen Road Airport" },
    { ...oslo, iataCode: "BGO", city: "Bergen", name: "Bergen Airport" },
    { ...oslo, iataCode: "IST", city: "Istanbul", name: "Istanbul Airport" },
    newYork,
    oslo,
    { ...oslo, iataCode: "KEF", city: "Reykjavík", name: "Keflavík Airport" },
    tromso,
    { ...oslo, iataCode: "BER", city: "Zurich", name: "Zurich Airport" },
  ];

  expect(filterAirports(all, text).map(({ iataCode }) => iataCode)).toEqual(
    expected,
  );
});

test("chooses an airport with the keyboard", async () => {
  answerFlights(pageOf());
  const container = await openPage();
  const field = screen.getByRole("combobox", { name: "From" });

  field.focus();
  expect(screen.queryByRole("listbox")).toBeNull();
  fireEvent.change(field, { target: { value: "o" } });
  expect(readOptions({ selected: true })).toEqual(["Oslo, NorwayOSL"]);

  fireEvent.keyDown(field, { key: "Escape" });
  fireEvent.keyDown(field, { key: "ArrowDown" });
  expect(readOptions()).toHaveLength(3);
  fireEvent.keyDown(field, { key: "ArrowUp" });
  const active = field.getAttribute("aria-activedescendant") ?? "";
  expect(document.getElementById(active)?.textContent).toBe(
    "Tromsø, NorwayTOS",
  );
  fireEvent.keyDown(field, { key: "Enter" });

  expect(field).toHaveProperty("value", "Tromsø (TOS)");
  expect(readForm().from).toBe("TOS");
  expect(screen.queryByRole("listbox")).toBeNull();
  await expectNoViolations(container);
});

test("shows all airports after a click and marks the chosen one", async () => {
  answerFlights(pageOf(flight));
  const container = await openPage("/?from=OSL&to=JFK&date=2027-07-15");

  fireEvent.click(screen.getByRole("combobox", { name: "From" }));

  expect(readOptions()).toEqual([
    "New York, United StatesJFK",
    "Oslo, NorwayOSL",
    "Tromsø, NorwayTOS",
  ]);
  expect(readOptions({ selected: true })).toEqual(["Oslo, NorwayOSL"]);
  await expectNoViolations(container);
});

test.each([
  ["nothing", "", "Oslo (OSL)", "OSL"],
  ["a city", "tromso", "Tromsø (TOS)", "TOS"],
  ["an unknown city", "paris", "paris", "paris"],
])("leaves the field after typing %s", async (_, text, title, value) => {
  answerFlights(pageOf(flight));
  await openPage("/?from=OSL&to=JFK&date=2027-07-15");
  const field = screen.getByRole("combobox", { name: "From" });

  fireEvent.click(field);
  if (text) {
    fireEvent.change(field, { target: { value: text } });
  } else {
    fireEvent.keyDown(field, { key: "ArrowDown" });
  }
  fireEvent.blur(field);

  expect(field).toHaveProperty("value", title);
  expect(readForm().from).toBe(value);
  expect(screen.queryByRole("listbox")).toBeNull();
});

test("goes back to the old airport with Escape", async () => {
  answerFlights(pageOf(flight));
  await openPage("/?from=OSL&to=JFK&date=2027-07-15");
  const field = screen.getByRole("combobox", { name: "From" });

  fireEvent.change(field, { target: { value: "tromso" } });
  fireEvent.keyDown(field, { key: "Escape" });

  expect(field).toHaveProperty("value", "Oslo (OSL)");
  expect(readForm().from).toBe("OSL");
});

test("opens the list by itself when the airports arrive", async () => {
  const answer = Promise.withResolvers<Response>();
  fetchMock.mockReturnValue(answer.promise);
  const container = await openPage();

  fireEvent.click(screen.getByRole("combobox", { name: "To" }));
  expect(screen.getByText("Loading airports…")).toBeDefined();

  answer.resolve(Response.json(airports));
  await wait(0);
  expect(readOptions()).toHaveLength(3);
  expect(screen.queryByText("Loading airports…")).toBeNull();
  await expectNoViolations(container);
});

test("takes a code when the airports do not load", async () => {
  fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
  const container = await openPage();
  const field = screen.getByRole("combobox", { name: "From" });

  fireEvent.change(field, { target: { value: "OSL" } });
  expect(screen.getByText(/Use a code, like OSL/)).toBeDefined();
  fireEvent.blur(field);

  expect(readForm().from).toBe("OSL");
  await expectNoViolations(container);
});

test("shows the flights with local times and the seats that are left", async () => {
  answerFlights(
    pageOf(
      flight,
      { ...flight, id: "A", price: 219, seatsAvailable: 2 },
      { ...flight, id: "B", seatsAvailable: 1 },
      {
        ...flight,
        id: "C",
        seatsAvailable: 0,
        arrivesAt: "2027-07-16T00:30:00-04:00",
      },
    ),
  );

  const container = await openPage(
    "/?from=OSL&to=JFK&date=2027-07-15&passengers=3",
  );

  expect(
    screen
      .getAllByRole("combobox")
      .map((field) => "value" in field && field.value),
  ).toEqual(["Oslo (OSL)", "New York (JFK)", "3"]);
  expect(
    screen.getByRole("heading", { name: "Oslo to New York" }).parentElement
      ?.textContent,
  ).toContain("4 flights on Thursday, 15 July 2027. Prices are per passenger.");

  const list = within(screen.getByRole("list"));
  const rows = list.getAllByRole("listitem").map((row) => row.textContent);
  expect(rows[0]).toBe(
    "Departs 00:30OSL8 h 5 minArrives 02:35JFKFlight ZZ101€412.50",
  );
  expect(rows[1]).toContain("€219Only 2 seats left");
  expect(rows[2]).toContain("Only 1 seat left");
  expect(rows[3]).toContain("Sold out");
  expect(rows[3]).toContain("30 hArrives 00:30JFK +1 day");
  // Only the first flight has enough seats for three passengers.
  expect(readLinks(list)).toEqual([
    [
      "Flight ZZ101",
      "/flights/ZZ101-2027-07-15?from=OSL&to=JFK&date=2027-07-15&passengers=3",
    ],
  ]);
  await expectNoViolations(container);
});

test("answers a click at once and shows the plane for 600 ms", async () => {
  answerFlights(pageOf(flight));
  await openPage();

  fireEvent.click(screen.getByRole("link", { name: "Oslo to Helsinki" }));

  const button = screen.getByRole("button", { name: "Searching…" });
  expect(document.activeElement).toBe(button);
  expect(screen.getByText("Searching for flights…")).toBeDefined();
  expect(window.location.search).toBe(
    "?from=OSL&to=HEL&date=2027-01-02&passengers=1",
  );
  await wait(590);
  expect(screen.queryByRole("listitem")).toBeNull();
  await wait(10);
  expect(screen.getAllByRole("listitem")).toHaveLength(1);

  // The form has not changed, but the button still starts a new search.
  fireEvent.click(screen.getByRole("button", { name: "Search flights" }));
  expect(screen.getByRole("button", { name: "Searching…" })).toBeDefined();
  expect(screen.queryByRole("listitem")).toBeNull();
  await wait(600);
  expect(screen.getAllByRole("listitem")).toHaveLength(1);
  expect(
    fetchMock.mock.calls.filter(([url]) => url.pathname === "/api/flights"),
  ).toHaveLength(2);
});

test("keeps the old order until the new one is here", async () => {
  const later = { ...flight, id: "A", flightNumber: "ZZ105" };
  answerFlights(pageOf(flight, later));
  await openPage("/?from=OSL&to=JFK&date=2027-07-15");
  const readFlights = () =>
    screen.getAllByRole("link", { name: /Flight/ }).map((a) => a.textContent);
  answerFlights(async () => {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    return pageOf(later, flight)();
  });

  fireEvent.click(screen.getByRole("link", { name: "Earliest departure" }));

  const sorts = within(screen.getByRole("navigation", { name: "Sort by" }));
  expect(sorts.getByRole("link", { current: true }).textContent).toBe(
    "Earliest departure",
  );
  await wait(1990);
  expect(readFlights()).toEqual(["Flight ZZ101", "Flight ZZ105"]);
  expect(screen.getByRole("list").ariaBusy).toBe("true");
  expect(screen.queryByText("Searching for flights…")).toBeNull();
  await wait(10);
  expect(readFlights()).toEqual(["Flight ZZ105", "Flight ZZ101"]);

  // Both orders are here now, so nobody waits again.
  fetchMock.mockClear();
  fireEvent.click(screen.getByRole("link", { name: "Lowest price" }));
  expect(readFlights()).toEqual(["Flight ZZ101", "Flight ZZ105"]);
  expect(fetchMock).not.toHaveBeenCalled();
});

test("sorts the flights", async () => {
  answerFlights(pageOf(flight, { ...flight, id: "A", seatsAvailable: 0 }));

  const search = "/?from=OSL&to=JFK&date=2027-07-15&passengers=1";
  const container = await openPage(`${search}&sort=departure`);

  expect(fetchMock.mock.calls.map(([url]) => url.search)).toContain(
    "?from=OSL&to=JFK&date=2027-07-15&passengers=1&sort=departure",
  );
  const sorts = within(screen.getByRole("navigation", { name: "Sort by" }));
  expect(readLinks(sorts)).toEqual([
    ["Lowest price", search],
    ["Earliest departure", `${search}&sort=departure`],
  ]);
  expect(sorts.getByRole("link", { current: true }).textContent).toBe(
    "Earliest departure",
  );
  expect(readLinks(within(screen.getByRole("list")))).toEqual([
    [
      "Flight ZZ101",
      "/flights/ZZ101-2027-07-15?from=OSL&to=JFK&date=2027-07-15&passengers=1&sort=departure",
    ],
  ]);
  // A new search keeps the sort.
  expect(readForm()).toMatchObject({ sort: "departure" });
  await expectNoViolations(container);
});

test("lists both directions of a round trip", async () => {
  answerRoundTrip(pageOf(flight, { ...flight, id: "A" }), pageOf(flightBack));

  const container = await openPage(roundTrip);

  expect(
    fetchMock.mock.calls
      .filter(([url]) => url.pathname === "/api/flights")
      .map(([url]) => url.search),
  ).toEqual([
    "?from=OSL&to=JFK&date=2027-07-15&passengers=1",
    "?from=JFK&to=OSL&date=2027-07-22&passengers=1",
  ]);
  expect(readTitles()).toEqual([
    "Outbound: Oslo to New York2 flights on Thursday, 15 July 2027. Prices are per passenger.",
    "Return: New York to Oslo1 flight on Thursday, 22 July 2027.",
  ]);
  const lists = screen.getAllByRole("list");
  expect(readLinks(within(lists[1]))).toEqual([
    ["Flight ZZ102", roundTrip.replace("/?", "/flights/ZZ102-2027-07-22?")],
  ]);
  expect(readLinks(within(screen.getByRole("navigation")))).toEqual([
    ["Lowest price", roundTrip],
    ["Earliest departure", `${roundTrip}&sort=departure`],
  ]);
  await expectNoViolations(container);
});

const july = "/?from=OSL&to=JFK&date=2027-07-15&passengers=1";
const getStrips = () => screen.getAllByRole("group", { name: /Lowest price/ });
const readDays = (strip = getStrips()[0]) =>
  within(strip)
    .getAllByRole("link")
    .map((day) => day.textContent);
const countRequests = (path: string) =>
  fetchMock.mock.calls.filter(([url]) => url.pathname === path).length;

test("shows the lowest price of seven days with the chosen day in the middle", async () => {
  const prices: Record<string, number | null> = {
    // Cheaper, but not one of the seven days
    "2027-07-11": 10,
    "2027-07-13": 90.5,
    "2027-07-14": null,
    "2027-07-17": 90.5,
  };
  answerFlights(pageOf(flight), (url) =>
    Response.json({
      days: getDays(
        url,
        (date) => prices[date] ?? (date in prices ? null : 120),
      ),
    }),
  );

  const container = await openPage(`${july}&sort=departure`);

  expect(readDays()).toEqual([
    "Mon 12 July€120",
    "Tue 13 July€90.50Cheapest",
    "Wed 14 July– No price ",
    "Thu 15 July€120",
    "Fri 16 July€120",
    "Sat 17 July€90.50Cheapest",
    "Sun 18 July€120",
  ]);
  const strip = within(getStrips()[0]);
  expect(strip.getByRole("link", { current: true }).textContent).toContain(
    "Thu 15 July",
  );
  expect(readLinks(strip)[1][1]).toBe(
    `${july.replace("07-15", "07-13")}&sort=departure`,
  );
  expect(
    fetchMock.mock.calls
      .filter(([url]) => url.pathname === daysPath)
      .map(([url]) => url.search),
  ).toEqual([
    "?from=OSL&to=JFK&startDate=2027-06-30&endDate=2027-07-30&passengers=1",
  ]);
  await expectNoViolations(container);
});

test.each([
  ["tomorrow", "2026-12-27", "Sat 26 December€100", "Fri 1 January€100"],
  ["the last day", "2027-11-21", "Mon 15 November€100", "Sun 21 November€100"],
])("shows seven days for %s", async (_, date, first, last) => {
  answerFlights(pageOf(flight));

  await openPage(july.replace("2027-07-15", date));

  const days = readDays();
  expect(days).toHaveLength(7);
  expect([days[0], days[6]]).toEqual([first, last]);
  // Same price every day
  expect(days.join()).not.toContain("Cheapest");
});

test("shows the flights before the prices of the days, and also without them", async () => {
  const answer = Promise.withResolvers<Response>();
  answerFlights(pageOf(flight), () => answer.promise);
  await openPage(july);

  expect(screen.getAllByRole("listitem")).toHaveLength(1);
  answer.reject(new TypeError("Failed to fetch"));
  await wait(0);

  expect(within(getStrips()[0]).queryAllByRole("link")).toEqual([]);
  expect(screen.queryByText(/Something went wrong/)).toBeNull();
  await wait(5000);
  expect(countRequests(daysPath)).toBe(1);
});

test("opens another day at once and keeps the title and the days", async () => {
  answerFlights((url) => {
    const day = url.searchParams.get("date");
    return pageOf({
      ...flight,
      id: `ZZ101-${day}`,
      price: day === "2027-07-17" ? 99 : 412.5,
    })();
  });
  await openPage(july);
  fetchMock.mockClear();

  fireEvent.click(screen.getByRole("link", { name: /Sat 17/ }));

  expect(window.location.search).toContain("date=2027-07-17");
  expect(readForm().date).toBe("2027-07-17");
  expect(readDays()[3]).toContain("Sat 17 July");
  expect(readTitles()).toEqual([
    "Oslo to New YorkSaturday, 17 July 2027. Prices are per passenger.",
  ]);
  expect(screen.getByText("Searching for flights…")).toBeDefined();
  expect(screen.queryByRole("list")).toBeNull();
  await wait(600);
  expect(screen.getByRole("listitem").textContent).toContain("€99");
  expect(readTitles()[0]).toContain("1 flight on Saturday, 17 July 2027.");
  expect([countRequests("/api/flights"), countRequests(daysPath)]).toEqual([
    1, 0,
  ]);

  // Saved before, so no wait
  fireEvent.click(screen.getByRole("link", { name: /Thu 15/ }));
  expect(screen.getByRole("listitem").textContent).toContain("€412.50");
  expect(countRequests("/api/flights")).toBe(1);

  fireEvent.click(screen.getByRole("button", { name: "Search flights" }));
  await wait(600);
  expect([countRequests("/api/flights"), countRequests(daysPath)]).toEqual([
    2, 1,
  ]);
});

test("asks for more days before the visitor reaches the end", async () => {
  answerFlights(pageOf(flight));
  await openPage(july);
  fetchMock.mockClear();

  for (const day of [/Sun 18/, /Wed 21/, /Sat 24/]) {
    fireEvent.click(screen.getByRole("link", { name: day }));
    expect(countRequests(daysPath)).toBe(0);
  }
  fireEvent.click(screen.getByRole("link", { name: /Sun 25/ }));

  expect(readDays()).toHaveLength(7);
  expect(readDays()[3]).toContain("Sun 25 July");
  expect(countRequests(daysPath)).toBe(1);
});

test("changes one direction of a round trip and leaves the other alone", async () => {
  answerRoundTrip(pageOf(flight), pageOf(flightBack));
  const container = await openPage(roundTrip.replace("07-22", "07-17"));
  const [outbound, back] = getStrips();

  // No return before the departure
  expect(
    readLinks(within(outbound)).map(([, address]) => address !== null),
  ).toEqual([true, true, true, true, true, true, false]);
  expect(
    readLinks(within(back)).map(([, address]) => address !== null),
  ).toEqual([false, true, true, true, true, true, true]);
  await wait(0);
  fetchMock.mockClear();
  fireEvent.click(within(back).getByRole("link", { name: /Mon 19/ }));

  expect(window.location.search).toContain(
    "date=2027-07-15&returnDate=2027-07-19",
  );
  expect(readLinks(within(screen.getByRole("list")))).toHaveLength(1);
  expect(readTitles()[0]).toContain("1 flight on Thursday, 15 July 2027.");
  await wait(600);
  expect(screen.getAllByRole("list")).toHaveLength(2);
  expect(
    fetchMock.mock.calls.map(([url]) => url.pathname + url.search),
  ).toEqual(["/api/flights?from=JFK&to=OSL&date=2027-07-19&passengers=1"]);
  await expectNoViolations(container);
});

test("waits for both directions with one message", async () => {
  const back = Promise.withResolvers<Response>();
  answerRoundTrip(pageOf(flight), () => back.promise);

  await openPage(roundTrip);
  expect(screen.getAllByText("Searching for flights…")).toHaveLength(1);
  expect(screen.queryByRole("list")).toBeNull();

  back.resolve(pageOf(flightBack)());
  await wait(0);
  expect(screen.getAllByRole("list")).toHaveLength(2);
});

test.each([
  [
    "fails",
    () => Promise.reject(new TypeError("Failed to fetch")),
    "Something went wrong. Please try again.Try again",
  ],
  [
    "is empty",
    pageOf(),
    "No flights found on Thursday, 22 July 2027. Try another date.",
  ],
])("shows the outbound flights when the return %s", async (_, back, text) => {
  answerRoundTrip(pageOf(flight), back);

  const container = await openPage(roundTrip);

  expect(readTitles()[1]).toBe(`Return: New York to Oslo${text}`);
  expect(readLinks(within(screen.getByRole("list")))).toHaveLength(1);
  await expectNoViolations(container);
});

test.each([
  [
    "fail",
    () => new Response("", { status: 429 }),
    "The search did not workYou sent many requests in a short time. Wait a minute and try again.Try again",
  ],
  ["are empty", pageOf(), "No flights foundTry another date or route."],
])("shows one message when both directions %s", async (_, answer, text) => {
  answerFlights(answer);

  await openPage(roundTrip);

  expect(readTitles()).toEqual([text]);
});

test("does not search when the return is before the departure", async () => {
  answerFlights(pageOf(flight));

  const container = await openPage(
    "/?from=OSL&to=JFK&date=2027-07-15&returnDate=2027-07-14",
  );

  const field = screen.getByLabelText("Return date");
  expect(document.activeElement).toBe(field);
  expect(readError(field)).toBe(
    "The return date can't be before the departure date.",
  );
  expect(fetchMock.mock.calls.map(([url]) => url.pathname)).toEqual([
    "/api/airports",
  ]);
  await expectNoViolations(container);
});

test("finds a return on the day of the departure", async () => {
  answerRoundTrip(pageOf(flight), pageOf(flightBack));

  await openPage("/?from=OSL&to=JFK&date=2027-07-15&returnDate=2027-07-15");

  expect(screen.getAllByRole("list")).toHaveLength(2);
});

test("shows the error of the API next to the return date", async () => {
  answerRoundTrip(pageOf(flight), () =>
    Response.json(
      { errors: { date: ["Too late."] } },
      {
        status: 400,
        headers: { "Content-Type": "application/problem+json" },
      },
    ),
  );

  await openPage(roundTrip);

  expect(readError(screen.getByLabelText("Return date"))).toBe("Too late.");
  expect(readError(screen.getByLabelText("Departure date"))).toBeUndefined();
  expect(screen.getAllByRole("list")).toHaveLength(1);
});

test("asks for a return date only for a round trip", async () => {
  answerFlights(pageOf());
  const container = await openPage();
  expect(screen.getByRole("radio", { name: "One-way" })).toHaveProperty(
    "checked",
    true,
  );

  fireEvent.click(screen.getByRole("radio", { name: "Round trip" }));
  fireEvent.change(screen.getByLabelText("Departure date"), {
    target: { value: "2027-02-25" },
  });
  // A week after the departure, until the visitor chooses a day. The choice itself is not in the address.
  expect(readForm()).toEqual({
    from: "",
    to: "",
    date: "2027-02-25",
    returnDate: "2027-03-04",
    passengers: "1",
  });

  const field = screen.getByLabelText("Return date");
  fireEvent.change(field, { target: { value: "2027-03-20" } });
  fireEvent.change(screen.getByLabelText("Departure date"), {
    target: { value: "2027-03-01" },
  });
  expect(readForm().returnDate).toBe("2027-03-20");
  await expectNoViolations(container);

  fireEvent.click(screen.getByRole("radio", { name: "One-way" }));
  expect(readForm()).not.toHaveProperty("returnDate");
});

test("offers other searches when there is no flight", async () => {
  answerFlights(pageOf());

  const container = await openPage("/?from=OSL&to=JFK&date=2027-07-15");

  expect(
    screen.getByRole("heading", { name: "No flights found" }),
  ).toBeDefined();
  expect(readLinks(within(screen.getByRole("list")))).toHaveLength(3);
  await expectNoViolations(container);
});

test("says that the server is starting when the answer takes long", async () => {
  answerFlights(() => new Promise(() => {}));

  await openPage("/?from=OSL&to=JFK&date=2027-07-15");
  expect(screen.getByText("Searching for flights…")).toBeDefined();

  await wait(500);
  expect(screen.getByText(/Starting the server/)).toBeDefined();
});

test("shows the errors of the API next to their fields", async () => {
  answerFlights(() =>
    Response.json(
      { errors: { to: ["Use a different airport."], date: ["Too late."] } },
      {
        status: 400,
        headers: { "Content-Type": "application/problem+json" },
      },
    ),
  );

  const container = await openPage("/?from=OSL&to=OSL&date=2030-01-01");

  const to = screen.getByRole("combobox", { name: "To" });
  expect(document.activeElement).toBe(to);
  expect([to, screen.getByLabelText("Date")].map(readError)).toEqual([
    "Use a different airport.",
    "Too late.",
  ]);
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  expect(screen.getByRole("link", { name: "Oslo to Helsinki" })).toBeDefined();
  await expectNoViolations(container);
});

test("needs both airports before it searches", async () => {
  answerFlights(pageOf(flight));
  await openPage();
  const button = screen.getByRole("button", { name: "Search flights" });
  const type = (name: string, value: string) => {
    const field = screen.getByRole("combobox", { name });
    fireEvent.change(field, { target: { value } });
    fireEvent.blur(field);
  };

  fireEvent.click(button);
  type("From", "oslo");
  fireEvent.click(button);
  expect(window.location.search).toBe("");

  type("To", "new york");
  fireEvent.click(button);
  expect(window.location.search).toContain("from=OSL&to=JFK");
});

test.each([
  [
    "no answer",
    () => Promise.reject(new TypeError("Failed to fetch")),
    /Something went wrong/,
  ],
  [
    "too many requests",
    () => new Response("", { status: 429 }),
    /many requests/,
  ],
  [
    "an error in a field that the form does not have",
    () =>
      Response.json(
        { errors: { sort: ["Use price, departure or duration."] } },
        {
          status: 400,
          headers: { "Content-Type": "application/problem+json" },
        },
      ),
    /Something went wrong/,
  ],
])("offers to try again after %s", async (_, answer, message) => {
  answerFlights(answer);

  const container = await openPage("/?from=OSL&to=JFK&date=2027-07-15");

  expect(screen.getByText(message)).toBeDefined();
  expect(screen.getByRole("button", { name: "Try again" })).toBeDefined();
  await expectNoViolations(container);
});

test("shows one flight with the local time and time zone of both airports", async () => {
  answerFlights(() => Response.json(flight));

  const container = await openPage("/flights/ZZ101-2027-07-15?passengers=2");

  expect(fetchMock.mock.calls[0][0].pathname).toBe(
    "/api/flights/ZZ101-2027-07-15",
  );
  expect(screen.getByRole("status").textContent).toBe(
    "Oslo to New YorkFlight ZZ101, 8 h 5 min",
  );
  expect(
    screen.getAllByRole("definition").map((value) => value.textContent),
  ).toEqual([
    "00:30Thursday, 15 July 2027Central European Summer Time, UTC+02:00Oslo Airport (OSL)Oslo, Norway",
    "02:35Thursday, 15 July 2027Eastern Daylight Time, UTC-04:00John F. Kennedy International Airport (JFK)New York, United States",
    "9 left",
    "€412.50 per passenger",
    "€825 for 2 passengers",
    "This is a demo, so you can't book this flight.",
  ]);
  expect(readLinks(screen)).toEqual([
    ["Back to results", "/?from=OSL&to=JFK&date=2027-07-15&passengers=2"],
  ]);
  await expectNoViolations(container);
});

test("goes back from a return flight to the round trip", async () => {
  answerFlights(() => Response.json(flightBack));

  await openPage(
    `${roundTrip.replace("/?", "/flights/ZZ102-2027-07-22?")}&sort=departure`,
  );

  expect(readLinks(screen)).toEqual([
    ["Back to results", `${roundTrip}&sort=departure`],
  ]);
});

test("offers a new search when the flight does not exist", async () => {
  answerFlights(() => new Response("", { status: 404 }));

  const container = await openPage("/flights/ZZ999-2027-07-15");

  expect(screen.getByRole("heading").textContent).toBe("Flight not found");
  expect(readLinks(screen)).toEqual([["Search for flights", "/"]]);
  await expectNoViolations(container);
});

test("offers to try again when the flight does not load", async () => {
  answerFlights(() => Promise.reject(new TypeError("Failed to fetch")));

  const container = await openPage("/flights/ZZ101-2027-07-15");

  expect(screen.getByText(/Something went wrong/)).toBeDefined();
  expect(screen.getByRole("button", { name: "Try again" })).toBeDefined();
  await expectNoViolations(container);
});

test("looks for the flight again and shows the plane for 600 ms", async () => {
  answerFlights(() => Promise.reject(new TypeError("Failed to fetch")));
  await openPage("/flights/ZZ101-2027-07-15");
  answerFlights(() => Response.json(flight));

  fireEvent.click(screen.getByRole("button", { name: "Try again" }));

  await wait(590);
  expect(screen.getByText("Looking for the flight…")).toBeDefined();
  await wait(10);
  expect(
    screen.getByRole("heading", { name: "Oslo to New York" }),
  ).toBeDefined();
});

test("shows AI apps the address of the API that the site uses", async () => {
  await openPage("/how-it-works");

  expect(screen.getByText("https://api.example.com/mcp")).toBeDefined();
});

test("allows only our own scripts and requests to the API", () => {
  const [first, second] = [1, 2].map(
    () =>
      proxy(new NextRequest("https://example.com/")).headers.get(
        "Content-Security-Policy",
      ) ?? "",
  );

  expect(first).toContain("connect-src 'self' https://api.example.com;");
  expect(first).toMatch(/script-src 'self' 'nonce-[\w-]{36}';/);
  expect(first).not.toContain("unsafe");
  expect(first).not.toBe(second);
});
