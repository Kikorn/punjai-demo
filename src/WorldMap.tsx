import { memo, useMemo, type CSSProperties } from "react";
import { CycloneIcon, QuakeIcon, RainIcon, SlopeIcon, provinceAt, provinceInfo } from "./DisasterFX";

/* ข้อมูลจำลองทั้งหมด แนวชายฝั่งเป็นเส้นอย่างย่อ (lon,lat) */
const land = [
  "98.5,10 98.2,8.6 98.3,7.8 99,7.9 99.7,6.9 100.3,5.4 101.4,2.8 103.5,1.3 104.3,1.4 103.4,4 103.1,5.3 102.2,6.2 100.4,7.5 100,8.5 99.2,9.3 99.2,10.5 100,12.5 100,13.4 100.9,13.5 100.9,12.7 101.8,12.7 102.9,11.6 103.6,10.5 104.8,10.4 104.8,8.6 106.8,10.4 109.2,11.7 109.3,13 108.9,15.3 106.7,17.5 105.8,19 106.7,20.7 110,21.4 114,22.3 117,23.5 120,26.5 122,30 119,35 122,37 118,39 121,41 126,37.5 126.5,34.5 129,35 129,37 128,40 135,43.5 141,53 135,55 143,59 155,59 157,51 163,60 180,65 180,69 140,72 105,77 68,73 44,68 21,70 5,62 6,58 11,59 13,55.5 19,60 22,65.5 21,61 28,60 21,55 8,54 -4.5,48.5 -2,43.5 -9,43 -9,37 -5.5,36 3,43 10,44 16,38 18,40 13,45.5 23,36.5 26,41 29,41 27,37 36,36.5 34,31 43,13 55,17 60,22.5 56,26 48,30 57,26 67,25 73,19 77.5,8 80,13 80,16 87,21.5 91,22.5 94,18 94.5,16 97.6,16.5 98.5,12",
  "-6,36 10,37 20,31 32,31 43,12 51,12 40,-3 41,-15 33,-26 27,-34 18,-34 12,-18 9,4 -8,4.5 -17,15 -17,21 -10,31",
  "-168,66 -156,71 -95,69 -82,69 -95,60 -82,55 -77,62 -65,60 -56,52 -70,43 -81,31 -80,25 -84,30 -97,28 -97,22 -91,19 -87,21 -88,16 -83,15 -83,9 -78,9 -86,11 -105,20 -115,30 -124,40 -124,48 -135,57 -150,61 -165,55 -166,61",
  "-78,9 -60,8 -50,0 -35,-6 -39,-17 -58,-35 -68,-55 -75,-50 -71,-18 -81,-5 -77,4",
  "-55,82 -20,82 -22,70 -43,60 -72,78",
  "114,-22 130,-12 136,-12 136,-15 141,-17 142,-11 153,-27 150,-37 140,-38 132,-32 115,-34",
  "95.3,5.6 98,4 103,0 106,-3 105.8,-5.8 102,-4 98.5,0",
  "105.2,-6.8 106,-6 114.5,-7.8 114.4,-8.7 108,-7.8",
  "109,1.5 113,3.5 117,7 119,5 117.5,4 119,1 116.5,-3.5 110,-3",
  "120,-5.5 119,-3 120,1 125,1.5 121,0 123,-1 122,-5",
  "131,-1 141,-3 150,-10 143,-9 138,-8 137,-5",
  "120,16 121,18.5 122,18 122,15 124,13 121,14",
  "122,7 124,9 126,9.5 126,6",
  "120,23 121.5,25 121,22",
  "130,33 137,37 140,41 142,39 140,35 131,31",
  "140,42 142,45.5 145.5,43",
  "80,9.8 82,7 80,6",
  "49,-12 50,-16 47,-25 44,-22 44,-16",
  "173,-35 178,-38 175,-41 167,-46 172,-40",
  "-5,50 1,51 -2,56 -5,58.5",
].map((s) => `M${s.split(" ").map((p) => p.split(",")).map(([x, y]) => `${x},${-y}`).join(" ")}Z`).join("");

