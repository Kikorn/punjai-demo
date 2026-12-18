import { feature } from "topojson-client";
import { geoArea, geoBounds, geoCentroid, geoContains, geoDistance, geoEquirectangular, geoPath, type ExtendedFeature, type GeoGeometryObjects } from "d3-geo";
import worldTopo from "world-atlas/countries-110m.json";
import { COUNTRY_NAME_BY_EN, COUNTRY_NAME_BY_ID } from "./countryNames";
import { continentById, eventLevel, events, type ContinentId } from "./WorldMap";

/* ข้อมูลเส้นขอบโลกจริง (Natural Earth 1:110m ผ่านแพ็กเกจ world-atlas) ฝังเข้า bundle ตอน build
   ไม่มีการ fetch ตอนรันจริง ไฟล์นี้อยู่ใน chunk ของลูกโลก ไม่ถูกโหลดในแท็บประเทศไทย

   หน้าที่: (1) จัดประเทศเป็น 7 ทวีป (2) วาดทวีปลง canvas แบบ equirectangular เป็น texture
   (3) หาว่าพิกัด lon/lat ตกในทวีปไหน ด้วย point-in-polygon (geoContains)
   (4) ทำรายการป้ายชื่อประเทศ (ชื่อไทย ตำแหน่งวางป้าย ขนาด) ให้ globeScene.ts วางบนลูกโลก */

type Topo = Parameters<typeof feature>[0];
type Country = ExtendedFeature<GeoGeometryObjects, { name?: string }>;

const THAILAND = "764";
const ANTARCTICA = "010";

/* ---------- ประเทศ -> ทวีป (รหัส ISO 3166-1 numeric) ----------
   จัดกลุ่มตามแนวทางทั่วไป ข้อสมมติสำหรับประเทศที่คาบเกี่ยว:
   - รัสเซีย: ตัดที่ลองจิจูด 60°E (แนวเทือกเขาอูราล) ตะวันตกเป็นยุโรป ตะวันออกเป็นเอเชีย (ดู SPLITS)
   - ตุรกี ไซปรัส จอร์เจีย อาร์เมเนีย อาเซอร์ไบจาน คาซัคสถาน: เอเชีย
   - อียิปต์: แอฟริกา (คาบสมุทรซีนายเป็นส่วนเล็ก)
   - อินโดนีเซีย ติมอร์-เลสเต: เอเชีย / ปาปัวนิวกินี: โอเชียเนีย
   - กรีนแลนด์ ปานามา และประเทศในแคริบเบียน: อเมริกาเหนือ
   - ฝรั่งเศส: ยุโรป แต่เฟรนช์เกียนาในอเมริกาใต้นับเป็นอเมริกาใต้ (ดู SPLITS)
   - ดินแดนทางใต้ของฝรั่งเศส (เกาะแกร์เกอเลน) และเกาะบูเวต: แอนตาร์กติกา */
const CODES: Record<ContinentId, string> = {
  "asia": `
    004 031 048 050 051 064 096 104 116 144 156 158 196 268 275 344 356 360 364 368 376 392 398 400
    408 410 414 417 418 422 446 458 462 496 512 524 586 608 626 634 682 702 704 760 762 764 784 792
    795 860 887
  `,
  "europe": `
    008 020 040 056 070 100 112 191 203 208 233 234 246 248 250 276 292 300 336 348 352 372 380 428
    438 440 442 470 492 498 499 528 578 616 620 642 643 674 688 703 705 724 744 752 756 804 807 826
    831 832 833
  `,
  "africa": `
    012 024 072 086 108 120 132 140 148 174 175 178 180 204 226 231 232 262 266 270 288 324 384 404
    426 430 434 450 454 466 478 480 504 508 516 562 566 624 638 646 654 678 686 690 694 706 710 716
    728 729 732 748 768 788 800 818 834 854 894
  `,
  "north-america": `
    028 044 052 060 084 092 124 136 188 192 212 214 222 304 308 312 320 332 340 388 474 484 500 531
    533 534 535 558 581 591 630 652 659 660 662 663 666 670 780 796 840 850
  `,
  "south-america": `
    032 068 076 152 170 218 238 239 254 328 600 604 740 858 862
  `,
  "oceania": `
    016 036 090 162 166 184 242 258 296 316 334 520 540 548 554 570 574 580 583 584 585 598 612 772
    776 798 876 882
  `,
  "antarctica": `
    010 074 260
  `
};

