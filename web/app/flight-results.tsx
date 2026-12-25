"use client";

import type { ComponentProps, ReactNode } from "react";
import {
  ApiError,
  type Flight,
  type FlightSearch as Search,
} from "../api/client";
import { ErrorText } from "./fields";
import { PageLink, openAddress } from "./navigation";

// The API knows only one direction. A round trip is two searches.
export type Trip = Search & { returnDate?: string };

const sorts = [
  { sort: undefined, title: "Lowest price" },
  { sort: "departure", title: "Earliest departure" },
] as const;

export const pageStyle =
  "mx-auto w-full max-w-5xl grow px-4 pt-4 pb-10 sm:pt-8 sm:pb-16";

export const primaryStyle =
  "press h-12 rounded-lg bg-red px-6 font-bold text-on-red hover:bg-red-hover active:bg-red-pressed";

export const secondaryStyle =
  "press rounded-lg border border-control px-4 py-3 text-accent hover:border-accent active:bg-line";

export function SortLinks({ search }: { search: Trip }) {
  return (
    <nav aria-label="Sort by" className="mt-6 flex flex-wrap gap-3 text-sm">
      {sorts.map(({ sort, title }) => (
        <PageLink
          key={title}
          address={getSearchAddress({ ...search, sort })}
          aria-current={sort === search.sort}
          className="press group flex items-center gap-2 rounded-lg border border-control px-3 py-2 text-muted hover:border-accent active:bg-line aria-[current=true]:border-red aria-[current=true]:text-foreground"
        >
          <svg
            aria-hidden
            viewBox="0 0 16 16"
            className="hidden size-4 group-aria-[current=true]:block"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <path d="m3 8.5 3.5 3.5L13 5" />
          </svg>
          {title}
        </PageLink>
      ))}
    </nav>
  );
}

export function getSearchAddress(search: Trip, path = "/") {
  const { from, to, date, returnDate, passengers = 1, sort } = search;
  const query = new URLSearchParams({
    from,
    to,
    date,
    ...(returnDate !== undefined && { returnDate }),
    passengers: String(passengers),
    ...(sort && { sort }),
  });
  return `${path}?${query}`;
}

export function getDirections({ returnDate, ...search }: Trip): Search[] {
  if (returnDate === undefined) {
    return [search];
  }

  const { from, to } = search;
  return [search, { ...search, from: to, to: from, date: returnDate }];
}

// No count: the flights of this day are still loading
export function Summary({
  title,
  date,
  count,
  isShared,
  isFirst,
  hasPriceNote,
}: {
  title: string;
  date: string;
  count: number | undefined;
  isShared: boolean;
  isFirst: boolean;
  hasPriceNote: boolean;
}) {
  const isMissing = count === 0 && isShared;
  let text =
    count === undefined
      ? `${formatDay(date)}.`
      : `${count} ${count === 1 ? "flight" : "flights"} on ${formatDay(date)}.`;
  if (isMissing) {
    text = "Try another date or route.";
  } else if (count === 0) {
    text = `No flights found on ${formatDay(date)}. Try another date.`;
  } else if (hasPriceNote) {
    text += " Prices are per passenger.";
  }

  return (
    <>
      <h2 className="text-2xl font-bold tracking-tight">
        {isMissing ? "No flights found" : title}
      </h2>
      {/* Always two lines on a phone, so the days below never move */}
      <p className={`mt-1 text-muted ${isFirst ? "max-sm:min-h-12" : ""}`}>
        {text}
      </p>
    </>
  );
}

export function NotFound({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex grow flex-col items-center justify-center pt-39 text-center sm:pt-42">
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{title}</h1>
      <p className="mt-3 text-muted">{children}</p>
      <PageLink address="/" className="press mt-6 text-accent underline">
        Search for flights
      </PageLink>
    </div>
  );
}

