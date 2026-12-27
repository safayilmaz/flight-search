"use client";

import { useLayoutEffect, useRef } from "react";
import { FlightSearch } from "./flight-search";
import { HowItWorks } from "./how-it-works";
import { useAddress } from "./navigation";
import { NotFound, pageStyle } from "./flight-results";
import { FlightDetails } from "./flight-details";

export function CurrentPage(dates: { tomorrow: string; sampleDate: string }) {
  const { pathname, query } = useAddress();
  const shownPath = useRef(pathname);
  const flightId = /^\/flights\/([^/]+)$/.exec(pathname)?.[1];

  useLayoutEffect(() => {
    if (shownPath.current === pathname) {
      return;
    }

    const flightLink = [
      ...document.querySelectorAll<HTMLAnchorElement>("main a"),
    ].find((link) => link.pathname === shownPath.current);
    const heading = document.querySelector("h1");
    heading?.setAttribute("tabindex", "-1");
    const target = pathname === "/" && flightLink ? flightLink : heading;
    target?.focus({ preventScroll: true });
    shownPath.current = pathname;
  }, [pathname]);

  if (pathname === "/") {
    return (
      <>
        <title>Flight search</title>
        <FlightSearch {...dates} />
      </>
    );
  }

  if (pathname === "/how-it-works") {
    return (
      <>
        <title>How it works</title>
        <HowItWorks />
      </>
    );
  }

  if (flightId) {
    return (
      <>
        <title>Flight details</title>
        <FlightDetails key={flightId} id={flightId} query={query} />
      </>
    );
  }

  return (
    <main className={`${pageStyle} flex flex-col`}>
      <title>Page not found</title>
      <NotFound title="Page not found">
        This page doesn&apos;t exist or has moved.
      </NotFound>
    </main>
  );
}
