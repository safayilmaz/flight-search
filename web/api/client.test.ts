import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { findAirports, getFlight, searchFlights } from "./client";

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.example.com");
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockImplementation(async () => Response.json([]));
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

function answerWith(body: string, status: number, contentType: string) {
  fetchMock.mockResolvedValue(
    new Response(body, { status, headers: { "Content-Type": contentType } }),
  );
}

test("sends the search text safely and returns the answer", async () => {
  const airports = [{ iataCode: "TOS" }];
  fetchMock.mockResolvedValue(Response.json(airports));
  const { signal } = new AbortController();

  const answer = await findAirports("Tromsø & x=1", signal);

  expect(answer).toEqual(airports);
  expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
    new URL("https://api.example.com/api/airports?query=Troms%C3%B8+%26+x%3D1"),
    { signal },
  );
});

test("leaves out search values that are not set", async () => {
  await searchFlights({
    from: "OSL",
    to: "HEL",
    date: "2027-02-01",
    passengers: 2,
    sort: undefined,
  });

  expect(String(fetchMock.mock.lastCall?.[0])).toBe(
    "https://api.example.com/api/flights?from=OSL&to=HEL&date=2027-02-01&passengers=2",
  );
});

test("keeps a flight ID inside its part of the address", async () => {
  await getFlight("ZZ1/../airports?query=oslo");

  expect(String(fetchMock.mock.lastCall?.[0])).toBe(
    "https://api.example.com/api/flights/ZZ1%2F..%2Fairports%3Fquery%3Doslo",
  );
});

test("gives the wrong fields of a refused search", async () => {
  const errors = { date: ["Use a date in the format 2027-01-31."] };
  answerWith(
    JSON.stringify({ status: 400, errors }),
    400,
    "application/problem+json",
  );

  await expect(findAirports("x")).rejects.toMatchObject({
    status: 400,
    fieldErrors: errors,
  });
});

test.each([
  ["our own error", '{"status":429}', "application/problem+json"],
  ["an error from Lambda", "Rate Exceeded.", "text/plain"],
])("gives the status of %s", async (_, body, contentType) => {
  answerWith(body, 429, contentType);

  await expect(getFlight("ZZ101-2027-07-15")).rejects.toMatchObject({
    status: 429,
    fieldErrors: {},
  });
});

test("says which setting is missing", async () => {
  vi.stubEnv("NEXT_PUBLIC_API_URL", undefined);

  await expect(findAirports("oslo")).rejects.toThrow("NEXT_PUBLIC_API_URL");
  expect(fetchMock).not.toHaveBeenCalled();
});
