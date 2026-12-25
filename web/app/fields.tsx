import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useState,
} from "react";
import { type Airport, findAirports } from "../api/client";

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
      "h-12 w-full appearance-none rounded-lg border border-control bg-background px-3 tabular-nums placeholder:text-muted aria-invalid:border-error",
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

// Without airports, the request failed.
type Answer = { text: string; airports?: Airport[] };

// Names for the codes in the URL, so that a new search does not ask for them again.
const seenAirports = new Map<string, Airport>();

export function AirportField({
  name,
  label,
  error,
  code,
}: FieldProps & { code: string }) {
  const listId = useId();
  const [text, setText] = useState(code);
  const [isOpen, setIsOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [answer, setAnswer] = useState<Answer | undefined>(() => {
    const airport = seenAirports.get(code);
    return airport && { text: code, airports: [airport] };
  });

  useEffect(() => {
    if (text.trim().length < 2 || answer?.text === text) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const airports = await findAirports(text, controller.signal).catch(
        () => undefined,
      );
      if (controller.signal.aborted) {
        return;
      }

      airports?.forEach((airport) =>
        seenAirports.set(airport.iataCode, airport),
      );
      setAnswer({ text, airports });
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [text, answer]);

  const isAnswered = answer?.text === text;
  const airports = (isAnswered && answer.airports) || [];
  // Someone who leaves the field without choosing gets the marked airport.
  const chosen = isOpen ? undefined : airports[active];
  const hasList = isOpen && airports.length > 0;

  function changeText(newText: string, newIsOpen: boolean) {
    setText(newText);
    setIsOpen(newIsOpen);
    setActive(0);
  }

  function handleKey(event: KeyboardEvent) {
    if (!isOpen) {
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      setIsOpen(false);
    } else if (event.key === "Escape") {
      changeText("", false);
    } else if (hasList && event.key === "ArrowDown") {
      event.preventDefault();
      setActive((active + 1) % airports.length);
    } else if (hasList && event.key === "ArrowUp") {
      event.preventDefault();
      setActive((active - 1 + airports.length) % airports.length);
    }
  }

  let message = "";
  if (isOpen && text.trim().length >= 2) {
    if (!isAnswered) {
      message = "Looking for airports…";
    } else if (!answer.airports) {
      message = "The list of airports is not available. Use a code, like OSL.";
    } else if (airports.length === 0) {
      message = "No airport found.";
    } else {
      message = `${airports.length} found. Use the arrow keys to choose.`;
    }
  }

  return (
    <Field name={name} label={label} error={error}>
      <input type="hidden" name={name} value={chosen?.iataCode ?? text} />
      <input
        {...controlProps(name, error)}
        role="combobox"
        aria-expanded={hasList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={hasList ? `${listId}-${active}` : undefined}
        autoComplete="off"
        placeholder="City or airport"
        value={chosen ? `${chosen.city} (${chosen.iataCode})` : text}
        onChange={(event) => changeText(event.target.value, true)}
        onFocus={(event) => event.target.select()}
        onBlur={() => setIsOpen(false)}
        onKeyDown={handleKey}
      />
      <div className="absolute inset-x-0 top-20 z-10">
        <p
          role="status"
          className={
            message && !hasList ? "card p-3 text-sm text-muted" : "sr-only"
          }
        >
          {message}
        </p>
        {hasList && (
          <ul
            id={listId}
            role="listbox"
            aria-label={label}
            className="card overflow-hidden"
          >
            {airports.map((airport, index) => (
              <li
                key={airport.iataCode}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                className="flex cursor-pointer justify-between gap-3 border-l-2 border-transparent p-3 aria-selected:border-red aria-selected:bg-line"
                onMouseMove={() => setActive(index)}
                // The field keeps the focus, so that a click counts before the list closes.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  setActive(index);
                  setIsOpen(false);
                }}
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
