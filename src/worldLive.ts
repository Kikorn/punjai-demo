import { readStorage, writeStorage } from "./prototypeStore";
import { continents, type ContinentId, type HazardEvent } from "./WorldMap";
import { provinceAtLatLon } from "./thailandGeo";

/* =====================================================================
   ข้อมูลภัยพิบัติทั่วโลกแบบจริง (ใช้กับแท็บ "ทั่วโลก")
   ดึงจาก API สาธารณะที่เปิด CORS ไม่ต้องใช้ API key:
   1. USGS Earthquake         แผ่นดินไหวทั่วโลก M4.5+ ย้อนหลัง 7 วัน
   2. NASA EONET v3           เหตุการณ์ที่เปิดอยู่: อุทกภัย / พายุรุนแรง / ดินถล่ม
   3. Open-Meteo Forecast     ฝนสะสม 24 ชม. และลมสูงสุดที่จุดเฝ้าระวังทั่วโลก
   4. Open-Meteo GloFAS Flood อัตราการไหลของแม่น้ำเทียบค่าเฉลี่ย (น้ำมากผิดปกติ)
   ข้อมูลทุกจุดจึงมาจากแหล่งจริง ไม่มีค่าที่แต่งขึ้นเอง
   ===================================================================== */

export type WorldSourceId = "usgs" | "eonet" | "openmeteo" | "glofas";

export type WorldSource = {
  id: WorldSourceId;
  name: string;
  role: string;
  status: "ok" | "error";
  count: number;
  detail: string;
};

export type WorldFeed = {
  fetchedAt: number;
  fetchedLabel: string;
  events: HazardEvent[];
  sources: WorldSource[];
};

const CACHE_KEY = "worldFeedCache";
const CACHE_TTL_MS = 10 * 60 * 1000;
const TIMEOUT_MS = 15000;

export function readCachedWorld(): WorldFeed | null {
  const cached = readStorage<WorldFeed | null>(CACHE_KEY, null);
  return cached && cached.fetchedAt && Array.isArray(cached.events) ? cached : null;
}
export const isWorldFresh = (feed: WorldFeed | null) => Boolean(feed && Date.now() - feed.fetchedAt <= CACHE_TTL_MS);

/* ---------- เครื่องมือเล็ก ๆ ---------- */

