"use client";

import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import {
  ApiError,
  type Flight,
  type FlightPage,
  type FlightSearch as Search,
} from "../api/client";
import { ErrorText } from "./fields";

// The API knows only one direction. A round trip is two searches.
export type Trip = Search & { returnDate?: string };

const sorts = [
  { sort: undefined, title: "Lowest price" },
  { sort: "departure", title: "Earliest departure" },
] as const;

export const secondaryStyle =
  "rounded-lg border border-control px-4 py-3 text-accent hover:border-accent";

export function SortLinks({ search }: { search: Trip }) {
  return (
    <nav aria-label="Sort by" className="mt-6 flex flex-wrap gap-3 text-sm">
      {sorts.map(({ sort, title }) => (
        <Link
          key={title}
          href={getSearchAddress({ ...search, sort, page: undefined })}
          scroll={false}
          aria-current={sort === search.sort}
          className="group flex items-center gap-2 rounded-lg border border-control px-3 py-2 text-muted hover:border-accent aria-[current=true]:border-red aria-[current=true]:text-foreground"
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
        </Link>
      ))}
    </nav>
  );
}

export function PageLinks({
  search,
  page: { page, pageSize, totalCount },
  onClick,
}: {
  search: Trip;
  page: FlightPage;
  onClick: () => void;
}) {
  const pageCount = Math.ceil(totalCount / pageSize);
  if (pageCount <= 1) {
    return null;
  }

  return (
    <nav aria-label="Pages" className="mt-6 flex items-center gap-4">
      {page > 1 && (
        <Link
          href={getSearchAddress({ ...search, page: page - 1 })}
          onClick={onClick}
          className={secondaryStyle}
        >
          Previous
        </Link>
      )}
      <p className="text-muted">
        Page {page} of {pageCount}
      </p>
      {page < pageCount && (
        <Link
          href={getSearchAddress({ ...search, page: page + 1 })}
          onClick={onClick}
          className={secondaryStyle}
        >
          Next
        </Link>
      )}
    </nav>
  );
}

export function getSearchAddress(search: Trip, path = "/") {
  const { from, to, date, returnDate, passengers = 1, sort, page } = search;
  const query = new URLSearchParams({
    from,
    to,
    date,
    ...(returnDate !== undefined && { returnDate }),
    passengers: String(passengers),
    ...(sort && { sort }),
    ...(page && { page: String(page) }),
  });
  return `${path}?${query}`;
}

export function Summary({
  title,
  date,
  count,
  isShared,
  hasPriceNote,
}: {
  title: string;
  date: string;
  count: number;
  isShared: boolean;
  hasPriceNote: boolean;
}) {
  const isMissing = count === 0 && isShared;
  let text = `${count} ${count === 1 ? "flight" : "flights"} on ${formatDay(date)}.`;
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
      <p className="mt-1 text-muted">{text}</p>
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
    <div className="flex grow flex-col items-center justify-center text-center">
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{title}</h1>
      <p className="mt-3 text-muted">{children}</p>
      <Link href="/" className="mt-6 text-accent underline">
        Search for flights
      </Link>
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

export function formatDuration({ departsAt, arrivesAt }: Flight) {
  const minutes = (Date.parse(arrivesAt) - Date.parse(departsAt)) / 60_000;
  const hours = Math.floor(minutes / 60);
  return [hours && `${hours} h`, minutes % 60 && `${minutes % 60} min`]
    .filter(Boolean)
    .join(" ");
}

export function formatPrice({ price, currency }: Flight, passengers = 1) {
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
    <li className="card relative flex flex-wrap items-center justify-between gap-x-8 gap-y-4 p-4 tabular-nums sm:p-6">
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
        <Link
          href={getSearchAddress(search, `/flights/${id}`)}
          className="text-sm text-accent underline after:absolute after:inset-0"
        >
          Flight {flightNumber}
        </Link>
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
