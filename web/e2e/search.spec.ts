import { type Locator, type Page, expect, test } from "@playwright/test";
import axe, { type AxeResults } from "axe-core";

// A month ahead, all flights from Oslo to Tromsø still have many free seats
const date = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
  .toISOString()
  .slice(0, 10);
const results = `/?from=OSL&to=TOS&date=${date}&passengers=2`;
const roundTrip = `/?from=OSL&to=TOS&date=${date}&returnDate=${date}&passengers=2`;
const daysPath = "**/api/flights/cheapest-days?*";

// All tests share the 60 requests per minute of one IP address
let airports: unknown;
test.beforeEach(async ({ context, request }, { tags }) => {
  airports ??= await (
    await request.get("http://localhost:5080/api/airports")
  ).json();
  await context.route("**/api/airports", (route) =>
    route.fulfill({ json: airports }),
  );
  if (!tags.includes("@days")) {
    await context.route(daysPath, (route) =>
      route.fulfill({ json: { days: [] } }),
    );
  }
});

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
    const search = page.getByRole("button", { name: "Search flights" });
    await expect(search).toHaveCSS("pointer-events", "none");
    await page.getByRole("combobox", { name: "From" }).fill("oslo");
    await page.getByRole("option", { name: "Oslo" }).tap();
    await page.getByRole("combobox", { name: "To" }).fill("tromso");
    await page.getByRole("option", { name: "Tromsø" }).tap();
    await page.getByLabel("Date").fill(date);
    await page.getByLabel("Passengers").selectOption("2");
    await search.tap();
    await expect(page).toHaveURL(results);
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

  test(
    "shows that there are more days and moves only the days",
    { tag: "@days" },
    async ({ page }) => {
      await page.goto(results);
      const strip = getStrip(page);
      const days = strip.getByRole("link");
      const chosen = strip.locator("[aria-current]");
      await expect(days).toHaveCount(7);
      const expectMiddle = async () => {
        const box = await chosen.boundingBox();
        expect(box && box.x + box.width / 2).toBeCloseTo(375 / 2, 0);
        const visibleParts = await days.evaluateAll((links) =>
          [links[0], links[6]].map((link) => {
            const { left, right, width } = link.getBoundingClientRect();
            return (Math.min(right, innerWidth) - Math.max(left, 0)) / width;
          }),
        );
        for (const part of visibleParts) {
          expect(part).toBeGreaterThan(0.3);
          expect(part).toBeLessThan(0.7);
        }
      };
      await expectMiddle();

      // Only this side of the day is on the screen
      await days.last().tap({ position: { x: 5, y: 40 } });
      await expect(page).not.toHaveURL(results);
      await expect(days.nth(3)).toHaveAttribute("aria-current");
      await expect
        .poll(() => strip.evaluate((element) => element.getAnimations().length))
        .toBe(0);
      await expectMiddle();

      await page.evaluate(() => window.scrollBy(100, 0));
      expect(await page.evaluate(() => window.scrollX)).toBe(0);
    },
  );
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
  // The focus moves at once, the address a moment later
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
  const list = page.getByRole("list");
  await expect(list).toBeVisible();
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
  await expect(list).toHaveAttribute("aria-busy", "true");
  expect(await readHeight()).toBe(height);

  sendFlights();
  await expectOrder(list);
  expect(await readHeight()).toBe(height);
});

test(
  "opens another day and keeps the focus and the place",
  { tag: "@days" },
  async ({ page }) => {
    await page.goto(results);
    const days = getStrip(page).getByRole("link");
    const day = days.nth(5);
    const list = page.getByRole("list");
    await expect(list).toBeVisible();
    await expect(days).toHaveCount(7);
    const name = await day.innerText();
    const address = (await day.getAttribute("href")) ?? "";
    const pressed = getStrip(page).getByRole("link", {
      name: name.split("\n")[0],
    });
    await day.focus();
    const readPlace = () =>
      page.evaluate(() => [
        document.documentElement.scrollHeight,
        window.scrollY,
        document.querySelector("[aria-label^=Lowest]")?.getBoundingClientRect()
          .y,
      ]);
    const place = await readPlace();
    let sendFlights = () => {};
    const isReady = new Promise<void>((resolve) => (sendFlights = resolve));
    await page.route("**/api/flights?*", async (route) => {
      await isReady;
      await route.continue();
    });

    await page.keyboard.press("Enter");
    await expect(pressed).toHaveAttribute("aria-current", "true");
    await expect(days.nth(3)).toBeFocused();
    await expect(page).toHaveURL(address);
    await expect(page.getByText("…", { exact: false }).last()).toBeVisible();
    await expect(list).toBeHidden();
    expect(await readPlace()).toEqual(place);

    sendFlights();
    await expect(list).toBeVisible();
    await expect(pressed).toBeFocused();
    // Same number of flights every day
    expect(await readPlace()).toEqual(place);

    await page.goBack();
    await expect(page).toHaveURL(results);
    await expect(days.nth(3)).toHaveAttribute("aria-current", "true");
    await expect(list).toBeVisible();
  },
);

