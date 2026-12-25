import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import { type ReactNode, Suspense } from "react";
import { Landscape } from "./landscape";
import { Menu } from "./menu";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"] });

export const metadata: Metadata = {
  description:
    "A full-stack demo built with .NET, Next.js and AWS, with MCP support for AI assistants. All flights are sample data.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={figtree.className}>
      <body className="relative isolate flex min-h-dvh flex-col bg-background text-foreground">
        <Landscape />
        {/* Next.js needs this around everything in the layout that reads the address. */}
        <Suspense>
          <Menu />
        </Suspense>
        {children}
        <footer className="mx-auto w-full max-w-5xl px-4">
          <div className="flex flex-col justify-between gap-x-6 gap-y-4 border-t border-line py-10 md:flex-row md:items-center">
            <div className="flex items-center gap-4">
              {/* The image component of Next.js writes inline styles, and our Content Security Policy blocks them. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/safa.webp"
                alt="Safa Yilmaz"
                width="72"
                height="72"
                className="rounded-full"
              />
              <div>
                <p className="text-xl font-bold">Safa Yilmaz</p>
                <p className="text-muted">
                  Software Engineer <span className="max-sm:hidden">| </span>
                  <span className="max-sm:block">
                    C#, .NET, React, TypeScript
                  </span>
                </p>
              </div>
            </div>
            <div className="flex gap-x-6 text-accent underline max-md:-mb-2.5">
              <a href="https://github.com/safayilmaz" className="py-2.5">
                GitHub
              </a>
              <a
                href="https://github.com/safayilmaz/flight-search"
                className="py-2.5"
              >
                Source code
              </a>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
