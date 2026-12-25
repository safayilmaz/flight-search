"use client";

import {
  Fragment,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { loadAirports } from "./fields";

// A cloud is a group of soft circles: x, y and radius.
const cloud = [
  [-30, -78, 58],
  [44, -70, 66],
  [-92, -40, 62],
  [104, -44, 56],
  [2, -34, 84],
  [-168, -8, 54],
  [168, -14, 58],
  [-56, 0, 74],
  [70, 4, 78],
  [-120, 18, 62],
  [130, 22, 60],
  [-206, 14, 46],
  [208, 16, 48],
  [6, 30, 70],
];

export const wait = (milliseconds: number) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

export function Intro() {
  // Only true for the HTML from the server, so a link inside the site never starts the intro.
  const isFirstPage = useSyncExternalStore(
    () => () => {},
    () => false,
    () => true,
  );
  const overlay = useRef<HTMLDivElement>(null);
  const [isShown, setIsShown] = useState(isFirstPage);
  const [isPassing, setIsPassing] = useState(false);

  useEffect(() => {
    // With reduced motion, the styles already hide the intro.
    if (!isShown || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const page = document.querySelectorAll<HTMLElement>("main, footer");
    page.forEach((element) => (element.inert = true));
    const onKeyDown = ({ key }: KeyboardEvent) => {
      if (key === "Escape") {
        setIsShown(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);

    // The clouds already move before this code runs. That time counts too, so the intro takes 2 seconds.
    const [limit] = overlay.current?.getAnimations() ?? [];
    const elapsed = Number(limit?.currentTime ?? 0);
    // loadAirports also ends when the API fails.
    const airports = Promise.race([loadAirports(), wait(5700)]);
    Promise.all([airports, wait(300 - elapsed)]).then(() => setIsPassing(true));

    return () => {
      page.forEach((element) => (element.inert = false));
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isShown]);

  if (!isShown) {
    return null;
  }

  return (
    <div
      ref={overlay}
      data-passing={isPassing || undefined}
      onClick={() => setIsShown(false)}
      onAnimationEnd={({ animationName }) => {
        if (animationName === "pass" || animationName === "limit") {
          setIsShown(false);
        }
      }}
      className="group fixed inset-0 z-20 animate-limit overflow-hidden motion-reduce:hidden noscript:hidden"
    >
      <p role="status" className="sr-only">
        Loading
      </p>
      <Shapes />
      <div className="sky absolute inset-0 group-data-passing:animate-clear">
        <Clouds
          className="animate-drift"
          at={[
            [-520, 20, 1.3, 0.7],
            [-190, 50, -1, 0.6],
            [90, 36, 0.8, 0.5],
            [340, 44, -1.3, 0.7],
            [660, 20, 1.2, 0.8],
          ]}
        />
        <Clouds
          className="animate-fly"
          at={[
            [-420, -110, 1.1, 0.7],
            [150, 120, -0.8, 0.5],
            [470, -30, -1, 0.9],
          ]}
        />
        <Clouds
          className="animate-fly [animation-delay:-2s]"
          at={[
            [-130, 130, 0.9, 0.5],
            [210, -170, 0.7, 0.4],
            [-520, 90, -1, 0.8],
          ]}
        />
      </div>
      {/* The two scales multiply, so the plane keeps its size when it starts to pass. */}
      <div className="depth absolute inset-0 animate-approach">
        <div className="depth absolute inset-0 group-data-passing:animate-pass">
          <Plane />
        </div>
      </div>
      <div className="absolute inset-0 group-data-passing:animate-clear">
        <Clouds
          className="animate-veil"
          at={[
            [-330, -90, 1.5, 1.4],
            [340, -60, -1.5, 1.5],
            [10, -20, 1.4, 1.6],
            [-300, 190, -1.6, 1],
            [300, 210, 1.6, 1],
          ]}
        />
        <Clouds
          className="animate-rush"
          at={[
            [-250, 150, 1, 0.7],
            [360, 40, -0.9, 0.8],
          ]}
        />
        <Clouds
          className="animate-rush [animation-delay:-1.4s]"
          at={[
            [230, 180, -1, 0.7],
            [-380, -40, 0.9, 0.8],
          ]}
        />
      </div>
      {/* A click anywhere ends the intro, so the button needs no handler of its own. */}
      <button
        type="button"
        className="absolute top-4 right-4 rounded-lg border border-control bg-background px-4 py-3 group-data-passing:animate-clear hover:border-accent"
      >
        Skip
      </button>
    </div>
  );
}

// Every place has x, y, width and height. A negative width turns the cloud around.
function Clouds({ className, at }: { className: string; at: number[][] }) {
  return (
    <svg
      aria-hidden
      viewBox="-800 -500 1600 1000"
      preserveAspectRatio="xMidYMid slice"
      className={`depth absolute inset-0 size-full overflow-visible ${className}`}
    >
      {at.map(([x, y, width, height]) => (
        <use
          key={x}
          href="#cloud"
          transform={`translate(${x} ${y}) scale(${width} ${height})`}
        />
      ))}
    </svg>
  );
}

function Shapes() {
  return (
    <svg aria-hidden className="absolute size-0">
      <defs>
        <radialGradient id="light">
          <stop stopColor="var(--color-muted)" stopOpacity="0.75" />
          <stop offset="0.5" stopColor="var(--color-muted)" stopOpacity="0.5" />
          <stop offset="1" stopColor="var(--color-muted)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="shade">
          <stop stopColor="var(--color-background)" stopOpacity="0.5" />
          <stop
            offset="1"
            stopColor="var(--color-background)"
            stopOpacity="0"
          />
        </radialGradient>
        <g id="cloud">
          {cloud.map(([x, y, radius]) => (
            <Fragment key={x}>
              <circle cx={x} cy={y} r={radius} fill="url(#light)" />
              <circle
                cx={x}
                cy={y + radius / 2}
                r={radius}
                fill="url(#shade)"
              />
            </Fragment>
          ))}
        </g>
        <linearGradient id="body" x2="0" y2="1">
          <stop offset="0.35" stopColor="var(--color-foreground)" />
          <stop offset="1" stopColor="var(--color-control)" />
        </linearGradient>
        <linearGradient id="wing" x2="0" y2="1">
          <stop stopColor="var(--color-muted)" />
          <stop offset="1" stopColor="var(--color-control)" />
        </linearGradient>
        <radialGradient id="lamp">
          <stop stopColor="var(--color-foreground)" />
          <stop
            offset="0.12"
            stopColor="var(--color-foreground)"
            stopOpacity="0.5"
          />
          <stop
            offset="0.4"
            stopColor="var(--color-foreground)"
            stopOpacity="0.12"
          />
          <stop
            offset="1"
            stopColor="var(--color-foreground)"
            stopOpacity="0"
          />
        </radialGradient>
      </defs>
    </svg>
  );
}

function Plane() {
  return (
    <svg
      aria-hidden
      viewBox="-300 -130 600 260"
      className="absolute top-[58%] left-1/2 w-[100vmax] -translate-x-1/2 -translate-y-full"
    >
      <path d="m-4-28 1.5-86h5L4-28z" fill="url(#wing)" />
      {[1, -1].map((side) => (
        <g key={side} transform={`scale(${side} 1)`}>
          <path d="m8-18 92-14v4L8-6z" className="fill-control" />
          <path d="m20 4 264-30 8-28h4l-6 32-180 34L20 28z" fill="url(#wing)" />
          <path d="m20 4 264-30" className="stroke-foreground" />
          <circle cx="97" cy="27" r="23" className="fill-control" />
          <circle cx="98" cy="22" r="24" className="fill-red" />
          <circle
            cx="98"
            cy="22"
            r="20"
            className="fill-background stroke-foreground"
            strokeWidth="2.5"
          />
          {/* A thick dashed line looks like the blades of the fan. */}
          <circle
            cx="98"
            cy="22"
            r="11"
            className="fill-none stroke-control"
            strokeWidth="14"
            strokeDasharray="1 2.46"
          />
          <circle cx="98" cy="22" r="4.5" className="fill-muted" />
        </g>
      ))}
      <ellipse cy="18" rx="30" ry="26" fill="url(#wing)" />
      <circle r="35" fill="url(#body)" />
      <circle cy="8" r="13" className="fill-foreground opacity-40" />
      {[1, -1].map((side) => (
        <g key={side} transform={`scale(${side} 1)`}>
          <path
            d="m1.5-19 12.5 1 2 9.500-14.500 1zM16.500-17.500l7.500 4 2 8-7.500-2.500z"
            className="fill-background"
          />
          <circle
            cx="40"
            cy="12"
            r="60"
            fill="url(#lamp)"
            className="group-data-passing:animate-clear"
          />
        </g>
      ))}
    </svg>
  );
}