test(
  "slides the days only for people who want motion",
  { tag: "@days" },
  async ({ page }) => {
    // A slide can be over before the test looks
    await page.addInitScript(() => {
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (...options) {
        document.documentElement.dataset.slides = JSON.stringify(options[1]);
        return animate.apply(this, options);
      };
    });
    const slides = page.locator("[data-slides]");
    const days = getStrip(page).getByRole("link");

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(results);
    await days.nth(4).click();
    await expect(days.nth(3)).toHaveAttribute("aria-current", "true");
    await expect(slides).toHaveCount(0);

    await page.emulateMedia({ reducedMotion: "no-preference" });
    await days.nth(4).click();
    await expect(slides).toHaveAttribute("data-slides", /"duration":180/);
    // No copy left
    await expect(page.locator("[aria-label^=Lowest]")).toHaveCount(1);
  },
);

test(
  "keeps the place of the days when their prices come late or never",
  { tag: "@days" },
  async ({ page }) => {
    let failDays = () => {};
    const isReady = new Promise<void>((resolve) => (failDays = resolve));
    await page.route(daysPath, async (route) => {
      await isReady;
      await route.abort();
    });
    const list = page.getByRole("list");

    await page.goto(results);
    await expect(list).toBeVisible();
    // offsetTop, because the list moves a little when it comes in
    const readPlace = () =>
      list.evaluate((element: HTMLElement) => element.offsetTop);
    const place = await readPlace();
    const failure = page.waitForEvent("requestfailed");
    failDays();
    await failure;
    await expect(getStrip(page).locator("*")).toHaveCount(0);
    expect(await readPlace()).toBe(place);

    await page.unroute(daysPath);
    await page.reload();
    await expect(getStrip(page).getByRole("link")).toHaveCount(7);
    await expect(list).toBeVisible();
    expect(await readPlace()).toBe(place);
  },
);

test("opens a flight and comes back without waiting", async ({ page }) => {
  // A low window, so the list starts below its end
  await page.setViewportSize({ width: 375, height: 400 });
  await page.goto(results);
  const flight = page.getByRole("link", { name: "Flight" }).last();
  const back = page.getByRole("link", { name: "Back to results" });
  await flight.scrollIntoViewIfNeeded();
  const readPlace = () => page.evaluate(() => window.scrollY);
  const place = await readPlace();
  expect(place).toBeGreaterThan(0);
  const landscape = page.locator("body > [aria-hidden]");
  await landscape.evaluate((element) => element.setAttribute("data-first", ""));

  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  // Every text below the plane ends with these dots
  await page.evaluate(() =>
    new MutationObserver(() => {
      if (document.body.innerText.includes("…")) {
        document.body.dataset.plane = "seen";
      }
    }).observe(document.body, { childList: true, subtree: true }),
  );

  await flight.click();
  await expect(back).toBeVisible();
  await expect(page).toHaveTitle("Flight details");
  // Next.js reads the new title to screen readers
  await expect(page.getByRole("alert")).toHaveText("Flight details");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  expect(await readPlace()).toBe(0);
  await expect(landscape).toHaveAttribute("data-first");

  await back.click();
  await expect(flight).toBeFocused();
  await expect(page).toHaveTitle("Flight search");
  await expect(page.getByRole("alert")).toHaveText("Flight search");
  await expect.poll(readPlace).toBe(place);

  await page.goForward();
  await expect(back).toBeVisible();
  await page.goBack();
  await expect(flight).toBeVisible();
  await expect.poll(readPlace).toBe(place);

  expect(requests).toEqual([]);
  await expect(page.locator("[data-plane]")).toHaveCount(0);
});

test("has the same space on both sides at every width", async ({ page }) => {
  await page.goto(results);
  await expect(page.getByRole("list")).toBeVisible();

  for (const width of [375, 640, 1023, 1024, 1060, 1280]) {
    await page.setViewportSize({ width, height: 700 });
    for (const part of [page.locator("form"), getStrip(page)]) {
      const { left, right, scrollbar, hidden } = await part.evaluate(
        (element) => {
          const box = element.getBoundingClientRect();
          const { clientWidth, scrollWidth } = document.documentElement;
          return {
            left: box.left,
            right: clientWidth - box.right,
            scrollbar: innerWidth - clientWidth,
            hidden: scrollWidth - clientWidth,
          };
        },
      );
      expect(scrollbar).toBeGreaterThan(0);
      expect(hidden, `hidden part at ${width} px`).toBe(0);
      expect(right, `right side at ${width} px`).toBeCloseTo(left, 1);
    }
  }
});

