import { Component, lazy, Suspense, type ReactNode } from "react";
import { provinceAtLatLon } from "./thailandGeo";

/* ข้อมูลเหตุการณ์ในไฟล์นี้ (events) เป็นชุดจำลองสำหรับโหมด "จำลอง" ส่วนโหมด "ข้อมูลจริง" ดึงจาก API ใน worldLive.ts
   ไฟล์นี้อยู่ใน bundle หลัก (เบา) ส่วนลูกโลก 3 มิติ (three.js + ข้อมูลเส้นขอบโลก) แยกเป็น chunk
   ที่โหลดเมื่อเปิดแท็บ "ทั่วโลก" เท่านั้น (ดู WorldGlobe.tsx) */

/* ---------- 7 ทวีป ---------- */

export type ContinentId =
  | "asia"
  | "africa"
  | "north-america"
  | "south-america"
  | "europe"
  | "oceania"
  | "antarctica";

export type Continent = {
  id: ContinentId;
  /** ชื่อเต็ม ใช้ในแผ่นรายละเอียดและ aria-label */
  name: string;
  /** ชื่อสั้น ใช้บนปุ่ม chip */
  short: string;
  /** จุดกึ่งกลางที่ลูกโลกหมุนไปหาเมื่อเลือกทวีป (องศา) */
  lon: number;
  lat: number;
  /** ระยะกล้องเมื่อเลือกทวีป เทียบกับระยะที่เห็นทั้งลูก (เล็กกว่า = ซูมเข้ามากกว่า) */
  zoom: number;
};

const continentList: Continent[] = [
  { id: "asia", name: "เอเชีย", short: "เอเชีย", lon: 92, lat: 32, zoom: 0.62 },
  { id: "africa", name: "แอฟริกา", short: "แอฟริกา", lon: 20, lat: 3, zoom: 0.62 },
  { id: "north-america", name: "อเมริกาเหนือ", short: "อเมริกาเหนือ", lon: -100, lat: 45, zoom: 0.62 },
  { id: "south-america", name: "อเมริกาใต้", short: "อเมริกาใต้", lon: -60, lat: -15, zoom: 0.66 },
  { id: "europe", name: "ยุโรป", short: "ยุโรป", lon: 15, lat: 52, zoom: 0.6 },
  { id: "oceania", name: "ออสเตรเลีย (โอเชียเนีย)", short: "ออสเตรเลีย", lon: 140, lat: -25, zoom: 0.66 },
  { id: "antarctica", name: "แอนตาร์กติกา", short: "แอนตาร์กติกา", lon: 0, lat: -74, zoom: 0.62 },
];
export const continents: readonly Continent[] = continentList;
export const continentById = Object.fromEntries(continentList.map((c) => [c.id, c])) as Record<ContinentId, Continent>;

/* ---------- เหตุการณ์จำลอง ---------- */

// พิกัดจริง <-> พิกัดแผนที่จังหวัด (Mercator เทียบกับกรอบประเทศไทย)
const merc = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
export const toProvinceMap = (lon: number, lat: number): [number, number] => [
  23.2 + ((lon - 97.343) / 8.293) * 547.8,
  52.3 + ((merc(20.465) - merc(lat)) / (merc(20.465) - merc(5.613))) * 1022,
];