export function Failure({
  title,
  error,
  ...button
}: { title: string; error: unknown } & ComponentProps<"button">) {
  const isLimit = error instanceof ApiError && error.status === 429;
  return (
    <>
      <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
      <ErrorText>
        {isLimit
          ? "You sent many requests in a short time. Wait a minute and try again."
          : "Something went wrong. Please try again."}
      </ErrorText>
      <button {...button} className={`${secondaryStyle} mt-4`}>
        Try again
      </button>
    </>
  );
}

// Works for a date and for a local time, because it only reads the day.
export function formatDay(time: string) {
  return new Date(time.slice(0, 10)).toLocaleDateString("en-GB", {
    dateStyle: "full",
    timeZone: "UTC",
  });
}

export function addDays(date: string, count: number) {
  const day = new Date(date);
  if (Number.isNaN(day.getTime())) {
    return "";
  }

  day.setUTCDate(day.getUTCDate() + count);
  return day.toISOString().slice(0, 10);
}

export function formatDuration({ departsAt, arrivesAt }: Flight) {
  const minutes = (Date.parse(arrivesAt) - Date.parse(departsAt)) / 60_000;
  const hours = Math.floor(minutes / 60);
  return [hours && `${hours} h`, minutes % 60 && `${minutes % 60} min`]
    .filter(Boolean)
    .join(" ");
}

export function formatPrice(
  { price, currency }: Pick<Flight, "price" | "currency">,
  passengers = 1,
) {
  return (price * passengers).toLocaleString("en-GB", {
    style: "currency",
    currency,
    trailingZeroDisplay: "stripIfInteger",
  });
}

// Empty when there are enough seats.
export function getSeatText({ seatsAvailable }: Flight, passengers: number) {
  if (seatsAvailable === 0) {
    return "Sold out";
  }

  return seatsAvailable < passengers
    ? `Only ${seatsAvailable} ${seatsAvailable === 1 ? "seat" : "seats"} left`
    : "";
}

export function FlightRow({
  flight,
  search,
}: {
  flight: Flight;
  search: Trip;
}) {
  const { id, flightNumber, from, to, departsAt, arrivesAt } = flight;
  const { passengers = 1 } = search;
  const isNextDay = arrivesAt.slice(0, 10) !== departsAt.slice(0, 10);
  const seatText = getSeatText(flight, passengers);

  return (
    <li className="card press relative flex flex-wrap items-center justify-between gap-x-8 gap-y-4 p-4 tabular-nums sm:p-6">
      <div className="flex w-full items-center gap-4 sm:w-1/2">
        <Stop label="Departs" time={departsAt} code={from.iataCode} />
        <p className="grow border-b border-line pb-1 text-center text-sm text-muted">
          {formatDuration(flight)}
        </p>
        <Stop
          label="Arrives"
          time={arrivesAt}
          code={`${to.iataCode}${isNextDay ? " +1 day" : ""}`}
        />
      </div>
      {seatText ? (
        <p className="text-sm text-muted">Flight {flightNumber}</p>
      ) : (
        <PageLink
          address={getSearchAddress(search, `/flights/${id}`)}
          onOpen={(address) => openAddress(address, { isFromList: true })}
          className="text-sm text-accent underline after:absolute after:inset-0"
        >
          Flight {flightNumber}
        </PageLink>
      )}
      <div className="text-right sm:w-36">
        <p className={`text-xl font-bold ${seatText && "text-muted"}`}>
          {formatPrice(flight)}
        </p>
        {seatText && <p className="text-sm">{seatText}</p>}
      </div>
    </li>
  );
}

// The API sends local times, like 2027-07-15T00:30:00+02:00.
function Stop({
  label,
  time,
  code,
}: {
  label: string;
  time: string;
  code: string;
}) {
  return (
    <p>
      <span className="sr-only">{label} </span>
      <time dateTime={time} className="text-2xl font-bold">
        {time.slice(11, 16)}
      </time>
      <span className="block text-sm text-muted">{code}</span>
    </p>
  );
}
