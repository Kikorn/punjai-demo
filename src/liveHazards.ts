import { provinceAt } from "./DisasterFX";

/* =====================================================================
   เหตุการณ์ภัยพิบัติบนแผนที่อาเซียน / โลก

   ข้อมูลจริง (ดึงตอนเปิดแผนที่ ไม่ต้องใช้ API key และเปิดให้เรียกจากเบราว์เซอร์ได้)
   - แผ่นดินไหว  : USGS Earthquake Hazards Program, แผ่นดินไหวขนาด 4.5 ขึ้นไปใน 7 วันล่าสุด
   - พายุ / น้ำท่วม / ดินถล่ม : NASA EONET v3, เหตุการณ์ที่ยัง "open" ใน 30 วันล่าสุด

   ถ้าดึงข้อมูลไม่ได้ (ออฟไลน์ ฯลฯ) จะแสดงข้อมูลจำลองชุดเดิมและบอกไว้ชัดเจนบนแผนที่
   ===================================================================== */

export type HazardKind = "quake" | "storm" | "rain" | "landslide";
export type HazardSource = "USGS" | "NASA EONET" | "จำลอง";

export type HazardEvent = {
  id: string;
  kind: HazardKind;
  /** หัวข้อที่แสดง (แปลเป็นไทยเมื่อรู้จักชื่อประเทศ/ภูมิภาค) */
  place: string;
  lon: number;
  lat: number;
  /** quake: ขนาด, storm: ลม กม./ชม., rain: มม./24 ชม. (เฉพาะข้อมูลจำลอง), landslide: ฝนสะสม 3 วัน มม. (เฉพาะข้อมูลจำลอง)
      null = แหล่งข้อมูลไม่ได้ให้ค่าความรุนแรงมา */
  value: number | null;
  province: string | null;
  source: HazardSource;
  /** เวลาเกิดเหตุ / เวลาที่แหล่งข้อมูลรายงานล่าสุด (ms) */
  time?: number;
  /** รายละเอียดจากแหล่งข้อมูลเดิม เช่น ตำแหน่งภาษาอังกฤษและความลึก */
  detail?: string;
  url?: string;
};

/* ---------- พิกัดจริง <-> พิกัดแผนที่จังหวัด (Mercator เทียบกับกรอบประเทศไทย) ---------- */

const merc = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
export const toProvinceMap = (lon: number, lat: number): [number, number] => [
  23.2 + ((lon - 97.343) / 8.293) * 547.8,
  52.3 + ((merc(20.465) - merc(lat)) / (merc(20.465) - merc(5.613))) * 1022,
];
const provinceOf = (lon: number, lat: number) =>
  lon > 97 && lon < 106 && lat > 5.3 && lat < 20.8 ? provinceAt(...toProvinceMap(lon, lat)) : null;

/* ---------- ชื่อสถานที่เป็นภาษาไทย ---------- */