/** ประเทศที่ไม่มีรหัส ISO ใน world-atlas (หรือรหัสหายในบางเวอร์ชัน) ใช้ชื่อแทน */
const BY_NAME: Record<string, ContinentId> = {
  Kosovo: "europe",
  "N. Cyprus": "asia",
  Somaliland: "africa",
  France: "europe",
  Norway: "europe",
  Russia: "europe",
  Taiwan: "asia",
  Antarctica: "antarctica",
  "Fr. S. Antarctic Lands": "antarctica",
  Greenland: "north-america",
  "W. Sahara": "africa",
  Palestine: "asia",
};

/** ประเทศที่แบ่งเป็นสองทวีปตามช่วงลองจิจูด (lon ในช่วง [w, e) เป็น inside ที่เหลือเป็น outside) */
const SPLITS: { id: string; inside: ContinentId; outside: ContinentId; lon: [number, number] }[] = [
  { id: "643", inside: "europe", outside: "asia", lon: [-25, 60] }, // รัสเซีย
  { id: "250", inside: "europe", outside: "south-america", lon: [-30, 45] }, // ฝรั่งเศส (เฟรนช์เกียนา)
];

const BY_ID = new Map<string, ContinentId>();
for (const [continent, list] of Object.entries(CODES) as [ContinentId, string][]) {
  for (const code of list.split(/\s+/)) if (code) BY_ID.set(code, continent);
}

/* ---------- ประเทศจาก TopoJSON ---------- */

const topo = worldTopo as unknown as Topo;
const countries = (feature(topo, topo.objects.countries) as unknown as { features: Country[] }).features;

type Part = {
  country: Country;
  id: string;
  continent: ContinentId;
  risk: 0 | 1 | 2 | 3;
  /** วาด/ตรวจเฉพาะส่วนที่ลองจิจูดอยู่ใน (inside=true) หรือนอก (inside=false) ช่วง lon */
  clip?: { lon: [number, number]; inside: boolean };
  bounds: [[number, number], [number, number]];
};

/** ระดับความเสี่ยง 0-3 (ขาว -> แดงเข้ม) สำหรับแต่ละประเทศบนลูกโลก (ข้อมูลจำลอง) */
const HIGH_RISK_IDS = new Set([
  "392", // ญี่ปุ่น
  "360", // อินโดนีเซีย
  "608", // ฟิลิปปินส์
  "152", // ชิลี
  "036", // ออสเตรเลีย
  "076", // บราซิล
  "604", // เปรู
  "356", // อินเดีย
  "050", // บังกลาเทศ
  "484", // เม็กซิโก
  "380", // อิตาลี
  "300", // กรีซ
  "524", // เนปาล
  "586", // ปากีสถาน
  "170", // โคลอมเบีย
  "320", // กัวเตมาลา
  "598", // ปาปัวนิวกินี
  "554", // นิวซีแลนด์
  "450", // มาดากัสการ์
]);
const MED_RISK_IDS = new Set([
  "764", // ไทย
  "104", // เมียนมา
  "792", // ตุรกี
  "704", // เวียดนาม
  "156", // จีน
  "840", // สหรัฐอเมริกา
  "410", // เกาหลีใต้
  "158", // ไต้หวัน
  "458", // มาเลเซีย
  "116", // กัมพูชา
  "418", // ลาว
  "364", // อิหร่าน
  "004", // อัฟกานิสถาน
  "218", // เอกวาดอร์
  "862", // เวเนซุเอลา
  "508", // โมซัมบิก
  "231", // เอธิโอเปีย
  "566", // ไนจีเรีย
  "724", // สเปน
  "620", // โปรตุเกส
]);
const WATCH_RISK_IDS = new Set([
  "250", // ฝรั่งเศส
  "276", // เยอรมนี
  "826", // สหราชอาณาจักร
  "643", // รัสเซีย
  "032", // อาร์เจนตินา
  "710", // แอฟริกาใต้
  "012", // แอลจีเรีย
  "818", // อียิปต์
  "404", // เคนยา
  "682", // ซาอุดีอาระเบีย
  "398", // คาซัคสถาน
  "496", // มองโกเลีย
  "616", // โปแลนด์
  "804", // ยูเครน
  "504", // โมร็อกโก
  "788", // ตูนิเซีย
  "144", // ศรีลังกา
]);

