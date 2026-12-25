import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { type Airport, getAirports } from "../api/client";
import { Loading, PlaneIcon } from "./plane";

type FieldProps = { name: string; label: string; error?: string };

export function Field({
  name,
  label,
  error,
  children,
}: FieldProps & { children: ReactNode }) {
  return (
    <div className="relative">
      <label htmlFor={name} className="mb-2 block text-sm text-muted">
        {label}
      </label>
      {children}
      {error && <ErrorText id={`${name}-error`}>{error}</ErrorText>}
    </div>
  );
}

export function controlProps(name: string, error?: string) {
  return {
    id: name,
    className:
      "h-12 w-full appearance-none rounded-lg border border-control bg-background px-3 tabular-nums placeholder:text-passive aria-invalid:border-error",
    "aria-invalid": error !== undefined,
    "aria-describedby": error && `${name}-error`,
  };
}

export function ErrorText({
  id,
  children,
}: {
  id?: string;
  children: ReactNode;
}) {
  return (
    <p id={id} className="mt-2 flex gap-2 text-sm text-error">
      <svg
        aria-hidden
        viewBox="0 0 16 16"
        className="mt-0.5 size-4 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      >
        <circle cx="8" cy="8" r="7" />
        <path d="M8 4.5v4M8 11.2v.1" />
      </svg>
      {children}
    </p>
  );
}

// Both stay until the visitor closes the site, so that the airports come only once.
let airportRequest: Promise<Airport[]> | undefined;
let loadedAirports: Airport[] | undefined;

// The list is empty when the request failed. The next search tries again.
export function loadAirports() {
  airportRequest ??= getAirports().then(
    (airports) => (loadedAirports = airports),
    () => {
      airportRequest = undefined;
      return [];
    },
  );
  return airportRequest;
}

export function useAirports() {
  const [airports, setAirports] = useState(loadedAirports);
  useEffect(() => {
    loadAirports().then(setAirports);
  }, []);
  return airports;
}

// The same rules as AirportSearch in the API, but one letter is enough. The API already sorts by city.
export function filterAirports(airports: Airport[], text: string) {
  const start = simplify(text);
  if (text && !start) {
    return [];
  }

  const hasWord = (words: string) =>
    ` ${simplify(words)}`.includes(` ${start}`);
  const getRank = ({ iataCode, city, name }: Airport) => {
    if (iataCode === start) {
      return 0;
    }
    if (hasWord(city)) {
      return 1;
    }
    return hasWord(iataCode) || hasWord(name) ? 2 : 3;
  };

  return airports
    .map((airport) => ({ airport, rank: getRank(airport) }))
    .filter(({ rank }) => rank < 3)
    .sort((one, other) => one.rank - other.rank)
    .map(({ airport }) => airport);
}

// "Tromsø" becomes "TROMSO". Unicode splits "í" into a letter and an accent, but not "ø".
function simplify(text: string) {
  return text
    .normalize("NFD")
    .replace(/[^\p{L}\p{Nd} ]/gu, "")
    .toUpperCase()
    .replaceAll("Ø", "O")
    .trim();
}

// The value of a field is a code, or the text of the visitor when no airport matches it.
function getAirportTitle(airports: Airport[] | undefined, value: string) {
  const airport = findAirport(airports, value);
  return airport ? `${airport.city} (${airport.iataCode})` : value;
}

function findAirport(airports: Airport[] | undefined, value: string) {
  return value && airports ? filterAirports(airports, value)[0] : undefined;
}

export function AirportFields({
  from,
  to,
  errors,
}: {
  from: string;
  to: string;
  errors: Record<string, string[]>;
}) {
  const airports = useAirports();
  const [values, setValues] = useState({ from, to });
  const [message, setMessage] = useState("");

  function swap() {
    const swapped = { from: values.to, to: values.from };
    const [newFrom, newTo] = [swapped.from, swapped.to].map(
      (value) => getAirportTitle(airports, value) || "empty",
    );
    setValues(swapped);
    setMessage(`From: ${newFrom}. To: ${newTo}.`);
  }

  return (
    <div className="grid gap-4 sm:col-span-2 sm:grid-cols-[1fr_auto_1fr] sm:gap-2 lg:col-span-1 lg:group-has-[[name=returnDate]]:col-span-full">
      <AirportField
        name="from"
        label="From"
        error={errors.from?.[0]}
        airports={airports}
        value={values.from}
        onChange={(value) => setValues({ ...values, from: value })}
      />
      <button
        type="button"
        aria-label="Swap From and To"
        onClick={swap}
        className="relative z-1 -mt-3 -mb-10 grid size-9 place-items-center justify-self-end rounded-lg border border-control text-accent hover:border-accent sm:mt-8 sm:mb-0 sm:size-10"
      >
        <svg
          aria-hidden
          viewBox="0 0 16 16"
          className="size-4 rotate-90 sm:rotate-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path d="M2 5h11M10 2l3 3-3 3M14 11H3M6 8l-3 3 3 3" />
        </svg>
      </button>
      <AirportField
        name="to"
        label="To"
        error={errors.to?.[0]}
        airports={airports}
        value={values.to}
        onChange={(value) => setValues({ ...values, to: value })}
      />
      <p role="status" className="sr-only">
        {message}
      </p>
    </div>
  );
}