const countries: Record<string, string> = {
  japan: "ญี่ปุ่น", indonesia: "อินโดนีเซีย", philippines: "ฟิลิปปินส์", myanmar: "เมียนมา",
  "burma (myanmar)": "เมียนมา", thailand: "ประเทศไทย", laos: "ลาว", vietnam: "เวียดนาม",
  cambodia: "กัมพูชา", malaysia: "มาเลเซีย", singapore: "สิงคโปร์", brunei: "บรูไน",
  "timor-leste": "ติมอร์-เลสเต", china: "จีน", taiwan: "ไต้หวัน", mongolia: "มองโกเลีย",
  "south korea": "เกาหลีใต้", "north korea": "เกาหลีเหนือ", india: "อินเดีย", nepal: "เนปาล",
  bhutan: "ภูฏาน", bangladesh: "บังกลาเทศ", "sri lanka": "ศรีลังกา", pakistan: "ปากีสถาน",
  afghanistan: "อัฟกานิสถาน", iran: "อิหร่าน", iraq: "อิรัก", turkey: "ตุรกี", "türkiye": "ตุรกี",
  syria: "ซีเรีย", israel: "อิสราเอล", jordan: "จอร์แดน", lebanon: "เลบานอน", yemen: "เยเมน",
  oman: "โอมาน", "saudi arabia": "ซาอุดีอาระเบีย", georgia: "จอร์เจีย", armenia: "อาร์เมเนีย",
  azerbaijan: "อาเซอร์ไบจาน", kazakhstan: "คาซัคสถาน", tajikistan: "ทาจิกิสถาน",
  kyrgyzstan: "คีร์กีซสถาน", uzbekistan: "อุซเบกิสถาน", turkmenistan: "เติร์กเมนิสถาน",
  russia: "รัสเซีย", ukraine: "ยูเครน", greece: "กรีซ", italy: "อิตาลี", spain: "สเปน",
  portugal: "โปรตุเกส", albania: "แอลเบเนีย", croatia: "โครเอเชีย", serbia: "เซอร์เบีย",
  romania: "โรมาเนีย", bulgaria: "บัลแกเรีย", "bosnia and herzegovina": "บอสเนียและเฮอร์เซโกวีนา",
  "north macedonia": "มาซิโดเนียเหนือ", iceland: "ไอซ์แลนด์", "papua new guinea": "ปาปัวนิวกินี",
  "solomon islands": "หมู่เกาะโซโลมอน", vanuatu: "วานูอาตู", fiji: "ฟิจิ", tonga: "ตองงา",
  samoa: "ซามัว", "new caledonia": "นิวแคลิโดเนีย", "new zealand": "นิวซีแลนด์",
  australia: "ออสเตรเลีย", guam: "กวม", chile: "ชิลี", peru: "เปรู", ecuador: "เอกวาดอร์",
  colombia: "โคลอมเบีย", venezuela: "เวเนซุเอลา", argentina: "อาร์เจนตินา", bolivia: "โบลิเวีย",
  brazil: "บราซิล", mexico: "เม็กซิโก", guatemala: "กัวเตมาลา", "el salvador": "เอลซัลวาดอร์",
  honduras: "ฮอนดูรัส", nicaragua: "นิการากัว", "costa rica": "คอสตาริกา", panama: "ปานามา",
  cuba: "คิวบา", haiti: "เฮติ", jamaica: "จาเมกา", "dominican republic": "สาธารณรัฐโดมินิกัน",
  "puerto rico": "เปอร์โตริโก", canada: "แคนาดา", "united states": "สหรัฐอเมริกา",
  algeria: "แอลจีเรีย", morocco: "โมร็อกโก", egypt: "อียิปต์", ethiopia: "เอธิโอเปีย",
  kenya: "เคนยา", tanzania: "แทนซาเนีย", "south africa": "แอฟริกาใต้", mozambique: "โมซัมบิก",
  madagascar: "มาดากัสการ์", "democratic republic of the congo": "สาธารณรัฐประชาธิปไตยคองโก",
};
const regions: [string, string][] = [
  ["mid-atlantic ridge", "สันเขากลางมหาสมุทรแอตแลนติก"], ["banda sea", "ทะเลบันดา"],
  ["molucca sea", "ทะเลโมลุกกา"], ["celebes sea", "ทะเลเซเลบีส"], ["philippine sea", "ทะเลฟิลิปปินส์"],
  ["fiji", "ฟิจิ"], ["kermadec", "หมู่เกาะเคอร์มาเดก"], ["northern mariana", "หมู่เกาะนอร์เทิร์นมาเรียนา"],
  ["south sandwich", "หมู่เกาะเซาท์แซนด์วิช"], ["kuril", "หมู่เกาะคูริล"], ["aleutian", "หมู่เกาะอะลูเชียน"],
  ["alaska", "อะแลสกา"], ["hawaii", "ฮาวาย"], ["california", "แคลิฟอร์เนีย"], ["sumatra", "สุมาตรา"],
  ["java", "ชวา"], ["sulawesi", "สุลาเวสี"], ["mindanao", "มินดาเนา"], ["honshu", "ฮอนชู"],
  ["hokkaido", "ฮอกไกโด"], ["new britain", "นิวบริเตน"], ["tonga", "ตองงา"],
];

/** ชื่อสถานที่จาก USGS ("12 km S of Town, Country") -> ชื่อประเทศ/ภูมิภาคภาษาไทย ถ้าไม่รู้จักใช้ข้อความเดิม */
export function thaiPlace(place: unknown): string {
  const raw = typeof place === "string" ? place.trim() : "";
  if (!raw) return "ไม่ระบุตำแหน่ง";
  const low = raw.toLowerCase();
  const tail = low.split(",").pop()?.trim() ?? "";
  if (/^[a-z]{2}$/.test(tail)) return "สหรัฐอเมริกา"; // USGS ใช้รหัสรัฐ เช่น "CA", "AK"
  if (countries[tail]) return countries[tail];
  const region = regions.find(([k]) => low.includes(k));
  return region ? region[1] : raw;
}

/* ---------- ดึงข้อมูลจริง ---------- */

const USGS_URL = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson";
const EONET_URL =
  "https://eonet.gsfc.nasa.gov/api/v3/events?status=open&days=30&limit=300&category=severeStorms,floods,landslides";

const num = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

async function getJson(url: string, signal: AbortSignal): Promise<any> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  return res.json();
}

