import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { openPage } from "./test-helpers";

test("shows AI apps the address of the API that the site uses", async () => {
  await openPage("/how-it-works");

  expect(screen.getByText("https://api.example.com/mcp")).toBeDefined();
});
