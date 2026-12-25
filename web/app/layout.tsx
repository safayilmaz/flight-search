import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import type { ReactNode } from "react";
import { Landscape } from "./landscape";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"] });

export const metadata: Metadata = {
  description: "A small flight search app for a made-up airline.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={figtree.className}>
      <body className="relative isolate flex min-h-dvh flex-col bg-background text-foreground">
        <Landscape />
        {children}
        <footer className="mx-auto flex w-full max-w-5xl flex-wrap gap-x-6 gap-y-2 px-4 pb-8 text-sm text-muted">
          <p>Built by Safa Yilmaz</p>
          <a
            href="https://github.com/safayilmaz/flight-search"
            className="text-accent underline"
          >
            Source code
          </a>
        </footer>
      </body>
    </html>
  );
}
