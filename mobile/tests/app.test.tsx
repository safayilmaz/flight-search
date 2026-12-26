import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { selectionAsync } from "expo-haptics";
import { renderRouter, testRouter } from "expo-router/testing-library";
import {
  AccessibilityInfo,
  Appearance,
  Dimensions,
  Platform,
  StyleSheet,
} from "react-native";
import type { Airport, Flight } from "../../web/api/client";
import SearchScreen from "../app/index";
import { colors } from "../theme";

const createAirport = (iataCode: string, city: string): Airport => ({
  iataCode,
  city,
  name: `${city} Airport`,
  country: "Norway",
  timeZone: "Europe/Oslo",
});
const oslo = createAirport("OSL", "Oslo");
const tromso = createAirport("TOS", "Tromsø");
const airports = [oslo, tromso];
const createFlight = (flight: Partial<Flight>): Flight => ({
  id: "ZZ101-2026-12-27",
  flightNumber: "ZZ101",
  from: oslo,
  to: tromso,
  departsAt: "2026-12-27T08:00:00+01:00",
  arrivesAt: "2026-12-27T09:55:00+01:00",
  price: 106,
  currency: "EUR",
  seatsAvailable: 9,
  ...flight,
});
const fetchMock = jest.spyOn(globalThis, "fetch");
const setColorScheme = jest.spyOn(Appearance, "setColorScheme");

// Only for Android: the real one asks the phone for its colours
jest.mock("@expo/ui/community/datetime-picker", () => ({
  DateTimePicker: "DateTimePicker",
}));

jest.mock("expo-haptics", () => ({ selectionAsync: jest.fn() }));

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = "https://api.example.com";
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => Response.json(airports));
});

const press = (name: string | RegExp) =>
  fireEvent.press(screen.getByRole("button", { name }));

async function choose(field: string, city: string) {
  await press(new RegExp(`^${field}`));
  await fireEvent.press(
    await screen.findByRole("button", { name: new RegExp(`${city}, Norway`) }),
  );
}

const expectSecondOfJanuary = () =>
  Platform.OS === "android"
    ? expect(
        screen.getByRole("button", { name: "Date, 2 Jan 2027" }),
      ).toBeOnTheScreen()
    : expect(screen.getByTestId("date")).toHaveProp(
        "selection",
        "2027-01-02T00:00:00.000Z",
      );

const expectRoute = (from: string, to: string) => {
  for (const name of [`From, ${from}`, `To, ${to}`]) {
    expect(screen.getByRole("button", { name })).toBeOnTheScreen();
  }
};

test("filters the airports of the API while typing", async () => {
  await render(<SearchScreen />);
  await press(/^From/);
  expect(await screen.findByText("Oslo, Norway")).toBeOnTheScreen();
  expect(String(fetchMock.mock.calls[0][0])).toBe(
    "https://api.example.com/api/airports",
  );

  const input = screen.getByLabelText("From");
  await fireEvent.changeText(input, "tromso");
  expect(screen.getByText("Tromsø, Norway")).toBeOnTheScreen();
  expect(screen.queryByText("Oslo, Norway")).toBeNull();
  await fireEvent.changeText(input, "x");
  expect(screen.getByText("No airport found.")).toBeOnTheScreen();

  await fireEvent.changeText(input, "t");
  await fireEvent(input, "submitEditing");
  expectRoute("Tromsø (TOS)", "Choose an airport");
});

test("swaps the airports and never has the same one twice", async () => {
  await render(<SearchScreen />);
  await choose("From", "Oslo");
  await choose("To", "Tromsø");
  expectRoute("Oslo (OSL)", "Tromsø (TOS)");

  await press("Swap From and To");
  expectRoute("Tromsø (TOS)", "Oslo (OSL)");

  await choose("From", "Oslo");
  expectRoute("Oslo (OSL)", "Tromsø (TOS)");
});

test("can load the airports again after an error", async () => {
  fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));
  await render(<SearchScreen />);
  await press(/^To/);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    /The airports did not load\.$/,
  );

  await press("Try again");
  expect(await screen.findByText("Oslo, Norway")).toBeOnTheScreen();
  expect(screen.queryByRole("alert")).toBeNull();
});

