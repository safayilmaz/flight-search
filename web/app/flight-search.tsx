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
  type Airport,
  ApiError,
  type FlightPage,
  type FlightSearch as Search,
  searchFlights,
} from "../api/client";
import { addDays, sampleSearches } from "../api/format";
import { CheapestDays, smallCardStyle, useCheapestDays } from "./cheapest-days";
import { AirportFields, Field, controlProps, useAirports } from "./fields";
import {
  Failure,
  FlightRow,
  SortLinks,
  Summary,
  type Trip,
  getDirections,
  getSearchAddress,
  pageStyle,
  primaryStyle,
} from "./flight-results";
import { Intro, wait } from "./intro";
import { PageLink, openAddress, useAddress } from "./navigation";
import { Loading, planeTime } from "./plane";

type Result = { page?: FlightPage; error?: unknown };

// Not in state: the list must still be here after a flight page
// Per direction: a new return day keeps the outbound flights
let savedAnswers: Record<string, Result | undefined> = {};

function save(direction: Search, result?: Result) {
  savedAnswers = { ...savedAnswers, [getSearchAddress(direction)]: result };
  return savedAnswers;
}

export function findSavedFlight(id: string, query: string) {
  const search = readSearch(query, "");
  return (search ? getDirections(search) : [])
    .flatMap(
      (direction) =>
        savedAnswers[getSearchAddress(direction)]?.page?.items ?? [],
    )
    .find((flight) => flight.id === id);
}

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
  const airports = useAirports();
  const [answers, setAnswers] = useState(savedAnswers);
  const [firstAnswers] = useState(answers);
  // The old results keep the page height while the new day loads
  const [openedDay, setOpenedDay] = useState<{
    address: string;
    results: (Result | undefined)[];
  }>();

  const isTooEarly = search !== null && isReturnTooEarly(search);
  const { getDays, forgetDays } = useCheapestDays(isTooEarly ? null : search);
  const directions = search && !isTooEarly ? getDirections(search) : [];
  const found = directions.map((direction) =>
    getOrders(direction).map((order) => answers[getSearchAddress(order)]),
  );
  const isWaiting = found.some(([answer]) => !answer);
  const sorted = found.map(([answer, otherOrder]) => answer ?? otherOrder);
  const isSorting =
    isWaiting && sorted.every(Boolean) && sorted.some(hasFlights);
  const isSearching = isWaiting && !isSorting;
  const answered = isSorting ? sorted : found.map(([answer]) => answer);
  const oldResults =
    search && openedDay?.address === getSearchAddress(search)
      ? openedDay.results
      : [];
  const results = answered.map((result, index) => result ?? oldResults[index]);

  function startSearch(newSearch: Trip) {
    for (const direction of getDirections(newSearch)) {
      getOrders(direction).forEach((order) => setAnswers(save(order)));
      forgetDays(direction);
    }
    setOpenedDay(undefined);
    openAddress(getSearchAddress(newSearch));
    // The link that had the focus disappears with the new search
    searchButton.current?.focus({ preventScroll: true });
    requestAnimationFrame(showResultArea);
  }

  // On a phone, nobody would see the plane below the form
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
    const missing = getDirections(search).filter(
      (direction) => !savedAnswers[getSearchAddress(direction)],
    );
    const requests = missing.map((direction) =>
      searchFlights(direction, controller.signal).then(
        (page): Result => ({ page }),
        (error: unknown): Result => ({ error }),
      ),
    );
    Promise.all(requests).then(async (newResults) => {
      await plane;
      if (!controller.signal.aborted) {
        newResults.forEach((result, index) =>
          setAnswers(save(missing[index], result)),
        );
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

  const isEmpty = (result?: Result) => result?.page?.items.length === 0;
  // One message is enough for two empty lists or two errors
  const isShared =
    results.length > 0 &&
    (results.every(isEmpty) ||
      results.every((result) => result?.error !== undefined));
  const hasSamples =
    !search ||
    (results.length > 0 &&
      results.every(
        (result) => isEmpty(result) || hasFieldErrors(result?.error),
      ));
  const names = isRoundTrip && !isShared ? ["Outbound", "Return"] : [""];
  const firstWithFlights = results.findIndex(hasFlights);

  const sortLinks = search &&
    results.some((result) => result?.page && result.page.totalCount > 1) && (
      <SortLinks search={search} />
    );

  return (
    <>
      {!search && <Intro />}
      <main className={pageStyle}>
        <div className="min-h-39 sm:min-h-42">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            Flight search
          </h1>
          <p className="mt-3">
            A full-stack demo built with .NET, Next.js, React Native and AWS,
            with MCP support for AI assistants. All flights are sample data.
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
            className={`${primaryStyle} mt-2 border border-transparent group-invalid:pointer-events-none group-invalid:border-control group-invalid:bg-transparent group-invalid:text-passive data-pressed:bg-red-pressed sm:col-span-2 sm:group-has-[[name=returnDate]]:col-span-1 sm:group-has-[[name=returnDate]]:mt-7 lg:col-span-1 lg:mt-7`}
          >
            {isSearching ? "Searching…" : "Search flights"}
          </button>
        </form>

        {/* As high as the screen on a phone, so the page does not jump when the flights come */}
        <div
          ref={resultArea}
          className={`flow-root ${search ? "max-sm:min-h-dvh" : ""}`}
        >
          {isRoundTrip && sortLinks}

          {names.map((name, index) => {
            const { page, error } = results[index] ?? {};
            const title =
              search && getTitle(search, airports, results[index], name, index);
            const isOld = !answered[index];

            return (
              <Fragment key={index}>
                <div role="status" className="mt-10">
                  {title && page && (
                    <Summary
                      title={title}
                      date={getDirections(search)[index].date}
                      count={isOld ? undefined : page.totalCount}
                      isShared={!name}
                      isFirst={index === 0}
                      hasPriceNote={index === firstWithFlights}
                    />
                  )}
                </div>

                {title && page && (
                  <CheapestDays
                    title={title}
                    search={search}
                    isReturn={index === 1}
                    days={getDays(directions[index])}
                    onOpen={(address) => {
                      setOpenedDay({ address, results });
                      openAddress(address);
                    }}
                  />
                )}

                {!isRoundTrip && sortLinks}

                <div className="grid grid-cols-1 items-start *:[grid-area:1/1]">
                  <div role="status" className="mt-6">
                    {isSearching &&
                      index === found.findIndex(([answer]) => !answer) && (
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
                      key={isOld ? "old" : directions[index].date}
                      aria-busy={isSorting && !found[index][0]}
                      aria-hidden={isOld || undefined}
                      // No animation on the way back from a flight
                      className={`mt-6 grid gap-3 transition-opacity duration-200 aria-hidden:invisible aria-busy:opacity-65 motion-reduce:transition-none ${answers === firstAnswers ? "" : "motion-safe:animate-enter"}`}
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
                </div>
              </Fragment>
            );
          })}

          {hasSamples && (
            <section className="mt-6">
              <h2 className="text-lg font-bold">Try one of these searches</h2>
              <ul className="mt-3 flex max-w-124 flex-wrap gap-2 min-[54rem]:max-w-none">
                {sampleSearches.map(({ from, to }) => {
                  const sample = {
                    from: from.iataCode,
                    to: to.iataCode,
                    date: sampleDate,
                  };
                  return (
                    <li key={to.iataCode} className="grow basis-21">
                      <PageLink
                        address={getSearchAddress(sample)}
                        onOpen={() => startSearch(sample)}
                        className={`${smallCardStyle} block rounded-lg border py-3 text-center text-sm min-[54rem]:flex min-[54rem]:items-center min-[54rem]:px-4`}
                      >
                        <span className="text-muted">{from.city}</span>{" "}
                        <span className="sr-only">to</span>{" "}
                        <span
                          aria-hidden
                          className="my-1.5 flex grow items-center gap-2 px-3 before:h-px before:grow before:bg-control/50 after:h-px after:grow after:bg-control/50"
                        >
                          <svg
                            viewBox="0 0 32 32"
                            className="size-4 fill-accent"
                          >
                            <path d="M29 16 20 18.5 12 29h-2l3-10.5-6-.5-3 3H3l1.5-5L3 11h1l3 3 6-.5L10 3h2l8 10.5z" />
                          </svg>
                        </span>
                        <span className="font-bold">{to.city}</span>
                      </PageLink>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      </main>
    </>
  );
}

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
              // No form has this ID: in the address, the return date already says it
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
            value={returnDate ?? addDays(date, 7)}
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

// The API never sees both dates together
function isReturnTooEarly({ date, returnDate = "" }: Trip) {
  return Date.parse(returnDate) < Date.parse(date);
}

function getFieldErrors(result?: Result) {
  return result?.error instanceof ApiError ? result.error.fieldErrors : {};
}

function hasFieldErrors(error: unknown) {
  return ["from", "to", "date", "passengers"].some(
    (name) => name in getFieldErrors({ error }),
  );
}

function hasFlights(result?: Result) {
  return result?.page !== undefined && result.page.items.length > 0;
}

// An empty list has no city names
function getTitle(
  search: Trip,
  airports: Airport[] | undefined,
  result: Result | undefined,
  name: string,
  index: number,
) {
  const flight = result?.page?.items[0];
  const direction = getDirections(search)[index];
  const getCity = (code: string) =>
    airports?.find(({ iataCode }) => iataCode === code)?.city ?? code;
  const from = flight?.from.city ?? getCity(direction.from);
  const to = flight?.to.city ?? getCity(direction.to);
  return `${name && `${name}: `}${from} to ${to}`;
}

function getOrders(search: Search): Search[] {
  return [search, { ...search, sort: search.sort ? undefined : "departure" }];
}
