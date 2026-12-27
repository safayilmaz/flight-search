import { fireEvent, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { filterAirports } from "../app/components/fields";
import {
  oslo,
  newYork,
  tromso,
  airports,
  flight,
  openPage,
  wait,
  readForm,
  roundTrip,
  fetchMock,
  answerFlights,
  pageOf,
  answerRoundTrip,
  expectNoViolations,
} from "./test-helpers";

// The number of passengers also has options
function readOptions(filter = {}) {
  return within(screen.getByRole("listbox"))
    .getAllByRole("option", filter)
    .map((option) => option.textContent);
}

function readError(field: HTMLElement) {
  const id = field.getAttribute("aria-describedby");
  return id ? document.getElementById(id)?.textContent : undefined;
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
