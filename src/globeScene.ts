import {
  AmbientLight,
  BackSide,
  CanvasTexture,
  DirectionalLight,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PerspectiveCamera,
  Quaternion,
  Raycaster,
  Scene,
  Sphere,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { provinceAt } from "./DisasterFX";
import { continentById, eventLevel, eventRank, toProvinceMap, type ContinentId, type HazardEvent } from "./WorldMap";
import { buildBase, countryLabels, hitTest, paintHighlight } from "./worldGeo";

/* ลูกโลก 3 มิติ: ฉาก three.js + การลาก/ซูม/กด + ตำแหน่งจุดเหตุการณ์
   - render ตามต้องการ: วนเฟรมเฉพาะตอนมีอะไรเคลื่อนไหว (ลาก แรงเฉื่อย ease หมุนเอง) แล้วหยุดเอง
   - หยุดเมื่อแท็บถูกซ่อน หรือลูกโลกไม่อยู่ในจอ
   - จุดเหตุการณ์เป็น DOM (ปุ่ม + SVG) ที่ถูกย้ายตำแหน่งในเฟรมเดียวกับลูกโลก ไม่มี timer แยก
     ส่วนวงคลื่น/ฟ้าแลบเป็น CSS animation ล้วน
   - ชื่อประเทศเป็น DOM (span) แบบเดียวกัน: ซูมออกโชว์เฉพาะประเทศใหญ่ ซูมเข้าโชว์เพิ่ม
     ป้ายไม่ซ้อนกันเอง และไม่ทับจุดเหตุการณ์ */

const D2R = Math.PI / 180;
const FOV = 36; // องศา (แนวตั้ง)
const LAT_LIMIT = 85 * D2R;
const MIN_DIST = 1.7; // ใกล้สุด (รัศมีลูกโลก = 1) ไกลกว่านี้ texture จะเริ่มเบลอ
const MAX_OUT = 1.3; // ไกลสุด = ระยะพอดีจอ x ค่านี้
const ZOOMED_IN = 0.74; // ระยะ < พอดีจอ x ค่านี้ ถือว่าซูมเข้า (โชว์จุดทั้งหมด)
const IDLE_BEFORE_SPIN = 2400; // ms ที่ไม่มีการใช้งานก่อนเริ่มหมุนเอง
const SPIN_RATE = (4 * D2R) / 1000; // rad/ms (4 องศา/วินาที)
const SLOP = 6; // px ที่ขยับได้ก่อนนับเป็นการลาก ไม่ใช่การแตะ
const INERTIA_TAU = 220; // ms แรงเฉื่อยลดลงเหลือ 1/e ทุกช่วงนี้ (ค่าน้อย = หยุดเร็ว แรงเฉื่อยเล็กน้อย)
const START = { lon: 100.5 * D2R, lat: 13.5 * D2R }; // เริ่มที่ประเทศไทย

/** ขนาดไอคอนจุดเหตุการณ์ (px) ตามระดับ 0-3 */
export const MARKER_PX = [0, 20, 24, 28];

/* ชื่อประเทศ: ประเทศต้องกว้างบนจออย่างน้อย LABEL_FIT เท่าของความกว้างป้ายจึงจะโชว์ป้าย
   (ซูมเข้า = ประเทศกว้างขึ้น = โชว์ป้ายเพิ่ม) ทวีปที่เลือกอยู่ผ่อนเกณฑ์ให้เห็นชื่อมากขึ้น */
const LABEL_FIT = 0.7;
const LABEL_FIT_SELECTED = 0.4;
const LABEL_GAP = 3; // px ระหว่างป้ายกับป้าย / ป้ายกับจุดเหตุการณ์

const labelFont = (span: number, thailand: boolean) => (thailand ? 12.5 : span >= 0.5 ? 13 : span >= 0.22 ? 11.5 : 10.5);
// นับเฉพาะตัวอักษรที่กินที่ (สระบน/ล่างและวรรณยุกต์ไม่นับ) ประมาณจากจำนวนตัวอักษรแทนการวัดจาก DOM
// จึงไม่ต้องรอฟอนต์โหลดและไม่ทำให้เบราว์เซอร์ต้องคำนวณเลย์เอาต์
const THAI_MARKS = /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g;
const labelWidth = (name: string, fontPx: number) => name.replace(THAI_MARKS, "").length * fontPx * 0.6 + 4;

/** ป้าย "ไทย" มีจุดเหตุการณ์หลายจุดอยู่บนประเทศ จึงลองขยับป้ายไปรอบ ๆ ถ้าตรงกลางถูกจุดเหตุการณ์ทับ (px) */
const CENTERED: [number, number][] = [[0, 0]];
const THAILAND_NUDGES = (w: number): [number, number][] => [
  [0, 0],
  [0, 20],
  [0, -20],
  [w / 2 + 16, 0],
  [-(w / 2 + 16), 0],
  [0, 34],
  [0, -34],
];

export type GlobeCallbacks = {
  onProvince: (name: string) => void;
  onContinent: (id: ContinentId | null) => void;
};
export type GlobeState = { continent: ContinentId | null; selected: HazardEvent | null; dark: boolean; focus: number };
export type GlobeHandle = { sync: (s: GlobeState) => void; setEvents: (list: HazardEvent[]) => void; dispose: () => void };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const wrapRad = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** เวกเตอร์หนึ่งหน่วยของ lon/lat (เรเดียน) ในพิกัดของ SphereGeometry ของ three
    (lon 0 อยู่ที่ +x, lon -90 อยู่ที่ +z) */
const dirOf = (lon: number, lat: number, out = new Vector3()) =>
  out.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon));

