// A server component would send the whole drawing twice: as HTML and as data for React.
"use client";

type Point = [x: number, y: number];

// The middle of the page is 0 and one unit is one pixel, so the picture has the same size on every screen.
const frame = {
  viewBox: "-1300 0 2600 520",
  preserveAspectRatio: "xMidYMin slice",
};

// Between 0 and 1, and always the same for the same seed. So the landscape never changes.
function random(seed: number) {
  const value = Math.sin(seed * 127.1) * 43758.5;
  return value - Math.floor(value);
}

const count = (length: number) => Array.from({ length }, (_, index) => index);

const toPath = (points: Point[]) =>
  `M${points.map((point) => point.map(Math.round).join(" ")).join("L")}z`;

// The light comes from the left, so the right side of a mountain is dark.
function drawMountain([x, top, width]: number[], index: number) {
  const height = 170;
  const steps = [0.05, 0.13, 0.22, 0.32, 0.44, 0.57, 0.7, 0.85, 1];
  const getNoise = (step: number, size: number) =>
    (random(index * 41 + step * 7 + size) - 0.5) * size;
  const drawSlope = (side: number) =>
    steps.map((part, step): Point => [
      x + side * width * part * (1 + getNoise(step + side * 20, 0.3)),
      top + height * part ** 0.85 + part * getNoise(step + side * 30, 30),
    ]);

  const peak: Point = [x, top];
  const [left, right] = [drawSlope(-1), drawSlope(1)];
  const ridge = steps.map((part, step): Point => [
    x + width * Math.sqrt(part) * (0.12 + getNoise(step, 0.3)),
    top + height * part,
  ]);
  // Two dark cracks in the bright side, and one bright edge in the dark side.
  const cracks: Point[][] = [
    [
      left[1],
      [left[2][0] + width * 0.16, left[4][1]],
      [left[3][0], left[6][1]],
      [left[3][0] + width * 0.05, left[4][1]],
    ],
    [
      left[4],
      [left[5][0] + width * 0.2, left[6][1]],
      [left[5][0] + width * 0.02, left[8][1]],
      [left[5][0] + width * 0.07, left[6][1]],
    ],
  ];
  const edge: Point[] = [
    right[2],
    [right[3][0] - width * 0.1, right[5][1]],
    [right[4][0], right[7][1]],
    [right[4][0] - width * 0.03, right[5][1]],
  ];

  return {
    outline: toPath([peak, ...right, ...left.reverse()]),
    shade: [[peak, ...right, ...ridge.reverse()], ...cracks]
      .map(toPath)
      .join(""),
    edge: toPath(edge),
  };
}

// The top and half the width of every mountain, from the back to the front.
const farMountains = [
  [-1190, 122, 190],
  [-1010, 142, 170],
  [-880, 104, 210],
  [-650, 134, 170],
  [-520, 150, 150],
  [-385, 112, 190],
  [-40, 134, 170],
  [120, 146, 150],
  [262, 108, 200],
  [420, 140, 160],
  [560, 126, 180],
  [765, 102, 210],
  [930, 144, 170],
  [1080, 120, 190],
  [1240, 138, 180],
].map(drawMountain);
const nearMountains = [
  [-1110, 172, 210],
  [-760, 166, 220],
  [-470, 182, 190],
  [-255, 176, 180],
  [-118, 150, 200],
  [350, 170, 200],
  [640, 164, 220],
  [900, 180, 200],
  [1160, 162, 220],
].map((mountain, index) => drawMountain(mountain, index + 40));

// A pine is 100 high. The branches hang down, and the snow lies on top of them.
const pineTiers = count(12).map((tier) => ({ tier, y: 5 + tier * 7.6 }));
const getBranch = (tier: number, y: number, side: number) =>
  side * (3 + y * 0.25 * (0.8 + random(tier * 3 + side) * 0.4));
const drawPine = () =>
  [-1, 1]
    .map((side) => {
      const branches = pineTiers.map(({ tier, y }) => {
        const tip = getBranch(tier, y, side);
        return `L${tip.toFixed(1)} ${(y + 5).toFixed(1)}L${(tip * 0.45).toFixed(1)} ${(y + 2.6).toFixed(1)}`;
      });
      return `M0 0${branches.join("")}L${side * 1.5} 95V100H0z`;
    })
    .join("");
