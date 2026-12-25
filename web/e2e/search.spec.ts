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
    await endIntro(page, () => getSkip(page).tap());
    await page.getByRole("combobox", { name: "From" }).fill("oslo");
    await page.getByRole("option", { name: "Oslo" }).tap();
    await page.getByRole("combobox", { name: "To" }).fill("tromso");
    await page.getByRole("option", { name: "Tromsø" }).tap();
    await page.getByLabel("Date").fill(date);
    await page.getByLabel("Passengers").selectOption("2");
    await page.getByRole("button", { name: "Search flights" }).tap();
    await expect(page).toHaveURL(results);
    // The form fills the screen, so the page moves to the results.
    await expect(
      page.getByRole("link", { name: "Flight" }).first(),
    ).toBeInViewport();

    await page.getByRole("link", { name: "Earliest departure" }).tap();
    await expect(page).toHaveURL(`${results}&sort=departure`);
    const flight = page.getByRole("link", { name: "Flight" }).first();
    await expect(flight).toBeVisible();
    await expectOrder(page.getByRole("list"));
    const rows = await page.getByRole("listitem").allTextContents();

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
  await endIntro(page, () => keyboard.press("Escape"));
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
  await expectOrder(lists.first());
  await expectOrder(lists.last());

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

test("keeps the search in the address", async ({ page }) => {
  const passengers = page.getByLabel("Passengers");
  const flight = page.getByRole("link", { name: "Flight" }).first();
  await page.goto(results);
  await passengers.selectOption("3");
  await page.getByRole("button", { name: "Search flights" }).click();
  await expect(page).toHaveURL(results.replace("passengers=2", "passengers=3"));

  await page.reload();
  await expect(flight).toBeVisible();
  await expect(passengers).toHaveValue("3");

  await page.goBack();
  await expect(page).toHaveURL(results);
  await expect(passengers).toHaveValue("2");
  await expect(flight).toBeVisible();
});

test("sorts without moving the page", async ({ page }) => {
  await page.goto(results);
  const rows = page.getByRole("listitem");
  await expect(rows.first()).toBeVisible();
  const readHeight = () =>
    page.evaluate(() => document.documentElement.scrollHeight);
  const height = await readHeight();
  let sendFlights = () => {};
  const isReady = new Promise<void>((resolve) => (sendFlights = resolve));
  await page.route("**/api/flights?*", async (route) => {
    await isReady;
    await route.continue();
  });

  await page.getByRole("link", { name: "Earliest departure" }).click();
  // The text belongs to the plane, which is not there for a short wait.
  const plane = page.getByText("Searching for flights…");
  expect(await plane.isVisible()).toBe(false);
  await expect(plane).toBeVisible();
  await expect(rows.first()).toBeVisible();
  expect(await readHeight()).toBe(height);

  sendFlights();
  await expect(plane).toBeHidden();
  expect(await readHeight()).toBe(height);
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
  await endIntro(page, () => getSkip(page).click());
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

test.describe("the intro", () => {
  // These tests wait for seconds and send no requests to the API, so they can run at the same time.
  test.describe.configure({ mode: "parallel" });
  const airports = "**/api/airports*";

  test("covers the page until the airports arrive", async ({ page }) => {
    const from = page.getByRole("combobox", { name: "From" });
    let sendAirports = () => {};
    const isReady = new Promise<void>((resolve) => (sendAirports = resolve));
    await page.route(airports, async (route) => {
      await isReady;
      await route.fulfill({ json: [] });
    });

    await page.goto("/");
    await expect(page.locator("main[inert]")).toBeAttached();
    await from.focus();
    await expect(from).not.toBeFocused();
    await expectNoViolations(page);
    // Without the wait for the airports, the plane starts to pass after less than a second.
    await page.waitForTimeout(1500);
    await expect(getSkip(page)).toBeVisible();
    expect(await page.locator("[data-passing]").count()).toBe(0);

    sendAirports();
    await expect(getSkip(page)).toBeHidden({ timeout: 4000 });
    await from.focus();
    await expect(from).toBeFocused();
  });

  test("takes at least 2 seconds, also when the API fails", async ({
    page,
  }) => {
    await page.route(airports, (route) => route.abort());
    const start = Date.now();
    await page.goto("/");
    await expect(getSkip(page)).toBeHidden();
    expect(Date.now() - start).toBeGreaterThan(2000);
  });

  test("ends after 8 seconds when the API does not answer", async ({
    page,
  }) => {
    await page.route(airports, () => {});
    await page.goto("/");
    await expect(getSkip(page)).toBeHidden({ timeout: 10_000 });
    await expect(page.locator("[inert]")).toHaveCount(0);
  });

  test("ends after 8 seconds when the scripts do not load", async ({
    page,
  }) => {
    await page.route("**/*.js*", (route) => route.abort());
    await page.goto("/");
    await expect(getSkip(page)).toBeVisible();
    await expect(getSkip(page)).toBeHidden({ timeout: 10_000 });
    await page.getByRole("link", { name: "Oslo to Helsinki" }).click();
    await expect(page).toHaveURL(/from=OSL/);
  });

  test("shows only on the first page and only with motion", async ({
    page,
    browser,
  }) => {
    const startPage = page.getByText("Try one of these searches");
    await page.route("**/api/**", () => {});
    await page.goto(results);
    await expect(getSkip(page)).toBeHidden();

    await page.goto("/unknown");
    await page.getByRole("link", { name: "Search for flights" }).click();
    await expect(startPage).toBeVisible();
    await expect(getSkip(page)).toBeHidden();

    await page.goto("/");
    await endIntro(page, () => getSkip(page).click());
    await page.getByRole("link", { name: "Oslo to Helsinki" }).click();
    await expect(page).toHaveURL(/from=OSL/);
    await page.goBack();
    await expect(startPage).toBeVisible();
    await expect(getSkip(page)).toBeHidden();

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload();
    await expect(getSkip(page)).toBeHidden();
    await page.getByRole("combobox", { name: "From" }).click();

    const context = await browser.newContext({ javaScriptEnabled: false });
    const withoutScripts = await context.newPage();
    await withoutScripts.goto("/");
    await expect(getSkip(withoutScripts)).toBeHidden();
    await context.close();
  });
});

// Every row starts with the time of departure. The old order stays until the new one is here.
function expectOrder(list: Locator) {
  return expect(async () => {
    const rows = await list.getByRole("listitem").allTextContents();
    expect(rows).toEqual(rows.toSorted());
  }).toPass({ timeout: 5000 });
}

function getSkip(page: Page) {
  return page.getByRole("button", { name: "Skip" });
}

async function endIntro(page: Page, end: () => Promise<void>) {
  // The page behind the intro cannot take the focus as soon as the scripts run.
  await expect(page.locator("main[inert]")).toBeAttached();
  await end();
  await expect(getSkip(page)).toBeHidden({ timeout: 1000 });
}

async function expectNoViolations(page: Page) {
  await page.evaluate(axe.source);
  // This rule belongs to WCAG 2.2 and is off by default.
  const { violations } = await page.evaluate<AxeResults>(
    `axe.run({ rules: { "target-size": { enabled: true } } })`,
  );
  expect(violations).toEqual([]);
}