export type HazardKind = "quake" | "storm" | "rain" | "landslide" | "flood";
export type HazardEvent = {
  kind: HazardKind;
  place: string;
  lon: number;
  lat: number;
  /** quake: magnitude, storm: wind km/h, rain: mm per 24 h, landslide: 3-day rainfall mm, flood: water depth cm */
  value: number;
  province: string | null;
  /** ทวีปที่เหตุการณ์นี้สังกัด (เหตุการณ์กลางทะเลนับเข้าทวีปที่ใกล้ที่สุด) */
  continent: ContinentId;
  /* ฟิลด์ด้านล่างมีเฉพาะเหตุการณ์จริงจาก API (ดู worldLive.ts) */
  /** รหัสไม่ซ้ำ ใช้เป็น key ของจุดบนลูกโลก */
  id?: string;
  /** ระดับ 1-3 ที่กำหนดเอง ใช้เมื่อแหล่งข้อมูลไม่มีค่าตัวเลขตามเกณฑ์ของชนิดภัย */
  level?: 1 | 2 | 3;
  /** ข้อความหัวข้อที่กำหนดเอง แทนข้อความจากสูตรตามชนิดภัย */
  title?: string;
  /** ชื่อแหล่งข้อมูล เช่น USGS (ไม่มี = ข้อมูลจำลอง) */
  source?: string;
  /** ลิงก์ไปหน้าเหตุการณ์ต้นทาง */
  url?: string;
  /** เวลาเกิดเหตุ/เวลาที่อ่านค่า (ms) */
  time?: number;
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
/* อุทกภัย (จำลอง): [สถานที่, ลองจิจูด, ละติจูด, ระดับน้ำ ซม., ทวีป] */
const floods: [string, number, number, number, ContinentId][] = [
  ["กรุงเทพมหานคร", 100.5, 13.75, 70, "asia"],
  ["พระนครศรีอยุธยา", 100.57, 14.35, 130, "asia"],
  ["หาดใหญ่", 100.47, 7.0, 150, "asia"],
  ["บังกลาเทศ", 89.9, 24.2, 180, "asia"],
  ["ปากีสถานตอนใต้", 68.4, 26, 140, "asia"],
  ["อินเดียตอนเหนือ", 82, 26, 110, "asia"],
  ["จีนตอนกลาง", 113, 30, 135, "asia"],
  ["กัมพูชา", 104.9, 11.6, 90, "asia"],
  ["ฟิลิปปินส์ (ลูซอน)", 121, 15.5, 125, "asia"],
  ["ญี่ปุ่นตอนใต้", 130.7, 33, 80, "asia"],
  ["เยอรมนีตะวันตก", 7, 50.5, 120, "europe"],
  ["อิตาลีตอนเหนือ", 11.5, 44.5, 85, "europe"],
  ["สเปนตะวันออก", -0.4, 39.4, 160, "europe"],
  ["โปแลนด์", 17, 51, 95, "europe"],
  ["สหราชอาณาจักร", -1.5, 53.5, 65, "europe"],
  ["ไนจีเรีย", 6.7, 7.8, 130, "africa"],
  ["ซูดานใต้", 31, 8, 125, "africa"],
  ["เคนยา", 39.5, -1.5, 90, "africa"],
  ["โมซัมบิก", 35, -18, 170, "africa"],
  ["ลิเบียตะวันออก", 22.6, 32.7, 75, "africa"],
  ["ลุ่มน้ำมิสซิสซิปปี", -90.5, 33, 110, "north-america"],
  ["เท็กซัส", -97.5, 30, 130, "north-america"],
  ["แคนาดาตะวันตก", -122, 49.2, 70, "north-america"],
  ["เม็กซิโกตอนใต้", -93, 18, 100, "north-america"],
  ["ลุ่มน้ำแอมะซอน", -60, -3.1, 140, "south-america"],
  ["โคลอมเบีย", -74.8, 9, 85, "south-america"],
  ["อาร์เจนตินา", -59, -34, 75, "south-america"],
  ["ควีนส์แลนด์", 146, -20, 120, "oceania"],
  ["นิวเซาท์เวลส์", 151, -31, 100, "oceania"],
  ["นิวซีแลนด์", 176, -38.5, 65, "oceania"],
];
/* ทวีปของแต่ละเหตุการณ์ (ระบุเองเพราะหลายจุดอยู่กลางทะเล จึงใช้ point-in-polygon ไม่ได้)
   ตุรกีจัดเป็นเอเชีย, มหาสมุทรอินเดียใต้ (ใกล้มอริเชียส/เรอูนียง) จัดเป็นแอฟริกา,
   มหาสมุทรแอตแลนติก (ใกล้หมู่เกาะแคริบเบียน) จัดเป็นอเมริกาเหนือ */
const placeContinent: Record<string, ContinentId> = {
  เชียงราย: "asia",
  ตอนกลางของเมียนมา: "asia",
  นอกฝั่งสุมาตรา: "asia",
  เกาะมินดาเนา: "asia",
  นอกฝั่งญี่ปุ่น: "asia",
  ตอนกลางของชิลี: "south-america",
  ตุรกี: "asia",
  อุบลราชธานี: "asia",
  ทะเลจีนใต้: "asia",
  ทะเลฟิลิปปินส์: "asia",
  อ่าวเบงกอล: "asia",
  มหาสมุทรแอตแลนติก: "north-america",
  มหาสมุทรอินเดียใต้: "africa",
  สุราษฎร์ธานี: "asia",
  ภาคเหนือของเวียดนาม: "asia",
  ตอนเหนือของออสเตรเลีย: "oceania",
  ตอนใต้ของบราซิล: "south-america",
  เพชรบูรณ์: "asia",
  ชวาตะวันตก: "asia",
  ยูนนาน: "asia",
  ตอนใต้ของเปรู: "south-america",
};
export const events: HazardEvent[] = [
  ...raw.map(([kind, place, lon, lat, value]) => ({ kind, place, lon, lat, value, continent: placeContinent[place] })),
  ...floods.map(([place, lon, lat, value, continent]) => ({ kind: "flood" as const, place, lon, lat, value, continent })),
].map((e) => ({ ...e, province: provinceAtLatLon(e.lat, e.lon) }));

/** [level 2 from, level 3 from] */
const thresholds: Record<HazardKind, [number, number]> = {
  quake: [5, 6],
  storm: [63, 118],
  rain: [90, 150],
  landslide: [200, 300],
  flood: [60, 120],
};
const titles: Record<HazardKind, (v: number) => string> = {
  quake: (v) => `แผ่นดินไหว ขนาด ${v}`,
  storm: (v) => `พายุ ลม ${v} กม./ชม.`,
  rain: (v) => `ฝนตกหนัก ${v} มม./24 ชม.`,
  landslide: (v) => `ดินถล่ม ฝนสะสม ${v} มม.`,
  flood: (v) => `อุทกภัย ระดับน้ำ ${v} ซม.`,
};
export const eventTitle = (e: HazardEvent) => e.title ?? titles[e.kind](e.value);
export const eventLevel = (e: HazardEvent) => {
  if (e.level) return e.level;
  const [a, b] = thresholds[e.kind];
  return e.value >= b ? 3 : e.value >= a ? 2 : 1;
};
/** Which tab of the province map (0 flood, 1 quake, 2 storm/rain, 3 landslide) shows this event. */
export const eventDisaster = (e: HazardEvent) =>
  e.kind === "flood" ? 0 : e.kind === "quake" ? 1 : e.kind === "landslide" ? 3 : 2;
/** ลำดับความสำคัญ (ระดับก่อน แล้วค่อยดูความแรงเทียบเกณฑ์) ใช้เลือกว่าจะโชว์จุดไหนก่อนเมื่อซูมออก */
export const eventRank = (e: HazardEvent) => eventLevel(e) + e.value / thresholds[e.kind][1] / 10 + (e.kind === "flood" ? 0.6 : 0); // ให้อุทกภัยโชว์ก่อนเมื่อจุดซ้อนกัน

export const color: Record<HazardKind, string> = {
  quake: "#d64541",
  storm: "#2870e0",
  rain: "#0f9aa8",
  landslide: "#a0693a",
  flood: "#0a3fa8",
};
// ring pulse period per kind (quake is snappy, storm is slow and wide)
export const ringSecs: Record<HazardKind, number> = { quake: 1.9, storm: 3, rain: 2.6, landslide: 2.2, flood: 2.4 };
const legend: [HazardKind, string][] = [
  ["flood", "อุทกภัย"],
  ["quake", "แผ่นดินไหว"],
  ["storm", "พายุ"],
  ["rain", "ฝนตก"],
  ["landslide", "ดินถล่ม"],
];

/* ---------- คอมโพเนนต์ ---------- */

// three.js และข้อมูลเส้นขอบโลกอยู่ใน chunk นี้ โหลดเมื่อเปิดแท็บ "ทั่วโลก" เท่านั้น
const WorldGlobe = lazy(() => import("./WorldGlobe"));

function Notice({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="grid h-full w-full place-items-center px-6 text-center text-[12px] font-semibold text-[var(--muted)]">
      {children}
    </div>
  );
}

/** โหลด chunk ลูกโลกไม่สำเร็จ (เช่นออฟไลน์) ก็ยังใช้ปุ่มเลือกทวีปได้ */
class GlobeBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <Notice>โหลดลูกโลก 3 มิติไม่สำเร็จ ลองรีเฟรชหน้านี้ หรือเลือกทวีปจากปุ่มด้านบน</Notice> : this.props.children;
  }
}

