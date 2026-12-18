import { memo, useMemo, type CSSProperties } from "react";
import provinces from "./provinces.json";

/* =====================================================================
   Disaster effects for the province map.
   - provinceInfo: per-province geometry (anchor point for icons, stagger delay)
   - FxAreas: animated overlays clipped to the at-risk provinces
   - FxIcons: animated badges (drowning person, quake, cyclone, landslide...)
   Everything here is pointer-events: none so province clicks still work.
   ===================================================================== */

type Pt = [number, number];

function parseRings(path: string): Pt[][] {
  return path
    .split("M")
    .filter(Boolean)
    .map((seg) =>
      [...seg.matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)].map(
        (m) => [Number(m[1]), Number(m[2])] as Pt,
      ),
    )
    .filter((ring) => ring.length > 2);
}

function ringArea(ring: Pt[]) {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    a += x1 * y2 - x2 * y1;
  }
  return a / 2;
}

function ringCentroid(ring: Pt[]): Pt {
  const a = ringArea(ring);
  if (Math.abs(a) < 1e-6) return ring[0];
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    const f = x1 * y2 - x2 * y1;
    cx += (x1 + x2) * f;
    cy += (y1 + y2) * f;
  }
  return [cx / (6 * a), cy / (6 * a)];
}

function inside([x, y]: Pt, ring: Pt[]) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** A point that is really inside the province (centroids of curved provinces can fall outside). */
function anchorPoint(path: string): Pt {
  const rings = parseRings(path);
  if (!rings.length) return [0, 0];
  const ring = rings.reduce((a, b) => (Math.abs(ringArea(b)) > Math.abs(ringArea(a)) ? b : a));
  const c = ringCentroid(ring);
  if (inside(c, ring)) return c;
  const xs = ring.map((p) => p[0]);
  const ys = ring.map((p) => p[1]);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  const step = Math.max(x1 - x0, y1 - y0) / 28;
  let best: Pt = [(x0 + x1) / 2, (y0 + y1) / 2];
  let bestD = Infinity;
  for (let x = x0; x <= x1; x += step) {
    for (let y = y0; y <= y1; y += step) {
      if (!inside([x, y], ring)) continue;
      const d = (x - c[0]) ** 2 + (y - c[1]) ** 2;
      if (d < bestD) {
        bestD = d;
        best = [x, y];
      }
    }
  }
  return best;
}

export type ProvinceInfo = {
  i: number;
  name: string;
  path: string;
  ax: number;
  ay: number;
  /** stagger delay (north -> south) shared by intro, colour change and quake ripple */
  delay: string;
};

export const provinceInfo: ProvinceInfo[] = provinces.map(([name, path], i) => {
  const [ax, ay] = anchorPoint(path);
  return { i, name, path, ax, ay, delay: `${((Math.max(0, ay) / 1100) * 0.9).toFixed(2)}s` };
});

const provinceRings = provinceInfo.map((p) => parseRings(p.path));

/** Name of the province containing a map point (even-odd across rings), or null outside Thailand. */
export function provinceAt(x: number, y: number): string | null {
  const hit = provinceInfo.find((p) =>
    provinceRings[p.i].reduce((odd, ring) => odd !== inside([x, y], ring), false),
  );
  return hit?.name ?? null;
}

/* ---------- procedural patterns (generated once) ---------- */

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const f = (n: number) => n.toFixed(1);

const WORLD = { x: -60, y: -30, width: 740, height: 1160 };

/** Rows of sine waves. Sliding the group by exactly one `period` loops seamlessly. */
function wavesPath(period: number, amp: number, rowGap: number, y0: number, xStart: number, xEnd: number) {
  const half = period / 2;
  const tail = `t${half} 0`.repeat(Math.ceil((xEnd - xStart) / half));
  let d = "";
  for (let y = y0; y < 1140; y += rowGap) d += `M${xStart} ${y}q${period / 4} ${-amp} ${half} 0${tail}`;
  return d;
}

/** Columns of short falling streaks. Falling by exactly one `period` loops seamlessly. */
function streakPath(colGap: number, period: number, len: number, slant: number, seed: number) {
  const r = rng(seed);
  let d = "";
  for (let x = -60; x < 700; x += colGap) {
    const off = r() * period;
    const l = len * (0.7 + r() * 0.6);
    for (let y = -30 - period + off; y < 1140; y += period) d += `M${f(x)} ${f(y)}l${-slant} ${f(l)}`;
  }
  return d;
}