test("allows one to nine passengers", async () => {
  await render(<SearchScreen />);
  const field = screen.getByLabelText("Passengers");
  await fireEvent(field, "accessibilityAction", {
    nativeEvent: { actionName: "decrement" },
  });
  expect(field).toHaveAccessibilityValue({ text: "1" });

  for (let press = 0; press < 10; press++) {
    await fireEvent.press(screen.getByTestId("plus"));
  }
  expect(field).toHaveAccessibilityValue({ text: "9" });
  await fireEvent.press(screen.getByTestId("minus"));
  expect(field).toHaveAccessibilityValue({ text: "8" });
});

test("starts with tomorrow in Oslo and keeps the chosen day", async () => {
  // Already 26 December in Oslo
  jest.useFakeTimers({ now: new Date("2026-12-25T23:30:00Z") });
  await render(<SearchScreen />);

  if (Platform.OS === "android") {
    await press("Date, 27 Dec 2026");
    const [picker] = screen.container.queryAll(
      ({ type }) => type === "DateTimePicker",
    );
    expect(picker).toHaveProp("value", new Date("2026-12-27T12:00"));
    await fireEvent(picker, "valueChange", {}, new Date("2027-01-15T12:00"));
    expect(
      screen.getByRole("button", { name: "Date, 15 Jan 2027" }),
    ).toBeOnTheScreen();
  } else {
    const picker = screen.getByTestId("date");
    expect(picker).toHaveProp("selection", "2026-12-27T00:00:00.000Z");
    await fireEvent(picker, "dateChange", {
      nativeEvent: { date: Date.parse("2027-01-15T00:00:00Z") },
    });
    expect(picker).toHaveProp("selection", "2027-01-15T00:00:00.000Z");
  }
});

const late = createFlight({
  id: "ZZ103-2026-12-27",
  flightNumber: "ZZ103",
  departsAt: "2026-12-27T23:30:00+01:00",
  arrivesAt: "2026-12-28T01:25:00+01:00",
  price: 98.5,
  seatsAvailable: 1,
});
const answer = (items: Flight[]) => async () =>
  Response.json({ items, page: 1, pageSize: 20, totalCount: items.length });

