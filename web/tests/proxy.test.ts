import { NextRequest } from "next/server";
import { expect, test, vi } from "vitest";
import { proxy } from "../proxy";

test("allows only our own scripts and requests to the API", () => {
  vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.example.com");
  const [first, second] = [1, 2].map(
    () =>
      proxy(new NextRequest("https://example.com/")).headers.get(
        "Content-Security-Policy",
      ) ?? "",
  );

  expect(first).toContain("connect-src 'self' https://api.example.com;");
  expect(first).toMatch(/script-src 'self' 'nonce-[\w-]{36}';/);
  expect(first).not.toContain("unsafe");
  expect(first).not.toBe(second);
});