function rockPath(colGap: number, period: number, size: number, seed: number) {
  const r = rng(seed);
  let d = "";
  for (let x = -60; x < 700; x += colGap) {
    const off = r() * period;
    const jx = r() * colGap * 0.6;
    for (let y = -30 - period + off; y < 1140; y += period) {
      const s = size * (0.6 + r() * 0.8);
      d += `M${f(x + jx)} ${f(y)}l${f(s * 0.8)} ${f(-s * 0.3)}l${f(s * 0.4)} ${f(s * 0.7)}l${f(-s * 0.7)} ${f(s * 0.5)}l${f(-s * 0.5)} ${f(-s * 0.4)}z`;
    }
  }
  return d;
}

function windPath(seed: number, rowGap: number, amp: number) {
  const r = rng(seed);
  let d = "";
  for (let y = -10; y < 1130; y += rowGap) {
    const x = -260 + r() * 160;
    d += `M${f(x)} ${f(y + r() * 14)}q60 ${-amp} 120 0${"t120 0".repeat(8)}`;
  }
  return d;
}

function crackPath(seed: number, count: number) {
  const r = rng(seed);
  let d = "";
  for (let k = 0; k < count; k++) {
    let x = -40 + r() * 675;
    let y = -10 + r() * 1120;
    d += `M${f(x)} ${f(y)}`;
    let ang = r() * Math.PI * 2;
    const n = 4 + Math.floor(r() * 3);
    for (let j = 0; j < n; j++) {
      ang += (r() - 0.5) * 1.5;
      const len = 6 + r() * 10;
      x += Math.cos(ang) * len;
      y += Math.sin(ang) * len;
      d += `L${f(x)} ${f(y)}`;
    }
  }
  return d;
}

function spiralPath(rot: number) {
  const pts: string[] = [];
  for (let k = 0; k <= 28; k++) {
    const t = k / 28;
    const th = rot + t * Math.PI * 2.6;
    const rad = 1 + t * 8.8;
    pts.push(`${f(rad * Math.cos(th))} ${f(rad * Math.sin(th))}`);
  }
  return `M${pts.join("L")}`;
}

const WAVES_A = wavesPath(28, 5, 24, 6, -90, 750);
const WAVES_B = wavesPath(40, 7, 31, 18, -170, 720);
const RAIN_A = streakPath(14, 34, 9, 2.6, 11);
const RAIN_B = streakPath(19, 55, 13, 3.6, 23);
const ROCKS_A = rockPath(20, 46, 2.8, 5);
const ROCKS_B = rockPath(34, 70, 5.4, 9);
const WIND_A = windPath(3, 38, 12);
const WIND_B = windPath(8, 53, 18);
const CRACKS = crackPath(7, 150);
const SPIRAL_A = spiralPath(0);
const SPIRAL_B = spiralPath(Math.PI);

const tints = [
  { color: "#1f8fff", op: [0, 0.3, 0.44, 0.58] }, // flood
  { color: "#e5533d", op: [0, 0.12, 0.2, 0.3] }, // quake
  { color: "#2d3f63", op: [0, 0.16, 0.26, 0.36] }, // storm
  { color: "#8a5a34", op: [0, 0.16, 0.26, 0.36] }, // landslide
];

/* ---------- area overlays (clipped to at-risk provinces) ---------- */

