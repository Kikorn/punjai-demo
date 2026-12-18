import { memo, useEffect, useMemo, useState, type CSSProperties } from "react";
import { CycloneIcon, QuakeIcon, RainIcon, SlopeIcon, hazardColor, provinceInfo } from "./DisasterFX";
import { ASEAN_BORDERS, ASEAN_LAND, WORLD_BORDERS, WORLD_LAND } from "./worldGeo";
import {
  cachedLive,
  loadLive,
  simulatedEvents,
  type HazardEvent,
  type HazardKind,
  type LiveResult,
} from "./liveHazards";

export type { HazardEvent, HazardKind } from "./liveHazards";

/** [level 2 from, level 3 from] */
const thresholds: Record<HazardKind, [number, number]> = {
  quake: [5, 6],
  storm: [63, 118],
  rain: [90, 150],
  landslide: [200, 300],
};
const titles: Record<HazardKind, (v: number | null) => string> = {
  quake: (v) => (v === null ? "แผ่นดินไหว" : `แผ่นดินไหว ขนาด ${v.toFixed(1)}`),
  storm: (v) => (v === null ? "พายุ" : `พายุ ลม ${v} กม./ชม.`),
  rain: (v) => (v === null ? "น้ำท่วม" : `ฝนตกหนัก ${v} มม./24 ชม.`),
  landslide: (v) => (v === null ? "ดินถล่ม" : `ดินถล่ม ฝนสะสม ${v} มม.`),
};
export const eventTitle = (e: HazardEvent) => titles[e.kind](e.value);
/** 1 เฝ้าระวัง, 2 ปานกลาง, 3 สูง (แหล่งข้อมูลที่ไม่ให้ค่าความรุนแรงมาจะอยู่ที่ระดับ 1) */
export const eventLevel = (e: HazardEvent) => {
  if (e.value === null) return 1;
  const [a, b] = thresholds[e.kind];
  return e.value >= b ? 3 : e.value >= a ? 2 : 1;
};
/** Which tab of the province map (0 flood, 1 quake, 2 storm/rain, 3 landslide) shows this event. */
export const eventDisaster = (e: HazardEvent) =>
  e.kind === "quake" ? 1 : e.kind === "landslide" ? 3 : e.kind === "rain" && e.value === null ? 0 : 2;
export const eventSourceLabel = (e: HazardEvent) =>
  e.source === "จำลอง" ? "ข้อมูลจำลอง" : `ข้อมูลจริง · ${e.source}`;
export const eventTime = (e: HazardEvent) =>
  e.time === undefined
    ? ""
    : `${new Date(e.time).toLocaleString("th-TH", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Bangkok",
      })} น.`;

// สีเดียวกับแผนที่จังหวัด (hazardColor ใน DisasterFX)
const color: Record<HazardKind, string> = {
  quake: hazardColor.quake,
  storm: hazardColor.storm,
  rain: hazardColor.rain,
  landslide: hazardColor.landslide,
};
// ring pulse period per kind (quake is snappy, storm is slow and wide)
const ringSecs: Record<HazardKind, number> = { quake: 1.9, storm: 3, rain: 2.6, landslide: 2.2 };
const legend: [HazardKind, string][] = [
  ["quake", "แผ่นดินไหว"],
  ["storm", "พายุ"],
  ["rain", "ฝน/น้ำท่วม"],
  ["landslide", "ดินถล่ม"],
];

const VIEW = {
  world: { box: [-180, -80, 360, 140], mx: 0, my: 0, sizes: [0, 14, 17, 21], cap: 40 },
  // จอแนวตั้งเห็นพื้นที่เหนือ/ใต้กรอบมากกว่ากรอบปกติ จึงเผื่อขอบด้านเหนือ-ใต้ไว้มากกว่าด้านข้าง
  asean: { box: [88, -30, 56, 42], mx: 14, my: 25, sizes: [0, 20, 25, 30], cap: 45 },
} as const;

/** Badge size (screen px) per severity level, and which events to draw for this view. */
function layout(world: boolean, selected: HazardEvent | null, events: HazardEvent[]) {
  const v = world ? VIEW.world : VIEW.asean;
  const [x0, y0, w, h] = v.box;
  const px = w / 360;
  const inView = events.filter(
    (e) =>
      e.lon > x0 - v.mx && e.lon < x0 + w + v.mx &&
      -e.lat > y0 - v.my && -e.lat < y0 + h + v.my,
  );
  // Strongest first. World view is tiny, so it only takes events of level 2+ (or ones the source gives
  // no strength for); both views skip any event that would sit on top of one already shown, which
  // keeps the number of animated nodes small and every icon readable.
  const rank = (e: HazardEvent) =>
    eventLevel(e) + (e.value === null ? 0.5 : e.value / thresholds[e.kind][1] / 10);
  const pool = world ? inView.filter((e) => eventLevel(e) >= 2 || e.value === null) : inView;
  let shown: HazardEvent[] = [];
  for (const e of [...pool].sort((a, b) => rank(b) - rank(a))) {
    if (shown.length >= v.cap) break;
    const si = v.sizes[eventLevel(e)];
    const clear = shown.every((o) => {
      const d = Math.hypot(e.lon - o.lon, e.lat - o.lat) / px;
      return d >= ((si + v.sizes[eventLevel(o)]) / 2) * 0.9;
    });
    if (clear) shown.push(e);
  }
  const sel = selected && inView.find((e) => e.id === selected.id);
  if (sel && !shown.includes(sel)) shown = [...shown, sel];
  // strongest drawn last (on top); the selected one is always on top
  const ordered = [...shown].sort((a, b) => eventLevel(a) - eventLevel(b));
  if (sel && ordered.includes(sel)) ordered.push(...ordered.splice(ordered.indexOf(sel), 1));
  return { px, sizes: v.sizes, list: ordered };
}

