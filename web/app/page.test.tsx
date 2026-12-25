import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import axe from "axe-core";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Airport, Flight } from "../api/client";
import HomePage from "./page";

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

const fetchMock = vi.fn<(url: URL) => Promise<Response>>();

beforeEach(() => {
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

function answerFlights(answer: () => Response | Promise<Response>) {
  fetchMock.mockImplementation(async (url) => {
    if (url.pathname === "/api/flights") {
      return answer();
    }
    const code = url.searchParams.get("query");
    return Response.json(
      [oslo, newYork].filter(({ iataCode }) => iataCode === code),
    );
  });
}

function pageOf(...items: Flight[]) {
  return () =>
    Response.json({ items, page: 1, pageSize: 20, totalCount: items.length });
}

async function openPage(address = "/") {
  const { searchParams } = new URL(address, "https://example.com");
  const { container } = render(
    await HomePage({
      params: Promise.resolve({}),
      searchParams: Promise.resolve(Object.fromEntries(searchParams)),
    }),
  );
  await wait(500);
  return container;
}

const wait = (milliseconds: number) =>
  act(() => vi.advanceTimersByTimeAsync(milliseconds));

function readForm() {
  const form = document.querySelector("form") ?? undefined;
  return Object.fromEntries(new FormData(form));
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
  expect(fetchMock).not.toHaveBeenCalled();
  await expectNoViolations(container);
});

test("chooses an airport with the keyboard after one request", async () => {
  fetchMock.mockImplementation(async () => Response.json([oslo, newYork]));
  const container = await openPage();
  const field = screen.getByRole("combobox", { name: "From" });

  field.focus();
  for (const text of ["o", "os", "osl"]) {
    fireEvent.change(field, { target: { value: text } });
    await wait(100);
  }
  await wait(300);

  expect(fetchMock.mock.calls.map(([url]) => url.search)).toEqual([
    "?query=osl",
  ]);
  const list = within(screen.getByRole("listbox"));
  expect(list.getAllByRole("option").map((o) => o.textContent)).toEqual([
    "Oslo, NorwayOSL",
    "New York, United StatesJFK",
  ]);

  fireEvent.keyDown(field, { key: "ArrowDown" });
  expect(field.getAttribute("aria-activedescendant")).toBe(
    list.getByRole("option", { selected: true }).id,
  );
  await expectNoViolations(container);

  fireEvent.keyDown(field, { key: "Enter" });
  expect(field).toHaveProperty("value", "New York (JFK)");
  expect(readForm().from).toBe("JFK");
  expect(screen.queryByRole("listbox")).toBeNull();
});

test("takes the first airport when the visitor leaves the field early", async () => {
  fetchMock.mockImplementation(async () => Response.json([oslo, newYork]));
  await openPage();
  const field = screen.getByRole("combobox", { name: "To" });

  fireEvent.change(field, { target: { value: "oslo" } });
  fireEvent.blur(field);
  await wait(300);

  expect(field).toHaveProperty("value", "Oslo (OSL)");
});

test("ignores the answer to an older text", async () => {
  const oldAnswer = Promise.withResolvers<Response>();
  fetchMock
    .mockReturnValueOnce(oldAnswer.promise)
    .mockResolvedValueOnce(Response.json([newYork]));
  await openPage();
  const field = screen.getByRole("combobox", { name: "From" });

  fireEvent.change(field, { target: { value: "oslo" } });
  await wait(300);
  fireEvent.change(field, { target: { value: "new" } });
  await wait(300);
  oldAnswer.resolve(Response.json([oslo]));
  await wait(0);

  expect(screen.getByRole("listbox").textContent).toBe(
    "New York, United StatesJFK",
  );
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
  ).toContain("4 flights on Thursday, 15 July 2027");

  const rows = within(screen.getAllByRole("list")[0])
    .getAllByRole("listitem")
    .map((row) => row.textContent);
  expect(rows[0]).toBe("Departs 00:30OSL8 h 5 minArrives 02:35JFKZZ101€412.50");
  expect(rows[1]).toContain("€219Only 2 seats left");
  expect(rows[2]).toContain("Only 1 seat left");
  expect(rows[3]).toContain("Sold out");
  expect(rows[3]).toContain("30 hArrives 00:30JFK +1 day");
  await expectNoViolations(container);
});

test("offers other searches when there is no flight", async () => {
  answerFlights(pageOf());

  const container = await openPage("/?from=OSL&to=JFK&date=2027-07-15");

  expect(
    screen.getByRole("heading", { name: "No flights found" }),
  ).toBeDefined();
  expect(screen.getAllByRole("link")).toHaveLength(3);
  await expectNoViolations(container);
});

test("says that the server is starting when the answer takes long", async () => {
  answerFlights(() => new Promise(() => {}));

  await openPage("/?from=OSL&to=JFK&date=2027-07-15");
  expect(screen.getByText("Searching for flights…")).toBeDefined();

  await wait(500);
  expect(screen.getByText(/The server is starting/)).toBeDefined();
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
  expect(
    [to, screen.getByLabelText("Date")].map(
      (field) =>
        document.getElementById(field.getAttribute("aria-describedby") ?? "")
          ?.textContent,
    ),
  ).toEqual(["Use a different airport.", "Too late."]);
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  await expectNoViolations(container);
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
    /many searches/,
  ],
])("offers to try again after %s", async (_, answer, message) => {
  answerFlights(answer);

  const container = await openPage("/?from=OSL&to=JFK&date=2027-07-15");

  expect(screen.getByText(message)).toBeDefined();
  expect(screen.getByRole("button", { name: "Try again" })).toBeDefined();
  await expectNoViolations(container);
});
