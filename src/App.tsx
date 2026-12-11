import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import provinces from "./provinces.json";
import { FxAreas, FxIcons, provinceInfo, zoomTier } from "./DisasterFX";
import { MapLabels, regionOf } from "./MapLabels";
import { PersonThrower, PinMarkers, type Pin } from "./PersonPin";
import { RescueLayer, rescueRoute } from "./RescueRoute";
import {
  WorldMap,
  color as hazardColor,
  continentById,
  eventDisaster,
  eventLevel,
  events as worldEvents,
  eventTitle,
  type ContinentId,
  type HazardEvent,
} from "./WorldMap";

const icons: Record<string, ReactNode> = {
  map: (
    <>
      <path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15" />
    </>
  ),
  home: (
    <>
      <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />
      <path d="M9 21v-7h6v7" />
    </>
  ),
  news: (
    <>
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M8 8h8M8 12h8M8 16h5" />
    </>
  ),
  heart: (
    <path d="M20.8 5.7a5.3 5.3 0 0 0-7.5 0L12 7l-1.3-1.3a5.3 5.3 0 0 0-7.5 7.5L12 22l8.8-8.8a5.3 5.3 0 0 0 0-7.5Z" />
  ),
  user: (
    <>
      <circle cx="12" cy="7" r="4" />
      <path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2" />
    </>
  ),
  login: (
    <>
      <path d="M13 4h6a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6M3 12h12m-4-4 4 4-4 4" />
    </>
  ),
  arrow: <path d="M4 12h15m-6-6 6 6-6 6" />,
  right: <path d="m9 18 6-6-6-6" />,
  down: <path d="m6 9 6 6 6-6" />,
  back: <path d="m15 18-6-6 6-6" />,
  bell: (
    <>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
    </>
  ),
  water: (
    <>
      <path d="M12 2s-5 5.8-5 9a5 5 0 0 0 10 0c0-3.2-5-9-5-9ZM2 19c2 0 2-1.5 4-1.5S8 19 10 19s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5" />
    </>
  ),
  layers: (
    <>
      <path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  chat: (
    <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1.7-4.1A8.5 8.5 0 1 1 21 11.5ZM8 12h.01m4 0h.01m4 0h.01" />
  ),
  send: <path d="m22 2-7 20-4-9-9-4L22 2ZM22 2 11 13" />,
  locate: (
    <>
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="2" />
      <path d="M12 2v3m0 14v3M2 12h3m14 0h3" />
    </>
  ),
  route: <path d="m21 3-7.2 18-3.7-7.1L3 10.2 21 3Z" />,
  pin: (
    <>
      <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  cross: <path d="M12 5v14M5 12h14" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  trash: (
    <>
      <path d="M4 7h16M10 11v6M14 11v6" />
      <path d="m6 7 1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
    </>
  ),
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10" width="14" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
      <circle cx="12" cy="12" r="2" />
    </>
  ),
  check: <path d="m5 12 4 4L19 6" />,
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M8 3v4m8-4v4M3 10h18" />
    </>
  ),
  box: (
    <>
      <path d="m3 7 9-4 9 4v10l-9 4-9-4V7Zm0 0 9 4 9-4M12 11v10M7 5l10 4" />
    </>
  ),
  moon: <path d="M20.9 14.1A9 9 0 0 1 9.9 3.1a9 9 0 1 0 11 11Z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1m0-14-1 1M6 18l-1 1" />
    </>
  ),
  signal: <path d="M4 18v-3m5 3v-6m5 6V9m5 9V5" />,
  wifi: (
    <>
      <path d="M3 9a14 14 0 0 1 18 0M6 13a9 9 0 0 1 12 0m-9 3a4 4 0 0 1 6 0" />
      <circle cx="12" cy="19" r=".6" />
    </>
  ),
  battery: (
    <>
      <rect x="2" y="6" width="18" height="12" rx="3" />
      <path d="M22 10v4M5 9h12v6H5z" fill="currentColor" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5m0-8v.1" />
    </>
  ),
  edit: (
    <>
      <path d="m4 16-1 5 5-1L20 8l-4-4L4 16Zm10-10 4 4" />
    </>
  ),
  alert: (
    <>
      <path d="M12 3 2 20h20L12 3Zm0 6v4m0 3v.1" />
    </>
  ),
  phone: (
    <>
      <rect x="6" y="2" width="12" height="20" rx="3" />
      <path d="M10 18h4" />
    </>
  ),
};
function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icons[name]}
    </svg>
  );
}
function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" rx="15" fill="#FACC15" />
      <path d="M24 38s-13-9-13-18a13 13 0 1 1 26 0c0 9-13 18-13 18Z" fill="#fff" />
      <path
        d="M24 26.5 18.6 21a3.2 3.2 0 0 1 4.5-4.6l.9.9.9-.9a3.2 3.2 0 0 1 4.5 4.6Z"
        fill="#765605"
      />
    </svg>
  );
}

const screens = [
  { title: "เข้าสู่ระบบ", detail: "เริ่มต้นใช้งาน", icon: "login" },
  { title: "แผนที่ภัยพิบัติ", detail: "ดูความเสี่ยงใกล้คุณ", icon: "map" },
  { title: "ข่าวสารภัยพิบัติ", detail: "ติดตามสถานการณ์", icon: "news" },
  { title: "บริจาคและนัดรับ", detail: "ส่งต่อความช่วยเหลือ", icon: "heart" },
  { title: "บัญชีของฉัน", detail: "ดูประวัติการบริจาค", icon: "user" },
];
const disasters = ["น้ำท่วม", "แผ่นดินไหว", "พายุ", "ดินถล่ม"];
const foundation = ["มูลนิธิกระจกเงา", "สภากาชาดไทย"];
const news = [
  {
    title: "เชียงใหม่เฝ้าระวังน้ำปิง หลังฝนตกหนักต่อเนื่องหลายพื้นที่",
    source: "ไทยรัฐออนไลน์",
    time: "15 นาทีที่แล้ว",
    cat: "น้ำท่วม",
    body: "เจ้าหน้าที่เฝ้าติดตามระดับน้ำปิงและเตรียมจุดพักพิงชั่วคราว ขอให้ประชาชนในพื้นที่ลุ่มต่ำติดตามประกาศจากหน่วยงานท้องถิ่นอย่างใกล้ชิด",
  },
  {
    title: "เปิดจุดรับบริจาคสิ่งของเพื่อช่วยเหลือผู้ประสบภัยภาคเหนือ",
    source: "กรมป้องกันและบรรเทาสาธารณภัย",
    time: "1 ชั่วโมงที่แล้ว",
    cat: "ประกาศเตือนภัย",
    body: "ศูนย์ประสานงานเปิดรับน้ำดื่ม อาหารแห้ง และเสื้อผ้าสภาพดี เพื่อส่งต่อให้ครัวเรือนที่ได้รับผลกระทบ",
  },
  {
    title: "สำรวจถนนบนพื้นที่สูง หลังเกิดแรงสั่นสะเทือนในภาคเหนือ",
    source: "ไทยพีบีเอส",
    time: "3 ชั่วโมงที่แล้ว",
    cat: "แผ่นดินไหว",
    body: "ทีมสำรวจลงพื้นที่ตรวจสอบถนนและสิ่งปลูกสร้าง ประชาชนควรหลีกเลี่ยงเส้นทางที่มีประกาศปิดชั่วคราว",
  },
];
const labels = [
  ["แม่ฮ่องสอน", 59, 100],
  ["เชียงใหม่", 112, 165],
  ["เชียงราย", 209, 102],
  ["ลำพูน", 138, 208],
  ["ลำปาง", 199, 190],
  ["พะเยา", 254, 143],
  ["น่าน", 308, 166],
  ["แพร่", 256, 228],
  ["อุตรดิตถ์", 304, 260],
  ["ตาก", 130, 281],
  ["เมียนมา", 45, 246],
] as const;
const floodRiskGroups = [
  [],
  [
    "แม่ฮ่องสอน",
    "เชียงราย",
    "ลำพูน",
    "ลำปาง",
    "แพร่",
    "ตาก",
    "อุตรดิตถ์",
    "พิษณุโลก",
    "นนทบุรี",
    "ปทุมธานี",
    "สุพรรณบุรี",
    "กาฬสินธุ์",
    "มหาสารคาม",
    "พัทลุง",
    "ปัตตานี",
  ],
  [
    "พะเยา",
    "น่าน",
    "สุโขทัย",
    "นครสวรรค์",
    "พระนครศรีอยุธยา",
    "ขอนแก่น",
    "ร้อยเอ็ด",
    "นครศรีธรรมราช",
    "นราธิวาส",
  ],
  ["เชียงใหม่", "อุบลราชธานี", "สงขลา"],
];
const palettes = ["#fffcf7", "#f7ba9e", "#e47764", "#b8353c"];
const riskLabels = ["ความเสี่ยงต่ำ", "เฝ้าระวัง", "ความเสี่ยงปานกลาง", "ความเสี่ยงสูง"];
const provinceNames = provinces.map(([name]) => name).sort((a, b) => a.localeCompare(b, "th"));
const details = [
  "ระดับน้ำในแม่น้ำปิงสูงขึ้น เฝ้าระวังน้ำท่วมฉับพลันในพื้นที่ลุ่มต่ำ",
  "มีรายงานแรงสั่นสะเทือน ควรอยู่ห่างจากอาคารที่ได้รับความเสียหาย",
  "มีฝนตกหนักและลมกระโชกแรง ควรหลีกเลี่ยงการเดินทางที่ไม่จำเป็น",
  "ฝนสะสมต่อเนื่อง ควรหลีกเลี่ยงพื้นที่ลาดชันและติดตามประกาศ",
];
function riskFor(name: string, disaster: number) {
  if (disaster === 0)
    return Math.max(
      0,
      floodRiskGroups.findIndex((group) => group.includes(name)),
    );
  return ((provinces.findIndex(([n]) => n === name) * (disaster + 2) + disaster) % 11) % 4;
}
function Contours() {
  return (
    <svg className="contours" viewBox="0 0 710 810" fill="none" aria-hidden="true">
      {Array.from({ length: 17 }, (_, i) => (
        <path
          key={i}
          transform={`translate(${i * 12 - 92} ${i * 13 - 133})`}
          d="M783 177C644 25 557 71 469 139c-58 45-88 53-158 50-130-6-241 64-234 181 6 106 131 95 180 143 60 59 28 144 112 176 76 29 150-35 181-96 51-99 167-65 231-143 68-84 61-207 2-273Z"
        />
      ))}
    </svg>
  );
}

