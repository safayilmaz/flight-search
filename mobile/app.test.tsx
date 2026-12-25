import { fireEvent, render, screen } from "@testing-library/react-native";
import Airports from "./app/index";

const fetchMock = jest.spyOn(globalThis, "fetch");

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = "https://api.example.com";
  fetchMock.mockReset();
});

test("shows the airports from the API", async () => {
  fetchMock.mockResolvedValue(
    Response.json([{ iataCode: "TOS", city: "Tromsø", country: "Norway" }]),
  );

  await render(<Airports />);

  expect(await screen.findByText("Tromsø, Norway")).toBeOnTheScreen();
  expect(screen.getByText("TOS")).toBeOnTheScreen();
  expect(String(fetchMock.mock.calls[0][0])).toBe(
    "https://api.example.com/api/airports",
  );
});

test("can try again when the airports did not load", async () => {
  fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));
  await render(<Airports />);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "The airports did not load.",
  );

  fetchMock.mockResolvedValue(
    Response.json([{ iataCode: "OSL", city: "Oslo", country: "Norway" }]),
  );
  await fireEvent.press(screen.getByRole("button", { name: "Try again" }));

  expect(await screen.findByText("Oslo, Norway")).toBeOnTheScreen();
  expect(screen.queryByRole("alert")).toBeNull();
});
