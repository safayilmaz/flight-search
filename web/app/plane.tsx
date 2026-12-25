import { type ReactNode, useEffect, useState } from "react";

// Without "isInstant", the plane shows up after 300 ms.
export function Loading({
  isSmall = false,
  isInstant = false,
  children,
}: {
  isSmall?: boolean;
  isInstant?: boolean;
  children: ReactNode;
}) {
  const [isSlow, setIsSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), 1000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div
      className={`flex flex-col items-center text-center ${isSmall ? "text-sm" : "pt-2 sm:pt-8"}`}
    >
      <TakeOff
        className={`${isSmall ? "w-40" : "w-80"} ${isInstant ? "" : "animate-appear"}`}
      />
      <p className="mt-2 text-muted">
        {isSlow ? "Starting the server, please wait…" : children}
      </p>
    </div>
  );
}

function TakeOff({ className }: { className: string }) {
  return (
    <svg aria-hidden viewBox="0 0 320 80" className={`${className} max-w-full`}>
      <path d="M0 75.5h320" className="stroke-control" />
      {/* The plane turns around the point where its main wheel touches the runway. */}
      <g transform="translate(160 75)">
        <g className="motion-safe:animate-run">
          <g className="motion-safe:animate-climb">
            <Plane />
          </g>
        </g>
      </g>
    </svg>
  );
}

export function PlaneIcon({ isLanding }: { isLanding: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="-50 -52 100 62"
      className="pointer-events-none absolute top-7 left-3 h-12 w-8"
    >
      <path
        d="M-46 6h92"
        className="stroke-control"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <g transform={`translate(0 -8) rotate(${isLanding ? 15 : -15})`}>
        <Plane />
      </g>
    </svg>
  );
}

function Plane() {
  return (
    <>
      <path d="M0-8v6M34-8v6" className="stroke-muted" strokeWidth="1.5" />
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
      <path d="M38-16.5c3 .5 5 1.5 6.5 3H38z" className="fill-background" />
      <rect x="4" y="-7" width="13" height="4.5" rx="2" className="fill-red" />
      <path d="M16-9.5-2-9.5-19-4h5z" className="fill-control" />
    </>
  );
}
