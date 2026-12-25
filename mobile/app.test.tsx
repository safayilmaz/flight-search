import { fireEvent, render, screen } from "@testing-library/react-native";
import { Platform } from "react-native";
import type { Airport } from "../web/api/client";
import SearchScreen from "./app/index";

const createAirport = (iataCode: string, city: string): Airport => ({
  iataCode,
  city,
  name: `${city} Airport`,
  country: "Norway",
  timeZone: "Europe/Oslo",
});
const airports = [createAirport("OSL", "Oslo"), createAirport("TOS", "Tromsø")];
const fetchMock = jest.spyOn(globalThis, "fetch");

// Only for Android: the real one asks the phone for its colours
jest.mock("@expo/ui/community/datetime-picker", () => ({
  DateTimePicker: "DateTimePicker",
}));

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
  jest.useRealTimers();
});