// Like the API: no days in the past. No flights on 30 December
async function answerDays({ searchParams }: URL) {
  const days = [];
  const day = new Date("2026-12-26");
  for (; day <= new Date(searchParams.get("endDate") ?? "");) {
    const date = day.toISOString().slice(0, 10);
    const price = date === "2027-01-01" ? 98.5 : 100 + day.getUTCDate();
    days.push(
      date === "2026-12-30"
        ? { date, price: null, currency: null }
        : { date, price, currency: "EUR" },
    );
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return Response.json({ days });
}

const daysPath = "/api/flights/cheapest-days";
const mockFlights = (flights: () => Promise<Response>, getDays = answerDays) =>
  fetchMock.mockImplementation(async (input) => {
    const url = new URL(String(input));
    return url.pathname === daysPath ? getDays(url) : flights();
  });

// "./app" loads React twice when a terminal on Windows says c: and not C:
declare const __dirname: string;
const startApp = () => renderRouter(`${__dirname}/../app`);

async function search(
  flights: () => Promise<Response>,
  getDays?: typeof answerDays,
  passengers = 1,
) {
  // Already 26 December in Oslo
  jest.useFakeTimers({ now: new Date("2026-12-25T23:30:00Z") });
  await startApp();
  await choose("From", "Oslo");
  await choose("To", "Tromsø");
  for (let count = 1; count < passengers; count++) {
    await fireEvent.press(screen.getByTestId("plus"));
  }
  mockFlights(flights, getDays);
  await press("Search flights");
}

const pullDown = () =>
  fireEvent(
    screen.container.queryAll(({ type }) => type === "RCTRefreshControl")[0],
    "refresh",
  );
const wait = (time: number) => act(() => jest.advanceTimersByTimeAsync(time));
const getSearches = (path = "/api/flights") =>
  fetchMock.mock.calls
    .map(([url]) => new URL(String(url)))
    .filter(({ pathname }) => pathname === path)
    .map(({ searchParams }) => Object.fromEntries(searchParams));
const getFlights = () =>
  screen
    .getAllByLabelText(/^Flight ZZ/)
    .map(({ props }) => props.accessibilityLabel ?? props["aria-label"]);

afterEach(() => jest.useRealTimers());

test("searches only with two airports and keeps the form", async () => {
  await startApp();
  await choose("From", "Oslo");
  const button = screen.getByRole("button", { name: "Search flights" });
  expect(button).toBeDisabled();
  await choose("To", "Tromsø");
  await fireEvent.press(screen.getByTestId("plus"));

  mockFlights(answer([createFlight({}), late]));
  await fireEvent.press(button);
  // A second tap opens nothing
  await fireEvent.press(button);
  expect(screen.getByText("Searching for flights…")).toBeOnTheScreen();
  expect(getSearches()).toEqual([
    expect.objectContaining({ from: "OSL", to: "TOS", passengers: "2" }),
  ]);
  await wait(599);
  expect(screen.queryByText(/^2 flights/)).toBeNull();
  await wait(1);
  expect(
    screen.getByText("2 flights for 2 passengers. Prices are per passenger."),
  ).toBeOnTheScreen();
  expect(getFlights()).toEqual([
    "Flight ZZ101. Departs 08:00 from Oslo. Arrives 09:55 in Tromsø. 1 h 55 min. €106",
    "Flight ZZ103. Departs 23:30 from Oslo. Arrives 01:25 in Tromsø. +1 day. 1 h 55 min. €98.50. Only 1 seat left",
  ]);

  await testRouter.back("/");
  expectRoute("Oslo (OSL)", "Tromsø (TOS)");
  expect(screen.getByLabelText("Passengers")).toHaveAccessibilityValue({
    text: "2",
  });
});

test("sorts and refreshes without hiding the old list", async () => {
  await search(answer([late, createFlight({})]));
  await wait(600);
  expect(screen.getByRole("radio", { name: "Lowest price" })).toBeChecked();

  mockFlights(answer([createFlight({}), late]));
  await fireEvent.press(
    screen.getByRole("radio", { name: "Earliest departure" }),
  );
  expect(getSearches().at(-1)?.sort).toBe("departure");
  await wait(0);
  expect(
    screen.getByRole("radio", { name: "Earliest departure" }),
  ).toBeChecked();
  expect(getFlights()[0]).toMatch(/^Flight ZZ101/);

  let finish = (_: Response) => {};
  mockFlights(() => new Promise((resolve) => (finish = resolve)));
  expect(getSearches(daysPath)).toHaveLength(1);
  await pullDown();
  expect(getFlights()).toHaveLength(2);
  expect(getSearches().at(-1)?.sort).toBe("departure");
  expect(getSearches(daysPath)).toHaveLength(2);
  await act(async () => finish(await answer([late])()));
  await wait(0);
  expect(getFlights()).toHaveLength(1);
});

test.each([
  [
    "without a connection",
    () => Promise.reject(new Error("fetch failed")),
    /^The app can't reach the server\. Check your internet connection/,
  ],
  [
    "after an error of the API",
    async () => new Response(null, { status: 500 }),
    /^Something went wrong\. Please try again\.$/,
  ],
  [
    "with a date from yesterday",
    async () =>
      Response.json(
        { errors: { date: ["Choose a date in the next 330 days."] } },
        {
          status: 400,
          headers: { "Content-Type": "application/problem+json" },
        },
      ),
    /^Choose a date in the next 330 days\.$/,
  ],
])("says what is wrong %s and can try again", async (_, failure, message) => {
  await search(failure);
  await wait(600);
  expect(screen.getByRole("alert")).toBeOnTheScreen();
  expect(screen.getByText(message)).toBeOnTheScreen();

  mockFlights(answer([createFlight({})]));
  await press("Try again");
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.getByText("Searching for flights…")).toBeOnTheScreen();
  await wait(600);
  expect(getFlights()).toHaveLength(1);
});

test("says when there are no flights", async () => {
  const announce = jest.spyOn(
    AccessibilityInfo,
    "announceForAccessibilityWithOptions",
  );
  await search(answer([]));
  await wait(600);
  expect(screen.getByText("No flights found")).toBeOnTheScreen();
  expect(announce).toHaveBeenLastCalledWith(
    "No flights found. Try another date or route.",
    { queue: true },
  );
  expect(screen.queryByRole("radiogroup")).toBeNull();
});

