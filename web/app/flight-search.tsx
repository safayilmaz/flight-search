"use client";

import { useSearchParams } from "next/navigation";
import {
  type FormEvent,
  Fragment,
  startTransition,
  useEffect,
  useEffectEvent,
  useMemo,
  useOptimistic,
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
  SearchLink,
  SortLinks,
  Summary,
  type Trip,
  getSearchAddress,
  secondaryStyle,
} from "./flight-results";
import { wait } from "./intro";
import { Loading } from "./plane";

type Result = { page?: FlightPage; error?: unknown };
type Answer = { search: Trip; results: Result[] };

// Stays until the visitor closes the site, so that the list is there at once on the way back from a flight.
let savedAnswer: Answer | undefined;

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
  // The new search shows at once. The router follows a moment later.
  const [query, setQuery] = useOptimistic(useSearchParams().toString());
  const search = useMemo(() => readSearch(query, tomorrow), [query, tomorrow]);
  const [answer, setAnswer] = useState(savedAnswer);
  // Someone can press the button again without a change in the form.
  const [attempt, setAttempt] = useState(0);
  const waitingSince = useRef<number>(undefined);

  const isTooEarly = search !== null && isReturnTooEarly(search);
  const isWaiting = search !== null && !isTooEarly && answer?.search !== search;
  const lastResults =
    search && answer && isSameTrip(search, answer.search) ? answer.results : [];
  // The same flights in another order. The old list stays until the new one is here.
  const isSorting =
    isWaiting && lastResults.some(({ page }) => page && page.items.length > 0);
  const isSearching = isWaiting && !isSorting;
  const results = isSearching ? [] : lastResults;

  // The page changes the address itself, so nothing waits for the web server.
  function open(address: string) {
    const newQuery = address.slice("/?".length);
    startTransition(() => {
      setQuery(newQuery);
      window.history[newQuery === query ? "replaceState" : "pushState"](
        null,
        "",
        address,
      );
    });
  }

  function startSearch(address: string) {
    waitingSince.current = undefined;
    setAnswer(undefined);
    setAttempt(attempt + 1);
    open(address);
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
    startSearch(`/?${values}`);
  }

  // The plane comes at once for a search and after 300 ms for a new order. Then it stays for at least 600 ms.
  const waitForPlane = useEffectEvent(async () => {
    const elapsed = performance.now() - (waitingSince.current ?? 0);
    const start = isSorting ? 300 : 0;
    if (elapsed >= start) {
      await wait(start + 600 - elapsed);
    }
  });

  useEffect(() => {
    if (!search || isTooEarly) {
      waitingSince.current = undefined;
      return;
    }

    waitingSince.current ??= performance.now();
    const controller = new AbortController();
    const requests = getDirections(search).map((direction) =>
      searchFlights(direction, controller.signal).then(
        (page): Result => ({ page }),
        (error: unknown): Result => ({ error }),
      ),
    );
    Promise.all(requests).then(async (newResults) => {
      await waitForPlane();
      if (!controller.signal.aborted) {
        waitingSince.current = undefined;
        savedAnswer = { search, results: newResults };
        setAnswer(savedAnswer);
      }
    });
    return () => controller.abort();
  }, [search, isTooEarly, attempt]);

  useEffect(() => {
    form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [search, answer, attempt]);

  const isRoundTrip = search?.returnDate !== undefined;
  const returnErrors = isTooEarly
    ? ["The return date can't be before the departure date."]
    : getFieldErrors(results[1]).date;

  const isEmpty = ({ page }: Result) => page?.items.length === 0;
  // Two empty lists or two errors need only one message.
  const isShared =
    results.length > 0 &&
    (results.every(isEmpty) || results.every(({ page }) => !page));
  const names = isRoundTrip && !isShared ? ["Outbound", "Return"] : [""];
  const firstWithFlights = results.findIndex(
    ({ page }) => page && page.items.length > 0,
  );

  const sortLinks = search &&
    results.some(({ page }) => page && page.totalCount > 1) && (
      <SortLinks search={search} onSort={open} />
    );

  return (
    <>
      <form
        ref={form}
        id="search"
        action="/"
        onSubmit={submit}
        className="group card mt-8 grid gap-4 p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-[1fr_10rem_7rem_10rem] lg:has-[[name=returnDate]]:grid-cols-[1fr_1fr_7rem_10rem]"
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
          className="press mt-2 h-12 rounded-lg bg-red px-6 font-bold text-on-red hover:bg-red-hover active:bg-red-pressed data-pressed:bg-red-pressed sm:col-span-2 sm:group-has-[[name=returnDate]]:col-span-1 sm:group-has-[[name=returnDate]]:mt-7 lg:col-span-1 lg:mt-7"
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

              <div role="status" className="relative mt-6">
                {isWaiting && index === 0 && (
                  // Above the old list, so that nothing on the page moves.
                  <div
                    className={
                      isSorting
                        ? "card absolute inset-x-0 top-12 z-1 mx-auto w-fit max-w-full animate-appear px-6 pb-6"
                        : ""
                    }
                  >
                    <Loading isInstant>Searching for flights…</Loading>
                  </div>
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
                  className="mt-6 grid gap-3 transition-opacity duration-200 aria-busy:opacity-65 motion-safe:animate-enter motion-reduce:transition-none"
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

        {(!search || (results.length > 0 && results.every(isEmpty))) && (
          <section className="mt-6">
            <h2 className="text-lg font-bold">Try one of these searches</h2>
            <ul className="mt-3 flex flex-wrap gap-3">
              {sampleSearches.map(({ from, to, title }) => (
                <li key={title}>
                  <SearchLink
                    address={getSearchAddress({ from, to, date: sampleDate })}
                    onOpen={startSearch}
                    className={`${secondaryStyle} block`}
                  >
                    {title}
                  </SearchLink>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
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

function isSameTrip(one: Trip, other: Trip) {
  const [first, second] = [one, other].map((search) =>
    getSearchAddress({ ...search, sort: undefined }),
  );
  return first === second;
}