const drawPineSnow = (side: number) =>
  pineTiers
    .map(({ tier, y }) => {
      const tip = getBranch(tier, y, side);
      return `M${tip.toFixed(1)} ${(y + 4.8).toFixed(1)}Q${(tip * 0.5).toFixed(1)} ${(y + 0.4).toFixed(1)} ${(tip * 0.1).toFixed(1)} ${(y - 2.6).toFixed(1)}Q${(tip * 0.45).toFixed(1)} ${(y + 2.4).toFixed(1)} ${tip.toFixed(1)} ${(y + 4.8).toFixed(1)}z`;
    })
    .join("");

// x, foot and height of every tree. The forest is one group that repeats.
const forest = count(15).map((index) => [
  index * 34 + random(index + 50) * 20,
  250 + random(index + 90) * 12,
  24 + random(index + 7) * 26,
]);
const trees = [
  [-1230, 470, 210],
  [-1130, 450, 170],
  [-1010, 476, 236],
  [-905, 448, 160],
  [-820, 470, 214],
  [-735, 452, 178],
  [-660, 474, 232],
  [-592, 446, 164],
  [-545, 462, 200],
  [548, 456, 176],
  [604, 470, 226],
  [676, 448, 170],
  [742, 474, 240],
  [836, 452, 180],
  [925, 472, 222],
  [1030, 450, 168],
  [1130, 474, 236],
  [1235, 456, 190],
  [-180, 262, 84],
  [-146, 258, 56],
  [168, 262, 66],
  [196, 264, 94],
];

// Every star is a line without length. Its round end makes the point.
const stars = [1, 1.5, 2.2].map((size, group) => ({
  size,
  path: count([90, 40, 14][group])
    .map((index) => {
      const seed = index + group * 100;
      return `M${Math.round(random(seed + 200) * 2600 - 1300)} ${Math.round(random(seed + 500) * 150)}h0`;
    })
    .join(""),
}));

// The light hangs in the sky like a curtain: soft rays next to each other on a wave. It repeats after 1360 pixels.
function drawCurtain(seed: number, middle: number, height: number) {
  return count(40).map((index) => {
    const angle = (index / 40) * 2 * Math.PI;
    const wave =
      Math.sin(angle * 2 + seed) * 24 + Math.sin(angle * 5 + seed) * 8;
    const ray =
      height *
      (0.75 + random(index + seed * 100) * 0.4 + 0.15 * Math.sin(angle * 4));
    return {
      x: index * 34,
      y: Math.round(middle + wave - ray),
      height: Math.round(ray),
      opacity:
        (0.6 + random(index * 3 + seed) * 0.4) *
        (0.65 + 0.35 * Math.sin(angle * 3 + seed)),
    };
  });
}

const curtains = [
  { id: "curtain", className: "", rays: drawCurtain(1.1, 122, 110) },
  {
    id: "curtain-2",
    className: "[animation-delay:-19s] [animation-duration:34s]",
    rays: drawCurtain(4.4, 84, 80),
  },
];