export const FxAreas = memo(function FxAreas({
  disaster,
  risks,
}: {
  disaster: number;
  risks: number[];
}) {
  const t = tints[disaster];
  // One merged path per severity (and one for "all at-risk"). A clipPath / fill made of a single
  // <path> is cheap for the browser; the old version used 77 <use> elements per clipPath, which
  // forced an expensive mask to be rebuilt on every frame the map moved or an effect animated.
  const bySev = useMemo(
    () => [1, 2, 3].map((s) => provinceInfo.filter((p) => risks[p.i] === s).map((p) => p.path).join("")),
    [risks],
  );
  const all = useMemo(
    () => provinceInfo.filter((p) => risks[p.i] >= 2).map((p) => p.path).join(""), // particles only on the two darkest reds (sev 2-3)
    [risks],
  );
  const flashTiming = [
    { dur: "5.3s", delay: "2.1s" },
    { dur: "4.1s", delay: "0.9s" },
    { dur: "6.7s", delay: "3.6s" },
  ];

  return (
    <g className="fx-areas" pointerEvents="none">
      <defs>
        <clipPath id="fx-clip-all">
          <path d={all} clipRule="evenodd" />
        </clipPath>
      </defs>

      {bySev.map((d, k) => (
        <g key={k}>
          <path
            className={`fx-tint fx-tint-${disaster}`}
            d={d}
            fillRule="evenodd"
            fill={t.color}
            fillOpacity={t.op[k + 1]}
          />
          {disaster === 2 && (
            <path
              className="fx-flash"
              d={d}
              fillRule="evenodd"
              fill="#fff"
              style={{ animationDuration: flashTiming[k].dur, animationDelay: flashTiming[k].delay }}
            />
          )}
        </g>
      ))}

      <g clipPath="url(#fx-clip-all)">
        {disaster === 0 && (
          <>
            <g className="fx-slide-a">
              <path className="fx-line" d={WAVES_A} stroke="#fff" strokeOpacity=".8" strokeWidth="1.4" />
            </g>
            <g className="fx-slide-b">
              <path className="fx-line" d={WAVES_B} stroke="#d8ecff" strokeOpacity=".75" strokeWidth="1.6" />
            </g>
          </>
        )}
        {disaster === 1 && (
          <path className="fx-line fx-cracks" d={CRACKS} stroke="#4a1410" strokeWidth="1.2" />
        )}
        {disaster === 2 && (
          <>
            <path className="fx-line fx-wind-a" d={WIND_A} stroke="#fff" strokeOpacity=".55" />
            <path className="fx-line fx-wind-b" d={WIND_B} stroke="#dbe8ff" strokeOpacity=".4" />
            <g className="fx-rain-a">
              <path className="fx-line" d={RAIN_A} stroke="#e4f2ff" strokeOpacity=".7" />
            </g>
            <g className="fx-rain-b">
              <path className="fx-line" d={RAIN_B} stroke="#fff" strokeOpacity=".6" strokeWidth="1.5" />
            </g>
          </>
        )}
        {disaster === 3 && (
          <>
            <g className="fx-rock-a">
              <path d={ROCKS_A} fill="#5c3a1f" fillOpacity=".75" />
            </g>
            <g className="fx-rock-b">
              <path d={ROCKS_B} fill="#7a4e2a" fillOpacity=".8" />
            </g>
          </>
        )}
      </g>
    </g>
  );
});

/* ---------- icon badges (24 x 24 box centred on 0,0) ---------- */

const waveFront = `M-14 2.8q3.5-2.6 7 0${"t7 0".repeat(5)}V14H-14Z`;
const waveBack = `M-14 1.4q3.5 2.4 7 0${"t7 0".repeat(5)}V14H-14Z`;

function DrownIcon() {
  return (
    <>
      <circle r="12" fill="#e4f1ff" stroke="#2f6fd6" strokeWidth="1.7" />
      <g clipPath="url(#fx-badge)">
        <path className="fx-wave-back" d={waveBack} fill="#8cc0ff" />
        <g className="fx-bob">
          <g className="fx-arm fx-arm-l">
            <path d="M-2.4 3.8L-6 -5.8" stroke="#f0bf8e" strokeWidth="1.9" strokeLinecap="round" />
            <circle cx="-6.1" cy="-6.3" r="1.35" fill="#f0bf8e" />
          </g>
          <g className="fx-arm fx-arm-r">
            <path d="M2.4 3.8L6 -5.8" stroke="#f0bf8e" strokeWidth="1.9" strokeLinecap="round" />
            <circle cx="6.1" cy="-6.3" r="1.35" fill="#f0bf8e" />
          </g>
          <circle cx="0" cy="-0.8" r="2.8" fill="#f0bf8e" />
          <path d="M-2.8 -1.2a2.8 2.8 0 0 1 5.6 0c-1.7-1.2-3.9-1.2-5.6 0Z" fill="#5a3b2a" />
          <circle cx="-1" cy="-1.1" r=".42" fill="#3a2a22" />
          <circle cx="1" cy="-1.1" r=".42" fill="#3a2a22" />
          <ellipse cx="0" cy=".7" rx=".6" ry=".8" fill="#3a2a22" />
        </g>
        <path className="fx-wave-front" d={waveFront} fill="#3d86fc" fillOpacity=".92" />
        <ellipse className="fx-ripple" cx="0" cy="3" rx="5" ry="1.5" fill="none" stroke="#fff" strokeWidth=".9" />
      </g>
    </>
  );
}