test("shows every step next to its box in the diagram", async ({ page }) => {
  await page.goto("/how-it-works");
  const getMiddle = (part: Locator) =>
    part.evaluate((element) => {
      const { top, height } = element.getBoundingClientRect();
      return top + height / 2;
    });

  for (const width of [768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    // The three boxes at the top share the first frame
    for (const [step, box] of [0, 4, 5, 6].entries()) {
      const number = page.locator("svg + ol > li > span").nth(step);
      const frame = page.locator("svg:has(+ ol) rect").nth(box);
      expect(
        await getMiddle(number),
        `step ${step + 1} at ${width} px`,
      ).toBeCloseTo(await getMiddle(frame), 0);
    }
  }
});

test("does not move sideways on a page without scrolling", async ({ page }) => {
  // The list is higher than this window, the details are not
  await page.setViewportSize({ width: 1280, height: 950 });
  const heading = page.getByRole("heading", { level: 1 });
  const canScroll = () =>
    page.evaluate(
      () => document.documentElement.scrollHeight > window.innerHeight,
    );
  await page.goto(results);
  const flight = page.getByRole("link", { name: "Flight" }).first();
  await expect(flight).toBeVisible();
  const left = (await heading.boundingBox())?.x;
  expect(await canScroll()).toBe(true);

  await flight.click();
  await expect(heading).toHaveText("Flight details");
  expect(await canScroll()).toBe(false);
  expect((await heading.boundingBox())?.x).toBe(left);
});

test("does not wait for the web server", async ({ page }) => {
  const flight = page.getByRole("link", { name: "Flight" }).first();
  const back = page.getByRole("link", { name: "Back to results" });
  const stopServer = () =>
    page.route(
      ({ port }) => port === "3000",
      () => {},
    );

  const answer = await page.goto("/unknown");
  expect(answer?.status()).toBe(404);
  await expect(page).toHaveTitle("Page not found");
  await stopServer();
  await page.getByRole("link", { name: "Search for flights" }).click();
  await expect(page.getByText("Try one of these searches")).toBeVisible();
  await expect(page).toHaveTitle("Flight search");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await page.goBack();
  await expect(page).toHaveTitle("Page not found");
  await page.unrouteAll();

  await page.goto(results);
  await flight.click();
  await page.reload();
  await expect(back).toBeVisible();
  await stopServer();
  await back.click();
  await expect(flight).toBeVisible();
});

test("changes the page below the menu without the web server", async ({
  page,
}) => {
  const menu = page.getByRole("navigation");
  const demo = menu.getByRole("link", { name: "Demo" });
  const howItWorks = menu.getByRole("link", { name: "How it works" });
  const heading = page.getByRole("heading", { level: 1 });
  await page.goto("/how-it-works");
  await expect(page).toHaveTitle("How it works");
  await expect(getSkip(page)).toBeHidden();
  await expect(howItWorks).toHaveAttribute("aria-current", "page");
  await menu.evaluate((element) => element.setAttribute("data-first", ""));
  await page.route(
    ({ port }) => port === "3000",
    () => {},
  );

  await demo.click();
  await expect(page).toHaveURL("/");
  await expect(heading).toHaveText("Flight search");
  await expect(getSkip(page)).toBeHidden();
  await expect(demo).toHaveAttribute("aria-current", "page");
  await expect(howItWorks).not.toHaveAttribute("aria-current");

  await howItWorks.click();
  await expect(heading).toHaveText("How it works");
  await page.goBack();
  await expect(heading).toHaveText("Flight search");
  await expect(heading).toBeFocused();
  await expect(menu).toHaveAttribute("data-first");
});

test("copies the address and the questions for AI apps", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/how-it-works");
  const copied = page.getByRole("status").filter({ hasText: "Copied" });
  const readClipboard = () =>
    page.evaluate(() => navigator.clipboard.readText());

  await page.getByRole("button", { name: "Copy the address" }).click();
  await expect(copied).toHaveCount(1);
  expect(await readClipboard()).toBe("http://localhost:5080/mcp");
  await expect(copied).toHaveCount(0);

  await page.getByRole("button", { name: "Copy the first question" }).click();
  await expect(copied).toHaveCount(1);
  expect(await readClipboard()).toContain("from Oslo to Tromsø next month");
  await expect(copied).toHaveCount(0);

  await page.getByRole("button", { name: "Copy the second question" }).click();
  await expect(copied).toHaveCount(1);
  expect(await readClipboard()).toContain("from Oslo to Bergen next Friday");
});

