"use client";

import {
  type FormEvent,
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ApiError,
  type FlightPage,
  type FlightSearch as Search,
  searchFlights,
} from "../api/client";
import { AirportFields, Field, controlProps } from "./fields";
import {
  Failure,
  FlightRow,
  SortLinks,
  Summary,
  type Trip,
  getSearchAddress,
  secondaryStyle,
} from "./flight-results";
import { Intro, wait } from "./intro";
import { PageLink, openAddress, useAddress } from "./navigation";
import { Loading, planeTime } from "./plane";

type Result = { page?: FlightPage; error?: unknown };

// Every answer stays until the visitor closes the site or presses "Search flights" again.
let savedAnswers: Record<string, Result[] | undefined> = {};

function save(search: Trip, results?: Result[]) {
  savedAnswers = { ...savedAnswers, [getSearchAddress(search)]: results };
  return savedAnswers;
}

export function findSavedFlight(id: string, query: string) {
  return savedAnswers[`/?${query}`]
    ?.flatMap(({ page }) => page?.items ?? [])
    .find((flight) => flight.id === id);
}

// These routes have flights every day. A week ahead, they still have free seats.
const sampleSearches = [
  { from: "OSL", to: "HEL", title: "Oslo to Helsinki" },
  { from: "OSL", to: "TOS", title: "Oslo to Tromsø" },
  { from: "CPH", to: "LHR", title: "Copenhagen to London" },
];

// The space that the plane and its text need below the form.
const planeHeight = 220;