function DropIcon() {
  return (
    <>
      <circle r="12" fill="#e4f1ff" stroke="#2f6fd6" strokeWidth="1.7" />
      <path
        className="fx-drop"
        d="M0-8.2C3.6-3.4 5.6-.9 5.6 2.2a5.6 5.6 0 0 1-11.2 0C-5.6-.9-3.6-3.4 0-8.2Z"
        fill="#3d86fc"
      />
      <path d="M-2.7 2.4a2.9 2.9 0 0 0 2 2.4" stroke="#fff" strokeWidth="1.1" fill="none" strokeLinecap="round" />
      <ellipse className="fx-ripple" cx="0" cy="8.4" rx="5" ry="1.5" fill="none" stroke="#3d86fc" strokeWidth=".9" />
    </>
  );
}

export function QuakeIcon() {
  return (
    <>
      <circle r="12" fill="#ffeee9" stroke="#b8353c" strokeWidth="1.7" />
      <g className="fx-jolt">
        <path
          className="fx-seismo"
          pathLength="100"
          d="M-8.5 .5h3.2l1.7-5.8 3.2 11.4 2.6-8.4 1.7 5.2 1.4-2.4h3.5"
          stroke="#b8353c"
          strokeWidth="1.9"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
      <path d="M-7 8.5h14" stroke="#b8353c" strokeOpacity=".35" strokeWidth="1.2" strokeLinecap="round" />
    </>
  );
}

export function CycloneIcon() {
  return (
    <>
      <circle r="12" fill="#eaf0f8" stroke="#46618a" strokeWidth="1.7" />
      <g className="fx-spin">
        <path d={SPIRAL_A} stroke="#46618a" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <path d={SPIRAL_B} stroke="#7d97bf" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      </g>
      <circle r="1.3" fill="#46618a" />
    </>
  );
}

/** อุทกภัย: บ้านจมน้ำ */
export function FloodIcon() {
  return (
    <>
      <circle r="12" fill="#e4f1ff" stroke="#0a3fa8" strokeWidth="1.7" />
      <path d="M-5.5-1.5h11V6h-11Z" fill="#fff4d6" />
      <path d="M-8 0L0-8.5 8 0Z" fill="#d9534f" />
      <rect x="-1.6" y="-.6" width="3.2" height="3.2" rx=".4" fill="#5b7fb8" />
      <g className="fx-bob">
        <path d="M-10.6 3.5q2.65-2.4 5.3 0t5.3 0 5.3 0 5.3 0Q9 11.2 0 11.3-9 11.2-10.6 3.5Z" fill="#2f7cf0" />
        <path d="M-7 7.2q1.75-1.4 3.5 0t3.5 0 3.5 0 3.5 0" fill="none" stroke="#fff" strokeWidth=".9" strokeLinecap="round" />
      </g>
    </>
  );
}

export function RainIcon() {
  return (
    <>
      <circle r="12" fill="#eaf0f8" stroke="#46618a" strokeWidth="1.7" />
      <g fill="#8fa3bf">
        <circle cx="-3.6" cy="-2.4" r="3.4" />
        <circle cx="1" cy="-4.4" r="4.2" />
        <circle cx="5" cy="-1.8" r="3.2" />
        <rect x="-7" y="-2.4" width="14.4" height="4.8" rx="2.4" />
      </g>
      <g stroke="#3d86fc" strokeWidth="1.5" strokeLinecap="round">
        <path className="fx-drip" d="M-3.5 4.6l-.8 2.6" />
        <path className="fx-drip" style={{ animationDelay: ".3s" }} d="M0 4.6l-.8 2.6" />
        <path className="fx-drip" style={{ animationDelay: ".6s" }} d="M3.5 4.6l-.8 2.6" />
      </g>
    </>
  );
}

