"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { type Airport, ApiError, type Flight, getFlight } from "../api/client";
import {
  Failure,
  NotFound,
  formatDay,
  formatDuration,
  formatPrice,
  getSearchAddress,
  getSeatText,
  pageStyle,
  secondaryStyle,
} from "./flight-results";
import { FlightSearch, findSavedFlight } from "./flight-search";
import { HowItWorks } from "./how-it-works";
import { wait } from "./intro";
import { PageLink, openAddress, useAddress } from "./navigation";
import { Loading, planeTime } from "./plane";

type Answer = { flight?: Flight; error?: unknown };

// The address decides what to show.
export function CurrentPage(dates: { tomorrow: string; sampleDate: string }) {
  const { pathname, query } = useAddress();
  const shownPath = useRef(pathname);
  const flightId = /^\/flights\/([^/]+)$/.exec(pathname)?.[1];

  useLayoutEffect(() => {
    if (shownPath.current === pathname) {
      return;
    }

    // The link that had the focus is gone. On the way back, the focus returns to the flight.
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

function FlightDetails({ id, query }: { id: string; query: string }) {
  const search = new URLSearchParams(query);
  const passengers = Number(search.get("passengers") ?? 1);
  const savedFlight = findSavedFlight(id, query);
  const [answer, setAnswer] = useState<Answer | undefined>(
    savedFlight && { flight: savedFlight },
  );

  useEffect(() => {
    if (answer) {
      return;
    }

    const plane = wait(planeTime);
    const controller = new AbortController();
    getFlight(id, controller.signal)
      .then(
        (flight): Answer => ({ flight }),
        (error: unknown): Answer => ({ error }),
      )
      .then(async (newAnswer) => {
        await plane;
        if (!controller.signal.aborted) {
          setAnswer(newAnswer);
        }
      });
    return () => controller.abort();
  }, [id, answer]);

  const flight = answer?.flight;
  const isUnknown =
    answer?.error instanceof ApiError && answer.error.status === 404;

  return (
    <main className={`${pageStyle} flex flex-col`}>
      {!isUnknown && (
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Flight details
        </h1>
      )}
      <div
        role="status"
        className={
          isUnknown ? "flex grow flex-col" : "min-h-29 pt-3 sm:min-h-30"
        }
      >
        {!answer && (
          <div className="pt-26 sm:pt-27">
            <Loading>Looking for the flight…</Loading>
          </div>
        )}
        {flight && (
          <>
            <h2 className="text-2xl font-bold tracking-tight">
              {flight.from.city} to {flight.to.city}
            </h2>
            <p className="mt-1">
              Flight {flight.flightNumber}, {formatDuration(flight)}
            </p>
          </>
        )}
        {isUnknown && (
          <NotFound title="Flight not found">
            This flight doesn&apos;t exist or is no longer available.
          </NotFound>
        )}
        {answer?.error !== undefined && !isUnknown && (
          <div className="pt-26 sm:pt-27">
            <Failure
              title="The flight did not load"
              error={answer.error}
              onClick={() => setAnswer(undefined)}
            />
          </div>
        )}
      </div>

      {flight && (
        <dl className="card grid gap-6 p-4 tabular-nums sm:grid-cols-2 sm:p-6">
          <Stop
            label="Departure"
            time={flight.departsAt}
            airport={flight.from}
          />
          <Stop label="Arrival" time={flight.arrivesAt} airport={flight.to} />
          <div className="border-t border-line pt-6">
            <dt className="text-sm text-muted">Seats</dt>
            <dd className="mt-1 text-xl font-bold">
              {getSeatText(flight, passengers) ||
                `${flight.seatsAvailable} left`}
            </dd>
          </div>
          <div className="border-t border-line pt-6">
            <dt className="text-sm text-muted">Price</dt>
            <dd className="mt-1 text-xl font-bold">
              {formatPrice(flight)}{" "}
              <span className="text-sm font-normal text-muted">
                per passenger
              </span>
            </dd>
            {passengers > 1 && (
              <dd className="font-bold">
                {formatPrice(flight, passengers)}{" "}
                <span className="text-sm font-normal text-muted">
                  for {passengers} passengers
                </span>
              </dd>
            )}
            <dd className="mt-1 text-sm text-muted">
              This is a demo, so you can&apos;t book this flight.
            </dd>
          </div>
        </dl>
      )}

      {flight && (
        <PageLink
          // A link without a search leads to the day of the flight.
          address={
            search.has("from")
              ? `/?${query}`
              : getSearchAddress({
                  from: flight.from.iataCode,
                  to: flight.to.iataCode,
                  date: flight.departsAt.slice(0, 10),
                  passengers,
                })
          }
          // One step back in the browser, the list is still at the place where the visitor left it.
          onOpen={(address) =>
            window.history.state?.isFromList
              ? window.history.back()
              : openAddress(address)
          }
          className={`${secondaryStyle} mt-6 self-start`}
        >
          Back to results
        </PageLink>
      )}
    </main>
  );
}

function Stop({
  label,
  time,
  airport,
}: {
  label: string;
  time: string;
  airport: Airport;
}) {
  const timeZone = new Intl.DateTimeFormat("en-GB", {
    timeZone: airport.timeZone,
    timeZoneName: "long",
  })
    .formatToParts(new Date(time))
    .find(({ type }) => type === "timeZoneName")?.value;

  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1">
        <time dateTime={time}>
          <span className="block text-4xl font-bold">{time.slice(11, 16)}</span>
          <span className="block">{formatDay(time)}</span>
        </time>
        <span className="block text-sm text-muted">
          {timeZone}, UTC{time.slice(19)}
        </span>
        <span className="mt-3 block font-bold">
          {airport.name} ({airport.iataCode})
        </span>
        <span className="block text-sm text-muted">
          {airport.city}, {airport.country}
        </span>
      </dd>
    </div>
  );
}