function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      from.current = value;
      setShown(value);
      return;
    }
    const start = from.current;
    const t0 = performance.now();
    const duration = 900;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      const v = Math.round(start + (value - start) * (1 - Math.pow(1 - p, 3)));
      from.current = v;
      setShown(v);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{shown.toLocaleString("th-TH")}</>;
}

type MapView = { cx: number; cy: number; w: number };
/** quarter-doublings of zoom: map labels are laid out again each time this changes */
const labelStep = (w: number, national: number) => Math.floor(Math.log2(national / w) * 4);
const mapMinWidth = 60;
const mapWorld = { x0: -40, x1: 635, y0: -10, y1: 1110 };
const nationalCenter = { cx: 297.5, cy: 563 };

function nationalWidth(aspect: number) {
  return Math.max(595, 1080 * aspect);
}

function clampMapView(v: MapView, aspect: number): MapView {
  const w = Math.min(Math.max(v.w, mapMinWidth), nationalWidth(aspect));
  const h = w / aspect;
  const fit = (c: number, size: number, lo: number, hi: number) =>
    hi - lo <= size ? (lo + hi) / 2 : Math.min(Math.max(c, lo + size / 2), hi - size / 2);
  return {
    w,
    cx: fit(v.cx, w, mapWorld.x0, mapWorld.x1),
    cy: fit(v.cy, h, mapWorld.y0, mapWorld.y1),
  };
}

function provinceCenter(name: string): [number, number] {
  const label = labels.find(([n]) => n === name);
  if (label) return [label[1], label[2]];
  const path = provinces.find(([n]) => n === name)?.[1] ?? "";
  const points = [...path.matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)];
  const mid = (axis: number) => {
    const coords = points.map((p) => Number(p[axis]));
    return (Math.min(...coords) + Math.max(...coords)) / 2;
  };
  return [mid(1), mid(2)];
}

/** The 77 province shapes. Memoised so panning / zooming the map never re-renders them. */
const ProvinceLayer = memo(function ProvinceLayer({
  risks,
  selected,
  onPick,
}: {
  risks: number[];
  selected: string | null;
  onPick: (name: string) => void;
}) {
  return (
    <>
      {provinceInfo.map((p) => {
        const sev = risks[p.i];
        return (
          <g key={p.name} className={`pv pv-${sev}`} style={{ "--d": p.delay } as CSSProperties}>
            <path
              className={`province sev-${sev}${sev === 0 ? " safe" : ""}${
                p.name === selected ? " selected" : ""
              }`}
              d={p.path}
              fill={palettes[sev]}
              onClick={() => onPick(p.name)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onPick(p.name);
                }
              }}
              tabIndex={0}
              role="button"
              aria-label={`${p.name} · ${riskLabels[sev]}`}
            />
          </g>
        );
      })}
    </>
  );
});