function SlideIcon() {
  return (
    <>
      <circle r="12" fill="#f6ebdf" stroke="#8b5a36" strokeWidth="1.7" />
      <g clipPath="url(#fx-badge)">
        <path d="M-12 9L-4-5.5 0-.5 4-6 12 9Z" fill="#b08968" />
        <path d="M-12 9L-4-5.5-1.6-2.4-6.4 9Z" fill="#8f6b4a" />
        <g className="fx-rock">
          <circle cx="-1" cy="-3.4" r="1.8" fill="#5e3b20" />
        </g>
        <g className="fx-rock" style={{ animationDelay: ".5s" }}>
          <circle cx="2.2" cy="-4.4" r="1.3" fill="#5e3b20" />
        </g>
        <g className="fx-rock" style={{ animationDelay: ".95s" }}>
          <circle cx="-3.2" cy="-2.6" r="1.2" fill="#5e3b20" />
        </g>
        <path d="M-12 8c4-1.6 8 1.4 12 0s8-1.2 12 0V13H-12Z" fill="#6f4727" />
      </g>
    </>
  );
}

/** Landslide badge without a clipPath, so it can be used outside the province map's <defs>. */
export function SlopeIcon() {
  return (
    <>
      <circle r="12" fill="#f6ebdf" stroke="#8b5a36" strokeWidth="1.7" />
      <path d="M-8.6 7.6L-3.6-5.2 0-.8 3.4-6 8.6 7.6Z" fill="#b08968" />
      <path d="M-8.6 7.6L-3.6-5.2-1.6-2.6-5.8 7.6Z" fill="#8f6b4a" />
      <g className="fx-rock">
        <circle cx="-1" cy="-3.4" r="1.8" fill="#5e3b20" />
      </g>
      <g className="fx-rock" style={{ animationDelay: ".5s" }}>
        <circle cx="2.2" cy="-4.4" r="1.3" fill="#5e3b20" />
      </g>
      <g className="fx-rock" style={{ animationDelay: ".95s" }}>
        <circle cx="-3.2" cy="-2.6" r="1.2" fill="#5e3b20" />
      </g>
      <path d="M-8.2 7.8H8.2" stroke="#6f4727" strokeWidth="1.6" strokeLinecap="round" />
    </>
  );
}

function BadgeFor({ disaster, sev }: { disaster: number; sev: number }) {
  if (disaster === 0) return sev === 3 ? <DrownIcon /> : <DropIcon />;
  if (disaster === 1) return <QuakeIcon />;
  if (disaster === 2) return sev === 3 ? <CycloneIcon /> : <RainIcon />;
  return <SlideIcon />;
}

/** Which zoom tier the map is in (drives how many badges are shown). 0 = zoomed in ... 2 = national view. */
export function zoomTier(w: number) {
  return w > 420 ? 2 : w > 260 ? 1 : 0;
}

export const FxIcons = memo(function FxIcons({
  disaster,
  risks,
  tier,
}: {
  disaster: number;
  risks: number[];
  /** zoom tier from zoomTier(); badge *size* is driven by the --fx-s CSS variable on the <svg> */
  tier: number;
}) {
  const minSev = 2; // icons only on the two darkest-red levels
  void tier;
  const items = useMemo(
    () => provinceInfo.filter((p) => risks[p.i] >= minSev),
    [risks, minSev],
  );
  return (
    <g className="fx-icons" pointerEvents="none">
      <defs>
        <clipPath id="fx-badge">
          <circle r="11" />
        </clipPath>
      </defs>
      {items.map((p) => {
        const sev = risks[p.i];
        const k = sev === 3 ? 1 : sev === 2 ? 0.82 : 0.68;
        const delay = `${(0.25 + (Math.max(0, p.ay) / 1100) * 0.8).toFixed(2)}s`;
        return (
          <g
            key={p.i}
            style={{
              transform: `translate(${f(p.ax)}px, ${f(p.ay)}px) scale(calc(var(--fx-s, 1) * ${k}))`,
            }}
          >
            {disaster === 1 && sev === 3 && (
              <g>
                {[0, 0.8, 1.6].map((d) => (
                  <circle
                    key={d}
                    className="fx-qring"
                    r="13"
                    fill="none"
                    stroke="#b8353c"
                    strokeWidth="1.5"
                    vectorEffect="non-scaling-stroke"
                    style={{ animationDelay: `${d}s` }}
                  />
                ))}
              </g>
            )}
            <g className="fx-pop" style={{ "--d": delay } as CSSProperties}>
              <BadgeFor disaster={disaster} sev={sev} />
            </g>
          </g>
        );
      })}
    </g>
  );
});