function riskOf(country: Country, id: string, continent: ContinentId): 0 | 1 | 2 | 3 {
  if (continent === "antarctica" || country.properties?.name === "Greenland" || id === "304") return 0;
  let risk: 0 | 1 | 2 | 3 = 0;
  if (HIGH_RISK_IDS.has(id)) risk = 3;
  else if (MED_RISK_IDS.has(id)) risk = 2;
  else if (WATCH_RISK_IDS.has(id)) risk = 1;
  else {
    const code = Number.parseInt(id, 10);
    if (Number.isFinite(code) && code % 5 === 0) risk = 1;
  }
  for (const e of events) {
    if (geoContains(country, [e.lon, e.lat])) {
      const lvl = eventLevel(e) as 0 | 1 | 2 | 3;
      if (lvl > risk) risk = lvl;
    }
  }
  return risk;
}

/** ทวีปของประเทศ ถ้าหาไม่เจอจะใช้ทวีปที่ใกล้ที่สุด เพื่อไม่ให้ประเทศหลุดจากแผนที่ */
function continentOf(country: Country, id: string): ContinentId {
  const known = BY_ID.get(id) ?? BY_NAME[country.properties?.name ?? ""];
  if (known) return known;
  const [lon, lat] = geoCentroid(country);
  let best: ContinentId = "asia";
  let bestDistance = Infinity;
  for (const c of Object.values(continentById)) {
    const d = geoDistance([lon, lat], [c.lon, c.lat]);
    if (d < bestDistance) {
      best = c.id;
      bestDistance = d;
    }
  }
  return best;
}

const parts: Part[] = [];
for (const country of countries) {
  const id = country.id == null ? "" : String(country.id).padStart(3, "0");
  const bounds = geoBounds(country);
  const split = SPLITS.find((s) => s.id === id);
  if (split) {
    parts.push({
      country,
      id,
      bounds,
      continent: split.inside,
      risk: riskOf(country, id, split.inside),
      clip: { lon: split.lon, inside: true },
    });
    parts.push({
      country,
      id,
      bounds,
      continent: split.outside,
      risk: riskOf(country, id, split.outside),
      clip: { lon: split.lon, inside: false },
    });
  } else {
    const continent = continentOf(country, id);
    parts.push({ country, id, bounds, continent, risk: riskOf(country, id, continent) });
  }
}
const thailand = parts.find((p) => p.id === THAILAND);

/* ---------- ป้ายชื่อประเทศ ---------- */

export type CountryLabel = {
  /** ชื่อภาษาไทย */
  name: string;
  /** จุดวางป้าย (องศา) */
  lon: number;
  lat: number;
  /** เส้นผ่านศูนย์กลางเชิงมุมโดยประมาณ (เรเดียน) ของแผ่นดินส่วนใหญ่ของประเทศ ใช้ตัดสินว่าประเทศใหญ่พอจะโชว์ป้ายที่ระดับซูมนั้นไหม */
  span: number;
  continent: ContinentId;
  thailand: boolean;
};

/* จุดวางป้ายที่กำหนดเอง (องศา [lon, lat], คีย์เป็นชื่อไทยเพราะบางเวอร์ชันของข้อมูลไม่มีรหัสประเทศ)
   ปกติใช้จุดกึ่งกลางของแผ่นดินผืนที่ใหญ่ที่สุด แต่ประเทศเหล่านี้จะได้จุดที่ไม่ตรงแผ่นดินหรือไปอยู่บนเกาะรอง */
const LABEL_AT: Record<string, [number, number]> = {
  รัสเซีย: [97, 62],
  แคนาดา: [-101, 58.5],
  สหรัฐอเมริกา: [-98, 39.5],
  อินโดนีเซีย: [113.5, -1.5], // กาลิมันตัน (ผืนใหญ่ที่อยู่ตรงกลางหมู่เกาะ)
  มาเลเซีย: [102.4, 3.9], // คาบสมุทรมลายู
  นอร์เวย์: [9.3, 62],
  ฝรั่งเศส: [2.5, 46.6], // ไม่เอาเฟรนช์เกียนา
  แอนตาร์กติกา: [0, -79],
};

const polygonOf = (coordinates: number[][][]) => ({ type: "Polygon" as const, coordinates });

/** รูปหลายเหลี่ยมของประเทศ แยกเป็นผืนต่อผืน (หมู่เกาะ/ดินแดนนอกประเทศเป็นผืนแยก) */
function polygonsOf(country: Country): number[][][][] {
  const g = country.geometry;
  if (!g) return [];
  if (g.type === "Polygon") return [g.coordinates];
  if (g.type === "MultiPolygon") return g.coordinates;
  return [];
}

