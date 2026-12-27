import { fireEvent, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import {
  flight,
  flightBack,
  openPage,
  wait,
  roundTrip,
  fetchMock,
  answerFlights,
  readLinks,
  expectNoViolations,
} from "./test-helpers";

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
