import { type Locator, type Page, expect, test } from "@playwright/test";
import axe, { type AxeResults } from "axe-core";

// A month ahead, all flights from Oslo to Tromsø still have many free seats.
const date = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
  .toISOString()
  .slice(0, 10);
const results = `/?from=OSL&to=TOS&date=${date}&passengers=2`;
const roundTrip = `/?from=OSL&to=TOS&date=${date}&returnDate=${date}&passengers=2`;

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  });

  test("finds a flight and goes back to the results", async ({ page }) => {
    const problems: string[] = [];
    page.on("pageerror", (error) => problems.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") {
        problems.push(message.text());
      }
    });

    await page.goto("/");
    await page.getByRole("combobox", { name: "From" }).fill("oslo");
    await page.getByRole("option", { name: "Oslo" }).tap();
    await page.getByRole("combobox", { name: "To" }).fill("tromso");
    await page.getByRole("option", { name: "Tromsø" }).tap();
    await page.getByLabel("Date").fill(date);
    await page.getByLabel("Passengers").selectOption("2");
    await page.getByRole("button", { name: "Search flights" }).tap();
    await expect(page).toHaveURL(results);

    await page.getByRole("link", { name: "Earliest departure" }).tap();
    await expect(page).toHaveURL(`${results}&sort=departure`);
    const flight = page.getByRole("link", { name: "Flight" }).first();
    await expect(flight).toBeVisible();
    // Every row starts with the time of departure.
    const rows = await page.getByRole("listitem").allTextContents();
    expect(rows).toEqual(rows.toSorted());

    const name = await flight.innerText();
    await flight.tap();
    await expect(page.getByText(name)).toBeVisible();
    await page.getByRole("link", { name: "Back to results" }).tap();
    await expect(page).toHaveURL(`${results}&sort=departure`);
    await expect(page.getByRole("listitem")).toHaveText(rows);
    expect(problems).toEqual([]);
  });
});

test("works with only a keyboard", async ({ page }) => {
  const { keyboard } = page;
  const tabTo = (target: Locator) =>
    expect(async () => {
      await keyboard.press("Tab");
      await expect(target).toBeFocused({ timeout: 100 });
    }).toPass({ intervals: [0], timeout: 5000 });
  const search = page.getByRole("button", { name: "Search flights" });
  const sort = page.getByRole("link", { name: "Earliest departure" });

  await page.goto("/");
  await tabTo(page.getByRole("combobox", { name: "From" }));
  await keyboard.type("oslo");
  await expect(page.getByRole("option", { name: "Oslo" })).toBeVisible();
  await keyboard.press("Enter");
  await tabTo(page.getByRole("combobox", { name: "To" }));
  await keyboard.type("tromso");
  await expect(page.getByRole("option", { name: "Tromsø" })).toBeVisible();
  await keyboard.press("Enter");
  await tabTo(page.getByLabel("Date"));
  const [year, month, day] = date.split("-");
  await keyboard.type(`${month}${day}${year}`);
  await tabTo(page.getByLabel("Passengers"));
  await keyboard.press("ArrowDown");
  await tabTo(search);
  await keyboard.press("Enter");
  await expect(page).toHaveURL(results);
  await expect(search).toBeFocused();

  await tabTo(sort);
  await keyboard.press("Enter");
  await expect(page).toHaveURL(`${results}&sort=departure`);
  await expect(page.getByRole("listitem").first()).toBeVisible();
  await expect(sort).toBeFocused();

  await tabTo(page.getByRole("link", { name: "Flight" }).first());
  await keyboard.press("Enter");
  await tabTo(page.getByRole("link", { name: "Back to results" }));
  await keyboard.press("Enter");
  await expect(page).toHaveURL(`${results}&sort=departure`);
});

test("swaps the airports without a new search", async ({ page }) => {
  const from = page.getByRole("combobox", { name: "From" });
  const to = page.getByRole("combobox", { name: "To" });
  const swap = page.getByRole("button", { name: "Swap From and To" });

  await page.goto(results);
  await expect(from).toHaveValue("Oslo (OSL)");
  await swap.click();

  await expect(from).toHaveValue("Tromsø (TOS)");
  await expect(to).toHaveValue("Oslo (OSL)");
  // A search moves the focus at once, but the address changes a moment later.
  await expect(swap).toBeFocused();
  await expect(page).toHaveURL(results);
});

test("finds a round trip and comes back from a return flight", async ({
  page,
}) => {
  await page.goto(results);
  await page.getByRole("radio", { name: "Round trip" }).check();
  await page.getByLabel("Return date").fill(date);
  await page.getByRole("button", { name: "Search flights" }).click();
  await expect(page).toHaveURL(roundTrip);

  await page.getByRole("link", { name: "Earliest departure" }).click();
  await expect(page).toHaveURL(`${roundTrip}&sort=departure`);
  const lists = page.getByRole("list");
  await expect(lists).toHaveCount(2);
  // Every row starts with the time of departure.
  for (const list of await lists.all()) {
    const rows = await list.getByRole("listitem").allTextContents();
    expect(rows).toEqual(rows.toSorted());
  }

  await lists.last().getByRole("link", { name: "Flight" }).first().click();
  await expect(
    page.getByRole("heading", { name: "Tromsø to Oslo" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Back to results" }).click();
  await expect(page).toHaveURL(`${roundTrip}&sort=departure`);
  await expect(
    page.getByRole("heading", { name: "Return: Tromsø to Oslo" }),
  ).toBeVisible();
});

test("suggests other searches when there are no flights", async ({ page }) => {
  await page.goto(`/?from=HEL&to=TOS&date=${date}&passengers=1`);
  await expect(
    page.getByRole("heading", { name: "No flights found" }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Oslo to Helsinki" }).click();
  await expect(
    page.getByRole("heading", { name: "Oslo to Helsinki" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Flight" }).first(),
  ).toBeVisible();
});

test("tries again after the API was down", async ({ page }) => {
  await page.route("**/api/flights?*", (route) => route.abort());
  await page.goto(results);
  await expect(page.getByText("Something went wrong")).toBeVisible();

  await page.unroute("**/api/flights?*");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(
    page.getByRole("link", { name: "Flight" }).first(),
  ).toBeVisible();
});

test("has no accessibility problems", async ({ page }) => {
  await page.goto("/");
  await expectNoViolations(page);

  await page.getByRole("combobox", { name: "From" }).fill("oslo");
  await expect(page.getByRole("listbox")).toBeVisible();
  await expectNoViolations(page);

  await page.goto(roundTrip);
  const flight = page.getByRole("link", { name: "Flight" }).first();
  await expect(flight).toBeVisible();
  await expectNoViolations(page);

  await flight.click();
  await expect(page.getByText("for 2 passengers")).toBeVisible();
  await expectNoViolations(page);

  for (const address of ["/flights/unknown", "/unknown"]) {
    await page.goto(address);
    await expect(
      page.getByRole("heading", { name: "not found" }),
    ).toBeVisible();
    await expectNoViolations(page);
  }
});

async function expectNoViolations(page: Page) {
  await page.evaluate(axe.source);
  // This rule belongs to WCAG 2.2 and is off by default.
  const { violations } = await page.evaluate<AxeResults>(
    `axe.run({ rules: { "target-size": { enabled: true } } })`,
  );
  expect(violations).toEqual([]);
}
