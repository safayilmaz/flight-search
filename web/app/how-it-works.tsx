import { useState } from "react";
import { pageStyle, primaryStyle } from "./flight-results";

const steps = [
  ["You search", "On the website, or by asking an AI app."],
  ["The API checks it", "Both use the same code and rules."],
  ["The database answers", "The API can only read the flights."],
  ["Every night", "A program updates the prices and seats."],
];

const stack = {
  Frontend: ["Next.js", "React", "TypeScript", "Tailwind CSS"],
  Backend: [".NET", "C#", "EF Core", "PostgreSQL", "MCP"],
  Cloud: ["AWS Lambda", "CloudFormation", "Vercel", "Supabase"],
  "Tests and CI": ["xUnit", "Vitest", "Playwright", "axe", "GitHub Actions"],
};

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
          I built one API for two kinds of users: people on the website and AI
          apps.
        </p>
      </div>

      <div className="grid items-center justify-items-center gap-10 md:grid-cols-[380px_1fr] md:gap-20">
        <p className="sr-only">
          The website and AI apps ask the API, which reads the flights from the
          database. Every night, a program updates them.
        </p>
        <Diagram />
        <ol className="grid w-full gap-7">
          {steps.map(([title, text], index) => (
            <li key={title} className="flex items-center gap-4">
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
        <h2 className="text-2xl font-bold tracking-tight">
          Two ways to search, one API
        </h2>
        <p className="mt-3">
          MCP is an open standard that lets AI apps use other programs. My API
          supports it, so AI apps find the same flights as the website.
        </p>
        <div className="mt-6 grid gap-4 lg:grid-cols-[3fr_2fr]">
          {/* The image component of Next.js writes inline styles, and our Content Security Policy blocks them. */}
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
        <ul className="mt-6 grid auto-rows-fr gap-4 md:grid-cols-2">
          {Object.entries(stack).map(([title, tools]) => (
            <li key={title} className="card p-4 sm:p-6">
              <h3 className="text-lg font-bold">{title}</h3>
              <ul className="mt-4 flex flex-wrap gap-1.5">
                {tools.map((tool) => (
                  <li
                    key={tool}
                    className="rounded-lg border border-line px-2.5 py-1.5"
                  >
                    {tool}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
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
          <li>An accessibility scan with axe checks the pages.</li>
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
        // The browser can refuse it. One click on the text selects all of it.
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

// From behind "Website", through the API, to behind "Database". The plane follows the same way in globals.css.
const route = "M83 54v60a14 14 0 0 0 14 14h61a14 14 0 0 1 14 14v222";

// The trail is a row of short dashes. The first one is the oldest, so it is the widest and the palest.
const dashes = Array.from({ length: 15 }, (_, index) => index);

function Diagram() {
  return (
    <svg aria-hidden viewBox="0 0 344 540" className="w-full max-w-[380px]">
      <g className="fill-none stroke-muted" strokeWidth="1.5">
        <path d="M83 85v29a14 14 0 0 0 14 14h61a14 14 0 0 1 14 14v30M261 85v29a14 14 0 0 1-14 14h-61a14 14 0 0 0-14 14M172 260v64" />
        <path d="M172 458v-46" strokeDasharray="5 4" />
        <path d="m166 418 6-9 6 9" />
      </g>
      <Flight />
      <g transform="translate(344) scale(-1 1)">
        <Flight delay="motion-safe:[animation-delay:1s]" />
      </g>
      <Box at={[1, 1, 164, 84]} step={1} title="Website">
        Next.js on Vercel
      </Box>
      <Box at={[179, 1, 164, 84]} step={1} title="AI apps">
        like Claude, through MCP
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

function Box({
  at: [x, y, width, height],
  step,
  title,
  className = "stroke-control",
  children,
}: {
  at: number[];
  step: number;
  title: string;
  className?: string;
  children: string;
}) {
  return (
    <g transform={`translate(${x} ${y})`} textAnchor="middle">
      <rect
        width={width}
        height={height}
        rx="8"
        className={`fill-card ${className}`}
      />
      <circle cx="18" cy="18" r="9.5" className="fill-none stroke-control" />
      <text x="18" y="22" className="fill-accent text-[11px] tabular-nums">
        {step}
      </text>
      <text
        x={width / 2}
        y={height / 2 - 5}
        className="fill-foreground text-[17px] font-bold"
      >
        {title}
      </text>
      <text
        x={width / 2}
        y={height / 2 + 17}
        className="fill-muted text-[13px]"
      >
        {children}
      </text>
    </g>
  );
}

function Flight({ delay = "" }: { delay?: string }) {
  const motion = `motion-safe:animate-flight ${delay}`;
  return (
    <>
      <g
        className={`fill-none stroke-foreground motion-reduce:hidden ${motion}`}
      >
        {dashes.map((index) => (
          <path
            key={index}
            d={route}
            pathLength="100"
            strokeDasharray={`0 ${index * 2} 2 200`}
            strokeWidth={5 - index * 0.19}
            strokeOpacity={(index + 1) * 0.04}
          />
        ))}
      </g>
      <g className={`route ${motion}`}>
        <PlaneFromAbove />
      </g>
    </>
  );
}

// Its nose points to the right. The route goes through its tail, so the trail always starts there.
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