/** จังหวัดที่อยู่ที่จุด lon/lat (องศา) หรือใกล้ที่สุด ใช้ตอนกดประเทศไทยบนลูกโลก (รูปร่างประเทศ 1:110m ไม่ตรงกับขอบจังหวัดเป๊ะ) */
function provinceNear(lon: number, lat: number): string {
  const find = (lo: number, la: number) => provinceAt(...toProvinceMap(lo, la));
  const direct = find(lon, lat);
  if (direct) return direct;
  for (const r of [0.12, 0.25, 0.45, 0.7, 1, 1.5]) {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const name = find(lon + r * Math.cos(a), lat + r * Math.sin(a));
      if (name) return name;
    }
  }
  return "เชียงใหม่";
}

export function createGlobe(
  host: HTMLElement,
  markerEls: (HTMLElement | null)[],
  cb: { current: GlobeCallbacks },
): GlobeHandle {
  const canvas = document.createElement("canvas");
  canvas.className = "wg-canvas";
  canvas.setAttribute("role", "img");
  canvas.setAttribute(
    "aria-label",
    "ลูกโลก 3 มิติแสดงชื่อประเทศ ลากเพื่อหมุน บีบนิ้วหรือเลื่อนล้อเมาส์เพื่อซูม แตะทวีปเพื่อดูรายละเอียด หรือเลือกทวีปจากปุ่มด้านบน",
  );
  host.appendChild(canvas);

  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 20);

  /* ----- ลูปแบบ on demand ----- */
  let raf = 0;
  let wakeTimer = 0;
  let last = 0;
  let needsDraw = true;
  let alive = true;
  let onScreen = true;
  let contextLost = false;
  const canRun = () => alive && onScreen && !contextLost && !document.hidden;

  function requestRender() {
    needsDraw = true;
    if (!raf && canRun()) raf = requestAnimationFrame(tick);
  }

  /* ----- ขนาดจอ ----- */
  let width = 1;
  let height = 1;
  let fitDist = 3.4; // ระยะกล้องที่เห็นลูกโลกพอดีจอ
  const view = { lon: START.lon, lat: START.lat, dist: fitDist };
  let sized = false;
  const maxDist = () => fitDist * MAX_OUT;

  function resize() {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    if (sized && w === width && h === height) return;
    const prevFit = fitDist;
    width = w;
    height = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const halfV = (FOV * D2R) / 2;
    const half = Math.min(halfV, Math.atan(Math.tan(halfV) * camera.aspect));
    fitDist = 1 / Math.sin(half * 0.9); // ลูกโลกกินพื้นที่ ~90% ของด้านที่แคบกว่า
    view.dist = sized ? clamp((view.dist * fitDist) / prevFit, MIN_DIST, maxDist()) : fitDist;
    sized = true;
    requestRender();
  }
  resize();

  /* ----- texture / วัสดุ ----- */
  // ความกว้าง texture: จอที่ละเอียดพอจึงใช้ 4096 ที่เหลือใช้ 2048 (ข้อมูล 1:110m หยาบอยู่แล้ว)
  const globeRadiusPx = 0.4 * Math.min(width, height) * dpr;
  const W = renderer.capabilities.maxTextureSize >= 4096 && 2 * Math.PI * globeRadiusPx > 2048 ? 4096 : 2048;
  const H = W / 2;
  const baseCanvas = buildBase(W, H);
  const liveCanvas = document.createElement("canvas");
  liveCanvas.width = W;
  liveCanvas.height = H;
  const liveCtx2d = liveCanvas.getContext("2d");
  if (!liveCtx2d) throw new Error("canvas 2d is not available");
  const liveCtx: CanvasRenderingContext2D = liveCtx2d; // ชนิดไม่เป็น null เมื่อใช้ในฟังก์ชันด้านล่าง
  liveCtx.drawImage(baseCanvas, 0, 0);

  const texture = new CanvasTexture(liveCanvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const sphereGeo = new SphereGeometry(1, 96, 64);
  const globeMat = new MeshLambertMaterial({ map: texture });
  const globe = new Mesh(sphereGeo, globeMat);
  scene.add(globe);

  // ขอบบาง ๆ รอบลูกโลก: ทรงกลมหันด้านในที่ใหญ่กว่าเล็กน้อย เห็นเฉพาะวงนอกสุด
  const rimMat = new MeshBasicMaterial({ color: 0x8a9099, side: BackSide, transparent: true, opacity: 0.6, depthWrite: false });
  const rim = new Mesh(sphereGeo, rimMat);
  rim.scale.setScalar(1.014);
  scene.add(rim);

  // แสงอยู่กับที่ตามกล้อง (ลูกโลกหมุน แสงไม่หมุน) เงาจึงนุ่มและคงที่ ค่าคูณ PI เพราะ three รุ่นใหม่ใช้หน่วยแสงจริง
  scene.add(new AmbientLight(0xffffff, 0.62 * Math.PI));
  const key = new DirectionalLight(0xffffff, 0.5 * Math.PI);
  key.position.set(-1.4, 1.6, 2.6);
  scene.add(key);

  let dark = false;
  function applyTheme() {
    // โหมดสว่าง: ขอบเทาเข้มให้ลูกโลกสีขาวไม่กลืนพื้น / โหมดมืด: ขอบสว่างบาง ๆ
    rimMat.color.set(dark ? 0xe5e7eb : 0x8a9099);
    rimMat.opacity = dark ? 0.5 : 0.6;
  }

  /* ----- สถานะ ----- */
  let selectedC: ContinentId | null = null;
  let hoverC: ContinentId | null = null;
  let selectedEvent: HazardEvent | null = null;
  let lastFocus = 0;

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let reduced = motion.matches;

  let vLon = 0; // แรงเฉื่อย rad/ms
  let vLat = 0;
  let dragging = false;
  let interactAt = performance.now();
  let ease: null | { from: Vector3; to: Vector3; d0: number; d1: number; t0: number; dur: number } = null;

  /* ----- วาด texture ใหม่เมื่อไฮไลต์เปลี่ยน ----- */
  let paintTimer = 0;
  function paint() {
    window.clearTimeout(paintTimer);
    liveCtx.drawImage(baseCanvas, 0, 0);
    if (selectedC || hoverC) paintHighlight(liveCtx, W, H, selectedC, hoverC);
    texture.needsUpdate = true;
    requestRender();
  }

  /* ----- จุดเหตุการณ์ ----- */
  // ชุดเหตุการณ์เปลี่ยนได้ตอนใช้งาน (ข้อมูลจริงโหลดเสร็จ / สลับโหมด) จึงสร้างอาร์เรย์ใหม่ใน setEvents
  let events: HazardEvent[] = [];
  let n = 0;
  let evDir: Vector3[] = [];
  let order: number[] = [];
  let sx = new Float32Array(0);
  let sy = new Float32Array(0);
  let lastX = new Float32Array(0);
  let lastY = new Float32Array(0);
  let facing = new Uint8Array(0);
  let shown = new Uint8Array(0);
  let hidden = new Uint8Array(0); // 1 = ซ่อนอยู่ (ตรงกับ data-hide)
  const tmp = new Vector3();

  function updateMarkers() {
    const zMin = 1 / view.dist + 0.04; // ซีกหลัง/ใกล้ขอบลูกโลกไม่โชว์
    for (let i = 0; i < n; i++) {
      tmp.copy(evDir[i]).applyQuaternion(globe.quaternion);
      facing[i] = tmp.z > zMin ? 1 : 0;
      if (facing[i]) {
        tmp.multiplyScalar(1.004).project(camera);
        sx[i] = (tmp.x * 0.5 + 0.5) * width;
        sy[i] = (-tmp.y * 0.5 + 0.5) * height;
      }
    }
    shown.fill(0);
    if (selectedC) {
      // เลือกทวีป: โชว์ทุกเหตุการณ์ในทวีปนั้น
      for (let i = 0; i < n; i++) if (facing[i] && events[i].continent === selectedC) shown[i] = 1;
    } else if (view.dist < fitDist * ZOOMED_IN) {
      // ซูมเข้า: โชว์ทั้งหมดที่หันเข้าหากล้อง
      for (let i = 0; i < n; i++) if (facing[i]) shown[i] = 1;
    } else {
      // ซูมออก: เฉพาะระดับ >= 2 และไม่ให้ซ้อนกัน (เรียงตามความสำคัญ)
      const kept: number[] = [];
      for (const i of order) {
        const li = eventLevel(events[i]);
        if (!facing[i] || li < 2) continue;
        const ok = kept.every((j) => {
          const need = ((MARKER_PX[li] + MARKER_PX[eventLevel(events[j])]) / 2) * 0.95;
          return Math.hypot(sx[i] - sx[j], sy[i] - sy[j]) >= need;
        });
        if (ok) {
          shown[i] = 1;
          kept.push(i);
        }
      }
    }
    if (selectedEvent) {
      const i = events.indexOf(selectedEvent);
      if (i >= 0 && facing[i]) shown[i] = 1;
    }
    for (let i = 0; i < n; i++) {
      const el = markerEls[i];
      if (!el) continue;
      if (shown[i]) {
        if (Math.abs(sx[i] - lastX[i]) > 0.05 || Math.abs(sy[i] - lastY[i]) > 0.05) {
          el.style.transform = `translate3d(${sx[i].toFixed(1)}px, ${sy[i].toFixed(1)}px, 0)`;
          lastX[i] = sx[i];
          lastY[i] = sy[i];
        }
        if (hidden[i]) {
          el.removeAttribute("data-hide");
          hidden[i] = 0;
        }
      } else if (!hidden[i]) {
        el.setAttribute("data-hide", "");
        hidden[i] = 1;
      }
    }
  }

  /* ----- ชื่อประเทศ ----- */
  const labelLayer = document.createElement("div");
  labelLayer.className = "wg-labels";
  labelLayer.setAttribute("aria-hidden", "true"); // ข้อมูลเดียวกันอยู่ในปุ่มเลือกทวีป/แผ่นรายละเอียดแล้ว
  host.appendChild(labelLayer);
  const labels = countryLabels.map((c) => {
    const fontPx = labelFont(c.span, c.thailand);
    const el = document.createElement("span");
    el.className = c.thailand ? "wg-label wg-label-th" : "wg-label";
    el.setAttribute("data-hide", "");
    el.style.fontSize = `${fontPx}px`;
    el.textContent = c.name;
    labelLayer.appendChild(el);
    return {
      el,
      dir: dirOf(c.lon * D2R, c.lat * D2R),
      span: c.span,
      w: labelWidth(c.name, fontPx),
      h: fontPx * 1.4,
      continent: c.continent,
      thailand: c.thailand,
    };
  });
  const nl = labels.length;
  const lx = new Float32Array(nl);
  const ly = new Float32Array(nl);
  const lastLX = new Float32Array(nl).fill(-99999);
  const lastLY = new Float32Array(nl).fill(-99999);
  const lshown = new Uint8Array(nl);
  const lhidden = new Uint8Array(nl).fill(1);
  // สิ่งที่ป้ายใหม่ห้ามทับ: จุดเหตุการณ์ที่โชว์อยู่ + ป้ายที่วางไปแล้ว (จุดกลางและครึ่งกว้าง/ครึ่งสูง)
  // ขนาดขึ้นกับจำนวนเหตุการณ์ จึงสร้างใหม่ใน setEvents
  let ox = new Float32Array(nl);
  let oy = new Float32Array(nl);
  let ohw = new Float32Array(nl);
  let ohh = new Float32Array(nl);

  function setEvents(list: HazardEvent[]) {
    events = list;
    n = list.length;
    evDir = list.map((e) => dirOf(e.lon * D2R, e.lat * D2R));
    order = list.map((_, i) => i).sort((a, b) => eventRank(list[b]) - eventRank(list[a]));
    sx = new Float32Array(n);
    sy = new Float32Array(n);
    lastX = new Float32Array(n).fill(-99999);
    lastY = new Float32Array(n).fill(-99999);
    facing = new Uint8Array(n);
    shown = new Uint8Array(n);
    hidden = new Uint8Array(n).fill(1);
    ox = new Float32Array(n + nl);
    oy = new Float32Array(n + nl);
    ohw = new Float32Array(n + nl);
    ohh = new Float32Array(n + nl);
    // จุดที่ React ใช้ซ้ำ (key เดิม) อาจกำลังโชว์อยู่ ให้ซ่อนก่อนแล้วเฟรมถัดไปจะโชว์ตามเงื่อนไขปกติ
    for (let i = 0; i < n; i++) markerEls[i]?.setAttribute("data-hide", "");
    requestRender();
  }

  /** ต้องเรียกหลัง updateMarkers() เพราะใช้ตำแหน่ง/สถานะโชว์ของจุดเหตุการณ์ (sx, sy, shown) */
  function updateLabels() {
    const zMin = 1 / view.dist + 0.1; // ใกล้ขอบลูกโลก (ซีกหลังและขอบเฉียง) ไม่โชว์
    const pxPerRad = 1 / rotPerPx();
    lshown.fill(0);
    let kc = 0;
    for (let i = 0; i < n; i++) {
      if (!shown[i]) continue;
      const half = MARKER_PX[eventLevel(events[i])] / 2 + LABEL_GAP;
      ox[kc] = sx[i];
      oy[kc] = sy[i];
      ohw[kc] = half;
      ohh[kc] = half;
      kc++;
    }
    // เลือกทวีปอยู่: จัดป้ายของทวีปนั้นก่อน ป้ายของทวีปอื่นจะได้ไม่มาแย่งที่
    for (let pass = 0; pass < (selectedC ? 2 : 1); pass++) {
      for (let i = 0; i < nl; i++) {
        const L = labels[i];
        const inSelected = selectedC !== null && L.continent === selectedC;
        if (selectedC && inSelected !== (pass === 0)) continue;
        tmp.copy(L.dir).applyQuaternion(globe.quaternion);
        const z = tmp.z;
        if (z <= zMin) continue;
        // ประเทศไทยโชว์เสมอ (ตราบที่หันเข้าหากล้อง) ประเทศอื่นต้องใหญ่พอบนจอ
        const fit = inSelected ? LABEL_FIT_SELECTED : LABEL_FIT;
        if (!L.thailand && L.span * pxPerRad * Math.max(z, 0.4) < L.w * fit) continue;
        tmp.multiplyScalar(1.002).project(camera);
        const cx = (tmp.x * 0.5 + 0.5) * width;
        const cy = (-tmp.y * 0.5 + 0.5) * height;
        const hw = L.w / 2 + LABEL_GAP;
        const hh = L.h / 2 + 1;
        for (const [dx, dy] of L.thailand ? THAILAND_NUDGES(L.w) : CENTERED) {
          const x = Math.round(cx + dx);
          const y = Math.round(cy + dy);
          if (x - L.w / 2 < 0 || x + L.w / 2 > width || y - L.h / 2 < 0 || y + L.h / 2 > height) continue; // ไม่โชว์ป้ายที่ขอบจอตัดครึ่ง
          let free = true;
          for (let k = 0; k < kc; k++) {
            if (Math.abs(x - ox[k]) < hw + ohw[k] && Math.abs(y - oy[k]) < hh + ohh[k]) {
              free = false;
              break;
            }
          }
          if (!free) continue;
          ox[kc] = x;
          oy[kc] = y;
          ohw[kc] = hw;
          ohh[kc] = hh;
          kc++;
          lx[i] = x;
          ly[i] = y;
          lshown[i] = 1;
          break;
        }
      }
    }
    for (let i = 0; i < nl; i++) {
      const el = labels[i].el;
      if (lshown[i]) {
        if (lx[i] !== lastLX[i] || ly[i] !== lastLY[i]) {
          el.style.transform = `translate3d(${lx[i]}px, ${ly[i]}px, 0) translate(-50%, -50%)`;
          lastLX[i] = lx[i];
          lastLY[i] = ly[i];
        }
        if (lhidden[i]) {
          el.removeAttribute("data-hide");
          lhidden[i] = 0;
        }
      } else if (!lhidden[i]) {
        el.setAttribute("data-hide", "");
        lhidden[i] = 1;
      }
    }
  }

  /* ----- วาดเฟรม ----- */
  function draw() {
    camera.position.z = view.dist;
    globe.rotation.set(view.lat, -Math.PI / 2 - view.lon, 0);
    renderer.render(scene, camera);
    updateMarkers();
    updateLabels();
  }

  /* ----- ลูปแบบ on demand (ฟังก์ชัน tick อยู่ด้านล่าง) ----- */
  /** ผู้ใช้เพิ่งใช้งาน: หยุดหมุนเอง และนัดปลุกลูปให้เริ่มหมุนใหม่เมื่อว่างพอ */
  function touch() {
    interactAt = performance.now();
    window.clearTimeout(wakeTimer);
    if (!reduced) wakeTimer = window.setTimeout(requestRender, IDLE_BEFORE_SPIN + 60);
  }
  const spinning = (now: number) =>
    !reduced && !dragging && !ease && !selectedC && !selectedEvent && now - interactAt > IDLE_BEFORE_SPIN;

  function tick(now: number) {
    raf = 0;
    if (!canRun()) {
      last = 0;
      return;
    }
    const dt = last ? Math.min(now - last, 64) : 16;
    const spin = spinning(now);
    const coasting = !dragging && !ease && (Math.abs(vLon) > 2e-6 || Math.abs(vLat) > 2e-6);
    if (spin && !coasting && !needsDraw && dt < 32) {
      // หมุนเองช้า ๆ ใช้ ~30 เฟรม/วินาทีก็พอ
      raf = requestAnimationFrame(tick);
      return;
    }
    last = now;
    if (ease) {
      const t = clamp((now - ease.t0) / ease.dur, 0, 1);
      const k = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const ang = ease.from.angleTo(ease.to);
      const s = Math.sin(ang);
      if (ang < 1e-5) tmp.copy(ease.to);
      else if (s < 1e-3) tmp.copy(ease.from).lerp(ease.to, k).normalize();
      else tmp.copy(ease.from).multiplyScalar(Math.sin((1 - k) * ang) / s).addScaledVector(ease.to, Math.sin(k * ang) / s);
      view.lat = Math.asin(clamp(tmp.y, -1, 1));
      view.lon = Math.atan2(-tmp.z, tmp.x);
      view.dist = ease.d0 + (ease.d1 - ease.d0) * k;
      if (t >= 1) ease = null;
    } else if (coasting) {
      view.lon += vLon * dt;
      view.lat = clamp(view.lat + vLat * dt, -LAT_LIMIT, LAT_LIMIT);
      const decay = Math.exp(-dt / INERTIA_TAU);
      vLon *= decay;
      vLat *= decay;
      if (Math.abs(vLon) < 2e-6 && Math.abs(vLat) < 2e-6) vLon = vLat = 0;
    } else if (spin) {
      view.lon -= SPIN_RATE * dt; // หมุนตามทิศโลกจริง (ผิวเลื่อนจากซ้ายไปขวา)
    }
    view.lon = wrapRad(view.lon);
    draw();
    needsDraw = false;
    if (ease || coasting || spin) raf = requestAnimationFrame(tick);
    else last = 0;
  }

  /** หมุนแบบ ease ให้จุด lon/lat (เรเดียน) มาอยู่กลางจอ (และปรับระยะกล้องถ้ากำหนด) */
  function flyTo(lon: number, lat: number, dist = view.dist) {
    vLon = vLat = 0;
    const d1 = clamp(dist, MIN_DIST, maxDist());
    const toLat = clamp(lat, -LAT_LIMIT, LAT_LIMIT);
    if (reduced) {
      ease = null;
      view.lon = lon;
      view.lat = toLat;
      view.dist = d1;
      requestRender();
      return;
    }
    const from = dirOf(view.lon, view.lat);
    const to = dirOf(lon, toLat);
    ease = { from, to, d0: view.dist, d1, t0: performance.now(), dur: clamp(500 + from.angleTo(to) * 450, 500, 1100) };
    requestRender();
  }

  /* ----- การโต้ตอบ ----- */
  const rotPerPx = () => ((view.dist - 1) * Math.tan((FOV * D2R) / 2)) / (height / 2); // เรเดียน/พิกเซล ตรงกลางจอ
  const setDist = (d: number) => {
    view.dist = clamp(d, MIN_DIST, maxDist());
    requestRender();
  };

  const pointers = new Map<number, { x: number; y: number }>();
  let moved = false;
  let down = { x: 0, y: 0 };
  let prev = { x: 0, y: 0, t: 0 };
  let pinch: { d: number; dist: number } | null = null;

  const ndc = new Vector2();
  const ray = new Raycaster();
  const unitSphere = new Sphere(new Vector3(), 1);
  const hitPoint = new Vector3();
  const inverse = new Quaternion();

  /** จุดบนจอ -> lon/lat (เรเดียน) บนผิวลูกโลก (null = ไม่โดนลูกโลก) */
  function surfaceAt(cx: number, cy: number): { lon: number; lat: number } | null {
    const r = canvas.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    camera.updateMatrixWorld();
    ray.setFromCamera(ndc, camera);
    if (!ray.ray.intersectSphere(unitSphere, hitPoint)) return null;
    hitPoint.applyQuaternion(inverse.copy(globe.quaternion).invert());
    return { lon: Math.atan2(-hitPoint.z, hitPoint.x), lat: Math.asin(clamp(hitPoint.y, -1, 1)) };
  }

  function pick(cx: number, cy: number) {
    const p = surfaceAt(cx, cy);
    if (!p) return cb.current.onContinent(null); // พื้นที่ว่างรอบลูกโลก: ยกเลิกการเลือก
    const lon = p.lon / D2R;
    const lat = p.lat / D2R;
    const hit = hitTest(lon, lat, (6 * rotPerPx()) / D2R); // เผื่อนิ้วให้กดโดนประเทศไทยง่ายขึ้น ~6px
    if (!hit) return cb.current.onContinent(null); // มหาสมุทร: ยกเลิกการเลือก
    if (hit.thailand) return cb.current.onProvince(provinceNear(lon, lat));
    cb.current.onContinent(hit.continent);
  }

  let hoverStamp = 0;
  function hoverAt(cx: number, cy: number) {
    const now = performance.now();
    if (now - hoverStamp < 50) return;
    hoverStamp = now;
    const p = surfaceAt(cx, cy);
    const hit = p ? hitTest(p.lon / D2R, p.lat / D2R) : null;
    const id = hit ? hit.continent : null;
    if (id) canvas.dataset.over = "1";
    else delete canvas.dataset.over;
    if (id !== hoverC) {
      hoverC = id;
      window.clearTimeout(paintTimer);
      paintTimer = window.setTimeout(paint, 70); // รอให้เมาส์หยุดก่อนค่อยวาด texture ใหม่
    }
  }
  function hoverEnd() {
    delete canvas.dataset.over;
    if (hoverC) {
      hoverC = null;
      window.clearTimeout(paintTimer);
      paintTimer = window.setTimeout(paint, 70);
    }
  }

  function onDown(ev: PointerEvent) {
    if (ev.pointerType === "mouse" && ev.button !== 0) return;
    try {
      canvas.setPointerCapture(ev.pointerId);
    } catch {
      /* ไม่เป็นไร: ใช้งานต่อได้โดยไม่ capture */
    }
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    touch();
    ease = null;
    vLon = vLat = 0;
    if (pointers.size === 1) {
      dragging = true;
      moved = false;
      down = { x: ev.clientX, y: ev.clientY };
      prev = { x: ev.clientX, y: ev.clientY, t: ev.timeStamp };
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      moved = true;
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), dist: view.dist };
    }
    requestRender();
  }

  function onMove(ev: PointerEvent) {
    const p = pointers.get(ev.pointerId);
    if (!p) {
      if (ev.pointerType === "mouse" && !dragging) hoverAt(ev.clientX, ev.clientY);
      return;
    }
    p.x = ev.clientX;
    p.y = ev.clientY;
    touch();
    if (pointers.size >= 2 && pinch) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d > 0 && pinch.d > 0) setDist((pinch.dist * pinch.d) / d);
      return;
    }
    if (!dragging) return;
    if (!moved) {
      if (Math.hypot(ev.clientX - down.x, ev.clientY - down.y) <= SLOP) return;
      moved = true;
      prev = { x: down.x, y: down.y, t: ev.timeStamp - 16 };
    }
    const dx = ev.clientX - prev.x;
    const dy = ev.clientY - prev.y;
    const k = rotPerPx();
    const dLon = (-dx * k) / Math.max(Math.cos(view.lat), 0.25); // ใกล้ขั้วโลกต้องหมุน lon มากขึ้นเพื่อให้ผิวตามนิ้ว
    const dLat = dy * k;
    view.lon += dLon;
    view.lat = clamp(view.lat + dLat, -LAT_LIMIT, LAT_LIMIT);
    const dtMs = Math.max(1, ev.timeStamp - prev.t);
    vLon = clamp(0.6 * vLon + 0.4 * (dLon / dtMs), -0.01, 0.01);
    vLat = clamp(0.6 * vLat + 0.4 * (dLat / dtMs), -0.01, 0.01);
    prev = { x: ev.clientX, y: ev.clientY, t: ev.timeStamp };
    requestRender();
  }

  function onUp(ev: PointerEvent) {
    if (!pointers.delete(ev.pointerId)) return;
    try {
      canvas.releasePointerCapture(ev.pointerId);
    } catch {
      /* ignore */
    }
    touch();
    if (pointers.size === 1) {
      // เลิกบีบนิ้ว แล้วลากต่อด้วยนิ้วที่เหลือโดยไม่กระโดด
      const rest = [...pointers.values()][0];
      pinch = null;
      dragging = true;
      moved = true;
      prev = { x: rest.x, y: rest.y, t: ev.timeStamp };
      vLon = vLat = 0;
      return;
    }
    if (pointers.size > 0) return;
    dragging = false;
    pinch = null;
    if (ev.type === "pointerup" && !moved) {
      pick(ev.clientX, ev.clientY);
    } else if (reduced || ev.type === "pointercancel" || ev.timeStamp - prev.t > 80) {
      vLon = vLat = 0; // หยุดนิ่งก่อนปล่อย ไม่ต้องมีแรงเฉื่อย
    }
    requestRender();
  }

  function onWheel(ev: WheelEvent) {
    ev.preventDefault();
    touch();
    ease = null;
    const unit = ev.deltaMode === 1 ? 16 : ev.deltaMode === 2 ? 100 : 1;
    setDist(view.dist * Math.exp(ev.deltaY * unit * 0.0015));
  }

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  canvas.addEventListener("pointerleave", hoverEnd);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  const onLost = (e: Event) => {
    e.preventDefault();
    contextLost = true;
  };
  const onRestored = () => {
    contextLost = false;
    texture.needsUpdate = true;
    requestRender();
  };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);

  const resizeObs = new ResizeObserver(resize);
  resizeObs.observe(host);
  const visObs = new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1].isIntersecting;
    if (onScreen) {
      last = 0;
      requestRender();
    }
  });
  visObs.observe(host);
  const onVisibility = () => {
    last = 0;
    requestRender();
  };
  document.addEventListener("visibilitychange", onVisibility);
  const onMotion = () => {
    reduced = motion.matches;
    if (reduced) {
      vLon = vLat = 0;
      if (ease) {
        const to = ease.to;
        view.lat = Math.asin(clamp(to.y, -1, 1));
        view.lon = Math.atan2(-to.z, to.x);
        view.dist = ease.d1;
        ease = null;
      }
    } else touch();
    requestRender();
  };
  motion.addEventListener("change", onMotion);

  applyTheme();
  touch();
  requestRender();

  return {
    setEvents,
    sync(s) {
      if (s.dark !== dark) {
        dark = s.dark;
        applyTheme();
        requestRender();
      }
      const focusAgain = s.focus !== lastFocus; // กดเลือกทวีป (รวมทวีปเดิม) -> ต้องหมุนมาหา
      lastFocus = s.focus;
      if (s.continent !== selectedC) {
        selectedC = s.continent;
        paint();
        touch();
      }
      if (selectedC && focusAgain) {
        const c = continentById[selectedC];
        flyTo(c.lon * D2R, c.lat * D2R, Math.min(view.dist, fitDist * c.zoom));
      }
      if (s.selected !== selectedEvent) {
        selectedEvent = s.selected;
        touch();
        if (selectedEvent) {
          // ถ้าจุดนี้อยู่ไกลจากกลางจอ (เช่นเลือกจากรายการ) ให้หมุนไปหา
          const v = dirOf(selectedEvent.lon * D2R, selectedEvent.lat * D2R);
          if (v.applyQuaternion(globe.quaternion).z < 0.5) flyTo(selectedEvent.lon * D2R, selectedEvent.lat * D2R);
        }
        requestRender();
      }
    },
    dispose() {
      alive = false;
      cancelAnimationFrame(raf);
      window.clearTimeout(wakeTimer);
      window.clearTimeout(paintTimer);
      resizeObs.disconnect();
      visObs.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      motion.removeEventListener("change", onMotion);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("pointerleave", hoverEnd);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      sphereGeo.dispose();
      globeMat.dispose();
      rimMat.dispose();
      texture.dispose();
      renderer.dispose();
      renderer.forceContextLoss(); // คืน WebGL context ทันที (เบราว์เซอร์จำกัดจำนวน context)
      labelLayer.remove();
      baseCanvas.width = baseCanvas.height = 0;
      liveCanvas.width = liveCanvas.height = 0;
      canvas.remove();
    },
  };
}