async function fetchQuakes(signal: AbortSignal): Promise<HazardEvent[]> {
  const data = await getJson(USGS_URL, signal);
  const out: HazardEvent[] = [];
  for (const f of Array.isArray(data?.features) ? data.features : []) {
    const [lon, lat, depth] = f?.geometry?.coordinates ?? [];
    const p = f?.properties ?? {};
    if (!num(lon) || !num(lat) || !num(p.mag)) continue;
    out.push({
      id: `usgs-${f.id ?? out.length}`,
      kind: "quake",
      place: thaiPlace(p.place),
      lon,
      lat,
      value: Math.round(p.mag * 10) / 10,
      province: provinceOf(lon, lat),
      source: "USGS",
      time: num(p.time) ? p.time : undefined,
      detail: [typeof p.place === "string" ? p.place : "", num(depth) ? `ลึก ${Math.round(depth)} กม.` : ""]
        .filter(Boolean)
        .join(" · "),
      url: typeof p.url === "string" ? p.url : undefined,
    });
  }
  return out;
}

/** จุดแทนเหตุการณ์: จุดเดียวใช้ตรง ๆ, พื้นที่ (polygon) ใช้ค่ากลางของกรอบ */
function geometryPoint(g: any): [number, number] | null {
  const c = g?.coordinates;
  if (g?.type === "Point" && num(c?.[0]) && num(c?.[1])) return [c[0], c[1]];
  const flat: number[][] = [];
  const walk = (a: any) => {
    if (Array.isArray(a) && a.length >= 2 && num(a[0]) && num(a[1])) flat.push(a as number[]);
    else if (Array.isArray(a)) a.forEach(walk);
  };
  walk(c);
  if (!flat.length) return null;
  const xs = flat.map((p) => p[0]);
  const ys = flat.map((p) => p[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
}

const eonetKinds: Record<string, HazardKind> = {
  severeStorms: "storm",
  floods: "rain",
  landslides: "landslide",
};

async function fetchEonet(signal: AbortSignal): Promise<HazardEvent[]> {
  const data = await getJson(EONET_URL, signal);
  const out: HazardEvent[] = [];
  for (const ev of Array.isArray(data?.events) ? data.events : []) {
    const kind = eonetKinds[ev?.categories?.[0]?.id];
    const geoms: any[] = Array.isArray(ev?.geometry) ? ev.geometry : [];
    const g = geoms[geoms.length - 1]; // ตำแหน่งล่าสุด
    const pt = geometryPoint(g);
    if (!kind || !pt) continue;
    const unit = String(g?.magnitudeUnit ?? "").toLowerCase();
    let value: number | null = null;
    if (kind === "storm" && num(g?.magnitudeValue) && g.magnitudeValue > 0) {
      // ความเร็วลมสูงสุดต่อเนื่อง: kts -> กม./ชม.
      value = Math.round(g.magnitudeValue * (unit.startsWith("kt") ? 1.852 : unit === "mph" ? 1.609 : 1));
    }
    const t = typeof g?.date === "string" ? Date.parse(g.date) : NaN;
    out.push({
      id: `eonet-${ev.id ?? out.length}`,
      kind,
      place: String(ev.title ?? "ไม่ระบุชื่อเหตุการณ์"),
      lon: pt[0],
      lat: pt[1],
      value,
      province: provinceOf(pt[0], pt[1]),
      source: "NASA EONET",
      time: Number.isFinite(t) ? t : undefined,
      detail: typeof ev?.categories?.[0]?.title === "string" ? ev.categories[0].title : undefined,
      url: typeof ev?.link === "string" ? ev.link : undefined,
    });
  }
  return out;
}

export type LiveResult = {
  events: HazardEvent[];
  at: number;
  /** แหล่งข้อมูลที่ดึงได้ */
  ok: HazardSource[];
  /** แหล่งข้อมูลที่ดึงไม่ได้ */
  failed: HazardSource[];
};

const TTL = 10 * 60 * 1000;
let cache: LiveResult | null = null;
export const cachedLive = () => (cache && Date.now() - cache.at < TTL ? cache : null);

/** ดึงทั้งสองแหล่งพร้อมกัน; ได้อย่างน้อยหนึ่งแหล่งก็ใช้ได้ ถ้าไม่ได้เลยจะ throw */
export async function loadLive(signal: AbortSignal): Promise<LiveResult> {
  const [q, e] = await Promise.allSettled([fetchQuakes(signal), fetchEonet(signal)]);
  const ok: HazardSource[] = [];
  const failed: HazardSource[] = [];
  const events: HazardEvent[] = [];
  if (q.status === "fulfilled") (ok.push("USGS"), events.push(...q.value));
  else failed.push("USGS");
  if (e.status === "fulfilled") (ok.push("NASA EONET"), events.push(...e.value));
  else failed.push("NASA EONET");
  if (!ok.length) throw new Error("no live source reachable");
  cache = { events, at: Date.now(), ok, failed };
  return cache;
}

/* ---------- ข้อมูลจำลอง (ใช้เมื่อดึงข้อมูลจริงไม่ได้) ---------- */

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
export const simulatedEvents: HazardEvent[] = raw.map(([kind, place, lon, lat, value], i) => ({
  id: `sim-${i}`,
  kind,
  place,
  lon,
  lat,
  value,
  province: provinceOf(lon, lat),
  source: "จำลอง",
}));