// พิกัดจริง <-> พิกัดแผนที่จังหวัด (Mercator เทียบกับกรอบประเทศไทย)
const merc = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
const toProvinceMap = (lon: number, lat: number): [number, number] => [
  23.2 + ((lon - 97.343) / 8.293) * 547.8,
  52.3 + ((merc(20.465) - merc(lat)) / (merc(20.465) - merc(5.613))) * 1022,
];

export type HazardKind = "quake" | "storm" | "rain" | "landslide";
export type HazardEvent = {
  kind: HazardKind;
  place: string;
  lon: number;
  lat: number;
  /** quake: magnitude, storm: wind km/h, rain: mm per 24 h, landslide: 3-day rainfall mm */
  value: number;
  province: string | null;
};
const raw: [HazardKind, string, number, number, number][] = [
  ["quake", "เชียงราย", 99.85, 19.9, 4.1],
  ["quake", "ตอนกลางของเมียนมา", 96, 21.9, 5.8],
  ["quake", "นอกฝั่งสุมาตรา", 95.8, 3.3, 6.4],
  ["quake", "เกาะมินดาเนา", 126.5, 7, 6.1],
  ["quake", "นอกฝั่งญี่ปุ่น", 143, 38, 6.8],
  ["quake", "ตอนกลางของชิลี", -72, -33, 6.2],
  ["quake", "ตุรกี", 37, 37.5, 5.4],
  ["storm", "อุบลราชธานี", 104.9, 15.3, 55],
  ["storm", "ทะเลจีนใต้", 112, 16, 95],
  ["storm", "ทะเลฟิลิปปินส์", 130, 15, 185],
  ["storm", "อ่าวเบงกอล", 91, 15.5, 120],
  ["storm", "มหาสมุทรแอตแลนติก", -62, 22, 150],
  ["storm", "มหาสมุทรอินเดียใต้", 62, -17, 110],
  ["rain", "สุราษฎร์ธานี", 99.3, 9.1, 135],
  ["rain", "ภาคเหนือของเวียดนาม", 105.8, 21.2, 95],
  ["rain", "ตอนเหนือของออสเตรเลีย", 133, -14, 160],
  ["rain", "ตอนใต้ของบราซิล", -51.5, -28.5, 170],
  ["landslide", "เพชรบูรณ์", 101.1, 16.4, 240],
  ["landslide", "ชวาตะวันตก", 107.3, -6.9, 310],
  ["landslide", "ยูนนาน", 101.5, 25.5, 210],
  ["landslide", "ตอนใต้ของเปรู", -72, -14, 330],
];
const events: HazardEvent[] = raw.map(([kind, place, lon, lat, value]) => ({
  kind, place, lon, lat, value, province: provinceAt(...toProvinceMap(lon, lat)),
}));

/** [level 2 from, level 3 from] */
const thresholds: Record<HazardKind, [number, number]> = {
  quake: [5, 6],
  storm: [63, 118],
  rain: [90, 150],
  landslide: [200, 300],
};
const titles: Record<HazardKind, (v: number) => string> = {
  quake: (v) => `แผ่นดินไหว ขนาด ${v}`,
  storm: (v) => `พายุ ลม ${v} กม./ชม.`,
  rain: (v) => `ฝนตกหนัก ${v} มม./24 ชม.`,
  landslide: (v) => `ดินถล่ม ฝนสะสม ${v} มม.`,
};
export const eventTitle = (e: HazardEvent) => titles[e.kind](e.value);
export const eventLevel = (e: HazardEvent) => {
  const [a, b] = thresholds[e.kind];
  return e.value >= b ? 3 : e.value >= a ? 2 : 1;
};
/** Which tab of the province map (0 flood, 1 quake, 2 storm/rain, 3 landslide) shows this event. */
export const eventDisaster = (e: HazardEvent) =>
  e.kind === "quake" ? 1 : e.kind === "landslide" ? 3 : 2;

const color: Record<HazardKind, string> = {
  quake: "#d64541",
  storm: "#2870e0",
  rain: "#0f9aa8",
  landslide: "#a0693a",
};
// ring pulse period per kind (quake is snappy, storm is slow and wide)
const ringSecs: Record<HazardKind, number> = { quake: 1.9, storm: 3, rain: 2.6, landslide: 2.2 };
const legend: [HazardKind, string][] = [
  ["quake", "แผ่นดินไหว"],
  ["storm", "พายุ"],
  ["rain", "ฝนตก"],
  ["landslide", "ดินถล่ม"],
];

