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
  answerFlights,
  pageOf,
  answerRoundTrip,
  readTitles,
  readLinks,
  expectNoViolations,
} from "./test-helpers";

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

test("finds a return on the day of the departure", async () => {
  answerRoundTrip(pageOf(flight), pageOf(flightBack));

  await openPage("/?from=OSL&to=JFK&date=2027-07-15&returnDate=2027-07-15");

  expect(screen.getAllByRole("list")).toHaveLength(2);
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