function Glyph({ kind }: { kind: HazardKind }) {
  if (kind === "quake") return <QuakeIcon />;
  if (kind === "storm") return <CycloneIcon />;
  if (kind === "rain") return <RainIcon />;
  return <SlopeIcon />;
}

/* One animated marker. Everything that moves is a CSS animation on transform / opacity (see .wm-* and
   .fx-* in index.css): no timers, no requestAnimationFrame, no SMIL, nothing runs in JavaScript. */
const Marker = memo(function Marker({
  e, size, px, rings, index, on, onSelect,
}: {
  e: HazardEvent;
  size: number;
  px: number;
  rings: number;
  index: number;
  on: boolean;
  onSelect: (e: HazardEvent) => void;
}) {
  const k = (size * px) / 24; // the 24 x 24 badge -> `size` screen px
  const hit = (Math.max(size / 2, 16) * 24) / size; // >= 32 px tap target
  const secs = ringSecs[e.kind];
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={`${eventTitle(e)} ${e.place}`}
      className="cursor-pointer"
      transform={`translate(${e.lon} ${-e.lat}) scale(${k})`}
      onClick={() => onSelect(e)}
      onKeyDown={(ev) => {
        if (ev.key !== "Enter" && ev.key !== " ") return;
        ev.preventDefault();
        onSelect(e);
      }}
    >
      <circle r={hit} fill="transparent" pointerEvents="all" />
      <g pointerEvents="none">
        {Array.from({ length: rings }, (_, i) => (
          <circle
            key={i}
            className="wm-ring"
            r="12"
            fill="none"
            stroke={color[e.kind]}
            strokeWidth="1.6"
            vectorEffect="non-scaling-stroke"
            style={{ "--dur": `${secs}s`, "--delay": `${(index % 5) * 0.35 + i * (secs / 2)}s` } as CSSProperties}
          />
        ))}
        <g className="fx-pop" style={{ "--d": `${0.1 + index * 0.05}s` } as CSSProperties}>
          <Glyph kind={e.kind} />
        </g>
        {e.kind === "storm" && (
          <path
            className="wm-bolt"
            d="M9.4-12.4L5.4-6.2h2.8L6-.4l4.6-7H7.8l2-5Z"
            fill="#ffd43b"
            stroke="#a8740f"
            strokeWidth=".5"
            strokeLinejoin="round"
            style={{ "--delay": `${(index % 4) * 0.8}s` } as CSSProperties}
          />
        )}
        {on && (
          <circle r="15.5" fill="none" stroke="var(--text)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        )}
      </g>
    </g>
  );
});

/** ประเทศไทยบนแผนที่โลก: รูปจังหวัดจริง ระบายสีตามระดับความเสี่ยงด้วยชุดสีเดียวกับแผนที่จังหวัด */
const ThailandLayer = memo(function ThailandLayer({
  risks,
  palette,
  onProvince,
}: {
  risks: number[];
  palette: readonly string[];
  onProvince: (name: string) => void;
}) {
  return (
    <g transform="translate(97.343 -20.465) scale(0.015140 0.014532) translate(-23.2 -52.3)">
      {provinceInfo.map((p) => {
        const sev = risks[p.i] ?? 0;
        return (
          <path
            key={p.name}
            className={`wm-th sev-${sev}`}
            d={p.path}
            fill={palette[sev]}
            onClick={() => onProvince(p.name)}
          />
        );
      })}
    </g>
  );
});

type Feed =
  | { phase: "loading" }
  | { phase: "live"; result: LiveResult; refreshing: boolean }
  | { phase: "offline" };

/** ดึงข้อมูลจริงตอนเปิดแผนที่ (ใช้ซ้ำจากแคช 10 นาที) และมีปุ่มอัปเดตเอง */
function useFeed() {
  const [feed, setFeed] = useState<Feed>(() => {
    const c = cachedLive();
    return c ? { phase: "live", result: c, refreshing: false } : { phase: "loading" };
  });
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (round === 0 && cachedLive()) return;
    let stale = false;
    const ac = new AbortController();
    const timer = window.setTimeout(() => ac.abort(), 15000);
    setFeed((f) => (f.phase === "live" ? { ...f, refreshing: true } : { phase: "loading" }));
    loadLive(ac.signal)
      .then((result) => !stale && setFeed({ phase: "live", result, refreshing: false }))
      .catch(() => !stale && setFeed((f) => (f.phase === "live" ? { ...f, refreshing: false } : { phase: "offline" })))
      .finally(() => window.clearTimeout(timer));
    return () => {
      stale = true;
      ac.abort();
      window.clearTimeout(timer);
    };
  }, [round]);
  return { feed, refresh: () => setRound((r) => r + 1) };
}

