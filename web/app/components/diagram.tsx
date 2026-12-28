// Same paths as in globals.css
const routes = {
  route: "M55 54v68a14 14 0 0 0 14 14h89a14 14 0 0 1 14 14v214",
  "straight-route": "M172 54v310",
};

const dashes = Array.from({ length: 15 }, (_, index) => index);

export function Diagram() {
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
