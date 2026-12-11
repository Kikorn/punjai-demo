import { memo, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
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

/* ---- มุมมองแผนที่: เลื่อน (ลาก) และซูม (บีบนิ้ว / ล้อเมาส์ / ปุ่ม +/−) ได้ ----
   view = จุดกึ่งกลาง (cx, cy) + s = จำนวนหน่วยแผนที่ต่อ 1 พิกเซลหน้าจอ (ยิ่งน้อยยิ่งซูมเข้า) */
type View = { cx: number; cy: number; s: number };
type Box = readonly [number, number, number, number]; // x, y(= -lat), กว้าง, สูง
type Size = { w: number; h: number };

const WORLD_BOX: Box = [-180, -80, 360, 140];
/** กรอบของแต่ละทวีป (lon, -lat) แตะชิปเพื่อซูมไปยังกรอบนั้น */
const frames: { id: string; label: string; box: Box }[] = [
  { id: "world", label: "ทั้งโลก", box: WORLD_BOX },
  { id: "asia", label: "เอเชีย", box: [34, -60, 116, 72] },
  { id: "europe", label: "ยุโรป", box: [-12, -72, 54, 36] },
  { id: "africa", label: "แอฟริกา", box: [-20, -37, 72, 73] },
  { id: "namerica", label: "อเมริกาเหนือ", box: [-170, -75, 120, 68] },
  { id: "samerica", label: "อเมริกาใต้", box: [-83, -13, 50, 69] },
  { id: "oceania", label: "โอเชียเนีย", box: [110, 0, 70, 48] },
];
const WIDE_UNITS = 150; // กว้างกว่านี้ (หน่วยแผนที่) = มุมมองไกล: แสดงเฉพาะเหตุการณ์ที่รุนแรง

const fitBox = (b: Box, z: Size, pad: number): View => ({
  cx: b[0] + b[2] / 2,
  cy: b[1] + b[3] / 2,
  s: Math.max(b[2] / z.w, b[3] / z.h) * (1 + pad),
});
const clampS = (s: number, z: Size) => {
  const max = Math.max(WORLD_BOX[2] / z.w, WORLD_BOX[3] / z.h); // ซูมออกสุด = เห็นทั้งโลก
  return Math.min(max, Math.max(max / 30, s)); // ซูมเข้าสุด 30 เท่า
};
function clampView(v: View, z: Size): View {
  const s = clampS(v.s, z);
  const vw = z.w * s;
  const vh = z.h * s;
  const [x0, y0, bw, bh] = WORLD_BOX;
  const cx = vw >= bw ? x0 + bw / 2 : Math.min(x0 + bw - vw / 2, Math.max(x0 + vw / 2, v.cx));
  const cy = vh >= bh ? y0 + bh / 2 : Math.min(y0 + bh - vh / 2, Math.max(y0 + vh / 2, v.cy));
  return { cx, cy, s };
}
/** ซูมด้วยอัตรา factor โดยให้จุดบนหน้าจอ (sx, sy) อยู่ที่เดิม */
function zoomAt(base: View, factor: number, sx: number, sy: number, z: Size): View {
  const s = clampS(base.s / factor, z);
  const wx = base.cx + (sx - z.w / 2) * base.s;
  const wy = base.cy + (sy - z.h / 2) * base.s;
  return clampView({ cx: wx - (sx - z.w / 2) * s, cy: wy - (sy - z.h / 2) * s, s }, z);
}

/** Badge size (screen px) per severity level, and which events to draw for the current view. */
function layout(view: View, z: Size, selected: HazardEvent | null) {
  const s = view.s;
  const vw = z.w * s;
  const vh = z.h * s;
  const wide = vw > WIDE_UNITS;
  const sizes = wide ? [0, 14, 17, 21] : [0, 18, 22, 27];
  const m = 14 * s;
  const inView = events.filter(
    (e) => Math.abs(e.lon - view.cx) < vw / 2 + m && Math.abs(-e.lat - view.cy) < vh / 2 + m,
  );
  // Show the most severe first and skip any that would sit on top of one already shown
  // (fewer animated nodes, every icon stays readable). Zooming in separates them again.
  // The far-out view also keeps only the stronger events.
  const rank = (e: HazardEvent) => eventLevel(e) + e.value / thresholds[e.kind][1] / 10;
  const shown: HazardEvent[] = [];
  for (const e of inView.filter((e) => !wide || eventLevel(e) >= 2).sort((a, b) => rank(b) - rank(a))) {
    const si = sizes[eventLevel(e)];
    const clear = shown.every((o) => {
      const d = Math.hypot(e.lon - o.lon, e.lat - o.lat) / s;
      return d >= ((si + sizes[eventLevel(o)]) / 2) * 0.9;
    });
    if (clear) shown.push(e);
  }
  if (selected && inView.includes(selected) && !shown.includes(selected)) shown.push(selected);
  // strongest drawn last (on top); the selected one is always on top
  const ordered = [...shown].sort((a, b) => eventLevel(a) - eventLevel(b));
  if (selected && ordered.includes(selected)) ordered.push(...ordered.splice(ordered.indexOf(selected), 1));
  return { sizes, wide, list: ordered };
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

/* base map: drawn once, never animated, memoised so panning/zooming never re-renders its paths */
const Base = memo(function Base({ onProvince }: { onProvince: (name: string) => void }) {
  return (
    <>
      <path d={land} fill="var(--surface)" stroke="var(--muted)" strokeWidth="0.6" vectorEffect="non-scaling-stroke" />
      {/* ประเทศไทย: ใช้รูปจังหวัดจริง แตะแล้วเข้าแผนที่จังหวัด */}
      <g transform="translate(97.343 -20.465) scale(0.015140 0.014532) translate(-23.2 -52.3)">
        {provinceInfo.map((p) => (
          <path key={p.name} d={p.path} fill="#facc15" className="cursor-pointer" onClick={() => onProvince(p.name)} />
        ))}
      </g>
    </>
  );
});

const ctrl =
  "grid h-8 w-8 place-items-center rounded-full bg-[var(--surface)] text-[18px] font-bold leading-none shadow-sm active:scale-95";

export function WorldMap({
  world,
  selected,
  onSelect,
  onProvince,
}: {
  /** true = ทั่วโลก (มีกรอบแต่ละทวีป), false = เอเชีย */
  world: boolean;
  selected: HazardEvent | null;
  onSelect: (e: HazardEvent) => void;
  onProvince: (name: string) => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size>({ w: 0, h: 0 });
  const sizeRef = useRef(size);
  const [view, setView] = useState<View>({ cx: 0, cy: -10, s: 1 });
  const viewRef = useRef(view);
  const [active, setActive] = useState<string | null>(null);
  const raf = useRef(0); // tween
  const pending = useRef(0); // gesture -> at most one React update per frame
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<
    | { type: "pan"; x: number; y: number; view: View }
    | { type: "pinch"; dist: number; mx: number; my: number; view: View }
    | null
  >(null);
  const dragged = useRef(false);

  const apply = (v: View) => {
    viewRef.current = v;
    setView(v);
  };
  const applySoon = (v: View) => {
    viewRef.current = v;
    if (pending.current) return;
    pending.current = requestAnimationFrame(() => {
      pending.current = 0;
      setView(viewRef.current);
    });
  };
  const stopTween = () => cancelAnimationFrame(raf.current);
  const animateTo = (target: View) => {
    stopTween();
    const from = viewRef.current;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return apply(target);
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 380);
      const e = 1 - (1 - k) ** 3;
      apply({
        cx: from.cx + (target.cx - from.cx) * e,
        cy: from.cy + (target.cy - from.cy) * e,
        s: from.s * (target.s / from.s) ** e,
      });
      if (k < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  };
  const goFrame = (id: string) => {
    const f = frames.find((x) => x.id === id) ?? frames[0];
    setActive(f.id);
    animateTo(clampView(fitBox(f.box, sizeRef.current, f.id === "world" ? 0 : 0.04), sizeRef.current));
  };
  const zoomBy = (factor: number) => {
    const z = sizeRef.current;
    setActive(null);
    animateTo(zoomAt(viewRef.current, factor, z.w / 2, z.h / 2, z));
  };

  // measure the map box
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      sizeRef.current = { w: r.width, h: r.height };
      setSize(sizeRef.current);
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      stopTween();
      cancelAnimationFrame(pending.current);
    };
  }, []);

  // switching scope (Asia <-> world) refits the map; later resizes keep the user's view
  const ready = size.w > 0;
  useEffect(() => {
    if (!ready) return;
    stopTween();
    const f = world ? frames[0] : frames[1];
    setActive(f.id);
    apply(clampView(fitBox(f.box, sizeRef.current, world ? 0 : 0.04), sizeRef.current));
  }, [world, ready]);

  // mouse wheel / trackpad pinch (needs a non-passive listener to stop the page from scrolling)
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      stopTween();
      const r = el.getBoundingClientRect();
      const dy = ev.deltaY * (ev.deltaMode === 1 ? 16 : 1);
      const factor = Math.exp(-dy * (ev.ctrlKey ? 0.01 : 0.0018));
      setActive(null);
      applySoon(zoomAt(viewRef.current, factor, ev.clientX - r.left, ev.clientY - r.top, sizeRef.current));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const rel = (ev: React.PointerEvent) => {
    const r = ev.currentTarget.getBoundingClientRect();
    return { x: ev.clientX - r.left, y: ev.clientY - r.top };
  };
  const startPinch = () => {
    const [a, b] = [...pointers.current.values()];
    gesture.current = {
      type: "pinch",
      dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
      mx: (a.x + b.x) / 2,
      my: (a.y + b.y) / 2,
      view: viewRef.current,
    };
    dragged.current = true; // a pinch is never a tap
  };
  const onPointerDown = (ev: React.PointerEvent) => {
    if (ev.pointerType === "mouse" && ev.button !== 0) return;
    stopTween();
    pointers.current.set(ev.pointerId, rel(ev));
    if (pointers.current.size === 1) {
      dragged.current = false;
      gesture.current = { type: "pan", ...rel(ev), view: viewRef.current };
    } else if (pointers.current.size === 2) startPinch();
  };
  const onPointerMove = (ev: React.PointerEvent) => {
    if (!pointers.current.has(ev.pointerId)) return;
    const p = rel(ev);
    pointers.current.set(ev.pointerId, p);
    const g = gesture.current;
    const z = sizeRef.current;
    if (!g) return;
    if (g.type === "pan") {
      const dx = p.x - g.x;
      const dy = p.y - g.y;
      if (!dragged.current) {
        if (Math.hypot(dx, dy) < 6) return;
        dragged.current = true;
        setActive(null);
        try {
          ev.currentTarget.setPointerCapture(ev.pointerId); // keep dragging outside the box (mouse)
        } catch {
          /* ignore */
        }
      }
      applySoon(clampView({ cx: g.view.cx - dx * g.view.s, cy: g.view.cy - dy * g.view.s, s: g.view.s }, z));
    } else if (pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const s = clampS((g.view.s * g.dist) / dist, z);
      const wx = g.view.cx + (g.mx - z.w / 2) * g.view.s;
      const wy = g.view.cy + (g.my - z.h / 2) * g.view.s;
      setActive(null);
      applySoon(clampView({ cx: wx - (mx - z.w / 2) * s, cy: wy - (my - z.h / 2) * s, s }, z));
    }
  };
  const onPointerEnd = (ev: React.PointerEvent) => {
    if (!pointers.current.delete(ev.pointerId)) return;
    if (pointers.current.size === 1) {
      const [p] = [...pointers.current.values()];
      gesture.current = { type: "pan", x: p.x, y: p.y, view: viewRef.current };
    } else if (pointers.current.size === 0) gesture.current = null;
  };

  const z = size;
  const vw = z.w * view.s;
  const vh = z.h * view.s;
  const vb = `${view.cx - vw / 2} ${view.cy - vh / 2} ${vw} ${vh}`;
  const { sizes, wide, list } = useMemo(() => layout(view, z, selected), [view, z, selected]);

  return (
    <div className="relative min-h-[154px] flex-1 overflow-hidden bg-[var(--soft)]">
      <div
        ref={boxRef}
        className="absolute inset-0 cursor-grab touch-none select-none active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClickCapture={(ev) => {
          // a drag / pinch is not a tap: don't open a province or an event
          if (!dragged.current) return;
          ev.stopPropagation();
          ev.preventDefault();
          dragged.current = false;
        }}
      >
        {ready && (
          <>
            <svg viewBox={vb} className="block h-full w-full" aria-label={world ? "แผนที่โลก" : "แผนที่เอเชีย"}>
              <Base onProvince={onProvince} />
              {/* กรอบแต่ละทวีป (แสดงเมื่อมองไกล) */}
              {world &&
                wide &&
                frames.slice(1).map((f) => (
                  <g key={f.id} pointerEvents="none">
                    <rect
                      x={f.box[0]}
                      y={f.box[1]}
                      width={f.box[2]}
                      height={f.box[3]}
                      rx={4 * view.s}
                      fill="none"
                      stroke="var(--muted)"
                      strokeWidth="1"
                      strokeDasharray="5 4"
                      vectorEffect="non-scaling-stroke"
                      opacity=".6"
                    />
                    <text x={f.box[0] + 4 * view.s} y={f.box[1] + 12 * view.s} fontSize={10 * view.s} fontWeight="700" fill="var(--muted)">
                      {f.label}
                    </text>
                  </g>
                ))}
            </svg>
            {/* animated markers: their own layer on top (same viewBox), so only this small layer repaints */}
            <svg viewBox={vb} className="wm-fx pointer-events-none absolute inset-0 h-full w-full">
              {list.map((e, i) => (
                <Marker
                  key={e.place + e.kind}
                  e={e}
                  size={sizes[eventLevel(e)]}
                  px={view.s}
                  rings={!wide && eventLevel(e) === 3 ? 2 : 1}
                  index={i}
                  on={selected === e}
                  onSelect={onSelect}
                />
              ))}
            </svg>
          </>
        )}
      </div>

      {/* กรอบทวีป: แตะเพื่อซูมไปที่ทวีปนั้น */}
      {world && (
        <div
          role="group"
          aria-label="เลือกทวีป"
          className="absolute inset-x-2 top-2 flex gap-1.5 overflow-x-auto [scrollbar-width:none]"
          style={{ touchAction: "pan-x" }}
        >
          {frames.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={active === f.id}
              className={`flex-none rounded-full px-2.5 py-1 text-[11px] font-bold shadow-sm ${
                active === f.id ? "bg-[var(--text)] text-[var(--surface)]" : "bg-[var(--surface)]"
              }`}
              onClick={() => goFrame(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {/* ปุ่มซูม */}
      <div className={`absolute right-2 bottom-2 flex flex-col gap-1.5`}>
        <button type="button" aria-label="ซูมเข้า" className={ctrl} onClick={() => zoomBy(1.7)}>
          +
        </button>
        <button type="button" aria-label="ซูมออก" className={ctrl} onClick={() => zoomBy(1 / 1.7)}>
          −
        </button>
        <button type="button" aria-label="กลับมุมมองเริ่มต้น" className={ctrl} onClick={() => goFrame(world ? "world" : "asia")}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
          </svg>
        </button>
      </div>

      <div className="pointer-events-none absolute bottom-2 left-2 flex max-w-[calc(100%-3.5rem)] flex-wrap gap-x-2.5 gap-y-0.5 rounded-lg bg-[var(--surface)] px-2.5 py-1.5 text-[11px]">
        {legend.map(([kind, label]) => (
          <span key={kind}>
            <b style={{ color: color[kind] }}>●</b> {label}
          </span>
        ))}
        <span>ข้อมูลจำลอง · ลากเลื่อน / บีบนิ้วเพื่อซูม</span>
      </div>
    </div>
  );
}