const VIEW = {
  world: { box: [-180, -80, 360, 140], margin: 0, sizes: [0, 14, 17, 21] },
  asean: { box: [88, -30, 56, 42], margin: 8, sizes: [0, 20, 25, 30] },
} as const;

/** Badge size (screen px) per severity level, and which events to draw for this view. */
function layout(world: boolean, selected: HazardEvent | null) {
  const v = world ? VIEW.world : VIEW.asean;
  const [x0, y0, w, h] = v.box;
  const px = w / 360;
  const inView = events.filter(
    (e) =>
      e.lon > x0 - v.margin && e.lon < x0 + w + v.margin &&
      -e.lat > y0 - v.margin && -e.lat < y0 + h + v.margin,
  );
  let shown = inView;
  if (world) {
    // World view is tiny: show only the stronger events, most severe first, and skip any that
    // would sit on top of one already shown (fewer animated nodes, and every icon stays readable).
    const rank = (e: HazardEvent) => eventLevel(e) + e.value / thresholds[e.kind][1] / 10;
    shown = [];
    for (const e of inView.filter((e) => eventLevel(e) >= 2).sort((a, b) => rank(b) - rank(a))) {
      const si = v.sizes[eventLevel(e)];
      const clear = shown.every((o) => {
        const d = Math.hypot(e.lon - o.lon, e.lat - o.lat) / px;
        return d >= ((si + v.sizes[eventLevel(o)]) / 2) * 0.9;
      });
      if (clear) shown.push(e);
    }
  }
  if (selected && inView.includes(selected) && !shown.includes(selected)) shown = [...shown, selected];
  // strongest drawn last (on top); the selected one is always on top
  const ordered = [...shown].sort((a, b) => eventLevel(a) - eventLevel(b));
  if (selected && ordered.includes(selected)) ordered.push(...ordered.splice(ordered.indexOf(selected), 1));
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

export function WorldMap({
  world,
  selected,
  onSelect,
  onProvince,
}: {
  world: boolean;
  selected: HazardEvent | null;
  onSelect: (e: HazardEvent) => void;
  onProvince: (name: string) => void;
}) {
  const box = (world ? VIEW.world : VIEW.asean).box.join(" ");
  const { px, sizes, list } = useMemo(() => layout(world, selected), [world, selected]);
  return (
    <div className="relative min-h-[154px] flex-1 overflow-hidden bg-[var(--soft)]">
      {/* base map: drawn once, never animated, so it is never repainted */}
      <svg viewBox={box} className="block h-full w-full" aria-label={world ? "แผนที่โลก" : "แผนที่อาเซียน"}>
        <path d={land} fill="var(--surface)" stroke="var(--muted)" strokeWidth="0.6" vectorEffect="non-scaling-stroke" />
        {/* ประเทศไทย: ใช้รูปจังหวัดจริง แตะแล้วเข้าแผนที่จังหวัด */}
        <g transform="translate(97.343 -20.465) scale(0.015140 0.014532) translate(-23.2 -52.3)">
          {provinceInfo.map((p) => (
            <path key={p.name} d={p.path} fill="#facc15" className="cursor-pointer" onClick={() => onProvince(p.name)} />
          ))}
        </g>
      </svg>
      {/* animated markers: their own layer on top (same viewBox), so only this small layer repaints */}
      <svg viewBox={box} className="wm-fx pointer-events-none absolute inset-0 h-full w-full">
        {list.map((e, i) => (
          <Marker
            key={e.place + e.kind}
            e={e}
            size={sizes[eventLevel(e)]}
            px={px}
            rings={!world && eventLevel(e) === 3 ? 2 : 1}
            index={i}
            on={selected === e}
            onSelect={onSelect}
          />
        ))}
      </svg>
      <div className="pointer-events-none absolute bottom-2 left-2 flex max-w-[calc(100%-1rem)] flex-wrap gap-x-2.5 gap-y-0.5 rounded-lg bg-[var(--surface)] px-2.5 py-1.5 text-[11px]">
        {legend.map(([kind, label]) => (
          <span key={kind}>
            <b style={{ color: color[kind] }}>●</b> {label}
          </span>
        ))}
        <span>ข้อมูลจำลอง</span>
      </div>
    </div>
  );
}