async function getJson<T>(url: string): Promise<T> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(url, { signal: ctrl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return (await r.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

const D2R = Math.PI / 180;
function distKm(aLat: number, aLon: number, bLat: number, bLon: number) {
  const dLat = (bLat - aLat) * D2R;
  const dLon = (bLon - aLon) * D2R;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * D2R) * Math.cos(bLat * D2R) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** ทวีปของพิกัด: ใช้เส้นขอบโลกจริงก่อน (โหลดเมื่อต้องใช้) ถ้าอยู่กลางทะเลให้ใช้ทวีปที่ใกล้ที่สุด */
async function makeContinentResolver(): Promise<(lon: number, lat: number) => ContinentId> {
  let hit: ((lon: number, lat: number, tol?: number) => { continent: ContinentId } | null) | null = null;
  try {
    hit = (await import("./worldGeo")).hitTest;
  } catch {
    hit = null;
  }
  return (lon, lat) => {
    const h = hit?.(lon, lat) ?? null;
    if (h) return h.continent;
    let best = continents[0];
    let bestD = Infinity;
    for (const c of continents) {
      const d = distKm(lat, lon, c.lat, c.lon);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best.id;
  };
}

const KMH_PER_KNOT = 1.852;
const timeLabel = (t?: number) =>
  t ? new Date(t).toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";

/* ---------- 1. USGS ---------- */

type UsgsResponse = {
  features?: {
    id?: string;
    properties?: { mag?: number | null; place?: string | null; time?: number | null; url?: string | null };
    geometry?: { coordinates?: number[] };
  }[];
};

async function loadUsgs(continentOf: (lon: number, lat: number) => ContinentId) {
  const data = await getJson<UsgsResponse>("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson");
  const out: HazardEvent[] = [];
  for (const f of data.features ?? []) {
    const c = f.geometry?.coordinates;
    const mag = Number(f.properties?.mag);
    if (!c || c.length < 2 || !Number.isFinite(mag)) continue;
    const [lon, lat] = c;
    out.push({
      id: `usgs-${f.id ?? `${lat},${lon}`}`,
      kind: "quake",
      place: f.properties?.place?.trim() || "ไม่ระบุตำแหน่ง",
      lon,
      lat,
      value: Math.round(mag * 10) / 10,
      province: provinceAtLatLon(lat, lon),
      continent: continentOf(lon, lat),
      source: "USGS",
      url: f.properties?.url ?? undefined,
      time: f.properties?.time ?? undefined,
    });
  }
  // แรงสุดก่อน และจำกัดจำนวนไม่ให้ลูกโลกแน่นเกินไป
  return out.sort((a, b) => b.value - a.value).slice(0, 45);
}

/* ---------- 2. NASA EONET ---------- */

type EonetResponse = {
  events?: {
    id: string;
    title: string;
    link?: string;
    categories?: { id: string }[];
    geometry?: { magnitudeValue?: number | null; magnitudeUnit?: string | null; date?: string; coordinates: unknown }[];
  }[];
};

/** EONET ให้ทั้งจุด [lon, lat] และรูปหลายเหลี่ยม: หาจุดกึ่งกลางของวงแรก */
function eonetPoint(coords: unknown): [number, number] | null {
  if (!Array.isArray(coords)) return null;
  if (typeof coords[0] === "number" && typeof coords[1] === "number") return [coords[0], coords[1]];
  const pts: [number, number][] = [];
  const walk = (a: unknown) => {
    if (!Array.isArray(a)) return;
    if (typeof a[0] === "number" && typeof a[1] === "number") pts.push([a[0], a[1]]);
    else a.forEach(walk);
  };
  walk(coords);
  if (!pts.length) return null;
  return [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
}

const EONET_KIND: Record<string, { kind: "flood" | "storm" | "landslide"; label: string }> = {
  floods: { kind: "flood", label: "อุทกภัย" },
  severeStorms: { kind: "storm", label: "พายุ" },
  landslides: { kind: "landslide", label: "ดินถล่ม" },
};

async function loadEonet(continentOf: (lon: number, lat: number) => ContinentId) {
  const data = await getJson<EonetResponse>(
    "https://eonet.gsfc.nasa.gov/api/v3/events?status=open&days=21&limit=150&category=floods,severeStorms,landslides",
  );
  const out: HazardEvent[] = [];
  for (const ev of data.events ?? []) {
    const cat = ev.categories?.map((c) => EONET_KIND[c.id]).find(Boolean);
    const geo = ev.geometry?.[ev.geometry.length - 1]; // ตำแหน่งล่าสุด
    const pt = geo ? eonetPoint(geo.coordinates) : null;
    if (!cat || !geo || !pt) continue;
    const [lon, lat] = pt;
    const knots = geo.magnitudeUnit?.toLowerCase().startsWith("kt") ? Number(geo.magnitudeValue) : NaN;
    const windKmh = Number.isFinite(knots) ? Math.round(knots * KMH_PER_KNOT) : NaN;
    const stormByWind = cat.kind === "storm" && Number.isFinite(windKmh);
    out.push({
      id: `eonet-${ev.id}`,
      kind: cat.kind,
      place: ev.title,
      lon,
      lat,
      value: stormByWind ? windKmh : 0,
      // EONET ไม่ได้ให้ระดับน้ำ/ฝนสะสม จึงไม่แต่งตัวเลขเอง: พายุที่มีความเร็วลมใช้เกณฑ์ลม ที่เหลือถือเป็นระดับ 2 (เหตุการณ์ที่ NASA ติดตามอยู่)
      level: stormByWind ? undefined : 2,
      title: stormByWind ? undefined : `${cat.label} (เหตุการณ์ที่ NASA ติดตามอยู่)`,
      province: provinceAtLatLon(lat, lon),
      continent: continentOf(lon, lat),
      source: "NASA EONET",
      url: ev.link,
      time: geo.date ? Date.parse(geo.date) || undefined : undefined,
    });
  }
  return out;
}

/* ---------- 3-4. Open-Meteo (ฝน/ลม) + GloFAS (แม่น้ำ) ที่จุดเฝ้าระวังทั่วโลก ---------- */

/** [ชื่อ, ลองจิจูด, ละติจูด] พื้นที่เสี่ยงน้ำท่วมทั่วโลก (จุดเฝ้าระวังคงที่ ไม่ใช่เหตุการณ์) */
const MONITOR: [string, number, number][] = [
  ["กรุงเทพมหานคร", 100.5, 13.75],
  ["พระนครศรีอยุธยา", 100.57, 14.35],
  ["หาดใหญ่", 100.47, 7.0],
  ["เชียงใหม่", 98.99, 18.79],
  ["ย่างกุ้ง (เมียนมา)", 96.15, 16.8],
  ["โฮจิมินห์ (เวียดนาม)", 106.7, 10.8],
  ["ฮานอย (เวียดนาม)", 105.85, 21.03],
  ["พนมเปญ (กัมพูชา)", 104.9, 11.6],
  ["มะนิลา (ฟิลิปปินส์)", 120.98, 14.6],
  ["จาการ์ตา (อินโดนีเซีย)", 106.85, -6.2],
  ["ธากา (บังกลาเทศ)", 90.4, 23.8],
  ["มุมไบ (อินเดีย)", 72.88, 19.08],
  ["เดลี (อินเดีย)", 77.2, 28.6],
  ["การาจี (ปากีสถาน)", 67.0, 24.86],
  ["วูฮั่น (จีน)", 114.3, 30.6],
  ["กวางโจว (จีน)", 113.26, 23.13],
  ["โตเกียว (ญี่ปุ่น)", 139.7, 35.7],
  ["ฟุกุโอกะ (ญี่ปุ่น)", 130.4, 33.6],
  ["โคโลญ (เยอรมนี)", 6.96, 50.94],
  ["เวนิส (อิตาลี)", 12.33, 45.44],
  ["บาเลนเซีย (สเปน)", -0.38, 39.47],
  ["วอร์ซอ (โปแลนด์)", 21.0, 52.23],
  ["ลอนดอน (สหราชอาณาจักร)", -0.13, 51.5],
  ["ลากอส (ไนจีเรีย)", 3.4, 6.5],
  ["จูบา (ซูดานใต้)", 31.58, 4.85],
  ["ไนโรบี (เคนยา)", 36.8, -1.29],
  ["เบรา (โมซัมบิก)", 34.85, -19.83],
  ["นิวออร์ลีนส์ (สหรัฐฯ)", -90.07, 29.95],
  ["ฮิวสตัน (สหรัฐฯ)", -95.37, 29.76],
  ["แวนคูเวอร์ (แคนาดา)", -123.12, 49.28],
  ["เม็กซิโกซิตี", -99.13, 19.43],
  ["มาเนาส (บราซิล)", -60.02, -3.12],
  ["ปอร์ตูอาเลเกร (บราซิล)", -51.23, -30.03],
  ["บูเอโนสไอเรส (อาร์เจนตินา)", -58.38, -34.6],
  ["โบโกตา (โคลอมเบีย)", -74.07, 4.71],
  ["บริสเบน (ออสเตรเลีย)", 153.03, -27.47],
  ["ซิดนีย์ (ออสเตรเลีย)", 151.2, -33.87],
  ["ดาร์วิน (ออสเตรเลีย)", 130.84, -12.46],
  ["โอ๊กแลนด์ (นิวซีแลนด์)", 174.76, -36.85],
];

type OpenMeteoWeather = { daily?: { precipitation_sum?: (number | null)[]; wind_speed_10m_max?: (number | null)[] } };
type OpenMeteoFlood = { daily?: { river_discharge?: (number | null)[]; river_discharge_mean?: (number | null)[] } };
const asList = <T,>(v: T | T[]): T[] => (Array.isArray(v) ? v : [v]);
const maxOf = (a?: (number | null)[]) => Math.max(0, ...(a ?? []).map((v) => Number(v) || 0));

async function loadWeather(continentOf: (lon: number, lat: number) => ContinentId) {
  const lats = MONITOR.map((m) => m[2]).join(",");
  const lons = MONITOR.map((m) => m[1]).join(",");
  const data = asList(
    await getJson<OpenMeteoWeather | OpenMeteoWeather[]>(
      `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&daily=precipitation_sum,wind_speed_10m_max&forecast_days=2&timezone=auto`,
    ),
  );
  const out: HazardEvent[] = [];
  MONITOR.forEach(([place, lon, lat], i) => {
    const d = data[i]?.daily;
    if (!d) return;
    const rain = Math.round(maxOf(d.precipitation_sum));
    const wind = Math.round(maxOf(d.wind_speed_10m_max));
    const base = { place, lon, lat, province: provinceAtLatLon(lat, lon), continent: continentOf(lon, lat), source: "Open-Meteo", time: Date.now() };
    // เกณฑ์ขั้นต่ำที่ถือว่าเป็นเหตุการณ์: ฝน >= 50 มม./วัน (ตรงกับระดับ "ฝนตกหนัก" ของกรมอุตุฯ) และลม >= 62 กม./ชม. (พายุ)
    if (rain >= 50) out.push({ ...base, id: `om-rain-${i}`, kind: "rain", value: rain });
    if (wind >= 62) out.push({ ...base, id: `om-wind-${i}`, kind: "storm", value: wind });
  });
  return { events: out, stations: data.length };
}

async function loadGlofas(continentOf: (lon: number, lat: number) => ContinentId) {
  const lats = MONITOR.map((m) => m[2]).join(",");
  const lons = MONITOR.map((m) => m[1]).join(",");
  const data = asList(
    await getJson<OpenMeteoFlood | OpenMeteoFlood[]>(
      `https://flood-api.open-meteo.com/v1/flood?latitude=${lats}&longitude=${lons}&daily=river_discharge,river_discharge_mean&forecast_days=3`,
    ),
  );
  const out: HazardEvent[] = [];
  MONITOR.forEach(([place, lon, lat], i) => {
    const d = data[i]?.daily;
    const flow = d?.river_discharge ?? [];
    const mean = d?.river_discharge_mean ?? [];
    let ratio = 0;
    flow.forEach((q, k) => {
      const m = Number(mean[k]);
      if (q != null && Number.isFinite(m) && m > 0.5) ratio = Math.max(ratio, Number(q) / m);
    });
    // GloFAS ให้ "อัตราการไหล" ไม่ใช่ระดับน้ำ จึงรายงานเป็นเท่าของค่าเฉลี่ย ไม่แปลงเป็นเซนติเมตร
    if (ratio < 1.8) return;
    out.push({
      id: `glofas-${i}`,
      kind: "flood",
      place,
      lon,
      lat,
      value: Math.round(ratio * 10) / 10,
      level: ratio >= 4 ? 3 : ratio >= 2.5 ? 2 : 1,
      title: `น้ำในแม่น้ำไหลแรงกว่าค่าเฉลี่ย ${ratio.toFixed(1)} เท่า (คาดการณ์ 3 วัน)`,
      province: provinceAtLatLon(lat, lon),
      continent: continentOf(lon, lat),
      source: "GloFAS",
      time: Date.now(),
    });
  });
  return { events: out, stations: data.length };
}

/* ---------- รวมทุกแหล่ง ---------- */

export async function fetchWorldFeed(): Promise<WorldFeed> {
  const continentOf = await makeContinentResolver();
  const [usgs, eonet, weather, glofas] = await Promise.allSettled([
    loadUsgs(continentOf),
    loadEonet(continentOf),
    loadWeather(continentOf),
    loadGlofas(continentOf),
  ]);

  const err = (r: PromiseRejectedResult) => (r.reason instanceof Error ? r.reason.message : "เชื่อมต่อไม่สำเร็จ");
  const sources: WorldSource[] = [
    usgs.status === "fulfilled"
      ? { id: "usgs", name: "USGS Earthquake", role: "แผ่นดินไหวทั่วโลก M4.5+ (7 วัน)", status: "ok", count: usgs.value.length, detail: `แสดง ${usgs.value.length} ครั้งที่แรงที่สุด` }
      : { id: "usgs", name: "USGS Earthquake", role: "แผ่นดินไหวทั่วโลก M4.5+ (7 วัน)", status: "error", count: 0, detail: err(usgs) },
    eonet.status === "fulfilled"
      ? { id: "eonet", name: "NASA EONET", role: "อุทกภัย พายุรุนแรง ดินถล่มที่เปิดอยู่", status: "ok", count: eonet.value.length, detail: `เหตุการณ์ที่ติดตามอยู่ ${eonet.value.length} รายการ` }
      : { id: "eonet", name: "NASA EONET", role: "อุทกภัย พายุรุนแรง ดินถล่มที่เปิดอยู่", status: "error", count: 0, detail: err(eonet) },
    weather.status === "fulfilled"
      ? { id: "openmeteo", name: "Open-Meteo Weather", role: `ฝน/ลมที่ ${MONITOR.length} จุดเฝ้าระวัง`, status: "ok", count: weather.value.events.length, detail: `ตรวจ ${weather.value.stations} จุด พบเกินเกณฑ์ ${weather.value.events.length} จุด` }
      : { id: "openmeteo", name: "Open-Meteo Weather", role: `ฝน/ลมที่ ${MONITOR.length} จุดเฝ้าระวัง`, status: "error", count: 0, detail: err(weather) },
    glofas.status === "fulfilled"
      ? { id: "glofas", name: "GloFAS Flood Model", role: "อัตราการไหลของแม่น้ำเทียบค่าเฉลี่ย", status: "ok", count: glofas.value.events.length, detail: `ตรวจ ${glofas.value.stations} จุด พบน้ำมากผิดปกติ ${glofas.value.events.length} จุด` }
      : { id: "glofas", name: "GloFAS Flood Model", role: "อัตราการไหลของแม่น้ำเทียบค่าเฉลี่ย", status: "error", count: 0, detail: err(glofas) },
  ];

  const events: HazardEvent[] = [
    ...(usgs.status === "fulfilled" ? usgs.value : []),
    ...(eonet.status === "fulfilled" ? eonet.value : []),
    ...(weather.status === "fulfilled" ? weather.value.events : []),
    ...(glofas.status === "fulfilled" ? glofas.value.events : []),
  ];

  const feed: WorldFeed = {
    fetchedAt: Date.now(),
    fetchedLabel: new Date().toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" }),
    events,
    sources,
  };
  if (sources.some((s) => s.status === "ok")) writeStorage(CACHE_KEY, feed);
  return feed;
}

export { timeLabel as worldTimeLabel };