test("leaves every click with a key or the middle button to the browser", async ({
  page,
  context,
}) => {
  await page.goto(results);
  const flight = page.getByRole("link", { name: "Flight" }).first();

  const checkNewTab = async (options: Parameters<Locator["click"]>[0]) => {
    const newTab = context.waitForEvent("page");
    await flight.click(options);
    const tab = await newTab;
    await expect(tab).toHaveTitle("Flight details");
    await expect(
      tab.getByRole("heading", { name: "Oslo to Tromsø" }),
    ).toBeVisible();
    await tab.close();
  };

  await checkNewTab({ modifiers: ["ControlOrMeta"] });
  await checkNewTab({ button: "middle" });
  // In Chrome, this saves the page behind the link
  await flight.click({ modifiers: ["Alt"] });
  await expect(page).toHaveURL(results);
  await expect(flight).toBeVisible();
});

test.describe("without scripts", () => {
  test.use({ javaScriptEnabled: false });

  test("opens the address of a flight and the link to the search", async ({
    page,
  }) => {
    const heading = page.getByRole("heading", { level: 1 });
    const answer = await page.goto(`/flights/ZZ141-${date}`);
    expect(answer?.status()).toBe(200);
    await expect(heading).toHaveText("Flight details");

    await page.goto("/unknown");
    await page.getByRole("link", { name: "Search for flights" }).click();
    await expect(heading).toHaveText("Flight search");
  });
});

test("tries again after the API was down", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await page.route("**/api/flights?*", (route) => route.abort());
  await page.goto(results);
  await expect(page.getByText("Something went wrong")).toBeVisible();

  await page.unroute("**/api/flights?*");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(
    page.getByRole("link", { name: "Flight" }).first(),
  ).toBeVisible();
  expect(problems).toEqual([]);
});

test("has no accessibility problems", { tag: "@days" }, async ({ page }) => {
  await page.goto("/");
  await endIntro(page, () => getSkip(page).click());
  await expectNoViolations(page);

  await page.getByRole("combobox", { name: "From" }).fill("oslo");
  await expect(page.getByRole("listbox")).toBeVisible();
  await expectNoViolations(page);

  await page.goto(roundTrip);
  const flight = page.getByRole("link", { name: "Flight" }).first();
  await expect(flight).toBeVisible();
  await expect(getStrip(page).getByRole("link")).toHaveCount(14);
  await expectNoViolations(page);

  await flight.click();
  await expect(page.getByText("for 2 passengers")).toBeVisible();
  await expectNoViolations(page);

  await page.goto("/how-it-works");
  await expect(
    page.getByRole("heading", { name: "How it works" }),
  ).toBeVisible();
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
  // They wait for seconds and send no requests to the API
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
    // Without the wait for the airports, the plane passes after less than a second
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
    const countMotions = () =>
      page.evaluate(() => document.getAnimations().length);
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
    expect(await countMotions()).toBeGreaterThan(0);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload();
    await expect(getSkip(page)).toBeHidden();
    expect(await countMotions()).toBe(0);
    await page.getByRole("combobox", { name: "From" }).click();
    await page.getByRole("link", { name: "How it works" }).click();
    await expect(page.getByText("You search")).toBeVisible();
    expect(await countMotions()).toBe(0);

    const context = await browser.newContext({ javaScriptEnabled: false });
    const withoutScripts = await context.newPage();
    await withoutScripts.goto("/");
    await expect(getSkip(withoutScripts)).toBeHidden();
    await context.close();
  });
});

// The old order stays until the new one is here
function expectOrder(list: Locator) {
  return expect(async () => {
    const rows = await list.getByRole("listitem").allTextContents();
    expect(rows).toEqual(rows.toSorted());
  }).toPass({ timeout: 5000 });
}

function getStrip(page: Page) {
  return page.getByRole("group", { name: "Lowest price of each day" });
}

function getSkip(page: Page) {
  return page.getByRole("button", { name: "Skip" });
}

async function endIntro(page: Page, end: () => Promise<void>) {
  // An inert page means that the scripts run
  await expect(page.locator("main[inert]")).toBeAttached();
  await end();
  await expect(getSkip(page)).toBeHidden({ timeout: 1000 });
}

async function expectNoViolations(page: Page) {
  await page.evaluate(axe.source);
  // Belongs to WCAG 2.2 and is off by default
  const { violations } = await page.evaluate<AxeResults>(
    `axe.run({ rules: { "target-size": { enabled: true } } })`,
  );
  expect(violations).toEqual([]);
}