const hhmm = (t: number) =>
  `${new Date(t).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" })} น.`;

const NO_EVENTS: HazardEvent[] = [];

export function WorldMap({
  world,
  selected,
  onSelect,
  onProvince,
  provinceRisk,
  thaiLabel,
  palette,
}: {
  world: boolean;
  selected: HazardEvent | null;
  onSelect: (e: HazardEvent) => void;
  onProvince: (name: string) => void;
  /** ระดับความเสี่ยง 0-3 ของแต่ละจังหวัด (ลำดับเดียวกับ provinceInfo) */
  provinceRisk: number[];
  /** ชื่อภัยที่ใช้ระบายสีประเทศไทย (ภัยที่เลือกอยู่ในแผนที่จังหวัด) */
  thaiLabel: string;
  /** สีระดับ 0-3 ชุดเดียวกับแผนที่จังหวัด */
  palette: readonly string[];
}) {
  const { feed, refresh } = useFeed();
  const events = feed.phase === "live" ? feed.result.events : feed.phase === "offline" ? simulatedEvents : NO_EVENTS;
  const box = (world ? VIEW.world : VIEW.asean).box.join(" ");
  const { px, sizes, list } = useMemo(() => layout(world, selected, events), [world, selected, events]);
  const status =
    feed.phase === "loading"
      ? "กำลังโหลดข้อมูลจริง…"
      : feed.phase === "offline"
        ? "ดึงข้อมูลจริงไม่ได้ · แสดงข้อมูลจำลอง"
        : `ข้อมูลจริง ${feed.result.ok.join(" + ")} · อัปเดต ${hhmm(feed.result.at)}${
            feed.result.failed.length ? ` · ดึง ${feed.result.failed.join(", ")} ไม่ได้` : ""
          }`;
  return (
    <div className="relative min-h-[154px] flex-1 overflow-hidden bg-[var(--map-land)]">
      {/* base map: drawn once, never animated, so it is never repainted */}
      <svg viewBox={box} className="block h-full w-full" aria-label={world ? "แผนที่โลก" : "แผนที่อาเซียน"}>
        {/* ชายฝั่งและเส้นพรมแดนจริง (Natural Earth) */}
        <path
          d={world ? WORLD_LAND : ASEAN_LAND}
          fill="var(--wm-land)"
          fillRule="evenodd"
          stroke="var(--wm-coast)"
          strokeWidth="0.8"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={world ? WORLD_BORDERS : ASEAN_BORDERS}
          fill="none"
          stroke="var(--wm-line)"
          strokeWidth="0.6"
          vectorEffect="non-scaling-stroke"
        />
        {/* ประเทศไทย: ใช้รูปจังหวัดจริง สีตามความเสี่ยง แตะแล้วเข้าแผนที่จังหวัด */}
        <ThailandLayer risks={provinceRisk} palette={palette} onProvince={onProvince} />
      </svg>
      {/* animated markers: their own layer on top (same viewBox), so only this small layer repaints */}
      <svg viewBox={box} className="wm-fx pointer-events-none absolute inset-0 h-full w-full">
        {list.map((e, i) => (
          <Marker
            key={e.id}
            e={e}
            size={sizes[eventLevel(e)]}
            px={px}
            rings={!world && eventLevel(e) === 3 ? 2 : 1}
            index={i}
            on={selected?.id === e.id}
            onSelect={onSelect}
          />
        ))}
      </svg>
      <button
        type="button"
        className="absolute right-2 top-2 rounded-lg bg-[var(--surface)] px-2.5 py-1.5 text-[11px] font-bold shadow-sm disabled:opacity-60"
        disabled={feed.phase === "loading" || (feed.phase === "live" && feed.refreshing)}
        onClick={refresh}
        aria-label="อัปเดตข้อมูลจริงอีกครั้ง"
      >
        ↻ อัปเดต
      </button>
      <div className="pointer-events-none absolute bottom-2 left-2 flex max-w-[calc(100%-1rem)] flex-wrap items-center gap-x-2.5 gap-y-0.5 rounded-lg bg-[var(--surface)] px-2.5 py-1.5 text-[11px]">
        {legend.map(([kind, label]) => (
          <span key={kind}>
            <b style={{ color: color[kind] }}>●</b> {label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1">
          ไทย ({thaiLabel}): ต่ำ
          <i
            className="inline-block h-[6px] w-10 rounded-full border border-[#aa5a421c]"
            style={{ background: `linear-gradient(90deg, ${palette.join(", ")})` }}
          />
          สูง
        </span>
        <span className="basis-full" role="status">
          {status}
        </span>
      </div>
    </div>
  );
}
