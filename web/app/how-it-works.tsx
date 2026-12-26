import { useState } from "react";
import { pageStyle, primaryStyle } from "./flight-results";

const steps = [
  ["You search", "On the website, in the app, or by asking an AI app."],
  ["The API checks it", "All three use the same code and rules."],
  ["The database answers", "The API can only read the flights."],
  ["Every night", "A program updates the prices and seats."],
];

const stack = {
  Frontend: "Next.js, React, TypeScript, Tailwind CSS",
  Mobile: "React Native, Expo, TypeScript",
  Backend: ".NET, C#, EF Core, PostgreSQL, MCP",
  Cloud: "AWS Lambda, CloudFormation, Vercel, Supabase",
  "Tests and CI": "xUnit, Vitest, Jest, Playwright, axe, GitHub Actions",
};

const appPictures = [
  [
    "/mobile-search.webp",
    "The app with a search from Oslo to Helsinki on 2 January 2027 for 1 passenger",
  ],
  [
    "/mobile-flights.webp",
    "The two flights of this search, below the lowest prices of the days around it",
  ],
  [
    "/mobile-details.webp",
    "The flight at 08:00, with its airports, free seats and price",
  ],
];

export function HowItWorks() {
  const tryOut = [
    {
      title: "Add this connector in an AI app like Claude",
      style: "font-mono break-all",
      boxes: [
        ["address", new URL("/mcp", process.env.NEXT_PUBLIC_API_URL).href],
      ],
    },
    {
      title: "Ask one of these questions",
      style: "",
      boxes: [
        [
          "first question",
          "Use the flight search demo: when is the cheapest day to fly from Oslo to Tromsø next month?",
        ],
        [
          "second question",
          "Use the flight search demo: what is the cheapest flight from Oslo to Bergen next Friday for two people?",
        ],
      ],
    },
  ];

  return (
    <main className={pageStyle}>
      <div className="min-h-39 sm:min-h-42">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          How it works
        </h1>
        <p className="mt-3">
          I built one API for the website, the mobile app and AI apps.
        </p>
      </div>

      <div className="grid items-center justify-items-center gap-10 md:grid-cols-[400px_1fr] md:gap-20">
        <p className="sr-only">
          The website, the mobile app and AI apps ask the API, which reads the
          flights from the database. Every night, a program updates them.
        </p>
        <Diagram />
        {/* The rows are as high as the boxes and the gaps in the diagram */}
        <ol className="grid w-full gap-7 md:grid-rows-[132fr_61fr_88fr_64fr_80fr_54fr_82fr] md:gap-0 md:self-stretch">
          {steps.map(([title, text], index) => (
            <li
              key={title}
              className="flex items-center gap-4 md:nth-2:row-start-3 md:nth-3:row-start-5 md:nth-4:row-start-7"
            >
              <span
                aria-hidden
                className="grid size-11 flex-none place-items-center rounded-full border border-red text-accent tabular-nums"
              >
                {index + 1}
              </span>
              <div>
                <p className="font-bold">{title}</p>
                <p className="mt-1 text-muted">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <section className="mt-16">
        <h2 className="text-2xl font-bold tracking-tight">The mobile app</h2>
        <p className="mt-3 max-w-2xl">
          The app finds one-way flights with the same API. It is one React
          Native project for iPhone and Android, and it uses the same code as
          the website for the API, dates and prices. I tested it on an iPhone,
          and it is not in an app store.
        </p>
        <ul className="mt-6 grid grid-cols-3 gap-3 sm:gap-6">
          {appPictures.map(([src, alt]) => (
            <li key={src}>
              {/* next/image writes inline styles, and our Content Security Policy blocks them */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt={alt}
                width="720"
                height="1519"
                loading="lazy"
                className="w-full"
              />
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-16">
        <h2 className="text-2xl font-bold tracking-tight">
          Search with an AI app
        </h2>
        <p className="mt-3">
          MCP is an open standard that lets AI apps use other programs. My API
          supports it, so AI apps find the same flights as the website and the
          mobile app.
        </p>
        <div className="mt-6 grid gap-4 lg:grid-cols-[3fr_2fr]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/cheapest-day.webp"
            alt="Claude names 26 January as the cheapest day from Oslo to Tromsø and lists three more cheap days"
            width="1178"
            height="786"
            loading="lazy"
            className="h-full w-full rounded-lg border border-line bg-screenshot object-contain"
          />
          <div className="card p-4 sm:p-6">
            <h3 className="text-lg font-bold">Try it yourself</h3>
            <ol className="mt-4 grid gap-6">
              {tryOut.map(({ title, style, boxes }, index) => (
                <li key={title}>
                  <p className="flex items-center gap-2">
                    <span
                      aria-hidden
                      className="grid size-6 flex-none place-items-center rounded-full border border-control text-sm text-accent"
                    >
                      {index + 1}
                    </span>
                    {title}
                  </p>
                  {boxes.map(([name, text]) => (
                    <CopyBox key={name} name={name} text={text} style={style} />
                  ))}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="mt-16">
        <h2 className="text-2xl font-bold tracking-tight">Tech stack</h2>
        <dl className="mt-3 divide-y divide-line">
          {Object.entries(stack).map(([title, tools]) => (
            <div key={title} className="py-3 sm:flex">
              <dt className="flex-none font-bold sm:w-40">{title}</dt>
              <dd className="text-muted">{tools}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-6">
          The API runs on AWS Lambda, only when someone uses it. The setup is in
          two CloudFormation files in the repository.
        </p>
      </section>

      <section className="mt-16 max-w-2xl">
        <h2 className="text-2xl font-bold tracking-tight">
          Automated tests and checks
        </h2>
        <p className="mt-3">These run for every change:</p>
        <ul className="mt-3 grid list-disc gap-2 pl-5 marker:text-muted">
          <li>
            More than 150 tests check the API with a real PostgreSQL database.
          </li>
          <li>
            More than 20 tests use the website in a real browser, also on a
            phone screen and with only a keyboard.
          </li>
          <li>More than 60 tests check the code of the website.</li>
          <li>
            More than 20 tests check the mobile app, each one for iPhone and for
            Android.
          </li>
          <li>
            An accessibility scan with axe checks the pages of the website.
          </li>
          <li>
            The code is checked for style and type errors, and for passwords
            left in it by mistake. The packages are checked for serious known
            security problems.
          </li>
        </ul>
        <p className="mt-3">
          The live API is updated only when everything passes.
        </p>
      </section>

      <a
        href="https://github.com/safayilmaz/flight-search"
        className={`${primaryStyle} mt-10 inline-flex items-center`}
      >
        See the code on GitHub
      </a>
    </main>
  );
}

const copyIcons = {
  "": "M5.5 5.5h8v8h-8zM3 10.5h-.5v-8h8V3",
  Copied: "m3 8.5 3.5 3.5L13 4.5",
  "Not copied": "m4 4 8 8m0-8-8 8",
};

function CopyBox({
  name,
  text,
  style,
}: {
  name: string;
  text: string;
  style: string;
}) {
  const [message, setMessage] = useState<keyof typeof copyIcons>("");

  function copy() {
    navigator.clipboard
      .writeText(text)
      .then(
        () => setMessage("Copied"),
        // The browser can refuse it, but one click still selects the text
        () => setMessage("Not copied"),
      )
      .then(() => setTimeout(() => setMessage(""), 2000));
  }

  return (
    <div className="mt-3 flex items-start gap-3 rounded-lg border border-line bg-background p-3">
      <p className={`min-w-0 flex-1 self-center text-sm select-all ${style}`}>
        {text}
      </p>
      <button
        type="button"
        aria-label={`Copy the ${name}`}
        onClick={copy}
        className="press grid size-10 flex-none place-items-center rounded-lg border border-control text-accent hover:border-accent"
      >
        <svg
          aria-hidden
          viewBox="0 0 16 16"
          className="size-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path d={copyIcons[message]} />
        </svg>
      </button>
      <span role="status" className="sr-only">
        {message}
      </span>
    </div>
  );
}

// Same paths as in globals.css
const routes = {
  route: "M55 54v68a14 14 0 0 0 14 14h89a14 14 0 0 1 14 14v214",
  "straight-route": "M172 54v310",
};

const dashes = Array.from({ length: 15 }, (_, index) => index);

function Diagram() {
  return (
    <svg aria-hidden viewBox="-10 -21 364 561" className="w-full max-w-[400px]">
      <g transform="translate(-9 -20)">
        <rect
          width="362"
          height="130"
          rx="14"
          className="fill-none stroke-muted/35"
        />
        <Step number={1} />
      </g>
      <g className="fill-none stroke-muted" strokeWidth="1.5">
        <path d="M55 101v21a14 14 0 0 0 14 14h89a14 14 0 0 1 14 14v22M289 101v21a14 14 0 0 1-14 14h-89a14 14 0 0 0-14 14M172 101v71M172 260v64" />
        <path d="M172 458v-46" strokeDasharray="5 4" />
        <path d="m166 418 6-9 6 9" />
      </g>
      <Flight on="route" />
      <g transform="translate(344) scale(-1 1)">
        <Flight on="route" delay="motion-safe:[animation-delay:1s]" />
      </g>
      <Flight on="straight-route" delay="motion-safe:[animation-delay:2.5s]" />
      <Box at={[1, 17, 108, 84]} title="Website">
        {["Next.js", "on Vercel"]}
      </Box>
      <Box at={[118, 17, 108, 84]} title="Mobile app">
        {["React Native", "with Expo"]}
      </Box>
      <Box at={[235, 17, 108, 84]} title="AI apps">
        {["like Claude,", "through MCP"]}
      </Box>
      <Box
        at={[41, 172, 262, 88]}
        step={2}
        title="API"
        className="stroke-red stroke-2"
      >
        .NET on AWS Lambda
      </Box>
      <Box at={[41, 324, 262, 80]} step={3} title="Database">
        PostgreSQL
      </Box>
      <Box
        at={[61, 459, 222, 80]}
        step={4}
        title="Nightly update"
        className="stroke-control [stroke-dasharray:5_4]"
      >
        GitHub Actions
      </Box>
    </svg>
  );
}

function Step({ number }: { number: number }) {
  return (
    <g textAnchor="middle">
      <circle cx="18" cy="18" r="9.5" className="fill-card stroke-control" />
      <text x="18" y="22" className="fill-accent text-[11px] tabular-nums">
        {number}
      </text>
    </g>
  );
}

function Box({
  at: [x, y, width, height],
  step,
  title,
  className = "stroke-control",
  children,
}: {
  at: number[];
  step?: number;
  title: string;
  className?: string;
  children: string | string[];
}) {
  const lines = [children].flat();
  const middle = height / 2 - (lines.length - 1) * 8.5;

  return (
    <g transform={`translate(${x} ${y})`} textAnchor="middle">
      <rect
        width={width}
        height={height}
        rx="8"
        className={`fill-card ${className}`}
      />
      {step && <Step number={step} />}
      <text
        x={width / 2}
        y={middle - 5}
        className="fill-foreground text-[17px] font-bold"
      >
        {title}
      </text>
      {lines.map((line, index) => (
        <text
          key={line}
          x={width / 2}
          y={middle + 17 + index * 17}
          className="fill-muted text-[13px]"
        >
          {line}
        </text>
      ))}
    </g>
  );
}

function Flight({
  on,
  delay = "",
}: {
  on: keyof typeof routes;
  delay?: string;
}) {
  const motion = `motion-safe:animate-flight ${delay}`;
  return (
    <>
      <g
        className={`fill-none stroke-foreground motion-reduce:hidden ${motion}`}
      >
        {dashes.map((index) => (
          <path
            key={index}
            d={routes[on]}
            pathLength="100"
            strokeDasharray={`0 ${index * 2} 2 200`}
            strokeWidth={5 - index * 0.19}
            strokeOpacity={(index + 1) * 0.04}
          />
        ))}
      </g>
      <g className={`${on} ${motion}`}>
        <PlaneFromAbove />
      </g>
    </>
  );
}

// The route goes through the tail, so the trail starts there
function PlaneFromAbove() {
  return (
    <g transform="translate(11) scale(0.9)">
      <path
        d="M5 0-6-16h-3.6L-3.5 0l-6.1 16H-6zM-11.5 0l-4.6-6h-2.4l2 6-2 6h2.4z"
        className="fill-muted"
      />
      <path
        d="M-.4-8.4h3.8a1.6 1.6 0 0 1 0 3.2H-.4a1.6 1.6 0 0 1 0-3.2zM-.4 5.2h3.8a1.6 1.6 0 0 1 0 3.2H-.4a1.6 1.6 0 0 1 0-3.2z"
        className="fill-red"
      />
      <path
        d="M-18.5 0c1-1.6 4-2.6 8-2.6h20c4.5 0 8 1.3 8 2.6s-3.5 2.6-8 2.6h-20c-4 0-7-1-8-2.6z"
        className="fill-foreground"
      />
      <path
        d="M11.5-1.7c1.7.2 3 .7 3.8 1.7-.8 1-2.1 1.5-3.8 1.7.5-1.1.5-2.3 0-3.4z"
        className="fill-background"
      />
    </g>
  );
}
