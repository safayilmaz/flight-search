"use client";

import Form from "next/form";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ApiError,
  type Flight,
  type FlightPage,
  type FlightSearch as Search,
  searchFlights,
} from "../api/client";
import { AirportField, ErrorText, Field, controlProps } from "./fields";

type Answer = { search: Search; page?: FlightPage; error?: unknown };

// These routes have flights every day. A week ahead, they still have free seats.
const sampleSearches = [
  { from: "OSL", to: "HEL", title: "Oslo to Helsinki" },
  { from: "OSL", to: "TOS", title: "Oslo to Tromsø" },
  { from: "CPH", to: "LHR", title: "Copenhagen to London" },
];

const secondaryStyle =
  "rounded-lg border border-control px-4 py-3 text-accent hover:border-accent";

export function FlightSearch({
  search,
  tomorrow,
  sampleDate,
}: {
  search: Search | null;
  tomorrow: string;
  sampleDate: string;
}) {
  const form = useRef<HTMLFormElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const [lastAnswer, setLastAnswer] = useState<Answer>();
  const answer = lastAnswer?.search === search ? lastAnswer : undefined;

  useEffect(() => {
    if (!search) {
      return;
    }

    const controller = new AbortController();
    searchFlights(search, controller.signal)
      .then(
        (page): Answer => ({ search, page }),
        (error: unknown): Answer => ({ search, error }),
      )
      .then((newAnswer) => {
        if (!controller.signal.aborted) {
          setLastAnswer(newAnswer);
        }
      });
    return () => controller.abort();
  }, [search]);

  useEffect(() => {
    form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [lastAnswer]);

  // The fields and links that had the focus can disappear with the next search.
  const keepFocus = () => searchButton.current?.focus();

  const fieldErrors =
    answer?.error instanceof ApiError ? answer.error.fieldErrors : {};
  const hasFieldErrors = Object.keys(fieldErrors).length > 0;

  return (
    <>
      <Form
        ref={form}
        id="search"
        action="/"
        onSubmit={keepFocus}
        className="card mt-8 grid gap-4 p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-[1fr_1fr_10rem_7rem_auto]"
      >
        <div key={JSON.stringify(search)} className="contents">
          <AirportField
            name="from"
            label="From"
            code={search?.from ?? ""}
            error={fieldErrors.from?.[0]}
          />
          <AirportField
            name="to"
            label="To"
            code={search?.to ?? ""}
            error={fieldErrors.to?.[0]}
          />
          <Field name="date" label="Date" error={fieldErrors.date?.[0]}>
            <input
              {...controlProps("date", fieldErrors.date?.[0])}
              type="date"
              name="date"
              defaultValue={search?.date ?? tomorrow}
            />
          </Field>
          <Field
            name="passengers"
            label="Passengers"
            error={fieldErrors.passengers?.[0]}
          >
            <select
              {...controlProps("passengers", fieldErrors.passengers?.[0])}
              name="passengers"
              defaultValue={String(search?.passengers ?? 1)}
            >
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((count) => (
                <option key={count}>{count}</option>
              ))}
            </select>
            <svg
              aria-hidden
              viewBox="0 0 16 16"
              className="pointer-events-none absolute top-11 right-3 size-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="m3 6 5 5 5-5" />
            </svg>
          </Field>
        </div>
        <button
          ref={searchButton}
          type="submit"
          className="mt-2 h-12 rounded-lg bg-red px-6 font-bold text-on-red transition-colors duration-150 hover:bg-red-hover motion-reduce:transition-none sm:col-span-2 lg:col-span-1 lg:mt-7"
        >
          Search flights
        </button>
      </Form>

      <div role="status" className="mt-10">
        {search && !answer && <Loading />}
        {answer?.page && <Summary search={answer.search} page={answer.page} />}
        {answer?.error !== undefined && !hasFieldErrors && (
          <Failure error={answer.error} />
        )}
      </div>

      {answer?.page && answer.page.items.length > 0 && (
        <ul className="mt-6 grid gap-3">
          {answer.page.items.map((flight) => (
            <FlightRow
              key={flight.id}
              flight={flight}
              passengers={answer.search.passengers ?? 1}
            />
          ))}
        </ul>
      )}

      {(!search || answer?.page?.totalCount === 0) && (
        <section className="mt-6">
          <h2 className="text-lg font-bold">Try one of these searches</h2>
          <ul className="mt-3 flex flex-wrap gap-3">
            {sampleSearches.map(({ from, to, title }) => (
              <li key={title}>
                <Link
                  href={`/?from=${from}&to=${to}&date=${sampleDate}&passengers=1`}
                  onClick={keepFocus}
                  className={`${secondaryStyle} block`}
                >
                  {title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function Loading() {
  const [isSlow, setIsSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), 1000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <p className="text-muted">
      {isSlow
        ? "The server is starting. This can take a few seconds, please wait."
        : "Searching for flights…"}
    </p>
  );
}

function Summary({ search, page }: { search: Search; page: FlightPage }) {
  const [first] = page.items;
  const day = new Date(search.date).toLocaleDateString("en-GB", {
    dateStyle: "full",
    timeZone: "UTC",
  });

  return (
    <>
      <h2 className="text-2xl font-bold tracking-tight">
        {first ? `${first.from.city} to ${first.to.city}` : "No flights found"}
      </h2>
      <p className="mt-1 text-muted">
        {first
          ? `${page.totalCount} ${page.totalCount === 1 ? "flight" : "flights"} on ${day}`
          : "We don't fly between these airports."}
      </p>
    </>
  );
}

function Failure({ error }: { error: unknown }) {
  const isLimit = error instanceof ApiError && error.status === 429;
  return (
    <>
      <h2 className="text-2xl font-bold tracking-tight">
        The search did not work
      </h2>
      <ErrorText>
        {isLimit
          ? "You sent many searches in a short time. Wait a minute and try again."
          : "Something went wrong. Please try again."}
      </ErrorText>
      <button type="submit" form="search" className={`${secondaryStyle} mt-4`}>
        Try again
      </button>
    </>
  );
}

function FlightRow({
  flight,
  passengers,
}: {
  flight: Flight;
  passengers: number;
}) {
  const { from, to, departsAt, arrivesAt, seatsAvailable } = flight;
  const minutes = (Date.parse(arrivesAt) - Date.parse(departsAt)) / 60_000;
  const hours = Math.floor(minutes / 60);
  const duration = [
    hours && `${hours} h`,
    minutes % 60 && `${minutes % 60} min`,
  ]
    .filter(Boolean)
    .join(" ");
  const isNextDay = arrivesAt.slice(0, 10) !== departsAt.slice(0, 10);
  const price = flight.price.toLocaleString("en-GB", {
    style: "currency",
    currency: flight.currency,
    trailingZeroDisplay: "stripIfInteger",
  });

  let seatText = "";
  if (seatsAvailable === 0) {
    seatText = "Sold out";
  } else if (seatsAvailable < passengers) {
    seatText = `Only ${seatsAvailable} ${seatsAvailable === 1 ? "seat" : "seats"} left`;
  }

  return (
    <li className="card flex flex-wrap items-center justify-between gap-x-8 gap-y-4 p-4 tabular-nums sm:p-6">
      <div className="flex w-full items-center gap-4 sm:w-1/2">
        <Stop label="Departs" time={departsAt} code={from.iataCode} />
        <p className="grow border-b border-line pb-1 text-center text-sm text-muted">
          {duration}
        </p>
        <Stop
          label="Arrives"
          time={arrivesAt}
          code={`${to.iataCode}${isNextDay ? " +1 day" : ""}`}
        />
      </div>
      <p className="text-sm text-muted">{flight.flightNumber}</p>
      <div className="text-right sm:w-36">
        <p className={`text-xl font-bold ${seatText && "text-muted"}`}>
          {price}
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
