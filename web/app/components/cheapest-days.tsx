import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  type Period,
  getWeek,
  isCovered,
  loadPeriod,
} from "../../../shared/cheapest-days";
import type { DayPrice, FlightSearch as Search } from "../../../shared/client";
import { formatPart, formatPrice } from "../../../shared/format";
import { type Trip, getDirections, getSearchAddress } from "./flight-results";
import { PageLink } from "./navigation";

let savedPeriods: Record<string, Period | undefined> = {};

function save(direction: Search, period?: Period) {
  savedPeriods = { ...savedPeriods, [getRoute(direction)]: period };
  return savedPeriods;
}

export function useCheapestDays(search: Trip | null) {
  const [periods, setPeriods] = useState(savedPeriods);
  const isMissing =
    search !== null &&
    getDirections(search).some(
      (direction) => !isCovered(direction.date, periods[getRoute(direction)]),
    );

  useEffect(() => {
    if (!search || !isMissing) {
      return;
    }

    const controller = new AbortController();
    for (const direction of getDirections(search)) {
      const old = savedPeriods[getRoute(direction)];
      if (!isCovered(direction.date, old)) {
        loadPeriod(direction, old, controller.signal).then((period) => {
          if (!controller.signal.aborted) {
            setPeriods(save(direction, period));
          }
        });
      }
    }
    return () => controller.abort();
  }, [search, isMissing]);

  return {
    getDays: (direction: Search) => periods[getRoute(direction)]?.days,
    forgetDays: (direction: Search) => setPeriods(save(direction)),
  };
}

function getRoute({ from, to, passengers }: Search) {
  return `${from}-${to}-${passengers}`;
}

export const smallCardStyle =
  "press border-control bg-card text-foreground hover:border-accent";

const dayStyle =
  "flex shrink-0 basis-[17%] flex-col items-center justify-center rounded-lg border text-xs max-[22.4rem]:basis-[27%] min-[30rem]:shrink min-[30rem]:basis-full";

export function CheapestDays({
  title,
  search,
  isReturn,
  days,
  onOpen,
}: {
  title: string;
  search: Trip;
  isReturn: boolean;
  days: DayPrice[] | undefined;
  onOpen: (address: string) => void;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const pressed = useRef<{ left: number; scrollLeft: number; copy: Node }>(
    undefined,
  );
  const { date, returnDate = "" } = search;
  const chosen = isReturn ? returnDate : date;
  const week = getWeek(days ?? [], chosen);
  const firstDate = week[0]?.date;

  useLayoutEffect(() => {
    const old = pressed.current;
    pressed.current = undefined;
    const day = strip.current?.querySelector<HTMLElement>("[aria-current]");
    if (!strip.current || !day) {
      return;
    }

    // Not scrollIntoView, it can also scroll the page
    strip.current.scrollLeft =
      day.offsetLeft - (strip.current.clientWidth - day.offsetWidth) / 2;

    const distance = old ? old.left - day.getBoundingClientRect().left : 0;
    if (
      !(old?.copy instanceof HTMLElement) ||
      distance === 0 ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    // Without a copy of the old days, the slide leaves a hole
    const { copy, scrollLeft } = old;
    copy.inert = true;
    copy.ariaHidden = "true";
    copy.style.position = "absolute";
    copy.style.inset = "0";
    strip.current.before(copy);
    copy.scrollLeft = scrollLeft;
    const motion = { duration: 180, easing: "ease-out" };
    strip.current.animate({ translate: [`${distance}px`, "0px"] }, motion);
    copy
      .animate(
        { translate: ["0px", `${-distance}px`] },
        { ...motion, fill: "forwards" },
      )
      .finished.finally(() => copy.remove());
  }, [chosen, firstDate]);

  function open(address: string, position: number) {
    if (strip.current) {
      const { children, scrollLeft } = strip.current;
      const { left } = children[position].getBoundingClientRect();
      pressed.current = {
        left,
        scrollLeft,
        copy: strip.current.cloneNode(true),
      };
    }
    onOpen(address);
  }

  return (
    // On a phone the edge cuts a day, to show that there are more
    <div className="relative -mx-4 mt-3 overflow-x-clip min-[30rem]:-mx-1">
      <div
        ref={strip}
        role="group"
        aria-label={`Lowest price of each day, ${title}`}
        className="relative flex h-22 gap-1.5 overflow-x-auto overscroll-x-contain px-4 py-1 tabular-nums [scrollbar-width:none] min-[30rem]:px-1"
      >
        {!days &&
          [0, 1, 2, 3, 4, 5, 6].map((position) => (
            <div key={position} className={`${dayStyle} border-line`} />
          ))}
        {week.map((day, position) => {
          const isPossible = isReturn
            ? day.date >= date
            : !returnDate || day.date <= returnDate;
          const content = (
            <>
              <span>
                {formatPart(day.date, { weekday: "short" })}{" "}
                {formatPart(day.date, { day: "numeric" })}
                <span className="sr-only">
                  {" "}
                  {formatPart(day.date, { month: "long" })}
                </span>
              </span>
              {day.price === null ? (
                <span className="text-base">
                  <span aria-hidden>–</span>
                  <span className="sr-only"> No price </span>
                </span>
              ) : (
                <span className="text-base font-bold">{formatPrice(day)}</span>
              )}
              <span className="h-4 text-[0.6875rem] text-cheapest min-[30rem]:text-xs">
                {day.isCheapest && "Cheapest"}
              </span>
            </>
          );

          return isPossible ? (
            <PageLink
              key={day.date}
              address={getSearchAddress({
                ...search,
                [isReturn ? "returnDate" : "date"]: day.date,
              })}
              onOpen={(address) => open(address, position)}
              aria-current={day.date === chosen || undefined}
              className={`${smallCardStyle} ${dayStyle} aria-[current=true]:border-2 aria-[current=true]:border-red`}
            >
              {content}
            </PageLink>
          ) : (
            // No address: the return would be before the departure
            <a
              key={day.date}
              role="link"
              aria-disabled
              className={`${dayStyle} border-transparent text-passive`}
            >
              {content}
            </a>
          );
        })}
      </div>
    </div>
  );
}