test.each([
  [true, "stands still"],
  [false, "takes off"],
])("with reduced motion %s, the plane %s", async (isReduced) => {
  jest
    .spyOn(AccessibilityInfo, "isReduceMotionEnabled")
    .mockResolvedValue(isReduced);
  await search(() => new Promise(() => {}));
  const [plane] = screen.container
    .queryAll(({ type }) => type === "Image")
    .slice(-1);
  expect(StyleSheet.flatten(plane.props.style).transform === undefined).toBe(
    isReduced,
  );
  await wait(1000);
  expect(screen.getByText(/^Starting the server/)).toBeOnTheScreen();
});

const getDays = () =>
  screen
    .getAllByRole("button", { name: /day \d+ (December|January), / })
    .map((day) => day.props.accessibilityLabel);

test("opens another day from the prices of seven days", async () => {
  await search(answer([createFlight({})]));
  await wait(600);
  expect(getSearches(daysPath)).toEqual([
    {
      from: "OSL",
      to: "TOS",
      startDate: "2026-12-12",
      endDate: "2027-01-11",
      passengers: "1",
    },
  ]);
  expect(getDays()).toEqual([
    "Saturday 26 December, 126 euros",
    "Sunday 27 December, 127 euros",
    "Monday 28 December, 128 euros",
    "Tuesday 29 December, 129 euros",
    "Wednesday 30 December, no price",
    "Thursday 31 December, 131 euros",
    "Friday 1 January, 98.50 euros, cheapest",
  ]);
  expect(screen.getByText("–")).toBeOnTheScreen();

  mockFlights(answer([late]));
  await press(/^Friday 1 January/);
  expect(selectionAsync).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("button", { selected: true })).toHaveAccessibleName(
    "Friday 1 January, 98.50 euros, cheapest",
  );
  expect(getDays()[0]).toMatch(/^Tuesday 29 December/);
  expect(getDays()[6]).toMatch(/^Monday 4 January/);
  // Still there for the slide, but not for VoiceOver
  expect(screen.queryByText("Mon 28")).toBeNull();
  expect(screen.getByText("Searching for flights…")).toBeOnTheScreen();
  await wait(600);
  expect(getFlights()).toHaveLength(1);
  expect(getSearches().map(({ date }) => date)).toEqual([
    "2026-12-27",
    "2027-01-01",
  ]);
  expect(getSearches(daysPath)).toHaveLength(1);

  // The flights of Friday must not stay below Saturday
  await press(/^Saturday 2 January/);
  await pullDown();
  expect(screen.getByText("Searching for flights…")).toBeOnTheScreen();

  await testRouter.back("/");
  expectSecondOfJanuary();
});

test("shows the flights also without the prices of the days", async () => {
  await search(answer([createFlight({})]), () =>
    Promise.reject(new Error("fetch failed")),
  );
  await wait(600);
  expect(getFlights()).toHaveLength(1);
  expect(screen.queryByRole("button", { name: /December/ })).toBeNull();
});

const newYork: Airport = {
  iataCode: "JFK",
  city: "New York",
  name: "John F. Kennedy International Airport",
  country: "United States",
  timeZone: "America/New_York",
};

test("opens a flight at once and goes back to the same list", async () => {
  await search(
    answer([
      createFlight({
        to: newYork,
        departsAt: "2027-07-15T23:30:00+02:00",
        arrivesAt: "2027-07-16T01:35:00-04:00",
        price: 412.5,
      }),
      late,
    ]),
  );
  await wait(600);
  await fireEvent.press(
    screen.getByRole("radio", { name: "Earliest departure" }),
  );
  await wait(0);
  const flights = getFlights();
  const requestCount = fetchMock.mock.calls.length;

  await press(/^Flight ZZ101/);
  expect(
    screen.getByRole("heading", { name: "Oslo to New York" }),
  ).toBeOnTheScreen();
  for (const label of [
    "Departure. 23:30. Thursday, 15 July 2027. Central European Summer Time, UTC+02:00. Oslo Airport (OSL). Oslo, Norway",
    "Arrival. 01:35. Friday, 16 July 2027. Eastern Daylight Time, UTC-04:00. John F. Kennedy International Airport (JFK). New York, United States",
    "Seats, 9 left",
    "Price per passenger, €412.50",
  ]) {
    expect(screen.getByLabelText(label)).toBeOnTheScreen();
  }
  for (const text of [
    "Flight ZZ101, 8 h 5 min",
    "This is a demo, so you can't book this flight.",
  ]) {
    expect(screen.getByText(text)).toBeOnTheScreen();
  }
  expect(screen.queryByText(/^Price for/)).toBeNull();

  await testRouter.back();
  expect(getFlights()).toEqual(flights);
  expect(
    screen.getByRole("radio", { name: "Earliest departure" }),
  ).toBeChecked();
  expect(fetchMock).toHaveBeenCalledTimes(requestCount);
});

