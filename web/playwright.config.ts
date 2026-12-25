import { defineConfig, devices } from "@playwright/test";

const apiUrl = "http://localhost:5080";

export default defineConfig({
  testDir: "e2e",
  forbidOnly: Boolean(process.env.CI),
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    ...devices["Desktop Chrome"],
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
    // Playwright hides the scrollbars, but they can move the page.
    launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] },
  },
  webServer: [
    {
      command: "dotnet run --project ../api/src/Flights.Api",
      url: `${apiUrl}/health`,
      timeout: 120_000,
      reuseExistingServer: !process.env.CI,
    },
    {
      // The security headers are less strict in development, so the tests need a production build.
      command: "npm run build && npm start",
      url: "http://localhost:3000",
      timeout: 120_000,
      env: { NEXT_PUBLIC_API_URL: apiUrl },
      stdout: "pipe",
    },
  ],
});
