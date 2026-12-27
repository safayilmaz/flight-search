import { fireEvent, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import {
  flight,
  flightBack,
  openPage,
  wait,
  readForm,
  roundTrip,
  fetchMock,
  daysPath,
  answerFlights,
  getDays,
  pageOf,
  answerRoundTrip,
  readTitles,
  readLinks,
  expectNoViolations,
} from "./test-helpers";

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
