"use client";

import Form from "next/form";
import Link from "next/link";
import {
  type ComponentProps,
  Fragment,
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
import { AirportFields, ErrorText, Field, controlProps } from "./fields";
import { Loading } from "./plane";

// The API knows only one direction. A round trip is two searches.
type Trip = Search & { returnDate?: string };

type Result = { page?: FlightPage; error?: unknown };
type Answer = { search: Trip; results: Result[] };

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
  search: Trip | null;
  tomorrow: string;
  sampleDate: string;
}) {
  const form = useRef<HTMLFormElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const [lastAnswer, setLastAnswer] = useState<Answer>();
  const answer = lastAnswer?.search === search ? lastAnswer : undefined;
  const isTooEarly = search !== null && isReturnTooEarly(search);

  useEffect(() => {
    if (!search || isTooEarly) {
      return;
    }

    const controller = new AbortController();
    const requests = getDirections(search).map((direction) =>
      searchFlights(direction, controller.signal).then(
        (page): Result => ({ page }),
        (error: unknown): Result => ({ error }),
      ),
    );
    Promise.all(requests).then((results) => {
      if (!controller.signal.aborted) {
        setLastAnswer({ search, results });
      }
    });
    return () => controller.abort();
  }, [search, isTooEarly]);

  useEffect(() => {
    form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [search, lastAnswer]);

  // The fields and links that had the focus can disappear with the next search.
  const keepFocus = () => searchButton.current?.focus();

  const isWaiting = search !== null && !isTooEarly && !answer;
  const isRoundTrip = search?.returnDate !== undefined;
  const results = answer?.results ?? [];
  const returnErrors = isTooEarly
    ? ["The return date can't be before the departure date."]
    : getFieldErrors(results[1]).date;

  // The title and the links to sort stay on the page while the same flights load in another order.
  const lastResults =
    search && lastAnswer && isSameTrip(search, lastAnswer.search)
      ? lastAnswer.results
      : [];
  const isEmpty = ({ page }: Result) => page?.items.length === 0;
  // Two empty lists or two errors need only one message.
  const isShared =
    lastResults.length > 0 &&
    (lastResults.every(isEmpty) || lastResults.every(({ page }) => !page));
  const names = isRoundTrip && !isShared ? ["Outbound", "Return"] : [""];
  const firstWithFlights = lastResults.findIndex(
    ({ page }) => page && page.items.length > 0,
  );

  const sortLinks = search &&
    lastResults.some(({ page }) => page && page.totalCount > 1) && (
      <SortLinks search={search} />
    );

  return (
    <>
      <Form
        ref={form}
        id="search"
        action="/"
        onSubmit={keepFocus}
        className="group card mt-8 grid gap-4 p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-[1fr_10rem_7rem_auto] lg:has-[[name=returnDate]]:grid-cols-[1fr_1fr_7rem_auto]"
      >
        <SearchFields
          key={JSON.stringify(search)}
          search={search}
          tomorrow={tomorrow}
          errors={{
            ...getFieldErrors(results[0]),
            ...(returnErrors && { returnDate: returnErrors }),
          }}
        />
        {search?.sort && (
          <input type="hidden" name="sort" value={search.sort} />
        )}
        <button
          ref={searchButton}
          type="submit"
          className="mt-2 h-12 rounded-lg bg-red px-6 font-bold text-on-red transition-colors duration-150 hover:bg-red-hover motion-reduce:transition-none sm:col-span-2 sm:group-has-[[name=returnDate]]:col-span-1 sm:group-has-[[name=returnDate]]:mt-7 lg:col-span-1 lg:mt-7"
        >
          Search flights
        </button>
      </Form>

      {isRoundTrip && sortLinks}

      {names.map((name, index) => {
        const lastPage = lastResults[index]?.page;
        const { page, error } = results[index] ?? {};
        const title = search && getTitle(search, lastResults, name, index);

        return (
          <Fragment key={index}>
            <div role="status" className="mt-10">
              {/* While the lists load again, the second title would move up. */}
              {title && lastPage && (index === 0 || !isWaiting) && (
                <Summary
                  title={title}
                  date={getDirections(search)[index].date}
                  count={lastPage.totalCount}
                  isShared={!name}
                  hasPriceNote={index === firstWithFlights}
                />
              )}
            </div>

            {!isRoundTrip && sortLinks}

            <div role="status" className="mt-6">
              {isWaiting && index === 0 && (
                <Loading>Searching for flights…</Loading>
              )}
              {title && error !== undefined && !hasFieldErrors(error) && (
                <Failure
                  title={name ? title : "The search did not work"}
                  error={error}
                  type="submit"
                  form="search"
                />
              )}
            </div>

            {/* Keeps the scroll position while the list is away. */}
            {isWaiting && index === 0 && <div className="min-h-dvh" />}

            {search && page && page.items.length > 0 && (
              <ul className="mt-6 grid gap-3">
                {page.items.map((flight) => (
                  <FlightRow key={flight.id} flight={flight} search={search} />
                ))}
              </ul>
            )}

            {search && page && !isRoundTrip && (
              <PageLinks search={search} page={page} onClick={keepFocus} />
            )}
          </Fragment>
        );
      })}

      {(!search || (answer && results.every(isEmpty))) && (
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

function SearchFields({
  search,
  tomorrow,
  errors,
}: {
  search: Trip | null;
  tomorrow: string;
  errors: Record<string, string[]>;
}) {
  const [isRoundTrip, setIsRoundTrip] = useState(
    search?.returnDate !== undefined,
  );
  const [date, setDate] = useState(search?.date ?? tomorrow);
  // Follows the departure date until the visitor chooses a day.
  const [returnDate, setReturnDate] = useState(search?.returnDate);

  return (
    <div className="contents">
      <fieldset className="col-span-full flex gap-6">
        <legend className="sr-only">Trip</legend>
        {["One-way", "Round trip"].map((title, index) => (
          <label key={title} className="flex items-center gap-2 py-1">
            <input
              type="radio"
              name="trip"
              // No form has this ID. The choice stays out of the address, because the return date already shows it.
              form="none"
              checked={isRoundTrip === (index === 1)}
              onChange={() => setIsRoundTrip(index === 1)}
              className="size-4 accent-red"
            />
            {title}
          </label>
        ))}
      </fieldset>
      <AirportFields
        from={search?.from ?? ""}
        to={search?.to ?? ""}
        errors={errors}
      />
      <Field
        name="date"
        label={isRoundTrip ? "Departure date" : "Date"}
        error={errors.date?.[0]}
      >
        <input
          {...controlProps("date", errors.date?.[0])}
          type="date"
          name="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
        />
      </Field>
      {isRoundTrip && (
        <Field
          name="returnDate"
          label="Return date"
          error={errors.returnDate?.[0]}
        >
          <input
            {...controlProps("returnDate", errors.returnDate?.[0])}
            type="date"
            name="returnDate"
            value={returnDate ?? getWeekAfter(date)}
            onChange={(event) => setReturnDate(event.target.value)}
          />
        </Field>
      )}
      <Field
        name="passengers"
        label="Passengers"
        error={errors.passengers?.[0]}
      >
        <select
          {...controlProps("passengers", errors.passengers?.[0])}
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
  );
}

function SortLinks({ search }: { search: Trip }) {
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

function PageLinks({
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

function getDirections({ returnDate, ...search }: Trip): Search[] {
  if (returnDate === undefined) {
    return [search];
  }

  // A route has at most 4 flights a day, so a round trip needs no pages.
  const outbound = { ...search, page: undefined };
  const { from, to } = search;
  return [outbound, { ...outbound, from: to, to: from, date: returnDate }];
}

// The API never sees both dates together. It explains a date that it cannot read.
function isReturnTooEarly({ date, returnDate = "" }: Trip) {
  return Date.parse(returnDate) < Date.parse(date);
}

function getWeekAfter(date: string) {
  const day = new Date(date);
  if (Number.isNaN(day.getTime())) {
    return "";
  }

  day.setUTCDate(day.getUTCDate() + 7);
  return day.toISOString().slice(0, 10);
}

function getFieldErrors(result?: Result) {
  return result?.error instanceof ApiError ? result.error.fieldErrors : {};
}

function hasFieldErrors(error: unknown) {
  return ["from", "to", "date", "passengers"].some(
    (name) => name in getFieldErrors({ error }),
  );
}

// An empty list has no city names, but the other direction has them.
function getTitle(
  search: Trip,
  results: Result[],
  name: string,
  index: number,
) {
  const [own, other] = [index, 1 - index].map(
    (position) => results[position]?.page?.items[0],
  );
  const direction = getDirections(search)[index];
  const from = own?.from.city ?? other?.to.city ?? direction.from;
  const to = own?.to.city ?? other?.from.city ?? direction.to;
  return `${name && `${name}: `}${from} to ${to}`;
}

function isSameTrip(one: Trip, other: Trip) {
  const [first, second] = [one, other].map((search) =>
    getSearchAddress({ ...search, sort: undefined, page: undefined }),
  );
  return first === second;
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

function Summary({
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

function FlightRow({ flight, search }: { flight: Flight; search: Trip }) {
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
