import type { Metadata } from "next";
import { connection } from "next/server";
import { NotFound } from "./flight-results";

export const metadata: Metadata = { title: "Page not found" };

export default async function NotFoundPage() {
  // Without this, Next.js builds the page only once and its scripts have no nonce.
  await connection();

  return (
    <main className="flex grow flex-col px-4 py-10 sm:py-16">
      <NotFound title="Page not found">
        This page doesn&apos;t exist or has moved.
      </NotFound>
    </main>
  );
}
