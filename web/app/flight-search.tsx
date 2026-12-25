"use client";

import Form from "next/form";
import Link from "next/link";
import {
  type ComponentProps,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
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

const sorts = [
  { sort: undefined, title: "Lowest price" },
  { sort: "departure", title: "Earliest departure" },
] as const;

export const secondaryStyle =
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
  const hasFieldErrors = ["from", "to", "date", "passengers"].some(
    (name) => name in fieldErrors,
  );

  const page = answer?.page;
  const pageCount = page ? Math.ceil(page.totalCount / page.pageSize) : 0;
  // The title and the links to sort stay on the page while the same flights load in another order.
  const summary =
    search && lastAnswer && isSameTrip(search, lastAnswer.search)
      ? lastAnswer.page
      : undefined;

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
        {search?.sort && (
          <input type="hidden" name="sort" value={search.sort} />
        )}
        <button
          ref={searchButton}
          type="submit"
          className="mt-2 h-12 rounded-lg bg-red px-6 font-bold text-on-red transition-colors duration-150 hover:bg-red-hover motion-reduce:transition-none sm:col-span-2 lg:col-span-1 lg:mt-7"
        >
          Search flights
        </button>
      </Form>

      <div role="status" className="mt-10">
        {search && summary && <Summary search={search} page={summary} />}
      </div>

      {search && summary && summary.totalCount > 1 && (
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
      )}

      <div role="status" className="mt-6">
        {search && !answer && <Loading>Searching for flights…</Loading>}
        {answer?.error !== undefined && !hasFieldErrors && (
          <Failure
            title="The search did not work"
            error={answer.error}
            type="submit"
            form="search"
          />
        )}
      </div>

      {/* Keeps the scroll position while the list is away. */}
      {search && !answer && <div className="min-h-dvh" />}

      {search && page && page.items.length > 0 && (
        <ul className="mt-6 grid gap-3">
          {page.items.map((flight) => (
            <FlightRow key={flight.id} flight={flight} search={search} />
          ))}
        </ul>
      )}

      {search && page && pageCount > 1 && (
        <nav aria-label="Pages" className="mt-6 flex items-center gap-4">
          {page.page > 1 && (
            <Link
              href={getSearchAddress({ ...search, page: page.page - 1 })}
              onClick={keepFocus}
              className={secondaryStyle}
            >
              Previous
            </Link>
          )}
          <p className="text-muted">
            Page {page.page} of {pageCount}
          </p>
          {page.page < pageCount && (
            <Link
              href={getSearchAddress({ ...search, page: page.page + 1 })}
              onClick={keepFocus}
              className={secondaryStyle}
            >
              Next
            </Link>
          )}
        </nav>
      )}

      {(!search || page?.items.length === 0) && (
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

function isSameTrip(one: Search, other: Search) {
  const [first, second] = [one, other].map((search) =>
    getSearchAddress({ ...search, sort: undefined, page: undefined }),
  );
  return first === second;
}

export function getSearchAddress(search: Search) {
  const { from, to, date, passengers = 1, sort, page } = search;
  const query = new URLSearchParams({
    from,
    to,
    date,
    passengers: String(passengers),
    ...(sort && { sort }),
    ...(page && { page: String(page) }),
  });
  return `/?${query}`;
}

export function Loading({ children }: { children: ReactNode }) {
  const [isSlow, setIsSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), 1000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="flex flex-col items-center pt-2 text-center sm:pt-8">
      <TakeOff />
      <p className="mt-2 text-muted">
        {isSlow ? "Starting the server, please wait…" : children}
      </p>
    </div>
  );
}

function TakeOff() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 320 80"
      className="w-80 max-w-full animate-appear"
    >
      <path d="M0 75.5h320" className="stroke-control" />
      {/* The plane turns around the point where its main wheel touches the runway. */}
      <g transform="translate(160 75)">
        <g className="motion-safe:animate-run">
          <g className="motion-safe:animate-climb">
            <path
              d="M0-8v6M34-8v6"
              className="stroke-muted"
              strokeWidth="1.5"
            />
            <circle cy="-2" r="2" className="fill-muted" />
            <circle cx="34" cy="-2" r="2" className="fill-muted" />
            <path d="m-37-18-6-16h9l13 16z" className="fill-muted" />
            <path
              d="M-40-19h72c10 0 17 4 17 6.5S42-7 34-7h-50c-10 0-19-5-24-12z"
              className="fill-foreground"
            />
            <path d="m-27-14-17-1-4-2.5h9z" className="fill-control" />
            <path
              d="M-24-14.5h52"
              className="stroke-background"
              strokeWidth="1.8"
              strokeDasharray="1.8 2.7"
            />
            <path
              d="M38-16.5c3 .5 5 1.5 6.5 3H38z"
              className="fill-background"
            />
            <rect
              x="4"
              y="-7"
              width="13"
              height="4.5"
              rx="2"
              className="fill-red"
            />
            <path d="M16-9.5-2-9.5-19-4h5z" className="fill-control" />
          </g>
        </g>
      </g>
    </svg>
  );
}

function Summary({ search, page }: { search: Search; page: FlightPage }) {
  const [first] = page.items;

  return (
    <>
      <h2 className="text-2xl font-bold tracking-tight">
        {first ? `${first.from.city} to ${first.to.city}` : "No flights found"}
      </h2>
      <p className="mt-1 text-muted">
        {first
          ? `${page.totalCount} ${page.totalCount === 1 ? "flight" : "flights"} on ${formatDay(search.date)}. Prices are per passenger.`
          : "Try another date or route."}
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

export function formatPrice({ price, currency }: Flight) {
  return price.toLocaleString("en-GB", {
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

function FlightRow({ flight, search }: { flight: Flight; search: Search }) {
  const { id, flightNumber, from, to, departsAt, arrivesAt } = flight;
  const { passengers = 1, sort } = search;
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
          href={`/flights/${id}?passengers=${passengers}${sort ? `&sort=${sort}` : ""}`}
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