// Behind every page. It is in the layout, so it stays when the page changes. On a very wide screen the sides fade out.
export function Landscape() {
  return (
    <div
      aria-hidden
      className="absolute inset-x-0 top-0 -z-1 mx-auto h-130 max-w-650 overflow-hidden min-[2600px]:mask-x-from-90%"
    >
      <svg {...frame} className="night absolute size-full">
        {stars.map(({ size, path }) => (
          <path
            key={size}
            d={path}
            strokeWidth={size}
            strokeLinecap="round"
            opacity="0.34"
            className="stroke-foreground"
          />
        ))}
      </svg>
      {curtains.map(({ id, className, rays }) => (
        // The browser moves a box without the processor, but not an SVG.
        <div
          key={id}
          className={`absolute -inset-x-8 inset-y-0 animate-aurora motion-reduce:animate-none ${className}`}
        >
          <svg {...frame} className="size-full">
            <defs>
              <linearGradient id={`${id}-ray`} x2="0" y2="1">
                <stop stopColor="var(--color-aurora)" stopOpacity="0" />
                <stop
                  offset="0.65"
                  stopColor="var(--color-aurora)"
                  stopOpacity="0.5"
                />
                <stop offset="0.92" stopColor="var(--color-aurora)" />
                <stop
                  offset="1"
                  stopColor="var(--color-aurora)"
                  stopOpacity="0"
                />
              </linearGradient>
              <filter
                id={`${id}-blur`}
                x="-5%"
                y="-20%"
                width="110%"
                height="140%"
              >
                <feGaussianBlur stdDeviation="13 7" />
              </filter>
              <g id={id}>
                {rays.map(({ x, y, height, opacity }) => (
                  <rect
                    key={x}
                    x={x}
                    y={y}
                    width="35"
                    height={height}
                    opacity={opacity.toFixed(2)}
                    fill={`url(#${id}-ray)`}
                  />
                ))}
              </g>
            </defs>
            <g filter={`url(#${id}-blur)`} opacity="0.6">
              <use href={`#${id}`} x="-1700" />
              <use href={`#${id}`} x="-340" />
              <use href={`#${id}`} x="1020" />
            </g>
          </svg>
        </div>
      ))}
      <svg {...frame} className="absolute size-full">
        <defs>
          {[
            { id: "far", from: 100, to: 235 },
            { id: "near", from: 145, to: 290 },
          ].map(({ id, from, to }) => (
            <linearGradient
              key={id}
              id={id}
              gradientUnits="userSpaceOnUse"
              x2="0"
              y1={from}
              y2={to}
            >
              <stop stopColor="var(--color-snow)" />
              <stop offset="1" stopColor="var(--color-night)" />
            </linearGradient>
          ))}
          <linearGradient
            id="ground"
            gradientUnits="userSpaceOnUse"
            x2="0"
            y1="225"
            y2="400"
          >
            <stop stopColor="color-mix(in srgb, var(--color-snow) 80%, var(--color-night))" />
            <stop offset="1" stopColor="var(--color-night)" />
          </linearGradient>
          <linearGradient
            id="end"
            gradientUnits="userSpaceOnUse"
            x2="0"
            y1="250"
            y2="470"
          >
            <stop stopColor="var(--color-background)" stopOpacity="0" />
            <stop offset="1" stopColor="var(--color-background)" />
          </linearGradient>
          <g id="pine">
            <path d={drawPine()} className="fill-pine" />
            <path d={drawPineSnow(-1)} className="fill-snow" />
            <path d={drawPineSnow(1)} className="fill-snow" opacity="0.4" />
          </g>
          <g id="forest">
            <Trees at={forest} />
          </g>
        </defs>
        <g opacity="0.8">
          <Mountains shapes={farMountains} light="url(#far)" />
        </g>
        <Mountains shapes={nearMountains} light="url(#near)" />
        <Bridge />
        <path
          d="M-1300 262C-1100 232-950 240-760 252S-420 230-250 234C-150 236-70 216 2 200L10 201C22 212 26 236 40 252 52 264 88 264 100 252 114 236 116 212 128 201L136 200C210 214 280 236 380 238S480 234 560 244 900 226 1050 240 1220 250 1300 236V520H-1300z"
          fill="url(#ground)"
        />
        {[-1310, -790, -545, 212, 700].map((x) => (
          <use key={x} href="#forest" x={x} />
        ))}
        <Trees at={trees} />
        <rect x="-1300" width="2600" height="520" fill="url(#end)" />
      </svg>
    </div>
  );
}

function Mountains({
  shapes,
  light,
}: {
  shapes: ReturnType<typeof drawMountain>[];
  light: string;
}) {
  return shapes.map(({ outline, shade, edge }) => (
    <g key={outline}>
      <path d={outline} fill={light} />
      <path d={shade} className="fill-night" opacity="0.7" />
      <path d={edge} fill={light} opacity="0.4" />
    </g>
  ));
}

function Trees({ at }: { at: number[][] }) {
  return at.map(([x, foot, height]) => (
    <use
      key={x}
      href="#pine"
      transform={`translate(${Math.round(x)} ${Math.round(foot - height)}) scale(${(height / 100).toFixed(2)})`}
    />
  ));
}

// Far away, over the valley between two mountains.
function Bridge() {
  const arches = count(6).map(
    (index) => `M${index * 20 + 2} 60V13a8 9 0 0 1 16 0V60z`,
  );
  return (
    <g transform="translate(16 200)">
      <path
        fillRule="evenodd"
        d={`M-14 0H134V60H-14z${arches.join("")}`}
        className="fill-stone"
      />
      <path d="M-18-2H138V.5H-18z" className="fill-snow" />
    </g>
  );
}
