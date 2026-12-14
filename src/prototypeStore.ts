import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { provinceAt, provinceInfo } from "./DisasterFX";
import { toProvinceMap } from "./WorldMap";

/* =====================================================================
   Prototype state persistence (localStorage), real GPS helpers, and
   static reference data for Group 3 features:
   - Emergency hotlines & SOS requests
   - Disaster survival guides & 72-hour emergency bag checklist
   - Real geolocation + Haversine distance to donation centers
   - In-kind item pledges & volunteer registrations
   ===================================================================== */

export const STORAGE_PREFIX = "punjai_proto_v1:";

export function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T) {
  try {
    window.localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private browsing errors in prototype mode.
  }
}

export function clearPrototypeStorage() {
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(STORAGE_PREFIX)) toRemove.push(k);
    }
    toRemove.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Ignore storage errors.
  }
}

export function usePersistedState<T>(
  key: string,
  initial: T | (() => T),
): [T, Dispatch<SetStateAction<T>>] {
  const [state, setState] = useState<T>(() => {
    const base = typeof initial === "function" ? (initial as () => T)() : initial;
    return readStorage<T>(key, base);
  });
  useEffect(() => {
    writeStorage(key, state);
  }, [key, state]);
  return [state, setState];
}

/* ---------- Geolocation & distance helpers ---------- */

export type UserLocation = {
  lat: number;
  lon: number;
  accuracy?: number;
  source: "simulated" | "gps";
  updatedAt?: string;
  province?: string | null;
};

export const DEFAULT_USER_LOCATION: UserLocation = {
  lat: 13.8375,
  lon: 100.5625,
  source: "simulated",
  province: "กรุงเทพมหานคร",
};

/** Approximate coordinates for the 7 Bangkok donation centers (indexed by center.id). */
export const centerCoords: Record<number, { lat: number; lon: number }> = {
  0: { lat: 13.8295, lon: 100.5608 }, // จตุจักร
  1: { lat: 13.8165, lon: 100.5887 }, // ลาดพร้าว
  2: { lat: 13.8096, lon: 100.5382 }, // บางซื่อ
  3: { lat: 13.7699, lon: 100.5582 }, // ดินแดง
  4: { lat: 13.7798, lon: 100.5441 }, // พญาไท
  5: { lat: 13.9212, lon: 100.5964 }, // ดอนเมือง
  6: { lat: 13.8726, lon: 100.6062 }, // บางเขน
};

const toRad = (deg: number) => (deg * Math.PI) / 180;

export function haversineKm(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number },
): number {
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h =
    sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLon * sinLon;
  const dist = 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  return dist < 10 ? Math.round(dist * 10) / 10 : Math.round(dist);
}

/** Check whether coordinates fall roughly inside Thailand's map bounding box. */
export function isInThailandBounds(lat: number, lon: number) {
  return lat >= 5.5 && lat <= 20.6 && lon >= 97.2 && lon <= 105.7;
}