function buildLabels(): CountryLabel[] {
  const out: CountryLabel[] = [];
  for (const country of countries) {
    const id = country.id == null ? "" : String(country.id).padStart(3, "0");
    const en = country.properties?.name ?? "";
    const name = COUNTRY_NAME_BY_ID[id] ?? COUNTRY_NAME_BY_EN[en];
    if (!name) continue; // ไม่มีชื่อไทยก็ไม่ติดป้าย (ดีกว่าโชว์ชื่ออังกฤษปนกัน)

    // ผืนที่ใหญ่ที่สุด: ใช้ทั้งวัดขนาดและหาจุดกลาง (ไม่ให้ป้ายไปตกบนเกาะรอง เช่น เฟรนช์เกียนา)
    let main: number[][][] | null = null;
    let mainArea = 0;
    for (const poly of polygonsOf(country)) {
      let a = geoArea(polygonOf(poly));
      if (a > 2 * Math.PI) a = 4 * Math.PI - a; // กันรูปที่พันทิศกลับด้าน (ตีความเป็นส่วนที่เหลือของทรงกลม)
      if (a > mainArea) {
        main = poly;
        mainArea = a;
      }
    }
    if (!main) continue;

    const [lon, lat] = LABEL_AT[name] ?? geoCentroid(polygonOf(main));
    const part = parts.find(
      (p) => p.country === country && (!p.clip || (lon >= p.clip.lon[0] && lon < p.clip.lon[1]) === p.clip.inside),
    );
    out.push({
      name,
      lon,
      lat,
      span: 2 * Math.sqrt(mainArea / Math.PI),
      continent: part ? part.continent : continentOf(country, id),
      thailand: id === THAILAND,
    });
  }
  // ประเทศไทยก่อน แล้วเรียงจากใหญ่ไปเล็ก: ใช้เป็นลำดับความสำคัญเมื่อป้ายซ้อนกัน
  return out.sort((a, b) => Number(b.thailand) - Number(a.thailand) || b.span - a.span);
}

export const countryLabels: CountryLabel[] = buildLabels();

/* ---------- หาทวีปจากพิกัด ---------- */

const wrapLon = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180;

function partContains(p: Part, lon: number, lat: number): boolean {
  if (p.clip) {
    const within = lon >= p.clip.lon[0] && lon < p.clip.lon[1];
    if (within !== p.clip.inside) return false;
  }
  const [[w, s], [e, n]] = p.bounds;
  if (lat < s || lat > n) return false;
  if (w <= e ? lon < w || lon > e : lon < w && lon > e) return false;
  // กันกรณี polygon แอนตาร์กติกาตีความกลับด้านในบางข้อมูล: ยอมรับเฉพาะทางใต้ของละติจูด -58
  if (p.id === ANTARCTICA && lat > -58) return false;
  return geoContains(p.country, [lon, lat]);
}

export type Hit = { continent: ContinentId; thailand: boolean };

/** ทวีปที่พิกัดนี้อยู่ (null = มหาสมุทร) tolerance (องศา) ใช้ขยายพื้นที่กดของประเทศไทยให้นิ้วกดโดนง่ายขึ้น */
export function hitTest(lonDeg: number, latDeg: number, tolerance = 0): Hit | null {
  const lon = wrapLon(lonDeg);
  if (thailand) {
    const probes: [number, number][] = [[0, 0]];
    if (tolerance > 0) {
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        probes.push([tolerance * Math.cos(a), tolerance * Math.sin(a)]);
      }
    }
    for (const [dx, dy] of probes) {
      if (partContains(thailand, wrapLon(lon + dx), latDeg + dy)) return { continent: thailand.continent, thailand: true };
    }
  }
  for (const p of parts) {
    if (partContains(p, lon, latDeg)) return { continent: p.continent, thailand: p.id === THAILAND };
  }
  return null;
}

/* ---------- วาดลง canvas (equirectangular: x = ลองจิจูด, y = ละติจูด) ---------- */

/** สีระดับความเสี่ยงบนลูกโลก: ขาว -> แดงเข้ม */
export const RISK_COLORS: readonly [string, string, string, string] = [
  "#ffffff", // 0: ความเสี่ยงต่ำ (ขาว)
  "#f8c6bd", // 1: เฝ้าระวัง
  "#df5348", // 2: ความเสี่ยงปานกลาง
  "#8b1822", // 3: ความเสี่ยงสูง (แดงเข้ม)
];

