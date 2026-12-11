/* =====================================================================
   Map labels: regions (4 ภาค) + province name placement.
   Pure data / maths, no React, so it is easy to test and edit.

   Region split used: the classic 4-region division taught in Thai schools
   (เหนือ 17 / กลาง 26 / อีสาน 20 / ใต้ 14 = 77). To move a province to another
   region just move its name between the arrays below.
   ===================================================================== */

export type Region = {
  id: "north" | "central" | "northeast" | "south";
  name: string;
  /** where the region name sits on the national map (same coordinate space as provinces.json) */
  x: number;
  y: number;
  provinces: string[];
};

export const REGIONS: Region[] = [
  {
    id: "north",
    name: "ภาคเหนือ",
    x: 175,
    y: 215,
    provinces: [
      "เชียงราย", "เชียงใหม่", "น่าน", "พะเยา", "แพร่", "แม่ฮ่องสอน", "ลำปาง", "ลำพูน",
      "อุตรดิตถ์", "ตาก", "สุโขทัย", "พิษณุโลก", "พิจิตร", "กำแพงเพชร", "เพชรบูรณ์",
      "นครสวรรค์", "อุทัยธานี",
    ],
  },
  {
    id: "northeast",
    name: "ภาคอีสาน",
    x: 415,
    y: 340,
    provinces: [
      "กาฬสินธุ์", "ขอนแก่น", "ชัยภูมิ", "นครพนม", "นครราชสีมา", "บึงกาฬ", "บุรีรัมย์",
      "มหาสารคาม", "มุกดาหาร", "ยโสธร", "ร้อยเอ็ด", "เลย", "สกลนคร", "สุรินทร์", "ศรีสะเกษ",
      "หนองคาย", "หนองบัวลำภู", "อุดรธานี", "อุบลราชธานี", "อำนาจเจริญ",
    ],
  },
  {
    id: "central",
    name: "ภาคกลาง",
    x: 205,
    y: 470,
    provinces: [
      "กรุงเทพมหานคร", "กาญจนบุรี", "จันทบุรี", "ฉะเชิงเทรา", "ชลบุรี", "ชัยนาท", "ตราด",
      "นครนายก", "นครปฐม", "นนทบุรี", "ปทุมธานี", "ประจวบคีรีขันธ์", "ปราจีนบุรี",
      "พระนครศรีอยุธยา", "เพชรบุรี", "ราชบุรี", "ลพบุรี", "ระยอง", "สมุทรปราการ",
      "สมุทรสงคราม", "สมุทรสาคร", "สระแก้ว", "สระบุรี", "สิงห์บุรี", "สุพรรณบุรี", "อ่างทอง",
    ],
  },
  {
    id: "south",
    name: "ภาคใต้",
    x: 178,
    y: 855,
    provinces: [
      "กระบี่", "ชุมพร", "ตรัง", "นครศรีธรรมราช", "นราธิวาส", "ปัตตานี", "พังงา", "พัทลุง",
      "ภูเก็ต", "ระนอง", "สงขลา", "สตูล", "สุราษฎร์ธานี", "ยะลา",
    ],
  },
];

export function regionOf(province: string): Region | undefined {
  return REGIONS.find((r) => r.provinces.includes(province));
}

/* ---------- province name placement ---------- */

/** Same maths as the --label-scale CSS variable in App.tsx (view width -> text scale). */
export const LABEL_BASE = 9.5;
export const labelFont = (w: number) => LABEL_BASE * Math.min(1, Math.max(0.3, w / 352));

/** Zoom steps (map view width) at which we try to reveal more names. Bigger width = further out. */
const LEVELS = [352, 320, 292, 266, 242, 220, 200, 182, 166, 150, 136, 122, 110, 100, 90, 80, 70];
/** Names the app cannot fit even at the deepest zoom still show once the map is this close. */
const LAST_RESORT = 60;

const MARKS = /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g; // Thai vowels / tone marks that sit above or below
const widthEm = (name: string) => name.replace(MARKS, "").length * 0.58;

type Pt = readonly [number, number];

function parseRings(path: string): Pt[][] {
  return path
    .split("M")
    .filter(Boolean)
    .map((seg) =>
      [...seg.matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)].map((m) => [Number(m[1]), Number(m[2])] as Pt),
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
  return Math.abs(a / 2);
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

export type ProvinceLabel = {
  name: string;
  /** visual centre of the name, inside the province (draw with dy .35em) */
  x: number;
  y: number;
  /** shown once the map view width is <= t (fades in over the 20 units before that) */
  t: number;
};

type Seed = { name: string; path: string; ax: number; ay: number };

/**
 * Decide where and at which zoom each province name appears. A name starts at the province anchor
 * point (always inside the province). Bigger provinces are placed first. A name appears at the first
 * zoom step where it roughly fits inside its own province and does not overlap a name that is
 * already placed; if the anchor is taken it may slide to the nearest free spot inside the province.
 */
export function layoutProvinceLabels(seeds: Seed[]): ProvinceLabel[] {
  const items = seeds.map((s) => {
    const rings = parseRings(s.path);
    const ring = rings.reduce((a, b) => (ringArea(b) > ringArea(a) ? b : a), rings[0]);
    const xs = ring.map((p) => p[0]);
    const ys = ring.map((p) => p[1]);
    const x0 = Math.min(...xs);
    const x1 = Math.max(...xs);
    const y0 = Math.min(...ys);
    const y1 = Math.max(...ys);
    // fallback spots: a coarse grid inside the province, nearest to the anchor first
    const step = Math.max(x1 - x0, y1 - y0) / 10;
    const spots: Pt[] = [[s.ax, s.ay]];
    for (let x = x0 + step / 2; x < x1; x += step) {
      for (let y = y0 + step / 2; y < y1; y += step) if (inside([x, y], ring)) spots.push([x, y]);
    }
    spots.sort(
      (a, b) => Math.hypot(a[0] - s.ax, a[1] - s.ay) - Math.hypot(b[0] - s.ax, b[1] - s.ay),
    );
    return {
      name: s.name,
      x: s.ax,
      y: s.ay,
      spots,
      area: rings.reduce((sum, r) => sum + ringArea(r), 0),
      /** width of the province: its name only shows once it (roughly) fits inside it */
      bw: x1 - x0,
      em: widthEm(s.name),
      t: 0,
    };
  });
  items.sort((a, b) => b.area - a.area || a.name.localeCompare(b.name));

  type Item = (typeof items)[number];
  const placed: Item[] = [];
  const clash = (x: number, y: number, em: number, f: number) => {
    const hw = (em * f) / 2 + 0.3 * f;
    const hh = 0.66 * f;
    return placed.some(
      (b) =>
        Math.abs(x - b.x) < hw + (b.em * f) / 2 + 0.3 * f && Math.abs(y - b.y) < hh + 0.66 * f,
    );
  };

  for (const w of LEVELS) {
    const f = labelFont(w);
    for (const it of items) {
      if (it.t || it.em * f > 1.4 * it.bw) continue;
      const spot = it.spots.find(([x, y]) => !clash(x, y, it.em, f));
      if (!spot) continue;
      [it.x, it.y] = spot;
      it.t = w;
      placed.push(it);
    }
  }
  for (const it of items) if (!it.t) it.t = LAST_RESORT;

  return items.map(({ name, x, y, t }) => ({ name, x, y, t }));
}