export function WorldMap({
  events,
  live,
  notice,
  selected,
  continent,
  focusTick,
  dark,
  onSelect,
  onProvince,
  onContinent,
}: {
  /** เหตุการณ์ที่จะแสดงบนลูกโลก (จริงจาก API หรือชุดจำลอง) */
  events: HazardEvent[];
  /** true = ข้อมูลจริง (ป้ายมุมล่างจะไม่เขียนว่าจำลอง) */
  live: boolean;
  /** ข้อความสถานะบนลูกโลก เช่น กำลังโหลด / โหลดไม่สำเร็จ */
  notice?: string | null;
  selected: HazardEvent | null;
  continent: ContinentId | null;
  /** เปลี่ยนค่าทุกครั้งที่กดเลือกทวีป (แม้เป็นทวีปเดิม) เพื่อสั่งให้ลูกโลกหมุนกลับมาหาทวีปที่เลือก */
  focusTick: number;
  dark: boolean;
  onSelect: (e: HazardEvent) => void;
  onProvince: (name: string) => void;
  onContinent: (id: ContinentId | null) => void;
}) {
  return (
    <div className="relative flex min-h-[154px] flex-1 flex-col overflow-hidden bg-[var(--soft)]">
      {/* ปุ่มเลือกทวีป: ใช้แทนการกดบนลูกโลกได้ (คีย์บอร์ด / จอเล็ก / แอนตาร์กติกากดยาก) */}
      <div role="group" aria-label="เลือกทวีป" className="flex flex-none gap-1.5 overflow-x-auto px-3 py-2 [scrollbar-width:none]">
        {continents.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={continent === c.id}
            aria-label={c.name}
            className={`min-h-[30px] flex-none rounded-full border px-3 text-[11.5px] font-bold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--text)] ${
              continent === c.id
                ? "border-[#b45309] bg-[#fde047] text-[#3b2a00]"
                : "border-[var(--line)] bg-[var(--surface)] text-[var(--muted)]"
            }`}
            onClick={() => onContinent(c.id)}
          >
            {c.short}
          </button>
        ))}
      </div>
      <div className="relative min-h-0 flex-1">
        <GlobeBoundary>
          <Suspense fallback={<Notice>กำลังโหลดลูกโลก…</Notice>}>
            <WorldGlobe
              events={events}
              selected={selected}
              continent={continent}
              focusTick={focusTick}
              dark={dark}
              onSelect={onSelect}
              onProvince={onProvince}
              onContinent={onContinent}
            />
          </Suspense>
        </GlobeBoundary>
        {notice && (
          <div
            role="status"
            className="pointer-events-none absolute top-2 left-1/2 z-20 max-w-[calc(100%-1.5rem)] -translate-x-1/2 rounded-full border border-[var(--line)] bg-[var(--surface)]/95 px-3 py-1 text-center text-[11px] font-bold shadow-sm"
          >
            {notice}
          </div>
        )}
        <div className="pointer-events-none absolute bottom-2 left-2 z-20 flex max-w-[calc(100%-5rem)] flex-col gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)]/95 px-2.5 py-1.5 text-[10.5px] shadow-sm">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
            {legend.map(([kind, label]) => (
              <span key={kind}>
                <b style={{ color: color[kind] }}>●</b> {label}
              </span>
            ))}
          </div>
          <div className="flex items-center gap-1.5 border-t border-[var(--line)] pt-1 font-bold">
            <span>ระดับความเสี่ยง</span>
            <span className="font-semibold text-[var(--muted)]">ต่ำ</span>
            <span
              aria-hidden="true"
              className="inline-block h-[7px] w-14 rounded-full border border-[#8b182233]"
              style={{
                background: "linear-gradient(90deg, #ffffff 0%, #f8c6bd 35%, #df5348 68%, #8b1822 100%)",
              }}
            />
            <span className="font-semibold text-[var(--muted)]">สูง</span>
            <span className="ml-auto font-medium text-[var(--muted)]">{live ? "· ข้อมูลจริง" : "· จำลอง"}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