test("opens only flights with enough seats and shows the price for all", async () => {
  await search(
    answer([
      createFlight({ price: 98.5 }),
      late,
      createFlight({ id: "ZZ105", flightNumber: "ZZ105", seatsAvailable: 0 }),
    ]),
    undefined,
    2,
  );
  await wait(600);
  expect(getFlights()).toEqual([
    expect.stringMatching(/^Flight ZZ101/),
    expect.stringMatching(/^Flight ZZ103.*Only 1 seat left$/),
    expect.stringMatching(/^Flight ZZ105.*Sold out$/),
  ]);
  expect(screen.getAllByRole("button", { name: /^Flight/ })).toHaveLength(1);

  await press(/^Flight ZZ101/);
  expect(
    screen.getByLabelText("Price per passenger, €98.50"),
  ).toBeOnTheScreen();
  expect(
    screen.getByLabelText("Price for 2 passengers, €197"),
  ).toBeOnTheScreen();
});

test.each([
  ["without a flight", "/flight"],
  ["with half a flight", '/flight?flight={"id":"ZZ101'],
  ["without the airports", '/flight?flight={"id":"ZZ101"}'],
])("says that a link %s is broken", async (_, initialUrl) => {
  // React also logs the error
  jest.spyOn(console, "error").mockImplementationOnce(() => {});
  await renderRouter(`${__dirname}/../app`, { initialUrl });
  expect(
    screen.getByRole("heading", { name: "Flight not found" }),
  ).toBeOnTheScreen();

  await press("Search for flights");
  expectRoute("Choose an airport", "Choose an airport");
});

test("is dark on every phone and goes back with only an arrow", async () => {
  await search(answer([createFlight({})]));
  await wait(600);
  await press(/^Flight ZZ101/);
  expect(setColorScheme).toHaveBeenCalledWith("dark");
  const headers = screen.container
    .queryAll(({ type }) => type === "RNSScreenStackHeaderConfig")
    .map(({ props }) => props);
  expect(headers).toEqual(
    ["Flight search", "Oslo to Tromsø", "Flight details"].map((title) =>
      expect.objectContaining({
        title,
        userInterfaceStyle: "dark",
        backTitleVisible: false,
      }),
    ),
  );
  if (Platform.OS === "ios") {
    // With a colour here, iOS 26 hides the large title
    expect(headers[0]).toMatchObject({
      largeTitle: true,
      backgroundColor: "transparent",
    });
    // The second colour is for a page that has not moved
    for (const header of headers.slice(1)) {
      expect(header).toMatchObject({
        translucent: true,
        hideShadow: true,
        backgroundColor: colors.background,
        largeTitleBackgroundColor: "transparent",
      });
    }
  }
});

test("shows the landscape on every screen, as wide as the phone", async () => {
  await search(answer([createFlight({})]));
  await wait(600);
  await press(/^Flight ZZ101/);
  const { width } = Dimensions.get("window");
  const pictures = screen.container
    .queryAll(({ type }) => type === "Image")
    .map(({ props }) => StyleSheet.flatten(props.style));
  expect(pictures).toHaveLength(3);
  for (const picture of pictures) {
    expect(picture).toMatchObject({ width, alignSelf: "center" });
  }
});

test("opens an example search a week ahead and fills the form", async () => {
  jest.useFakeTimers({ now: new Date("2026-12-25T23:30:00Z") });
  await startApp();
  await fireEvent.press(screen.getByTestId("plus"));
  mockFlights(answer([createFlight({})]));
  await press("Copenhagen to London");
  expect(getSearches()).toEqual([
    expect.objectContaining({
      from: "CPH",
      to: "LHR",
      date: "2027-01-02",
      passengers: "2",
    }),
  ]);
  await wait(600);
  expect(getFlights()).toHaveLength(1);

  await testRouter.back("/");
  expectRoute("Copenhagen (CPH)", "London (LHR)");
  expectSecondOfJanuary();
});