/** Resolve Thailand SVG map position and nearest province name from real lat/lon. */
export function locateOnThailandMap(lat: number, lon: number): {
  x: number;
  y: number;
  province: string | null;
  inThailand: boolean;
} {
  const inThailand = isInThailandBounds(lat, lon);
  const [x, y] = toProvinceMap(lon, lat);
  if (!inThailand) return { x, y, province: null, inThailand: false };
  const direct = provinceAt(x, y);
  if (direct) return { x, y, province: direct, inThailand: true };
  // Near coastlines or borders, fall back to the nearest province anchor.
  let best = provinceInfo[0];
  let bestD = Infinity;
  for (const p of provinceInfo) {
    const d = (p.ax - x) ** 2 + (p.ay - y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return { x, y, province: best?.name ?? null, inThailand: true };
}

export function formatThaiTimeNow() {
  return new Date().toLocaleTimeString("th-TH", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatThaiDateNow() {
  return new Date().toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/* ---------- Emergency hotlines ---------- */

export type Hotline = {
  number: string;
  name: string;
  detail: string;
  tone: "red" | "amber" | "blue" | "teal";
};

export const emergencyHotlines: Hotline[] = [
  {
    number: "1669",
    name: "การแพทย์ฉุกเฉิน",
    detail: "บาดเจ็บ เจ็บป่วยฉุกเฉิน รถพยาบาล 24 ชม.",
    tone: "red",
  },
  {
    number: "1784",
    name: "สายด่วน ปภ. (นิรภัย)",
    detail: "แจ้งเหตุน้ำท่วม ดินถล่ม พายุ ภัยพิบัติทั่วไทย",
    tone: "amber",
  },
  {
    number: "191",
    name: "เหตุด่วนเหตุร้าย",
    detail: "แจ้งตำรวจและประสานช่วยเหลือฉุกเฉิน",
    tone: "blue",
  },
  {
    number: "199",
    name: "ดับเพลิงและกู้ภัย",
    detail: "ไฟไหม้ ต้นไม้ล้ม สัตว์มีพิษ ช่วยเหลือติดค้าง",
    tone: "amber",
  },
  {
    number: "1646",
    name: "ศูนย์เอราวัณ (กทม.)",
    detail: "หน่วยกู้ชีพฉุกเฉินพื้นที่กรุงเทพมหานคร",
    tone: "teal",
  },
  {
    number: "1460",
    name: "กรมชลประทาน",
    detail: "สอบถามสถานการณ์น้ำและประตูระบายน้ำ",
    tone: "blue",
  },
];

/* ---------- Disaster survival guides ---------- */

export type SurvivalGuide = {
  disasterIndex: number;
  title: string;
  summary: string;
  before: string[];
  during: string[];
  after: string[];
};

export const survivalGuides: SurvivalGuide[] = [
  {
    disasterIndex: 0,
    title: "น้ำท่วม / น้ำป่าไหลหลาก",
    summary: "ติดตามระดับน้ำ ตัดไฟให้ไว และหลีกเลี่ยงการลุยน้ำเชี่ยว",
    before: [
      "ติดตามประกาศจาก ปภ. และกรมอุตุฯ อย่างใกล้ชิด",
      "ยกปลั๊กไฟและของมีค่าขึ้นที่สูง เตรียมกระเป๋าฉุกเฉิน 72 ชม.",
      "วางแผนเส้นทางอพยพไปยังพื้นที่สูงหรือศูนย์พักพิงใกล้บ้าน",
    ],
    during: [
      "ตัดกระแสไฟฟ้าและปิดวาล์วแก๊สทันทีเมื่อน้ำเริ่มเข้าบ้าน",
      "ห้ามเดินหรือขับรถลุยน้ำไหลเชี่ยวหรือระดับเกินเข่า",
      "สังเกตสีน้ำและเสียงผิดปกติใกล้เชิงเขา เตรียมอพยพทันที",
    ],
    after: [
      "สวมรองเท้าบูทและถุงมือทุกครั้งที่ทำความสะอาด ระวังโรคฉี่หนู",
      "ให้ช่างตรวจสอบสายไฟและปลั๊กก่อนเปิดเบรกเกอร์ใช้งาน",
      "ถ่ายภาพความเสียหายเก็บไว้เป็นหลักฐานเพื่อขอรับการเยียวยา",
    ],
  },
  {
    disasterIndex: 1,
    title: "แผ่นดินไหว",
    summary: "ยึดหลัก หมอบ–บัง–เกาะ และหลีกเลี่ยงการใช้ลิฟต์",
    before: [
      "ยึดตู้ ชั้นวางของ และเครื่องใช้ไฟฟ้าหนักกับผนังให้แน่น",
      "สำรวจจุดปลอดภัยในบ้าน เช่น ใต้โต๊ะแข็งแรงหรือมุมห่างกระจก",
      "จำทางหนีไฟและจุดรวมพลของอาคารหรือโรงเรียน",
    ],
    during: [
      "หมอบลงต่ำ บังศีรษะใต้โต๊ะแข็งแรง เกาะขาโต๊ะไว้จนหยุดสั่น",
      "อยู่ห่างจากหน้าต่าง กระจก ตู้สูง และสิ่งของที่อาจหล่นใส่",
      "หากอยู่นอกอาคาร ให้ไปที่โล่ง ห่างเสาไฟฟ้าและผนังตึก",
    ],
    after: [
      "ใช้บันไดหนีไฟเท่านั้น ห้ามใช้ลิฟต์ และระวังอาฟเตอร์ช็อก",
      "ปิดแก๊สและตรวจกลิ่นรั่ว ห้ามจุดไฟหรือเปิดสวิตช์ถ้าสงสัยแก๊สรั่ว",
      "หากติดอยู่ใต้ซาก ให้เคาะท่อหรือใช้นกหวีดแทนการตะโกน",
    ],
  },
  {
    disasterIndex: 2,
    title: "พายุ / ฝนฟ้าคะนอง",
    summary: "หลีกเลี่ยงที่โล่งและป้ายโฆษณา ถอดปลั๊กเครื่องใช้ไฟฟ้า",
    before: [
      "ตรวจความแข็งแรงของหลังคา ประตู หน้าต่าง และตัดแต่งกิ่งไม้ใกล้บ้าน",
      "เก็บวัตถุภายนอกที่ปลิวได้ง่าย เช่น กระถาง ป้าย สังกะสี",
      "ชาร์จโทรศัพท์และไฟสำรองให้เต็มก่อนพายุเข้า",
    ],
    during: [
      "อยู่ในอาคารที่แข็งแรง ปิดประตูหน้าต่างให้มิดชิด",
      "หลีกเลี่ยงต้นไม้ใหญ่ ป้ายโฆษณา และเสาไฟฟ้าแรงสูง",
      "ถอดปลั๊กเครื่องใช้ไฟฟ้า งดใช้โทรศัพท์มีสายขณะฟ้าผ่า",
    ],
    after: [
      "ระวังสายไฟขาดหล่นบนพื้นหรือในแอ่งน้ำ ห้ามเข้าใกล้เด็ดขาด",
      "ตรวจโครงสร้างหลังคาและแจ้งหน่วยงานเมื่อพบเสาไฟหรือต้นไม้ล้ม",
      "ขับขี่ช้าๆ ระวังเศษกิ่งไม้และน้ำขังบนผิวจราจร",
    ],
  },
  {
    disasterIndex: 3,
    title: "ดินโคลนถล่ม",
    summary: "เฝ้าระวังสัญญาณเตือนจากภูเขาและลำห้วย อพยพทันทีเมื่อพบความผิดปกติ",
    before: [
      "สังเกตว่าบ้านอยู่ใกล้ลาดชัน เชิงเขา หรือร่องน้ำธรรมชาติหรือไม่",
      "เฝ้าระวังเมื่อมีฝนตกสะสมต่อเนื่องเกิน 100 มม. ใน 24 ชม.",
      "ตกลงจุดรวมพลและช่องทางแจ้งเตือนร่วมกับคนในชุมชน",
    ],
    during: [
      "รีบออกจากพื้นที่ทันทีเมื่อน้ำในลำห้วยขุ่นแดง มีเศษกิ่งไม้ หรือเสียงครืน",
      "เคลื่อนที่ออกด้านข้างของแนวดินถล่มขึ้นที่สูง ห้ามวิ่งตามร่องน้ำ",
      "หากขับรถผ่านทางเขา ให้ชะลอและระวังหินร่วงหรือดินสไลด์ข้างทาง",
    ],
    after: [
      "อย่าเพิ่งกลับเข้าพื้นที่เสี่ยง เพราะอาจมีดินถล่มซ้ำได้",
      "แจ้ง ปภ. 1784 หรือผู้นำชุมชนเมื่อพบรอยแยกบนพื้นหรือถนนทรุด",
      "หลีกเลี่ยงการเดินใกล้ตลิ่งหรือเชิงเขาที่ดินยังชุ่มน้ำ",
    ],
  },
];

/* ---------- 72-hour emergency bag checklist ---------- */

export type BagItem = {
  id: string;
  label: string;
  category: "น้ำและอาหาร" | "ยาและสุขภาพ" | "เอกสารสำคัญ" | "อุปกรณ์ฉุกเฉิน";
  custom?: boolean;
};

export const defaultBagItems: BagItem[] = [
  { id: "water", label: "น้ำดื่มสะอาด (อย่างน้อย 3 ลิตร/คน/วัน)", category: "น้ำและอาหาร" },
  { id: "food", label: "อาหารแห้ง/กระป๋อง พร้อมทาน ไม่ต้องปรุง", category: "น้ำและอาหาร" },
  { id: "opener", label: "ที่เปิดกระป๋อง ช้อนส้อม และแก้วน้ำ", category: "น้ำและอาหาร" },
  { id: "meds", label: "ยาประจำตัว (เผื่ออย่างน้อย 7 วัน)", category: "ยาและสุขภาพ" },
  { id: "firstaid", label: "ชุดปฐมพยาบาล พลาสเตอร์ ยาฆ่าเชื้อ", category: "ยาและสุขภาพ" },
  { id: "mask", label: "หน้ากากอนามัย เจลแอลกอฮอล์ ทิชชู่เปียก", category: "ยาและสุขภาพ" },
  { id: "idcopy", label: "สำเนาบัตรประชาชน ทะเบียนบ้าน (ใส่ซองกันน้ำ)", category: "เอกสารสำคัญ" },
  { id: "cash", label: "เงินสดย่อย และเบอร์ติดต่อฉุกเฉินจดใส่กระดาษ", category: "เอกสารสำคัญ" },
  { id: "torch", label: "ไฟฉายและถ่านไฟฉายสำรอง", category: "อุปกรณ์ฉุกเฉิน" },
  { id: "powerbank", label: "พาวเวอร์แบงก์และสายชาร์จ (ชาร์จเต็มเสมอ)", category: "อุปกรณ์ฉุกเฉิน" },
  { id: "whistle", label: "นกหวีดขอความช่วยเหลือ และเสื้อกันฝน", category: "อุปกรณ์ฉุกเฉิน" },
  { id: "clothes", label: "เสื้อผ้าสำรอง ผ้าห่มเล็ก และรองเท้าหุ้มส้น", category: "อุปกรณ์ฉุกเฉิน" },
];

/* ---------- SOS requests ---------- */

export type SosUrgency = "critical" | "high" | "normal";
export type SosStatus = "รอการประสานงาน" | "กำลังเข้าช่วยเหลือ" | "ช่วยเหลือแล้ว";

export type SosRequest = {
  id: string;
  name: string;
  phone: string;
  province: string;
  peopleCount: number;
  urgency: SosUrgency;
  vulnerable: string[];
  note: string;
  lat?: number;
  lon?: number;
  createdAt: string;
  status: SosStatus;
};

export const sosUrgencyMeta: Record<
  SosUrgency,
  { label: string; badgeClass: string; color: string }
> = {
  critical: {
    label: "วิกฤต (ต้องการด่วนที่สุด)",
    badgeClass: "bg-[#fee2e2] text-[#991b1b] border-[#fca5a5]",
    color: "#dc2626",
  },
  high: {
    label: "ด่วนมาก",
    badgeClass: "bg-[#ffedd5] text-[#9a3412] border-[#fdba74]",
    color: "#ea580c",
  },
  normal: {
    label: "ทั่วไป / เฝ้าระวัง",
    badgeClass: "bg-[var(--pale)] text-[var(--accent-ink)] border-[#e8c658]",
    color: "#d97706",
  },
};

export const vulnerableOptions = ["ผู้สูงอายุ", "เด็กเล็ก", "ผู้ป่วยติดเตียง", "ผู้พิการ", "สัตว์เลี้ยง"];

export const initialSosRequests: SosRequest[] = [
  {
    id: "SOS-DEMO-01",
    name: "นางสมพร ตัวอย่าง",
    phone: "081-000-0192",
    province: "เชียงใหม่",
    peopleCount: 3,
    urgency: "high",
    vulnerable: ["ผู้สูงอายุ"],
    note: "น้ำท่วมสูงถึงเอวหน้าซอย ต้องการเรืออพยพและน้ำดื่ม (เคสจำลอง)",
    lat: 18.7883,
    lon: 98.9853,
    createdAt: "10 นาทีที่แล้ว · ตัวอย่าง",
    status: "กำลังเข้าช่วยเหลือ",
  },
];

/* ---------- In-kind donation items & volunteer roles ---------- */

export type ItemNeed = {
  id: string;
  centerId: number;
  name: string;
  unit: string;
  received: number;
  goal: number;
  urgent?: boolean;
};

export const initialItemNeeds: ItemNeed[] = [
  { id: "n0-water", centerId: 0, name: "น้ำดื่มแพ็ค (12 ขวด)", unit: "แพ็ค", received: 142, goal: 250, urgent: true },
  { id: "n0-bag", centerId: 0, name: "ถุงยังชีพอาหารแห้ง", unit: "ชุด", received: 88, goal: 150 },
  { id: "n1-tarp", centerId: 1, name: "ผ้าใบ/เต็นท์กันฝน", unit: "ผืน", received: 24, goal: 60, urgent: true },
  { id: "n2-blanket", centerId: 2, name: "ผ้าห่มและเครื่องนอน", unit: "ผืน", received: 110, goal: 200 },
  { id: "n2-baby", centerId: 2, name: "นมผงและผ้าอ้อมเด็ก", unit: "แพ็ค", received: 36, goal: 80, urgent: true },
  { id: "n3-jacket", centerId: 3, name: "เสื้อชูชีพและเชือกกู้ภัย", unit: "ชุด", received: 18, goal: 50, urgent: true },
  { id: "n3-torch", centerId: 3, name: "ไฟฉายและถ่านไฟฉาย", unit: "ชุด", received: 64, goal: 120 },
  { id: "n5-sandbag", centerId: 5, name: "กระสอบทรายกันน้ำ", unit: "ใบ", received: 420, goal: 1000 },
  { id: "n6-meds", centerId: 6, name: "ยาสามัญและชุดทำแผล", unit: "กล่อง", received: 53, goal: 100, urgent: true },
];

export type ItemPledge = {
  id: string;
  needId: string;
  centerId: number;
  centerName: string;
  itemName: string;
  qty: number;
  unit: string;
  dropoffDate: string;
  note: string;
  createdAt: string;
  status: "นัดส่งมอบแล้ว" | "ส่งมอบแล้ว";
};

export const volunteerRoles = [
  "จัดของและบรรจุถุงยังชีพ",
  "กู้ภัยทางน้ำและภาคสนาม",
  "ขนส่งและกระจายสิ่งของ",
  "หน่วยแพทย์และปฐมพยาบาล",
  "ประสานงานข้อมูลและศูนย์พักพิง",
  "ดูแลเด็ก ผู้สูงอายุ และสัตว์เลี้ยง",
] as const;

export type VolunteerSignup = {
  id: string;
  name: string;
  phone: string;
  province: string;
  role: string;
  availability: string;
  hasVehicle: boolean;
  note: string;
  createdAt: string;
  status: "ลงทะเบียนแล้ว";
};