function App() {
  const [screen, setScreen] = useState(1);
  const [dark, setDark] = useState(false);
  const [disaster, setDisaster] = useState(0);
  const [province, setProvince] = useState("เชียงใหม่");
  const [sheet, setSheet] = useState(false);
  const [scope, setScope] = useState(0); // 0 ประเทศไทย, 1 ทั่วโลก (ลูกโลก 3 มิติ)
  const [event, setEvent] = useState<HazardEvent | null>(null);
  const [continent, setContinent] = useState<ContinentId | null>(null);
  const [focusTick, setFocusTick] = useState(0); // เพิ่มทุกครั้งที่กดเลือกทวีป เพื่อให้กดทวีปเดิมซ้ำแล้วลูกโลกหมุนกลับมาหา
  const [pins, setPins] = useState<Pin[]>([]);
  const [activePin, setActivePin] = useState<number | null>(null);
  const pinIdRef = useRef(0);
  const [view, setView] = useState<MapView | null>(null);
  const [aspect, setAspect] = useState(0.6);
  const viewRef = useRef<MapView | null>(null);
  const aspectRef = useRef(0.6);
  const boxWidthRef = useRef(380);
  const [boxWidth, setBoxWidth] = useState(380);
  const animRef = useRef(0);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const gestureRef = useRef<{
    sx: number;
    sy: number;
    view: MapView;
    moved: boolean;
    pinch?: { dist: number; mx: number; my: number };
  } | null>(null);
  const suppressClickRef = useRef(false);
  const hazardMapRef = useRef<HTMLDivElement>(null);
  const mapSvgRef = useRef<SVGSVGElement>(null);
  const mapRectRef = useRef<DOMRect | null>(null);
  const paintRafRef = useRef(0);
  const viewSigRef = useRef("");
  // while the map is being dragged / zoomed / flown we pause its decorative animations
  const interactRef = useRef({ drag: false, fly: false, wheelTimer: 0 });
  const chatButtonRef = useRef<HTMLButtonElement>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [routing, setRouting] = useState(false);
  const [filter, setFilter] = useState("ทั้งหมด");
  const [org, setOrg] = useState(0);
  const [donationMode, setDonationMode] = useState(0);
  const donationScrollRef = useRef<HTMLDivElement>(null);
  const donationDragRef = useRef<{ pointerId: number; y: number } | null>(null);
  const [items, setItems] = useState(["เสื้อผ้า"]);
  const [day, setDay] = useState("10 ธ.ค. 2569 • 10:00 - 12:00 น.");
  const [amountInput, setAmountInput] = useState("300");
  const amount = Number(amountInput);
  const validAmount = /^[0-9]+$/.test(amountInput) && Number.isSafeInteger(amount) && amount > 0;
  const formattedAmount = validAmount ? amount.toLocaleString("th-TH") : "";
  const [total, setTotal] = useState(1500);
  const [boxes, setBoxes] = useState(3);
  const [history, setHistory] = useState([
    {
      org: foundation[0],
      date: "2 ธ.ค. 2569",
      detail: "เสื้อผ้าและอาหารแห้ง · 3 กล่อง",
      status: "รถเข้ารับสิ่งของแล้ว",
      item: true,
    },
    {
      org: foundation[1],
      date: "25 พ.ย. 2569",
      detail: "บริจาคเงิน · 1,500 บาท",
      status: "บริจาคสำเร็จ",
      item: false,
    },
  ]);
  const [name, setName] = useState("สมชาย ใจดี");
  const [address, setAddress] = useState("แขวงลาดยาว เขตจตุจักร กรุงเทพมหานคร");
  const [alerts, setAlerts] = useState(true);
  const [signup, setSignup] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [modal, setModal] = useState<{ title: string; body: ReactNode } | null>(null);

  function currentView(): MapView {
    return viewRef.current ?? { ...nationalCenter, w: nationalWidth(aspectRef.current) };
  }
  // The map moves by writing the <svg> viewBox straight to the DOM, at most once per frame, instead of
  // re-rendering the whole App for every pointer / wheel event. React state is only touched when
  // something the UI actually shows changes (labels on/off, button states, badge tier).
  function paintViewNow() {
    paintRafRef.current = 0;
    const svg = mapSvgRef.current;
    if (!svg) return;
    const a = aspectRef.current;
    const c = currentView();
    const h = c.w / a;
    svg.setAttribute("viewBox", `${c.cx - c.w / 2} ${c.cy - h / 2} ${c.w} ${h}`);
    svg.style.setProperty("--label-scale", String(Math.min(1, Math.max(0.3, c.w / 352))));
    svg.style.setProperty("--map-px", String(c.w / boxWidthRef.current));
    svg.style.setProperty("--fx-u", `${c.w / 400}px`);
    svg.style.setProperty("--fx-s", String(c.w / 520));
  }
  function viewSignature(v: MapView | null) {
    const nat = nationalWidth(aspectRef.current);
    const w = v ? v.w : nat;
    return `${v !== null}|${v !== null && w < nat * 0.85}|${w > mapMinWidth + 0.5}|${zoomTier(w)}|${labelStep(w, nat)}`;
  }
  function commitView(next: MapView | null, immediate = false) {
    const a = aspectRef.current;
    const v = next && next.w < nationalWidth(a) - 0.5 ? clampMapView(next, a) : null;
    viewRef.current = v;
    if (immediate) {
      cancelAnimationFrame(paintRafRef.current);
      paintViewNow();
    } else if (!paintRafRef.current) {
      paintRafRef.current = requestAnimationFrame(paintViewNow);
    }
    const sig = viewSignature(v);
    if (sig !== viewSigRef.current) {
      viewSigRef.current = sig;
      setView(v);
    }
  }
  function mapRect(): DOMRect {
    let r = mapRectRef.current;
    if (!r) {
      r = hazardMapRef.current!.getBoundingClientRect();
      mapRectRef.current = r;
    }
    return r;
  }
  function syncInteracting() {
    const s = interactRef.current;
    hazardMapRef.current?.classList.toggle("interacting", s.drag || s.fly || s.wheelTimer !== 0);
  }
  function stopMapAnimation() {
    cancelAnimationFrame(animRef.current);
    if (interactRef.current.fly) {
      interactRef.current.fly = false;
      syncInteracting();
    }
  }
  function flyTo(target: MapView | null) {
    stopMapAnimation();
    const from = currentView();
    const to = target ?? { ...nationalCenter, w: nationalWidth(aspectRef.current) };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      commitView(target, true);
      return;
    }
    interactRef.current.fly = true;
    syncInteracting();
    const t0 = performance.now();
    const duration = 420;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      if (p >= 1) {
        interactRef.current.fly = false;
        syncInteracting();
        commitView(target, true);
        return;
      }
      const e = 1 - Math.pow(1 - p, 3);
      commitView(
        {
          w: from.w * Math.pow(to.w / from.w, e),
          cx: from.cx + (to.cx - from.cx) * e,
          cy: from.cy + (to.cy - from.cy) * e,
        },
        true,
      );
      animRef.current = requestAnimationFrame(tick);
    };
    animRef.current = requestAnimationFrame(tick);
  }
  // Zoom by `factor`, keeping the point at (fx, fy) — fractions of the map box — fixed.
  function zoomAt(factor: number, fx = 0.5, fy = 0.5) {
    const a = aspectRef.current;
    const v = currentView();
    const w = Math.min(nationalWidth(a), Math.max(mapMinWidth, v.w / factor));
    if (Math.abs(w - v.w) < 0.001) return;
    const px = v.cx - v.w / 2 + fx * v.w;
    const py = v.cy - v.w / a / 2 + fy * (v.w / a);
    commitView({ w, cx: px - (fx - 0.5) * w, cy: py - (fy - 0.5) * (w / a) });
  }
  function zoomStep(direction: number) {
    const v = currentView();
    const w = Math.min(
      nationalWidth(aspectRef.current),
      Math.max(mapMinWidth, direction > 0 ? v.w / 1.7 : v.w * 1.7),
    );
    flyTo({ ...v, w });
  }

  // keep the DOM viewBox in step with the ref after every render (React doesn't manage viewBox)
  useLayoutEffect(() => {
    paintViewNow();
  });

  useEffect(() => {
    const map = hazardMapRef.current;
    if (!map) return;

    const measure = () => {
      const r = map.getBoundingClientRect();
      mapRectRef.current = r;
      if (r.width < 1 || r.height < 1) return;
      aspectRef.current = r.width / r.height;
      boxWidthRef.current = r.width;
      setBoxWidth(r.width);
      setAspect(aspectRef.current);
      commitView(viewRef.current, true);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(map);
    const invalidateRect = () => {
      mapRectRef.current = null;
    };
    window.addEventListener("scroll", invalidateRect, true);
    window.addEventListener("resize", invalidateRect);

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      stopMapAnimation();
      const s = interactRef.current;
      if (!s.wheelTimer) mapRectRef.current = null; // first event of a burst: measure once
      window.clearTimeout(s.wheelTimer);
      s.wheelTimer = window.setTimeout(() => {
        s.wheelTimer = 0;
        syncInteracting();
      }, 160);
      syncInteracting();
      const r = mapRect();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? r.height : 1;
      if (!event.ctrlKey && Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
        // horizontal trackpad swipe pans the map
        const v = currentView();
        const scale = v.w / r.width;
        commitView({ ...v, cx: v.cx + event.deltaX * unit * scale });
        return;
      }
      const sensitivity = event.ctrlKey ? 0.01 : 0.0018;
      zoomAt(
        Math.exp(-event.deltaY * unit * sensitivity),
        (event.clientX - r.left) / r.width,
        (event.clientY - r.top) / r.height,
      );
    };

    map.addEventListener("wheel", handleWheel, { passive: false });
    // a finger lifted outside the map must still end the gesture
    const endOutside = (e: PointerEvent) => onMapPointerEnd(e);
    window.addEventListener("pointerup", endOutside);
    window.addEventListener("pointercancel", endOutside);
    return () => {
      observer.disconnect();
      map.removeEventListener("wheel", handleWheel);
      window.removeEventListener("scroll", invalidateRect, true);
      window.removeEventListener("resize", invalidateRect);
      window.removeEventListener("pointerup", endOutside);
      window.removeEventListener("pointercancel", endOutside);
      window.clearTimeout(interactRef.current.wheelTimer);
      interactRef.current.wheelTimer = 0;
      interactRef.current.drag = false;
      cancelAnimationFrame(paintRafRef.current);
      paintRafRef.current = 0;
      stopMapAnimation();
    };
  }, [screen]);

  function onMapPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if ((e.target as Element).closest("button")) return;
    stopMapAnimation();
    mapRectRef.current = null; // re-measure once per gesture, not once per move
    const pointers = pointersRef.current;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      gestureRef.current = { sx: e.clientX, sy: e.clientY, view: currentView(), moved: false };
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      gestureRef.current = {
        sx: 0,
        sy: 0,
        view: currentView(),
        moved: true,
        pinch: {
          dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
          mx: (a.x + b.x) / 2,
          my: (a.y + b.y) / 2,
        },
      };
      suppressClickRef.current = true;
      interactRef.current.drag = true;
      syncInteracting();
    }
  }
  function onMapPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    const pointers = pointersRef.current;
    const g = gestureRef.current;
    if (!g || !pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const el = e.currentTarget;
    const r = mapRect();
    const a = aspectRef.current;

    if (g.pinch && pointers.size >= 2) {
      const [p1, p2] = [...pointers.values()];
      const dist = Math.hypot(p1.x - p2.x, p1.y - p2.y) || 1;
      const mx = (p1.x + p2.x) / 2;
      const my = (p1.y + p2.y) / 2;
      const w = Math.min(
        nationalWidth(a),
        Math.max(mapMinWidth, g.view.w / (dist / g.pinch.dist)),
      );
      const sfx = (g.pinch.mx - r.left) / r.width;
      const sfy = (g.pinch.my - r.top) / r.height;
      const px = g.view.cx - g.view.w / 2 + sfx * g.view.w;
      const py = g.view.cy - g.view.w / a / 2 + sfy * (g.view.w / a);
      const mfx = (mx - r.left) / r.width;
      const mfy = (my - r.top) / r.height;
      commitView({ w, cx: px - (mfx - 0.5) * w, cy: py - (mfy - 0.5) * (w / a) });
      return;
    }

    const dx = e.clientX - g.sx;
    const dy = e.clientY - g.sy;
    if (!g.moved) {
      if (Math.hypot(dx, dy) < 6) return;
      g.moved = true;
      el.setPointerCapture(e.pointerId);
      el.classList.add("dragging");
    }
    if (!interactRef.current.drag) {
      interactRef.current.drag = true;
      syncInteracting();
    }
    const scale = g.view.w / r.width;
    commitView({ w: g.view.w, cx: g.view.cx - dx * scale, cy: g.view.cy - dy * scale });
  }
  function onMapPointerEnd(e: { pointerId: number }) {
    const pointers = pointersRef.current;
    if (!pointers.delete(e.pointerId)) return;
    const g = gestureRef.current;
    if (g?.moved) {
      suppressClickRef.current = true;
      setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
    }
    if (pointers.size === 1) {
      // pinch ended with one finger still down: continue as a pan from there
      const [rest] = [...pointers.values()];
      gestureRef.current = { sx: rest.x, sy: rest.y, view: currentView(), moved: true };
    } else {
      gestureRef.current = null;
      hazardMapRef.current?.classList.remove("dragging");
      interactRef.current.drag = false;
      syncInteracting();
    }
  }

  function go(next: number) {
    setScreen(next);
    setModal(null);
    setChatOpen(false);
    if (next === 0) setSignup(false);
  }
  function selectPin(pin: Pin) {
    setProvince(pin.province);
    setActivePin(pin.id);
    setSheet(true);
    setRouting(false);
    // when zoomed in, keep the pin visible after the detail sheet shrinks the map
    if (viewRef.current) flyTo({ cx: pin.x, cy: pin.y, w: viewRef.current.w });
  }
  function fitRoute(points: [number, number][]) {
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    flyTo({
      cx: (x0 + x1) / 2,
      cy: (y0 + y1) / 2,
      w: Math.max(mapMinWidth, (x1 - x0) * 2, (y1 - y0) * 2.6 * aspectRef.current),
    });
  }
  function dropPin(x: number, y: number, name: string) {
    const pin = { id: ++pinIdRef.current, x, y, province: name };
    setPins((all) => [...all, pin]);
    selectPin(pin);
  }
  function pickProvince(next: string) {
    setActivePin(null);
    setProvince(next);
    setSheet(true);
    const [x, y] = provinceCenter(next);
    flyTo({ cx: x, cy: y, w: Math.min(currentView().w, 224) });
    setRouting(false);
  }
  // จากลูกโลก เข้าแผนที่จังหวัด โดยเริ่มจากภาพทั้งประเทศแล้วซูมเข้า
  function enterProvince(name: string, from: HazardEvent | null = null) {
    setScope(0);
    setEvent(from);
    setContinent(null);
    if (from) setDisaster(eventDisaster(from));
    commitView(null, true);
    pickProvince(name);
  }
  function showRegionalMap() {
    flyTo({ cx: 181, cy: 162, w: Math.max(352, 308 * aspectRef.current) });
  }
  function resetMap() {
    setProvince("เชียงใหม่");
    showRegionalMap();
    setSheet(true);
    setRouting(false);
  }
  function donate() {
    if (donationMode === 0 && !validAmount) return;
    if (donationMode === 1 && !items.length) {
      setModal({ title: "กรุณาเลือกสิ่งของ", body: <p>เลือกสิ่งของที่ต้องการบริจาคอย่างน้อยหนึ่งรายการ</p> });
      return;
    }
    const item = donationMode === 1;
    if (item) setBoxes(boxes + 1);
    else setTotal(total + amount);
    setHistory([
      {
        org: foundation[org],
        date: item ? day.split(" • ")[0] : "8 ธ.ค. 2569",
        detail: item ? items.join(" · ") + " · 1 กล่อง" : `บริจาคเงิน · ${formattedAmount} บาท`,
        status: item ? "รอรถเข้ารับสิ่งของ" : "บริจาคสำเร็จ",
        item,
      },
      ...history,
    ]);
    setModal({
      title: item ? "นัดรับสิ่งของเรียบร้อย" : "ขอบคุณที่ร่วมบริจาค",
      body: (
        <>
          <p>
            {foundation[org]}
            {item ? ` จะเข้ารับสิ่งของวันที่ ${day}` : ` ได้รับยอดบริจาคตัวอย่าง ${formattedAmount} บาท`}
          </p>
          <button className="primary" onClick={() => go(4)}>
            ดูประวัติการบริจาค
          </button>
        </>
      ),
    });
  }
  const risks = useMemo(() => provinceInfo.map((p) => riskFor(p.name, disaster)), [disaster]);
  const pickRef = useRef(pickProvince);
  useLayoutEffect(() => {
    pickRef.current = pickProvince;
  });
  const onPickProvince = useCallback((name: string) => pickRef.current(name), []);
  const severity = riskFor(province, disaster);
  // the chosen pin if it is in this province, otherwise the newest pin there
  const navPin = sheet
    ? (pins.find((p) => p.id === activePin && p.province === province) ??
      [...pins].reverse().find((p) => p.province === province))
    : undefined;
  const route = navPin ? rescueRoute(navPin) : null;
  const provinceTitle = province === "กรุงเทพมหานคร" ? province : `จังหวัด${province}`;
  const nationalW = nationalWidth(aspect);
  const cur: MapView = view ?? { ...nationalCenter, w: nationalW };
  const zoomed = view !== null && view.w < nationalW * 0.85;
  const canZoomIn = cur.w > mapMinWidth + 0.5;
  const tier = zoomTier(cur.w);

  function header(title: string, sub?: string, action?: ReactNode) {
    return (
      <div className="screen-head">
        {screen === 1 && <Logo size={37} />}
        <div className="head-copy">
          <h2>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        {action}
      </div>
    );
  }
  return (
    <div className={`app ${dark ? "dark" : ""}`}>
      <header className="site-head">
        <div className="site-brand">
          <Logo size={42} />
          <div>
            <strong>ปันใจ</strong>
            <small>ช่วยเหลือและแจ้งเตือนภัยพิบัติ</small>
          </div>
        </div>
        <button
          className="theme-top"
          onClick={() => setDark(!dark)}
          aria-label={dark ? "เปิดโหมดสว่าง" : "เปิดโหมดมืด"}
          title={dark ? "เปิดโหมดสว่าง" : "เปิดโหมดมืด"}
        >
          <Icon key={String(dark)} name={dark ? "sun" : "moon"} size={18} />
        </button>
      </header>
      <main className="stage">
        <section className="intro" aria-label="เลือกหน้าตัวอย่าง">
          <div className="eyebrow">
            <span /> พื้นที่ปลอดภัยสำหรับทุกคน
          </div>
          <h1>
            ทุกภัยพิบัติ
            <br />
            <em>
              เราไม่ทิ้งกัน<span>.</span>
            </em>
          </h1>
          <p className="intro-copy">
            รู้ทันภัย ใกล้ความช่วยเหลือ และส่งต่อน้ำใจ
            <br />
            ให้ทุกการช่วยเหลือเริ่มต้นได้ในที่เดียว
          </p>
          <div className="flow-label">
            <span>สำรวจแอปปันใจ</span>
            <span>๕ หน้าจอ</span>
          </div>
          <div className="flow-list">
            {screens.map((s, i) => (
              <button
                key={s.title}
                className={`flow ${screen === i ? "current" : ""}`}
                onClick={() => go(i)}
                aria-current={screen === i ? "page" : undefined}
              >
                <span className="flow-icon">
                  <Icon name={s.icon} size={18} />
                </span>
                <span className="flow-name">{s.title}</span>
                <small>{s.detail}</small>
                <span className="flow-end">
                  <Icon name={screen === i ? "arrow" : "right"} size={16} />
                </span>
              </button>
            ))}
          </div>
        </section>
        <section className="showcase" aria-label="ตัวอย่างแอปปันใจ">
          <div className="halo" />
          <Contours />
          <div className="device-side side-one" />
          <div className="device-side side-two" />
          <div className={`device${screen === 3 ? " device-donation" : ""}`}>
            <div className="device-inner">
              <div className="status">
                <strong>9:41</strong>
                <div className="island" />
                <div className="status-icons">
                  <Icon name="signal" size={14} />
                  <Icon name="wifi" size={14} />
                  <Icon name="battery" size={17} />
                </div>
              </div>
              <div className={`screen screen-${screen}`} key={screen}>
                {screen === 0 && (
                  <div className="scroller login-screen">
                    <div className="login-brand">
                      <Logo size={68} />
                      <h2>ปันใจ</h2>
                      <p>ช่วยเหลือและแจ้งเตือนภัยพิบัติ</p>
                    </div>
                    <form
                      onSubmit={(e: FormEvent<HTMLFormElement>) => {
                        e.preventDefault();
                        if (signup) setName(String(new FormData(e.currentTarget).get("name")));
                        go(1);
                      }}
                    >
                      <h3>{signup ? "สมัครสมาชิก" : "ยินดีต้อนรับ"}</h3>
                      {signup && (
                        <label className="field">
                          <Icon name="user" size={18} />
                          <input
                            name="name"
                            placeholder="ชื่อและนามสกุล"
                            aria-label="ชื่อและนามสกุล"
                            required
                          />
                        </label>
                      )}
                      <label className="field">
                        <Icon name="mail" size={18} />
                        <input
                          placeholder="อีเมล หรือ เบอร์โทรศัพท์"
                          aria-label="อีเมล หรือ เบอร์โทรศัพท์"
                          required
                        />
                      </label>
                      <label className="field">
                        <Icon name="lock" size={18} />
                        <input
                          type={showPass ? "text" : "password"}
                          placeholder="รหัสผ่าน"
                          aria-label="รหัสผ่าน"
                          required
                        />
                        <button
                          type="button"
                          className="plain"
                          aria-label={showPass ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
                          onClick={() => setShowPass(!showPass)}
                        >
                          <Icon name="eye" size={18} />
                        </button>
                      </label>
                      <button className="primary" type="submit">
                        {signup ? "สมัครสมาชิก" : "เข้าสู่ระบบ"}
                      </button>
                    </form>
                    <div className="divider">หรือ</div>
                    <div className="socials">
                      {["LINE", "Facebook", "Google"].map((brand, i) => (
                        <button className={`social social-${i}`} key={brand} onClick={() => go(1)}>
                          <span aria-hidden="true">
                            {i === 0 ? (
                              <svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor">
                                <path d="M12 3C6.5 3 2 6.4 2 10.7c0 3.8 3.4 6.9 8 7.6.6.1 1 .4.8 1.2l-.2 1c-.1.5.3.7.8.4 4.1-2 10.6-6.2 10.6-10.2C22 6.4 17.5 3 12 3Z" />
                              </svg>
                            ) : i === 1 ? (
                              <svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor">
                                <path d="M14.6 22v-9h3l.5-3.5h-3.5V7.3c0-1 .3-1.7 1.8-1.7h1.9V2.5c-.3 0-1.5-.1-2.8-.1-2.8 0-4.7 1.7-4.7 4.8v2.3H7.6V13h3.2v9z" />
                              </svg>
                            ) : (
                              <svg viewBox="0 0 48 48" width="17" height="17">
                                <path
                                  fill="#4285f4"
                                  d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4 6.2v5.1h6.5c3.8-3.5 6.1-8.7 6.1-15Z"
                                />
                                <path
                                  fill="#34a853"
                                  d="M24 44c5.5 0 10.1-1.8 13.5-4.9L31 34a12.2 12.2 0 0 1-18.2-6.3H6.1v5.2A20 20 0 0 0 24 44Z"
                                />
                                <path
                                  fill="#fbbc05"
                                  d="M12.8 27.7a12 12 0 0 1 0-7.4v-5.2H6.1a20.1 20.1 0 0 0 0 17.8l6.7-5.2Z"
                                />
                                <path
                                  fill="#ea4335"
                                  d="M24 12.2c3 0 5.6 1 7.7 3l5.8-5.8A19.2 19.2 0 0 0 24 4 20 20 0 0 0 6.1 15.1l6.7 5.2A12 12 0 0 1 24 12.2Z"
                                />
                              </svg>
                            )}
                          </span>
                          เข้าสู่ระบบด้วย {brand}
                        </button>
                      ))}
                    </div>
                    <button className="signup" onClick={() => setSignup(!signup)}>
                      {signup ? "มีบัญชีแล้ว? เข้าสู่ระบบ" : "ยังไม่มีบัญชี? สมัครสมาชิก"}
                    </button>
                    <p className="login-note">ทดลองด้วยข้อมูลสมมติ ไม่ต้องใช้บัญชีจริง</p>
                  </div>
                )}
                {screen === 1 && (
                  <>
                    {header(
                      "ปันใจ",
                      "ช่วยเหลือและแจ้งเตือนภัยพิบัติ",
                      <button
                        className="icon-button bell"
                        aria-label="การแจ้งเตือน"
                        onClick={() =>
                          setModal({
                            title: "การแจ้งเตือนภัย",
                            body: (
                              <>
                                <span className="risk">ประกาศตัวอย่าง</span>
                                <p>เฝ้าระวังระดับน้ำปิงในจังหวัดเชียงใหม่ โปรดติดตามประกาศจากหน่วยงานท้องถิ่น</p>
                              </>
                            ),
                          })
                        }
                      >
                        <Icon name="bell" size={20} />
                        <i />
                      </button>,
                    )}
                    <div role="group" aria-label="ขอบเขตแผนที่" className="mx-4 mb-2 grid flex-none grid-cols-2 gap-1 rounded-xl bg-[var(--soft)] p-1">
                      {["ประเทศไทย", "ทั่วโลก"].map((label, i) => (
                        <button
                          key={label}
                          type="button"
                          aria-pressed={scope === i}
                          className={`rounded-lg py-1.5 text-[12px] font-bold ${scope === i ? "bg-[var(--surface)] shadow-sm" : "text-[var(--muted)]"}`}
                          onClick={() => {
                            setScope(i);
                            setEvent(null);
                            setContinent(null);
                            setRouting(false);
                          }}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <div className="disaster-control" style={scope ? { display: "none" } : undefined}>
                      <label>
                        <span className="water">
                          <Icon name="water" size={18} />
                        </span>
                        <span className="select-prefix">เลือกประเภทภัยพิบัติ:</span>
                        <select
                          value={disaster}
                          aria-label="เลือกประเภทภัยพิบัติ"
                          onChange={(e) => {
                            setDisaster(Number(e.target.value));
                            setRouting(false);
                          }}
                        >
                          {disasters.map((d, i) => (
                            <option key={d} value={i}>
                              {d}
                            </option>
                          ))}
                        </select>
                        <Icon name="down" size={15} />
                      </label>
                      <label className="province-picker">
                        <span className="water">
                          <Icon name="pin" size={17} />
                        </span>
                        <select
                          aria-label="เลือกจังหวัดเพื่อดูความเสี่ยง"
                          value={sheet ? province : ""}
                          onChange={(e) => pickProvince(e.target.value)}
                        >
                          <option value="" disabled>
                            เลือกจังหวัดเพื่อดูความเสี่ยง
                          </option>
                          {provinceNames.map((name) => (
                            <option key={name} value={name}>
                              {name} · {riskLabels[riskFor(name, disaster)]}
                            </option>
                          ))}
                        </select>
                        <Icon name="down" size={15} />
                      </label>
                    </div>
                    <div
                      className="hazard-map"
                      style={scope ? { display: "none" } : undefined}
                      ref={hazardMapRef}
                      onPointerDown={onMapPointerDown}
                      onPointerMove={onMapPointerMove}
                      onPointerUp={onMapPointerEnd}
                      onPointerCancel={onMapPointerEnd}
                      onClickCapture={(e) => {
                        if (suppressClickRef.current) {
                          e.stopPropagation();
                          e.preventDefault();
                        }
                      }}
                    >
                      <svg
                        ref={mapSvgRef}
                        className={`province-map fx-d-${disaster}`}
                        preserveAspectRatio="xMidYMid meet"
                        aria-label="แผนที่ความเสี่ยงรายจังหวัด"
                      >
                        <defs>
                          <pattern
                            id="terrain"
                            width="79"
                            height="78"
                            patternUnits="userSpaceOnUse"
                          >
                            <path
                              d="M-18 59C19 57 12 26 39 24S48 52 88 46M-18 69C24 66 19 37 40 35S52 61 88 55M-18 49C10 48 6 15 40 13S50 44 88 37"
                              fill="none"
                              stroke="#c4ceaf"
                              strokeWidth=".8"
                              opacity=".56"
                            />
                          </pattern>
                        </defs>
                        <rect x="-1500" y="-1500" width="3600" height="4600" fill="url(#terrain)" />
                        <ProvinceLayer
                          risks={risks}
                          selected={sheet ? province : null}
                          onPick={onPickProvince}
                        />
                        <FxAreas key={`a${disaster}`} disaster={disaster} risks={risks} />
                        <g className="map-roads">
                          <path d="M66 310Q52 264 94 223T111 134Q108 89 140 60L178 27M118 159Q149 162 162 182T195 195Q230 191 247 207T307 242M133 316Q168 290 163 254T199 190T211 116Q209 69 252 48M282 10Q266 80 288 118T307 170Q318 203 351 202" />
                          <path d="M13 167Q63 147 92 156T122 197Q144 219 147 259L166 319M173 26Q191 65 177 109T161 159M218 317Q226 283 224 257T245 214Q262 175 254 128T266 59" />
                        </g>
                        <FxIcons key={`i${disaster}`} disaster={disaster} risks={risks} tier={tier} />
                        <MapLabels
                          scale={(boxWidth / nationalW) * 2 ** (labelStep(cur.w, nationalW) / 4)}
                          boxWidth={boxWidth}
                          showRegions={cur.w > nationalW * 0.35}
                          selected={sheet ? province : null}
                          risks={risks}
                        />
                        {zoomed && (
                          <text className="map-label" x={45} y={246}>
                            เมียนมา
                          </text>
                        )}
                        {zoomed && (
                          <g className="map-markers" onClick={(e) => e.stopPropagation()}>
                            <circle cx="113" cy="192" r="14" fill="#3d86fc" opacity=".2" />
                            <circle className="user-pulse" cx="113" cy="192" r="14" fill="#3d86fc" />
                            <circle
                              cx="113"
                              cy="192"
                              r="7"
                              fill="#3479ed"
                              stroke="white"
                              strokeWidth="2.5"
                            />
                            <g transform="translate(58 203)">
                              <rect width="108" height="22" rx="6" fill="white" />
                              <text x="54" y="14.5" fill="#3b4a5b">
                                ตำแหน่งของคุณ
                              </text>
                            </g>
                          </g>
                        )}
                        <RescueLayer
                          pins={pins}
                          route={routing && sheet && route ? route.d : null}
                          onSelect={selectPin}
                        />
                        <PinMarkers pins={pins} active={navPin?.id ?? null} onSelect={selectPin} />
                      </svg>
                      <div className="map-tag">
                        <span /> {zoomed ? "แผนที่ความเสี่ยง" : "ความเสี่ยงทั่วประเทศ"}
                      </div>
                      <div className="map-tools">
                        <button
                          className="icon-button"
                          title="ซูมเข้า"
                          aria-label="ซูมเข้า"
                          disabled={!canZoomIn}
                          onClick={() => zoomStep(1)}
                        >
                          <Icon name="plus" size={18} />
                        </button>
                        <button
                          className="icon-button"
                          title="ซูมออก"
                          aria-label="ซูมออก"
                          disabled={view === null}
                          onClick={() => zoomStep(-1)}
                        >
                          <Icon name="minus" size={18} />
                        </button>
                        <button
                          className="icon-button"
                          title="ดูแผนที่ประเทศไทย"
                          aria-label="ดูแผนที่ประเทศไทย"
                          disabled={view === null && !sheet}
                          onClick={() => {
                            flyTo(null);
                            setSheet(false);
                            setRouting(false);
                          }}
                        >
                          <Icon name="layers" size={18} />
                        </button>
                        <button
                          className="icon-button"
                          title="กลับไปที่ตำแหน่งของคุณ"
                          aria-label="กลับไปที่ตำแหน่งของคุณ"
                          onClick={resetMap}
                        >
                          <Icon name="locate" size={18} />
                        </button>
                      </div>
                      <div className="map-bottom">
                        <div className="map-legend">
                          <span>เสี่ยงต่ำ</span>
                          <i />
                          <span>เสี่ยงสูง</span>
                        </div>
                        <button
                          ref={chatButtonRef}
                          className="chat-launcher"
                          aria-label="คุยกับผู้ช่วยปันใจ"
                          title="คุยกับผู้ช่วยปันใจ"
                          aria-haspopup="dialog"
                          aria-expanded={chatOpen}
                          onClick={() => setChatOpen(true)}
                        >
                          <Icon name="chat" size={23} />
                        </button>
                      </div>
                      <PersonThrower
                        mapRef={hazardMapRef}
                        svgRef={mapSvgRef}
                        describe={(name) => `${name} · ${riskLabels[riskFor(name, disaster)]}`}
                        onLand={dropPin}
                      />
                    </div>
                    {scope > 0 && (
                      <WorldMap
                        selected={event}
                        continent={continent}
                        focusTick={focusTick}
                        dark={dark}
                        onSelect={(e) => (e.province ? enterProvince(e.province, e) : setEvent(e))}
                        onProvince={enterProvince}
                        onContinent={(id) => {
                          // เลือกทวีป: เปิดรายละเอียดทวีป / กดมหาสมุทรหรือพื้นที่ว่าง (null): ยกเลิกการเลือกทั้งหมด
                          setContinent(id);
                          setEvent(null);
                          setFocusTick((t) => t + 1);
                        }}
                      />
                    )}
                    {scope > 0 && event && (
                      <section className="sheet rescue-sheet" aria-label="รายละเอียดเหตุการณ์">
                        <span className="grab" />
                        <div className="sheet-top">
                          <div className="sheet-kicker">
                            <span /> สถานการณ์ในพื้นที่ · ข้อมูลจำลอง
                          </div>
                          <button className="plain sheet-close" aria-label="ปิดรายละเอียด" onClick={() => setEvent(null)}>
                            <Icon name="close" size={15} />
                          </button>
                        </div>
                        <div className="province-title">
                          <h3>{event.place}</h3>
                          <span className={`risk risk-${eventLevel(event)}`}>
                            <span />
                            {riskLabels[eventLevel(event)]}
                          </span>
                        </div>
                        <p>{eventTitle(event)} ติดตามประกาศจากหน่วยงานในพื้นที่</p>
                      </section>
                    )}
                    {scope > 0 && !event && continent && (
                      <section className="sheet rescue-sheet" aria-label={`รายละเอียด${continentById[continent].name}`}>
                        <span className="grab" />
                        <div className="sheet-top">
                          <div className="sheet-kicker">
                            <span /> สถานการณ์ในทวีป · ข้อมูลจำลอง
                          </div>
                          <button className="plain sheet-close" aria-label="ปิดรายละเอียดทวีป" onClick={() => setContinent(null)}>
                            <Icon name="close" size={15} />
                          </button>
                        </div>
                        {(() => {
                          const list = worldEvents
                            .filter((e) => e.continent === continent)
                            .sort((a, b) => eventLevel(b) - eventLevel(a));
                          const top = list.length ? eventLevel(list[0]) : 0;
                          return (
                            <>
                              <div className="province-title">
                                <h3>{continentById[continent].name}</h3>
                                <span className={`risk risk-${top}`}>
                                  <span />
                                  {list.length ? `${list.length} เหตุการณ์ · ${riskLabels[top]}` : "ไม่มีเหตุการณ์"}
                                </span>
                              </div>
                              {list.length === 0 ? (
                                <p>ยังไม่มีเหตุการณ์ภัยพิบัติในข้อมูลจำลองของทวีปนี้ ติดตามประกาศจากหน่วยงานในพื้นที่</p>
                              ) : (
                                <ul className="mt-1.5 max-h-[104px] space-y-1 overflow-y-auto">
                                  {list.map((e) => (
                                    <li key={e.kind + e.place}>
                                      <button
                                        type="button"
                                        className="flex w-full items-center gap-2 rounded-lg bg-[var(--soft)] px-2.5 py-1.5 text-left text-[11.5px]"
                                        onClick={() => (e.province ? enterProvince(e.province, e) : setEvent(e))}
                                      >
                                        <b style={{ color: hazardColor[e.kind] }}>●</b>
                                        <span className="min-w-0 flex-1 truncate">
                                          <b>{e.place}</b> · {eventTitle(e)}
                                        </span>
                                        <span className={`risk risk-${eventLevel(e)}`}>
                                          <span />
                                          {riskLabels[eventLevel(e)]}
                                        </span>
                                      </button>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </>
                          );
                        })()}
                      </section>
                    )}
                    {scope === 0 && sheet && (
                      <section className="sheet rescue-sheet" aria-label="รายละเอียดพื้นที่">
                        <span className="grab" />
                        <div className="sheet-top">
                          <div className="sheet-kicker">
                            <span /> สถานการณ์ในพื้นที่ · ข้อมูลจำลอง
                          </div>
                          <button
                            className="plain sheet-close"
                            aria-label="ปิดรายละเอียดพื้นที่"
                            onClick={() => setSheet(false)}
                          >
                            <Icon name="close" size={15} />
                          </button>
                        </div>
                        <div className="province-title" key={province}>
                          <div>
                            <h3>{provinceTitle}</h3>
                            <small className="province-region">{regionOf(province)}</small>
                          </div>
                          <span className={`risk risk-${severity}`}>
                            <span />
                            {riskLabels[severity]}
                          </span>
                        </div>
                        <p>
                          {severity === 0
                            ? "ยังไม่มีรายงานความเสียหายรุนแรง ควรติดตามประกาศจากหน่วยงานท้องถิ่น"
                            : province === "เชียงใหม่"
                              ? details[disaster]
                              : `เฝ้าระวัง${disasters[disaster]}ในพื้นที่ และติดตามประกาศจากหน่วยงานท้องถิ่น`}
                        </p>
                        {event?.province === province && disaster === eventDisaster(event) && (
                          <div className="distance">
                            <Icon name="alert" size={14} />
                            {eventTitle(event)} (จำลอง)
                          </div>
                        )}
                        {navPin && route ? (
                          <>
                            <div className="distance justify-between">
                              <span>จุดช่วยเหลือจำลอง · ประมาณ {route.km} กม.</span>
                              <button
                                type="button"
                                className="pin-delete"
                                aria-label="ลบปักหมุด"
                                onClick={() => {
                                  setPins((all) => all.filter((p) => p.id !== navPin.id));
                                  setActivePin(null);
                                  setRouting(false);
                                }}
                              >
                                <Icon name="trash" size={13} />
                                ลบปักหมุด
                              </button>
                            </div>
                            {routing && (
                              <div className="distance" role="status">
                                <Icon name="route" size={14} />
                                จากหมุดไปทาง{route.direction} (เส้นจำลอง ไม่ใช่ถนนจริง)
                              </div>
                            )}
                            <button
                              className="primary"
                              onClick={() => {
                                if (!routing) fitRoute(route.points);
                                setRouting(!routing);
                              }}
                            >
                              <Icon name="route" size={17} />
                              {routing ? "หยุดแสดงเส้นทาง" : "นำทางไปจุดช่วยเหลือ"}
                            </button>
                          </>
                        ) : (
                          <div className="distance">
                            <Icon name="pin" size={14} />
                            โยนคนปักหมุดในจังหวัดนี้เพื่อนำทางไปจุดช่วยเหลือ
                          </div>
                        )}
                      </section>
                    )}
                  </>
                )}
                {screen === 2 && (
                  <>
                    {header("ข่าวสารภัยพิบัติ", "ติดตามข่าวและประกาศจากหน่วยงาน")}
                    <div className="filter-row">
                      {["ทั้งหมด", "น้ำท่วม", "แผ่นดินไหว", "ประกาศเตือนภัย"].map((f) => (
                        <button
                          key={f}
                          className={filter === f ? "active" : ""}
                          aria-pressed={filter === f}
                          onClick={() => setFilter(f)}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                    <div className="scroller news-list">
                      {news.map(
                        (n, i) =>
                          (filter === "ทั้งหมด" || filter === n.cat) && (
                            <button
                              className={`news-card news-${i}`}
                              key={n.title}
                              onClick={() =>
                                setModal({
                                  title: n.title,
                                  body: (
                                    <>
                                      <img
                                        className="article-image"
                                        src={`${import.meta.env.BASE_URL}relief-${i}.jpg`}
                                        alt="ภาพประกอบข่าวจำลอง"
                                      />
                                      <span className="source">{n.source}</span>
                                      <p>{n.body}</p>
                                      <small>ข่าวตัวอย่างเพื่อสาธิตหน้าจอ</small>
                                    </>
                                  ),
                                })
                              }
                            >
                              <img src={`${import.meta.env.BASE_URL}relief-${i}.jpg`} alt="ภาพประกอบข่าวจำลอง" />
                              <div>
                                <span className="source">{n.source}</span>
                                <h3>{n.title}</h3>
                                <small>
                                  <Icon name="clock" size={12} />
                                  {n.time}
                                </small>
                              </div>
                            </button>
                          ),
                      )}
                    </div>
                  </>
                )}
                {screen === 3 && (
                  <div
                    ref={donationScrollRef}
                    className="scroller donation-screen overscroll-y-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent-ink)]"
                    role="region"
                    aria-label="บริจาคและนัดรับ"
                    tabIndex={0}
                  >
                    {header("บริจาคและนัดรับ", "ส่งต่อความช่วยเหลือผ่านมูลนิธิใกล้คุณ")}
                    <DonationMap org={org} onSelectOrg={setOrg} />

                    <section className="sheet donation-sheet">
                      <div
                        className="flex h-6 cursor-grab select-none items-center justify-center active:cursor-grabbing"
                        aria-hidden="true"
                        onPointerDown={(event) => {
                          const scroller = donationScrollRef.current;
                          if (
                            !scroller || event.pointerType !== "mouse" || event.button !== 0 ||
                            scroller.scrollHeight <= scroller.clientHeight
                          ) return;
                          event.currentTarget.setPointerCapture(event.pointerId);
                          donationDragRef.current = { pointerId: event.pointerId, y: event.clientY };
                        }}
                        onPointerMove={(event) => {
                          const scroller = donationScrollRef.current;
                          const drag = donationDragRef.current;
                          if (scroller && drag?.pointerId === event.pointerId) {
                            scroller.scrollTop += drag.y - event.clientY;
                            drag.y = event.clientY;
                          }
                        }}
                        onLostPointerCapture={(event) => {
                          if (donationDragRef.current?.pointerId === event.pointerId) {
                            donationDragRef.current = null;
                          }
                        }}
                      >
                        <span className="h-1 w-[34px] rounded-full bg-[var(--muted)] opacity-40" />
                      </div>

                      <h4 className="step-title">1. เลือกมูลนิธิ</h4>
                      <div className="org-cards" role="group" aria-label="เลือกมูลนิธิ">
                        {foundation.map((f, i) => (
                          <button
                            key={f}
                            className={`org-card ${org === i ? "active" : ""}`}
                            aria-pressed={org === i}
                            onClick={() => setOrg(i)}
                          >
                            <Icon name="heart" size={16} />
                            <span>{f}</span>
                          </button>
                        ))}
                      </div>

                      <h4 className="step-title">2. เลือกวิธีบริจาค</h4>
                      <div className="segmented">
                        {["บริจาคเงิน", "บริจาคสิ่งของ"].map((m, i) => (
                          <button
                            key={m}
                            className={i === donationMode ? "active" : ""}
                            aria-pressed={i === donationMode}
                            onClick={() => setDonationMode(i)}
                          >
                            {m}
                          </button>
                        ))}
                      </div>

                      <h4 className="step-title">3. รายละเอียด</h4>
                      {donationMode === 1 ? (
                        <>
                          <p className="amount-note">
                            รถของ{foundation[org]} จะเข้ารับสิ่งของถึงบ้านคุณ
                          </p>
                          <div className="checks" role="group" aria-label="สิ่งของที่ต้องการบริจาค">
                            {["เสื้อผ้า", "อาหารแห้ง", "น้ำดื่ม"].map((item) => (
                              <label key={item} className={items.includes(item) ? "checked" : ""}>
                                <input
                                  type="checkbox"
                                  checked={items.includes(item)}
                                  onChange={() =>
                                    setItems(
                                      items.includes(item)
                                        ? items.filter((x) => x !== item)
                                        : [...items, item],
                                    )
                                  }
                                />
                                {item}
                              </label>
                            ))}
                          </div>
                          <label className="schedule-label">
                            วันที่รถเข้ารับสิ่งของ
                            <div className="schedule">
                              <Icon name="calendar" size={18} />
                              <select value={day} onChange={(e) => setDay(e.target.value)}>
                                {[
                                  "10 ธ.ค. 2569 • 10:00 - 12:00 น.",
                                  "11 ธ.ค. 2569 • 13:00 - 15:00 น.",
                                  "12 ธ.ค. 2569 • 09:00 - 11:00 น.",
                                ].map((d) => (
                                  <option key={d}>{d}</option>
                                ))}
                              </select>
                              <Icon name="down" size={14} />
                            </div>
                          </label>
                        </>
                      ) : (
                        <>
                          <p className="amount-note">เลือกยอดบริจาคตัวอย่าง ไม่มีการชำระเงินจริง</p>
                          <div className="checks amounts" role="group" aria-label="ยอดบริจาคที่แนะนำ">
                            {[100, 300, 500, 1000].map((a) => (
                              <button
                                key={a}
                                className={validAmount && a === amount ? "checked" : ""}
                                aria-pressed={validAmount && a === amount}
                                onClick={() => setAmountInput(String(a))}
                              >
                                {a.toLocaleString("th-TH")} บาท
                              </button>
                            ))}
                          </div>
                          <label className="amount-label" htmlFor="donation-amount">
                            หรือระบุจำนวนเงินเอง
                          </label>
                          <div className="field amount-field">
                            <input
                              id="donation-amount"
                              inputMode="numeric"
                              value={amountInput}
                              placeholder="กรอกจำนวนเงิน"
                              aria-invalid={amountInput !== "" && !validAmount}
                              aria-describedby={!validAmount ? "amount-help" : undefined}
                              onChange={(e) =>
                                setAmountInput(
                                  e.target.value.replace(/[๐-๙]/g, (digit) =>
                                    String(digit.charCodeAt(0) - 0x0e50),
                                  ),
                                )
                              }
                            />
                            <span>บาท</span>
                          </div>
                          {!validAmount && (
                            <p className="amount-note" id="amount-help">
                              กรุณากรอกจำนวนเต็มตั้งแต่ 1 บาทขึ้นไป
                            </p>
                          )}
                        </>
                      )}

                      <div className="donate-bar">
                        <button
                          className="primary"
                          onClick={donate}
                          disabled={donationMode === 0 && !validAmount}
                        >
                          <Icon name={donationMode ? "calendar" : "heart"} size={17} />
                          {donationMode
                            ? "ยืนยันนัดรับสิ่งของ"
                            : validAmount
                              ? `ยืนยันบริจาค ${formattedAmount} บาท`
                              : "ยืนยันยอดบริจาค"}
                        </button>
                      </div>
                    </section>
                  </div>
                )}
                {screen === 4 && (
                  <>
                    {header("บัญชีของฉัน", "จัดการข้อมูลและการบริจาคของคุณ")}
                    <div className="scroller account-screen">
                      <div className="profile">
                        <div className="avatar">
                          <Icon name="user" size={30} />
                        </div>
                        <div>
                          <h3>
                            {name}{" "}
                            <span className="verified" title="ยืนยันตัวตนแล้ว">
                              <Icon name="check" size={11} />
                            </span>
                          </h3>
                          <p>สมาชิกผู้แบ่งปัน</p>
                        </div>
                      </div>
                      <button
                        className="theme-row"
                        role="switch"
                        aria-checked={dark}
                        onClick={() => setDark(!dark)}
                      >
                        <Icon key={String(dark)} name={dark ? "moon" : "sun"} size={18} />
                        <span>โหมดสี: {dark ? "เหลือง-ดำ" : "เหลือง-ขาว"}</span>
                        <span className="switch" />
                      </button>
                      <div className="stats">
                        <div>
                          <Icon name="heart" size={18} />
                          <span>ยอดบริจาครวม</span>
                          <strong>
                            <CountUp value={total} /> <small>บาท</small>
                          </strong>
                        </div>
                        <div>
                          <Icon name="box" size={18} />
                          <span>สิ่งของที่บริจาคแล้ว</span>
                          <strong>
                            <CountUp value={boxes} /> <small>กล่อง</small>
                          </strong>
                        </div>
                      </div>
                      <h3 className="history-title">ประวัติการบริจาคของฉัน</h3>
                      <div className="history-list">
                        {history.map((h, i) => (
                          <div
                            className="history-card"
                            key={`${h.org}|${h.date}|${h.detail}|${history.slice(i + 1).filter((x) => x.org === h.org && x.date === h.date && x.detail === h.detail).length}`}
                          >
                            <div className="history-icon">
                              <Icon name={h.item ? "box" : "heart"} size={16} />
                            </div>
                            <div>
                              <strong>{h.org}</strong>
                              <p>{h.detail}</p>
                              <small>{h.date}</small>
                              <span className="history-status">{h.status}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="menu-list">
                        {[
                          {
                            title: "แก้ไขโปรไฟล์",
                            icon: "edit",
                            action: () =>
                              setModal({
                                title: "แก้ไขโปรไฟล์",
                                body: (
                                  <form
                                    onSubmit={(e) => {
                                      e.preventDefault();
                                      setName(String(new FormData(e.currentTarget).get("name")));
                                      setModal(null);
                                    }}
                                  >
                                    <label className="field">
                                      <input
                                        name="name"
                                        defaultValue={name}
                                        aria-label="ชื่อและนามสกุล"
                                        required
                                      />
                                    </label>
                                    <button className="primary">บันทึก</button>
                                  </form>
                                ),
                              }),
                          },
                          {
                            title: "ที่อยู่สำหรับเข้ารับสิ่งของ",
                            icon: "pin",
                            action: () =>
                              setModal({
                                title: "ที่อยู่สำหรับเข้ารับสิ่งของ",
                                body: (
                                  <form
                                    onSubmit={(e) => {
                                      e.preventDefault();
                                      setAddress(
                                        String(new FormData(e.currentTarget).get("address")),
                                      );
                                      setModal(null);
                                    }}
                                  >
                                    <label className="field">
                                      <input
                                        name="address"
                                        defaultValue={address}
                                        aria-label="ที่อยู่"
                                        required
                                      />
                                    </label>
                                    <button className="primary">บันทึก</button>
                                  </form>
                                ),
                              }),
                          },
                          {
                            title: "ตั้งค่าการแจ้งเตือนภัย",
                            icon: "bell",
                            action: () =>
                              setModal({
                                title: "ตั้งค่าการแจ้งเตือนภัย",
                                body: (
                                  <>
                                    <p>การแจ้งเตือนภัย{alerts ? "เปิดอยู่" : "ปิดอยู่"}</p>
                                    <button
                                      className="primary"
                                      onClick={() => {
                                        setAlerts(!alerts);
                                        setModal(null);
                                      }}
                                    >
                                      {alerts ? "ปิดการแจ้งเตือน" : "เปิดการแจ้งเตือน"}
                                    </button>
                                  </>
                                ),
                              }),
                          },
                          { title: "ออกจากระบบ", icon: "login", action: () => go(0) },
                        ].map((m) => (
                          <button key={m.title} onClick={m.action}>
                            <Icon name={m.icon} size={17} />
                            {m.title}
                            <Icon name="right" size={15} />
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
              {screen !== 0 && (
                <nav className="bottom-nav" aria-label="เมนูหลัก">
                  {["หน้าแรก", "ข่าวสาร", "บริจาค", "บัญชีของฉัน"].map((label, i) => (
                    <button
                      className={screen === i + 1 ? "active" : ""}
                      aria-current={screen === i + 1 ? "page" : undefined}
                      key={label}
                      onClick={() => go(i + 1)}
                    >
                      <span>
                        <Icon name={["home", "news", "heart", "user"][i]} size={19} />
                      </span>
                      {label}
                    </button>
                  ))}
                </nav>
              )}
              <div className="home-indicator">
                <span />
              </div>
              {chatOpen && (
                <ChatPanel
                  onClose={() => {
                    setChatOpen(false);
                    chatButtonRef.current?.focus();
                  }}
                />
              )}
              {modal && (
                <div className="overlay" onClick={() => setModal(null)}>
                  <section
                    className="dialog"
                    role="dialog"
                    aria-modal="true"
                    aria-label={modal.title}
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") setModal(null);
                    }}
                  >
                    <button
                      className="icon-button"
                      aria-label="ปิด"
                      onClick={() => setModal(null)}
                      autoFocus
                    >
                      <Icon name="close" size={18} />
                    </button>
                    <h3>{modal.title}</h3>
                    {modal.body}
                  </section>
                </div>
              )}
            </div>
          </div>
          <div className="device-caption">
            <Icon name="phone" size={14} /> ตัวอย่างหน้าจอที่โต้ตอบได้
          </div>
        </section>
      </main>
      <footer className="site-footer">
        <span>
          <Icon name="info" size={15} /> ข้อมูลและเส้นทางจำลอง ไม่ใช่การแจ้งเตือนจริง
        </span>
        <span>ออกแบบเพื่อการช่วยเหลือที่เข้าถึงทุกคน</span>
      </footer>
    </div>
  );
}

const chatExamples = [
  {
    question: "ดูความเสี่ยงจังหวัด",
    topic: /เสี่ยง|จังหวัด|น้ำท่วม|แผ่นดินไหว|พายุ|ดินถล่ม/,
    reply: "แตะจังหวัดบนแผนที่ หรือเลือกชื่อจังหวัดจากเมนูด้านบน เพื่อดูระดับความเสี่ยงตามประเภทภัยพิบัติค่ะ",
  },
  {
    question: "หาจุดช่วยเหลือ",
    topic: /ช่วยเหลือ|เส้นทาง|ฉุกเฉิน/,
    reply: "โยนคนปักหมุดในจังหวัดที่ต้องการ แล้วกด «นำทางไปจุดช่วยเหลือ» เพื่อดูเส้นทางตัวอย่างนะคะ แผนที่นี้ไม่ใช่ข้อมูลสำหรับใช้เดินทางจริงค่ะ",
  },
  {
    question: "บริจาคอย่างไร",
    topic: /บริจาค|นัดรับ/,
    reply:
      "ไปที่เมนู «บริจาค» แล้วเลือกมูลนิธิ จากนั้นเลือกบริจาคเงินหรือนัดรับสิ่งของได้ค่ะ ไม่มีการชำระเงินจริงหรือส่งคำขอนัดรับในต้นแบบนี้",
  },
];

function ChatPanel({ onClose }: { onClose: () => void }) {
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState([
    {
      fromUser: false,
      text: "สวัสดีค่ะ ผู้ช่วยปันใจช่วยแนะนำวิธีดูความเสี่ยง หาจุดช่วยเหลือ หรือทดลองบริจาคได้ค่ะ อยากเริ่มจากเรื่องไหนคะ?",
    },
  ]);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [messages]);

  function send(text: string, reply?: string) {
    const message = text.trim();
    if (!message) return;
    const answer =
      reply ??
      chatExamples.find(({ topic }) => topic.test(message))?.reply ??
      "นี่เป็นบทสนทนาจำลองค่ะ ลองเลือกหัวข้อแนะนำด้านล่างเพื่อดูตัวอย่างคำตอบนะคะ";
    setMessages((current) => [
      ...current,
      { fromUser: true, text: message },
      { fromUser: false, text: answer },
    ]);
    setDraft("");
  }

  return (
    <div className="overlay chat-overlay" onClick={onClose}>
      <section
        className="chat-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="chat-title"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            onClose();
          }
          if (e.key !== "Tab") return;
          const controls = e.currentTarget.querySelectorAll<HTMLElement>(
            "button:not(:disabled), input",
          );
          const first = controls[0];
          const last = controls[controls.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          }
          if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }}
      >
        <header className="chat-header">
          <Logo size={38} />
          <div>
            <h3 id="chat-title">ผู้ช่วยปันใจ</h3>
            <p>ผู้ช่วยอัจฉริยะ · สนทนาจำลอง</p>
          </div>
          <button className="icon-button" aria-label="ปิดแชต" onClick={onClose} autoFocus>
            <Icon name="close" size={18} />
          </button>
        </header>
        <div className="chat-notice">
          <Icon name="info" size={14} /> ไม่ใช่ช่องทางติดต่อเจ้าหน้าที่หรือแจ้งเหตุฉุกเฉิน
        </div>
        <div className="chat-log" ref={logRef} role="log" aria-label="บทสนทนา">
          {messages.map(({ fromUser, text }, index) => (
            <div className={fromUser ? "chat-message from-user" : "chat-message"} key={index}>
              {!fromUser && <Logo size={23} />}
              <p>
                <span className="sr-only">{fromUser ? "คุณ: " : "ผู้ช่วยปันใจ: "}</span>
                {text}
              </p>
            </div>
          ))}
        </div>
        <div className="chat-suggestions" role="group" aria-label="คำถามแนะนำ">
          {chatExamples.map(({ question, reply }) => (
            <button key={question} onClick={() => send(question, reply)}>
              {question}
            </button>
          ))}
        </div>
        <form
          className="chat-form"
          onSubmit={(e) => {
            e.preventDefault();
            send(draft);
          }}
        >
          <input
            aria-label="ข้อความ"
            placeholder="พิมพ์ข้อความของคุณ"
            value={draft}
            maxLength={300}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button type="submit" aria-label="ส่งข้อความ" disabled={!draft.trim()}>
            <Icon name="send" size={17} />
          </button>
        </form>
      </section>
    </div>
  );
}

const donationMapZooms = [1, 1.25, 1.5, 2];
const donationMapLocation = { x: 195, y: 96 };

function DonationMap({ org, onSelectOrg }: { org: number; onSelectOrg: (org: number) => void }) {
  const [level, setLevel] = useState(0);
  const zoom = donationMapZooms[level];
  const width = 350 / zoom;
  const height = 145 / zoom;
  const x = (350 - width) / 2;
  const y = (145 - height) / 2;

  return (
    <div className="donation-map">
      <div className="absolute top-1/2 aspect-[350/145] w-full -translate-y-1/2">
        <StreetMap org={org} viewBox={`${x} ${y} ${width} ${height}`} />
        <span
          className="donation-you"
          style={{
            left: `${((donationMapLocation.x - x) / width) * 100}%`,
            top: `${((donationMapLocation.y - y) / height) * 100}%`,
          }}
        >
          <i />
          ตำแหน่งของคุณ
        </span>
      </div>
      {foundation.map((name, index) => (
        <button
          key={name}
          type="button"
          className={`org-pin ${index === 0 ? "org-zero" : "org-one"} ${org === index ? "active" : ""}`}
          onClick={() => onSelectOrg(index)}
          aria-pressed={org === index}
        >
          <Icon name="heart" size={13} />
          {name}
        </button>
      ))}
      <div
        role="group"
        aria-label="ปรับการซูมแผนที่บริจาค"
        className="absolute bottom-2 left-2 flex gap-0.5 rounded-lg bg-[var(--surface)] p-0.5 shadow-sm"
      >
        {[
          { direction: 1, icon: "plus", label: "ซูมเข้าแผนที่บริจาค" },
          { direction: -1, icon: "minus", label: "ซูมออกแผนที่บริจาค" },
        ].map(({ direction, icon, label }) => (
          <button
            key={icon}
            type="button"
            aria-label={label}
            disabled={level + direction < 0 || level + direction >= donationMapZooms.length}
            onClick={() =>
              setLevel((value) => Math.min(donationMapZooms.length - 1, Math.max(0, value + direction)))
            }
            className="grid size-8 place-items-center rounded-md hover:bg-[var(--pale)] disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent"
          >
            <Icon name={icon} size={15} />
          </button>
        ))}
        <span className="sr-only" aria-live="polite">{`ซูม ${zoom * 100}%`}</span>
      </div>
    </div>
  );
}

function StreetMap({ org, viewBox }: { org: number; viewBox: string }) {
  return (
    <svg className="block size-full" viewBox={viewBox} aria-hidden="true">
      <rect width="350" height="145" fill="var(--map-land)" />
      <path
        d="M0 8 58 25 90 1h68l-29 35-27 12-29 35-29 62H0ZM267 0h83v56l-65-8-34-23Z"
        fill="#dce5ca"
      />
      <g fill="none" stroke="#fffaf0" strokeWidth="5">
        <path d="m-10 117 87-39 49-11 54-55 33-15M-10 34l95 15 82 43 96 7 95 35M10 154l68-76L130-5M100 150l32-42 47-14 59-62 21-36M190 150l-9-47 50-38 61-3 69-22M237 149l1-56 30-42 70-20M316 147l-25-44 22-44 20-65M0 69l71-9 51-16 59 3 54-34 76-12" />
      </g>
      <path
        d="M-12 91c49-18 67 15 102 25s52-13 99-9 125 37 172 7"
        fill="none"
        stroke="#b2d9e4"
        strokeWidth="7"
      />
      <path
        d={org === 0 ? "M75 53 103 65 133 83 151 95 195 96" : "M275 51 246 64 231 83 219 96 195 96"}
        fill="none"
        stroke="#986400"
        strokeWidth="3.5"
        strokeDasharray="4 5"
        strokeLinecap="round"
      />
      <circle cx={donationMapLocation.x} cy={donationMapLocation.y} r="7" fill="#3479ed" stroke="white" strokeWidth="2.5" />
    </svg>
  );
}
export default App;
