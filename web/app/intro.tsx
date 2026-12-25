"use client";

import {
  Fragment,
  type ReactNode,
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

const sun = { x: 175, y: -205 };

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

    const page = document.querySelectorAll<HTMLElement>("nav, main, footer");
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
        >
          <circle cx={sun.x} cy={sun.y} r="480" fill="url(#sun)" />
        </Clouds>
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
function Clouds({
  className,
  at,
  children,
}: {
  className: string;
  at: number[][];
  children?: ReactNode;
}) {
  return (
    <svg
      aria-hidden
      viewBox="-800 -500 1600 1000"
      preserveAspectRatio="xMidYMid slice"
      className={`depth absolute inset-0 size-full overflow-visible ${className}`}
    >
      {children}
      {at.map(([x, y, width, height]) => {
        // The same cloud in gold, a little closer to the sun, gives the white one a golden edge.
        const distance = Math.hypot(sun.x - x, sun.y - y) / 12;
        const [goldX, goldY] = [
          x + (sun.x - x) / distance,
          y + (sun.y - y) / distance,
        ].map(Math.round);
        const size = `scale(${width} ${height})`;
        return (
          <Fragment key={x}>
            <use
              href="#gold"
              transform={`translate(${goldX} ${goldY}) ${size}`}
            />
            <use href="#cloud" transform={`translate(${x} ${y}) ${size}`} />
          </Fragment>
        );
      })}
    </svg>
  );
}

function Shapes() {
  return (
    <svg aria-hidden className="absolute size-0">
      <defs>
        <radialGradient id="sun">
          <stop stopColor="var(--color-sun)" />
          <stop offset="0.09" stopColor="var(--color-sun)" />
          <stop offset="0.13" stopColor="var(--color-gold)" stopOpacity="0.6" />
          <stop offset="0.35" stopColor="var(--color-sun)" stopOpacity="0.2" />
          <stop offset="1" stopColor="var(--color-sun)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="light">
          <stop stopColor="var(--color-foreground)" stopOpacity="0.95" />
          <stop
            offset="0.5"
            stopColor="var(--color-foreground)"
            stopOpacity="0.7"
          />
          <stop
            offset="1"
            stopColor="var(--color-foreground)"
            stopOpacity="0"
          />
        </radialGradient>
        <radialGradient id="shade">
          <stop stopColor="var(--color-shade)" stopOpacity="0.45" />
          <stop offset="1" stopColor="var(--color-shade)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="warm">
          <stop offset="0.5" stopColor="var(--color-gold)" stopOpacity="0.6" />
          <stop offset="1" stopColor="var(--color-gold)" stopOpacity="0" />
        </radialGradient>
        <g id="gold">
          {cloud.map(([x, y, radius]) => (
            <circle key={x} cx={x} cy={y} r={radius} fill="url(#warm)" />
          ))}
        </g>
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

const blades = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];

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
          {/* The second scale turns the mirrored side back, so that both fans turn the same way. */}
          <g transform={`translate(98 22) scale(${side} 1)`}>
            <circle
              r="20"
              className="fill-background stroke-foreground"
              strokeWidth="2.5"
            />
            <g className="animate-spin [animation-duration:600ms]">
              {blades.map((angle) => (
                <path
                  key={angle}
                  transform={`rotate(${angle})`}
                  d="M-1-7C1-11 2-15 0-18.6L-5-18C-3-14-4-10-5-6z"
                  className="fill-control"
                />
              ))}
              <circle r="8.5" className="fill-background" />
              <path
                d="M0 0a1.7 1.7 0 0 1 3.4 0a3.4 3.4 0 0 1-6.8 0a5.1 5.1 0 0 1 10.2 0"
                className="fill-none stroke-foreground"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </g>
          </g>
        </g>
      ))}
      <ellipse cy="18" rx="30" ry="26" fill="url(#wing)" />
      <circle r="35" fill="url(#body)" />
      <circle cy="8" r="13" className="fill-foreground opacity-40" />
      {[1, -1].map((side) => (
        <g key={side} transform={`scale(${side} 1)`}>
          <path
            d="m1.5-19 12.5 1 2 9.5-14.5 1zM16.5-17.5l7.5 4 2 8-7.5-2.5z"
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