export const COLORS = {
  ocean: "#e7eff6",
  landLine: "#968e86", // เส้นขอบประเทศ/ทวีป
  thailandLine: "#78350f",
  selectedTint: "rgba(250, 204, 21, 0.16)", // ไฮไลต์ทวีปที่เลือกโดยยังเห็นสีระดับความเสี่ยง
  selectedLine: "#b45309",
  hoverTint: "rgba(254, 240, 138, 0.18)",
  hoverLine: "#ca8a04",
  dimOverlay: "rgba(231, 239, 246, 0.52)",
};

function setup(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const projection = geoEquirectangular()
    .scale(W / (2 * Math.PI))
    .translate([W / 2, H / 2]);
  return geoPath(projection, ctx);
}

/** วาดเฉพาะส่วนของประเทศที่อยู่ในช่วง clip (กรณีรัสเซีย/ฝรั่งเศสที่แบ่งสองทวีป) */
function drawPart(ctx: CanvasRenderingContext2D, path: ReturnType<typeof setup>, p: Part, W: number, H: number, paint: () => void) {
  if (!p.clip) {
    ctx.beginPath();
    path(p.country);
    paint();
    return;
  }
  const x = (lon: number) => ((lon + 180) / 360) * W;
  const [a, b] = p.clip.lon;
  ctx.save();
  ctx.beginPath();
  if (p.clip.inside) ctx.rect(x(a), 0, x(b) - x(a), H);
  else {
    ctx.rect(0, 0, x(a), H);
    ctx.rect(x(b), 0, W - x(b), H);
  }
  ctx.clip();
  ctx.beginPath();
  path(p.country);
  paint();
  ctx.restore();
}

function paintParts(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  list: Part[],
  fill: string | ((p: Part) => string) | null,
  line: string | null,
  lineWidth: number,
) {
  const path = setup(ctx, W, H);
  ctx.lineJoin = "round";
  if (fill) {
    for (const p of list) {
      drawPart(ctx, path, p, W, H, () => {
        ctx.fillStyle = typeof fill === "function" ? fill(p) : fill;
        ctx.fill();
      });
    }
  }
  if (!line) return;
  // เส้นขอบวาดหลังสีพื้นทั้งหมด เส้นจึงไม่ถูกสีของประเทศข้างเคียงทับ
  ctx.strokeStyle = line;
  ctx.lineWidth = lineWidth;
  for (const p of list) {
    drawPart(ctx, path, p, W, H, () => ctx.stroke());
  }
}

function paintThailand(ctx: CanvasRenderingContext2D, W: number, H: number, k: number) {
  if (thailand) paintParts(ctx, W, H, [thailand], RISK_COLORS[thailand.risk], COLORS.thailandLine, Math.max(1.2, 2 * k));
}

/** texture ฐาน: มหาสมุทรสีฟ้าอ่อน ประเทศลงสีตามระดับความเสี่ยง ขาว -> แดงเข้ม (วาดครั้งเดียวตอนสร้างลูกโลก) */
export function buildBase(W: number, H: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas 2d is not available");
  const k = W / 4096;
  ctx.fillStyle = COLORS.ocean;
  ctx.fillRect(0, 0, W, H);
  paintParts(ctx, W, H, parts, (p) => RISK_COLORS[p.risk], COLORS.landLine, Math.max(0.8, 1.2 * k));
  paintThailand(ctx, W, H, k);
  return canvas;
}

/** วาดไฮไลต์ทวีปที่เลือก/ที่ชี้เมาส์ ทับลงบน texture ฐานโดยคงสีระดับความเสี่ยง ขาว-แดงเข้ม ไว้ชัดเจน */
export function paintHighlight(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  selected: ContinentId | null,
  hover: ContinentId | null,
) {
  const k = W / 4096;
  if (selected) {
    paintParts(
      ctx,
      W,
      H,
      parts.filter((p) => p.continent !== selected),
      COLORS.dimOverlay,
      null,
      0,
    );
  }
  const paint = (id: ContinentId, tint: string, line: string, lineWidth: number) => {
    paintParts(ctx, W, H, parts.filter((p) => p.continent === id), tint, line, lineWidth);
    if (id === "asia" && thailand) {
      paintParts(ctx, W, H, [thailand], null, COLORS.thailandLine, Math.max(1.4, 2.2 * k));
    }
  };
  if (hover && hover !== selected) paint(hover, COLORS.hoverTint, COLORS.hoverLine, Math.max(1, 1.4 * k));
  if (selected) paint(selected, COLORS.selectedTint, COLORS.selectedLine, Math.max(1.6, 2.4 * k));
}
