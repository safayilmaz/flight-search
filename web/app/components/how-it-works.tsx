import { useState } from "react";
import { pageStyle, primaryStyle } from "./flight-results";
import { Diagram } from "./diagram";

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
        <h2 className="text-2xl font-bold tracking-tight">How it is tested</h2>
        <p className="mt-3">
          GitHub Actions runs over 250 automated tests for the API, website and
          mobile app on every pull request and every push to main.
        </p>
        <p className="mt-3">
          The API is tested with xUnit, and some of the tests use a real
          PostgreSQL database. They cover flight searches, prices, available
          seats and time zone changes. The website is tested with Vitest and
          Playwright, including mobile layouts and keyboard navigation. The
          mobile app uses Jest with separate iOS and Android setups.
        </p>
        <p className="mt-3">
          Other checks look for accessibility problems with axe, exposed secrets
          and known vulnerabilities in the packages. API changes are deployed to
          AWS Lambda only after everything passes.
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