export function FlightSearch({
  tomorrow,
  sampleDate,
}: {
  tomorrow: string;
  sampleDate: string;
}) {
  const form = useRef<HTMLFormElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const resultArea = useRef<HTMLDivElement>(null);
  const { query } = useAddress();
  const search = useMemo(() => readSearch(query, tomorrow), [query, tomorrow]);
  const [answers, setAnswers] = useState(savedAnswers);
  const [firstAnswers] = useState(answers);

  const [answer, otherOrder] = search
    ? getOrders(search).map((order) => answers[getSearchAddress(order)])
    : [];
  const isTooEarly = search !== null && isReturnTooEarly(search);
  const isWaiting = search !== null && !isTooEarly && !answer;
  // The old list stays until the new order is here.
  const isSorting =
    isWaiting &&
    otherOrder !== undefined &&
    otherOrder.some(({ page }) => page && page.items.length > 0);
  const isSearching = isWaiting && !isSorting;
  const results = answer ?? (isSorting ? otherOrder : []);

  function startSearch(newSearch: Trip) {
    getOrders(newSearch).forEach((order) => setAnswers(save(order)));
    openAddress(getSearchAddress(newSearch));
    // The link that had the focus disappears with the new search.
    searchButton.current?.focus({ preventScroll: true });
    requestAnimationFrame(showResultArea);
  }

  // On a phone the form fills the screen, and nobody would see the plane below it.
  function showResultArea() {
    const hasError = form.current?.querySelector("[aria-invalid=true]");
    const formEnd = form.current?.getBoundingClientRect().bottom ?? 0;
    if (!hasError && formEnd + planeHeight > window.innerHeight) {
      const isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      resultArea.current?.scrollIntoView({
        behavior: isCalm ? "instant" : "smooth",
      });
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new URLSearchParams();
    new FormData(event.currentTarget).forEach((value, name) =>
      values.append(name, String(value)),
    );
    const newSearch = readSearch(values.toString(), tomorrow);
    if (newSearch) {
      startSearch(newSearch);
    }
  }

  useEffect(() => {
    if (!search || !isWaiting) {
      return;
    }

    const plane = isSorting ? undefined : wait(planeTime);
    const controller = new AbortController();
    const requests = getDirections(search).map((direction) =>
      searchFlights(direction, controller.signal).then(
        (page): Result => ({ page }),
        (error: unknown): Result => ({ error }),
      ),
    );
    Promise.all(requests).then(async (newResults) => {
      await plane;
      if (!controller.signal.aborted) {
        setAnswers(save(search, newResults));
      }
    });
    return () => controller.abort();
  }, [search, isWaiting, isSorting]);

  useEffect(() => {
    form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [search, answers]);

  const isRoundTrip = search?.returnDate !== undefined;
  const returnErrors = isTooEarly
    ? ["The return date can't be before the departure date."]
    : getFieldErrors(results[1]).date;

  const isEmpty = ({ page }: Result) => page?.items.length === 0;
  // Two empty lists or two errors need only one message.
  const isShared =
    results.length > 0 &&
    (results.every(isEmpty) || results.every(({ page }) => !page));
  const hasSamples =
    !search ||
    (results.length > 0 &&
      results.every(
        (result) => isEmpty(result) || hasFieldErrors(result.error),
      ));
  const names = isRoundTrip && !isShared ? ["Outbound", "Return"] : [""];
  const firstWithFlights = results.findIndex(
    ({ page }) => page && page.items.length > 0,
  );

  const sortLinks = search &&
    results.some(({ page }) => page && page.totalCount > 1) && (
      <SortLinks search={search} />
    );

  return (
    <>
      {!search && <Intro />}
      <main className="mx-auto w-full max-w-5xl grow px-4 py-10 sm:py-16">
        <div className="min-h-47 sm:min-h-48">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            Flight search
          </h1>
          <p className="mt-3">
            A demo with a made-up airline. All flights and prices are sample
            data.
          </p>
        </div>
        <form
          ref={form}
          id="search"
          action="/"
          onSubmit={submit}
          className="group card grid gap-4 p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-[1fr_10rem_7rem_10rem] lg:has-[[name=returnDate]]:grid-cols-[1fr_1fr_7rem_10rem]"
        >
          <SearchFields
            key={search && getSearchAddress({ ...search, sort: undefined })}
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
            data-pressed={isSearching || undefined}
            className="press mt-2 h-12 rounded-lg border border-transparent bg-red px-6 font-bold text-on-red group-invalid:pointer-events-none group-invalid:border-control group-invalid:bg-transparent group-invalid:text-muted hover:bg-red-hover active:bg-red-pressed data-pressed:bg-red-pressed sm:col-span-2 sm:group-has-[[name=returnDate]]:col-span-1 sm:group-has-[[name=returnDate]]:mt-7 lg:col-span-1 lg:mt-7"
          >
            {isSearching ? "Searching…" : "Search flights"}
          </button>
        </form>

        {/* On a phone the area stays as high as the screen, so that the page does not jump when the flights come. */}
        <div
          ref={resultArea}
          className={`flow-root ${search ? "max-sm:min-h-dvh" : ""}`}
        >
          {isRoundTrip && sortLinks}

          {names.map((name, index) => {
            const { page, error } = results[index] ?? {};
            const title = search && getTitle(search, results, name, index);

            return (
              <Fragment key={index}>
                <div role="status" className="mt-10">
                  {title && page && (
                    <Summary
                      title={title}
                      date={getDirections(search)[index].date}
                      count={page.totalCount}
                      isShared={!name}
                      hasPriceNote={index === firstWithFlights}
                    />
                  )}
                </div>

                {!isRoundTrip && sortLinks}

                <div role="status" className="mt-6">
                  {isSearching && index === 0 && (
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

                {search && page && page.items.length > 0 && (
                  <ul
                    aria-busy={isSorting}
                    // On the way back from a flight, the list is there at once and does not come in softly.
                    className={`mt-6 grid gap-3 transition-opacity duration-200 aria-busy:opacity-65 motion-reduce:transition-none ${answers === firstAnswers ? "" : "motion-safe:animate-enter"}`}
                  >
                    {page.items.map((flight) => (
                      <FlightRow
                        key={flight.id}
                        flight={flight}
                        search={search}
                      />
                    ))}
                  </ul>
                )}
              </Fragment>
            );
          })}

          {hasSamples && (
            <section className="mt-6">
              <h2 className="text-lg font-bold">Try one of these searches</h2>
              <ul className="mt-3 flex flex-wrap gap-3">
                {sampleSearches.map(({ from, to, title }) => (
                  <li key={title}>
                    <PageLink
                      address={getSearchAddress({ from, to, date: sampleDate })}
                      onOpen={() => startSearch({ from, to, date: sampleDate })}
                      className={`${secondaryStyle} block`}
                    >
                      {title}
                    </PageLink>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </main>
    </>
  );
}

// Without a "from" and a "to", this is the start page.
function readSearch(query: string, tomorrow: string): Trip | null {
  const params = new URLSearchParams(query);
  if (!params.has("from") && !params.has("to")) {
    return null;
  }

  return {
    from: params.get("from") ?? "",
    to: params.get("to") ?? "",
    date: params.get("date") ?? tomorrow,
    returnDate: params.get("returnDate") ?? undefined,
    passengers: Number(params.get("passengers") ?? 1),
    sort: params.get("sort") === "departure" ? "departure" : undefined,
  };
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

function getDirections({ returnDate, ...search }: Trip): Search[] {
  if (returnDate === undefined) {
    return [search];
  }

  const { from, to } = search;
  return [search, { ...search, from: to, to: from, date: returnDate }];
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

// The search itself, and then the same search in the other order.
function getOrders(search: Trip): Trip[] {
  return [search, { ...search, sort: search.sort ? undefined : "departure" }];
}