function AirportField({
  name,
  label,
  error,
  airports,
  value,
  onChange,
}: FieldProps & {
  airports: Airport[] | undefined;
  value: string;
  onChange: (value: string) => void;
}) {
  const listId = useId();
  const list = useRef<HTMLUListElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  // Undefined until the visitor types or uses the arrow keys.
  const [text, setText] = useState<string>();
  const [moved, setMoved] = useState<number>();

  const chosen = findAirport(airports, value);
  const options = isOpen ? filterAirports(airports ?? [], text ?? "") : [];
  const first =
    text === undefined
      ? options.findIndex((airport) => airport === chosen)
      : text
        ? 0
        : -1;
  const active = moved ?? first;
  const hasList = options.length > 0;

  useEffect(() => {
    const option = list.current?.children[active];
    if (list.current && option instanceof HTMLElement) {
      // Not scrollIntoView, because it can also scroll the page.
      list.current.scrollTop =
        option.offsetTop -
        (list.current.clientHeight - option.offsetHeight) / 2;
    }
  }, [active, hasList]);

  function open(newText?: string) {
    setIsOpen(true);
    setText(newText);
    setMoved(undefined);
  }

  function close(newValue: string) {
    setIsOpen(false);
    onChange(newValue);
  }

  const activeValue = options[active]?.iataCode ?? text ?? value;

  function handleKey(event: KeyboardEvent) {
    const { key } = event;
    if (!isOpen) {
      if (key === "ArrowDown") {
        event.preventDefault();
        open();
      }
    } else if (key === "Enter") {
      event.preventDefault();
      close(activeValue);
    } else if (key === "Escape") {
      close(value);
    } else if (hasList && key === "ArrowDown") {
      event.preventDefault();
      setMoved((active + 1) % options.length);
    } else if (hasList && key === "ArrowUp") {
      event.preventDefault();
      setMoved(active > 0 ? active - 1 : options.length - 1);
    }
  }

  let message: ReactNode = "";
  if (isOpen) {
    if (!airports) {
      message = <Loading isSmall>Loading airports…</Loading>;
    } else if (airports.length === 0) {
      message = "The list of airports is not available. Use a code, like OSL.";
    } else if (!hasList) {
      message = "No airport found.";
    } else {
      message = `${options.length} found. Use the arrow keys to choose.`;
    }
  }

  const { className, ...control } = controlProps(name, error);
  return (
    <Field name={name} label={label} error={error}>
      <input type="hidden" name={name} value={chosen?.iataCode ?? value} />
      <input
        {...control}
        className={`${className} pl-13`}
        role="combobox"
        required
        aria-expanded={hasList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={
          hasList && active >= 0 ? `${listId}-${active}` : undefined
        }
        autoComplete="off"
        placeholder="City or airport"
        value={(isOpen ? text : undefined) ?? getAirportTitle(airports, value)}
        onChange={(event) => open(event.target.value)}
        onClick={(event) => {
          if (!isOpen) {
            open();
            event.currentTarget.select();
          }
        }}
        onFocus={(event) => event.target.select()}
        // Someone who types and leaves gets the marked airport. Someone who only looks at the list changes nothing.
        onBlur={() => isOpen && close(text === undefined ? value : activeValue)}
        onKeyDown={handleKey}
      />
      <PlaneIcon isLanding={name === "to"} />
      <div className="absolute top-20 z-10 w-full min-w-full sm:w-72">
        <div
          role="status"
          className={
            message && !hasList ? "card p-3 text-sm text-muted" : "sr-only"
          }
        >
          {message}
        </div>
        {hasList && (
          <ul
            ref={list}
            id={listId}
            role="listbox"
            aria-label={label}
            className="card relative max-h-66 overflow-y-auto overscroll-contain"
            // The field keeps the focus, so that a click counts before the list closes.
            onMouseDown={(event) => event.preventDefault()}
          >
            {options.map((airport, index) => (
              <li
                key={airport.iataCode}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                className="flex cursor-pointer justify-between gap-3 border-l-2 border-transparent p-3 hover:bg-line aria-selected:border-red aria-selected:bg-line"
                onClick={() => close(airport.iataCode)}
              >
                <span>
                  {airport.city}, {airport.country}
                </span>
                <span className="text-muted">{airport.iataCode}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Field>
  );
}
