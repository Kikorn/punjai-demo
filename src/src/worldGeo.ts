import { feature } from "topojson-client";
import { geoArea, geoBounds, geoCentroid, geoContains, geoDistance, geoEquirectangular, geoPath, type ExtendedFeature, type GeoGeometryObjects } from "d3-geo";
import worldTopo from "world-atlas/countries-110m.json";
import { COUNTRY_NAME_BY_EN, COUNTRY_NAME_BY_ID } from "./countryNames";
import { continentById, type ContinentId } from "./WorldMap";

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
  /** วาด/ตรวจเฉพาะส่วนที่ลองจิจูดอยู่ใน (inside=true) หรือนอก (inside=false) ช่วง lon */
  clip?: { lon: [number, number]; inside: boolean };
  bounds: [[number, number], [number, number]];
};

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
    parts.push({ country, id, bounds, continent: split.inside, clip: { lon: split.lon, inside: true } });
    parts.push({ country, id, bounds, continent: split.outside, clip: { lon: split.lon, inside: false } });
  } else {
    parts.push({ country, id, bounds, continent: continentOf(country, id) });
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

export const COLORS = {
  ocean: "#ffffff",
  land: "#fde047", // ทวีป
  landLine: "#ca8a04", // เส้นขอบประเทศ/ทวีป (เหลืองเข้มกว่า)
  thailand: "#eab308",
  thailandLine: "#a16207",
  selected: "#f59e0b", // ทวีปที่เลือก (อำพัน)
  selectedLine: "#b45309",
  hover: "#fef08a", // ทวีปที่ชี้เมาส์ (สว่างขึ้นเล็กน้อย)
  hoverLine: "#ca8a04",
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
  fill: string,
  line: string,
  lineWidth: number,
) {
  const path = setup(ctx, W, H);
  ctx.lineJoin = "round";
  for (const p of list) {
    drawPart(ctx, path, p, W, H, () => {
      ctx.fillStyle = fill;
      ctx.fill();
    });
  }
  // เส้นขอบวาดหลังสีพื้นทั้งหมด เส้นจึงไม่ถูกสีของประเทศข้างเคียงทับ
  ctx.strokeStyle = line;
  ctx.lineWidth = lineWidth;
  for (const p of list) {
    drawPart(ctx, path, p, W, H, () => ctx.stroke());
  }
}

function paintThailand(ctx: CanvasRenderingContext2D, W: number, H: number, k: number) {
  if (thailand) paintParts(ctx, W, H, [thailand], COLORS.thailand, COLORS.thailandLine, Math.max(1, 1.6 * k));
}

/** texture ฐาน: มหาสมุทรสีขาว ทวีปสีเหลือง ประเทศไทยเหลืองเข้มกว่า (วาดครั้งเดียวตอนสร้างลูกโลก) */
export function buildBase(W: number, H: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas 2d is not available");
  const k = W / 4096;
  ctx.fillStyle = COLORS.ocean;
  ctx.fillRect(0, 0, W, H);
  paintParts(ctx, W, H, parts, COLORS.land, COLORS.landLine, Math.max(0.8, 1.2 * k));
  paintThailand(ctx, W, H, k);
  return canvas;
}

/** วาดไฮไลต์ทวีปที่เลือก/ที่ชี้เมาส์ ทับลงบน texture ฐานที่คัดลอกมาแล้ว */
export function paintHighlight(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  selected: ContinentId | null,
  hover: ContinentId | null,
) {
  const k = W / 4096;
  const paint = (id: ContinentId, fill: string, line: string, lineWidth: number) => {
    paintParts(ctx, W, H, parts.filter((p) => p.continent === id), fill, line, lineWidth);
    if (id === "asia") paintThailand(ctx, W, H, k); // ประเทศไทยยังต้องเด่นกว่าทวีป
  };
  if (hover && hover !== selected) paint(hover, COLORS.hover, COLORS.hoverLine, Math.max(1, 1.3 * k));
  if (selected) paint(selected, COLORS.selected, COLORS.selectedLine, Math.max(1.4, 2 * k));
}
