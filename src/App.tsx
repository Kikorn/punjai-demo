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
import punjaiLogo from "./assets/punjai-logo.png";
import punjaiMascot from "./assets/punjai-mascot.png";
import punjaiMascotPocket from "./assets/punjai-mascot-pocket.png";
import punjaiMascotThumbsUp from "./assets/punjai-mascot-thumbsup.png";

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
  qr: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <path d="M14 14h3v3h-3zM18 17h3v4h-4v-3M14 20h1M6.5 6.5h.01M17.5 6.5h.01M6.5 17.5h.01" />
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
    <img
      src={punjaiLogo}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      className="app-logo"
      style={{ width: size, height: size }}
    />
  );
}
function Mascot({ size = 40, className = "" }: { size?: number; className?: string }) {
  return (
    <img
      src={punjaiMascot}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      className={`app-mascot ${className}`.trim()}
      style={{ width: size, height: size }}
    />
  );
}
function buildQrMatrix(seedStr: string) {
  const size = 29;
  const dark = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const reserved = Array.from({ length: size }, () => Array<boolean>(size).fill(false));

  const setCell = (r: number, c: number, isDark: boolean) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return;
    dark[r][c] = isDark;
    reserved[r][c] = true;
  };

  const drawFinder = (r0: number, c0: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        if (dr === -1 || dr === 7 || dc === -1 || dc === 7) {
          setCell(r0 + dr, c0 + dc, false);
        } else {
          const outer = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          const inner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          setCell(r0 + dr, c0 + dc, outer || inner);
        }
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      setCell(22 + dr, 22 + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
    }
  }

  for (let i = 8; i <= size - 9; i++) {
    setCell(6, i, i % 2 === 0);
    setCell(i, 6, i % 2 === 0);
  }
  setCell(size - 8, 8, true);

  for (let r = 12; r <= 16; r++) {
    for (let c = 12; c <= 16; c++) {
      setCell(r, c, false);
    }
  }

  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (reserved[r][c]) continue;
      h += 0x6d2b79f5;
      let t = Math.imul(h ^ (h >>> 15), 1 | h);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      const val = ((t ^ (t >>> 14)) >>> 0) % 100;
      dark[r][c] = val < 52;
    }
  }

  let path = "";
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (dark[r][c]) path += `M${c} ${r}h1v1h-1z`;
    }
  }
  return path;
}
function DonateQrCode({ seed, size = 176 }: { seed: string; size?: number }) {
  const path = useMemo(() => buildQrMatrix(seed), [seed]);
  return (
    <svg
      width={size}
      height={size}
      viewBox="-2 -2 33 33"
      role="img"
      aria-label="QR Code สำหรับการบริจาค"
      className="qr-svg"
    >
      <rect x="-2" y="-2" width="33" height="33" rx="2" fill="#ffffff" />
      <path d={path} fill="#111827" shapeRendering="crispEdges" />
      <rect x="11.8" y="11.8" width="5.4" height="5.4" rx="1.2" fill="#ffffff" />
      <path
        d="M14.5 16.1s-1.8-1.1-1.8-2.2a1 1 0 0 1 1.8-.6 1 1 0 0 1 1.8.6c0 1.1-1.8 2.2-1.8 2.2z"
        fill="#facc15"
        stroke="#785300"
        strokeWidth="0.35"
      />
    </svg>
  );
}

const screens = [
  { title: "เข้าสู่ระบบ", detail: "เริ่มต้นใช้งาน", icon: "login" },
  { title: "แผนที่ภัยพิบัติ", detail: "ดูความเสี่ยงใกล้คุณ", icon: "map" },
  { title: "ข่าวสารภัยพิบัติ", detail: "ติดตามสถานการณ์", icon: "news" },
  { title: "ศูนย์รับบริจาค", detail: "บริจาคเงินใกล้ตำแหน่งคุณ", icon: "heart" },
  { title: "บัญชีของฉัน", detail: "ดูประวัติการบริจาค", icon: "user" },
  { title: "หน้าบริจาค", detail: "บริจาคผ่าน QR Code", icon: "qr" },
];
const disasters = ["น้ำท่วม", "แผ่นดินไหว", "พายุ", "ดินถล่ม"];
const money = (n: number) => n.toLocaleString("th-TH");

// ศูนย์รับบริจาค (มูลนิธิสมมุติ รับเฉพาะเงินบริจาค) เรียงจากใกล้ไปไกลตามตำแหน่งของผู้ใช้
const centers = [
  {
    id: 0,
    name: "มูลนิธิน้ำใจพร้อมช่วย",
    district: "จตุจักร",
    address: "ถนนพหลโยธิน แขวงจตุจักร เขตจตุจักร กรุงเทพมหานคร",
    distance: 0.8,
    hours: "ทุกวัน 08:30 – 17:00 น.",
    about:
      "มูลนิธิที่ระดมทุนช่วยครัวเรือนผู้ประสบอุทกภัยทั่วประเทศ เน้นส่งถุงยังชีพและน้ำดื่มสะอาดภายใน 48 ชั่วโมงหลังเกิดเหตุ",
    uses: ["ถุงยังชีพและน้ำดื่มสะอาด", "ค่าขนส่งทีมอาสาลงพื้นที่", "เครื่องกรองน้ำสำหรับชุมชน"],
    raised: 1284500,
    donors: 2146,
    goal: 2000000,
  },
  {
    id: 1,
    name: "มูลนิธิร่วมใจช่วยภัยพิบัติ",
    district: "ลาดพร้าว",
    address: "ถนนลาดพร้าว แขวงลาดพร้าว เขตลาดพร้าว กรุงเทพมหานคร",
    distance: 1.9,
    hours: "จันทร์ – ศุกร์ 09:00 – 16:30 น.",
    about:
      "ช่วยผู้ประสบแผ่นดินไหวและดินถล่ม ซ่อมแซมที่อยู่อาศัยเบื้องต้น และส่งวิศวกรอาสาไปตรวจความปลอดภัยของอาคาร",
    uses: ["วัสดุซ่อมแซมบ้านเรือนเบื้องต้น", "ค่าตรวจประเมินความปลอดภัยอาคาร", "เต็นท์และที่พักชั่วคราว"],
    raised: 962300,
    donors: 1538,
    goal: 1500000,
  },
  {
    id: 2,
    name: "มูลนิธิบ้านอุ่นใจ",
    district: "บางซื่อ",
    address: "ถนนกำแพงเพชร 2 แขวงบางซื่อ เขตบางซื่อ กรุงเทพมหานคร",
    distance: 3.2,
    hours: "ทุกวัน 09:00 – 18:00 น.",
    about: "ดูแลศูนย์พักพิงชั่วคราวสำหรับครอบครัวที่ต้องอพยพ มีที่นอน อาหารร้อน และมุมปลอดภัยสำหรับเด็ก",
    uses: ["อาหารและน้ำดื่มในศูนย์พักพิง", "ผ้าห่มและของใช้จำเป็น", "พื้นที่ปลอดภัยสำหรับเด็กและผู้สูงอายุ"],
    raised: 748900,
    donors: 1204,
    goal: 1000000,
  },
  {
    id: 3,
    name: "มูลนิธิรวมพลังอาสา",
    district: "ดินแดง",
    address: "ถนนวิภาวดีรังสิต แขวงดินแดง เขตดินแดง กรุงเทพมหานคร",
    distance: 4.6,
    hours: "จันทร์ – เสาร์ 08:00 – 16:00 น.",
    about: "เครือข่ายอาสากู้ภัยทางน้ำและทางบก ระดมทุนซื้ออุปกรณ์ช่วยชีวิตและฝึกอบรมอาสาสมัครใหม่",
    uses: ["เรือท้องแบนและเสื้อชูชีพ", "ไฟฉายและวิทยุสื่อสาร", "ค่าฝึกอบรมอาสาสมัคร"],
    raised: 531200,
    donors: 877,
    goal: 800000,
  },
  {
    id: 4,
    name: "มูลนิธิฟ้าใหม่เพื่อผู้ประสบภัย",
    district: "พญาไท",
    address: "ถนนพหลโยธิน แขวงสามเสนใน เขตพญาไท กรุงเทพมหานคร",
    distance: 6.1,
    hours: "จันทร์ – ศุกร์ 09:00 – 17:00 น.",
    about: "ช่วยฟื้นฟูชีวิตหลังภัยพิบัติ ทั้งทุนการศึกษาให้เด็กที่ได้รับผลกระทบและอุปกรณ์ทำมาหากินให้ครัวเรือน",
    uses: ["ทุนการศึกษาและอุปกรณ์การเรียน", "เครื่องมือประกอบอาชีพ", "ซ่อมแซมห้องเรียนที่เสียหาย"],
    raised: 417800,
    donors: 702,
    goal: 600000,
  },
  {
    id: 5,
    name: "มูลนิธิสายน้ำแห่งความหวัง",
    district: "ดอนเมือง",
    address: "ถนนสรงประภา แขวงดอนเมือง เขตดอนเมือง กรุงเทพมหานคร",
    distance: 8.4,
    hours: "ทุกวัน 08:30 – 16:30 น.",
    about: "ทำงานกับชุมชนริมน้ำ ติดตั้งระบบเตือนภัยน้ำหลากและให้ความรู้เรื่องการเตรียมพร้อมรับมืออุทกภัย",
    uses: ["เครื่องวัดระดับน้ำและไซเรนเตือนภัย", "คู่มือและอบรมชุมชน", "ถุงทรายและอุปกรณ์กั้นน้ำ"],
    raised: 356400,
    donors: 615,
    goal: 500000,
  },
  {
    id: 6,
    name: "มูลนิธิแผ่นดินเดียวกัน",
    district: "บางเขน",
    address: "ถนนรามอินทรา แขวงอนุสาวรีย์ เขตบางเขน กรุงเทพมหานคร",
    distance: 9.7,
    hours: "จันทร์ – เสาร์ 09:00 – 16:00 น.",
    about: "จัดหน่วยแพทย์และพยาบาลอาสาออกตรวจสุขภาพผู้ประสบภัยในพื้นที่ห่างไกล",
    uses: ["ยาสามัญและเวชภัณฑ์", "ค่าเดินทางหน่วยแพทย์เคลื่อนที่", "ชุดปฐมพยาบาลประจำชุมชน"],
    raised: 289600,
    donors: 498,
    goal: 400000,
  },
];
const nearestCenters = [...centers].sort((a, b) => a.distance - b.distance);
const recentDonors = [
  { who: "คุณนิภา ร.", amount: 500, time: "5 นาทีที่แล้ว" },
  { who: "ผู้ไม่ประสงค์ออกนาม", amount: 1000, time: "18 นาทีที่แล้ว" },
  { who: "คุณธนกร ว.", amount: 200, time: "42 นาทีที่แล้ว" },
  { who: "คุณมาลี ส.", amount: 300, time: "1 ชั่วโมงที่แล้ว" },
  { who: "ผู้ไม่ประสงค์ออกนาม", amount: 100, time: "2 ชั่วโมงที่แล้ว" },
];
const maxDonation = 1000000;

const newsCats = ["น้ำท่วม", "แผ่นดินไหว", "พายุ", "ดินถล่ม", "ประกาศเตือนภัย", "การช่วยเหลือ"] as const;
type NewsCat = (typeof newsCats)[number];
const catClass: Record<NewsCat, string> = {
  น้ำท่วม: "water",
  แผ่นดินไหว: "quake",
  พายุ: "storm",
  ดินถล่ม: "slide",
  ประกาศเตือนภัย: "alert",
  การช่วยเหลือ: "help",
};
type NewsItem = {
  title: string;
  source: string;
  time: string;
  cat: NewsCat;
  body: string;
  photo?: number; // ข่าวที่มีรูปถ่ายใน public/relief-N.jpg ที่เหลือใช้ภาพประกอบวาดตามหมวด
};
const news: NewsItem[] = [
  {
    title: "เชียงใหม่เฝ้าระวังน้ำปิง หลังฝนตกหนักต่อเนื่องหลายพื้นที่",
    source: "ไทยรัฐออนไลน์",
    time: "15 นาทีที่แล้ว",
    cat: "น้ำท่วม",
    body: "เจ้าหน้าที่เฝ้าติดตามระดับน้ำปิงและเตรียมจุดพักพิงชั่วคราว ขอให้ประชาชนในพื้นที่ลุ่มต่ำติดตามประกาศจากหน่วยงานท้องถิ่นอย่างใกล้ชิด",
    photo: 0,
  },
  {
    title: "เปิดจุดรับบริจาคสิ่งของเพื่อช่วยเหลือผู้ประสบภัยภาคเหนือ",
    source: "กรมป้องกันและบรรเทาสาธารณภัย",
    time: "1 ชั่วโมงที่แล้ว",
    cat: "ประกาศเตือนภัย",
    body: "ศูนย์ประสานงานเปิดรับน้ำดื่ม อาหารแห้ง และเสื้อผ้าสภาพดี เพื่อส่งต่อให้ครัวเรือนที่ได้รับผลกระทบ",
    photo: 1,
  },
  {
    title: "สำรวจถนนบนพื้นที่สูง หลังเกิดแรงสั่นสะเทือนในภาคเหนือ",
    source: "ไทยพีบีเอส",
    time: "3 ชั่วโมงที่แล้ว",
    cat: "แผ่นดินไหว",
    body: "ทีมสำรวจลงพื้นที่ตรวจสอบถนนและสิ่งปลูกสร้าง ประชาชนควรหลีกเลี่ยงเส้นทางที่มีประกาศปิดชั่วคราว",
    photo: 2,
  },
  {
    title: "พายุฝนฟ้าคะนองลมกระโชกแรง ต้นไม้ล้มทับสายไฟหลายจุด",
    source: "ศูนย์เตือนภัยปันใจ",
    time: "4 ชั่วโมงที่แล้ว",
    cat: "พายุ",
    body: "ลมกระโชกแรงพัดต้นไม้ล้มขวางถนนและทับสายไฟในหลายชุมชน เจ้าหน้าที่เร่งตัดต้นไม้และตัดกระแสไฟเพื่อความปลอดภัย ขอให้ประชาชนอยู่ห่างจากเสาไฟและสายไฟที่ขาด",
  },
  {
    title: "ฝนตกหนักภาคใต้ต่อเนื่อง เตือนน้ำป่าไหลหลากในพื้นที่ใกล้เชิงเขา",
    source: "ศูนย์ข้อมูลสถานการณ์น้ำ",
    time: "5 ชั่วโมงที่แล้ว",
    cat: "น้ำท่วม",
    body: "ปริมาณฝนสะสมสูงต่อเนื่องหลายวัน หมู่บ้านใกล้เชิงเขาและริมลำน้ำควรเตรียมพร้อมอพยพ เก็บของมีค่าไว้ที่สูง และติดตามประกาศจากผู้นำชุมชน",
  },
  {
    title: "พบรอยแยกบนไหล่เขา อาสาสมัครเตือนเสี่ยงดินถล่มหลังฝนสะสม",
    source: "เครือข่ายอาสาปันใจ",
    time: "6 ชั่วโมงที่แล้ว",
    cat: "ดินถล่ม",
    body: "ชาวบ้านพบรอยแยกบริเวณไหล่เขาหลังหมู่บ้าน อาสาสมัครแนะนำให้ย้ายออกจากบ้านที่อยู่ใต้เนินชั่วคราว จนกว่าเจ้าหน้าที่จะตรวจสอบเสร็จสิ้น",
  },
  {
    title: "เปิดศูนย์พักพิงชั่วคราวเพิ่ม 5 แห่ง รองรับผู้อพยพจากพื้นที่ลุ่มต่ำ",
    source: "ปันใจนิวส์",
    time: "7 ชั่วโมงที่แล้ว",
    cat: "การช่วยเหลือ",
    body: "ศูนย์พักพิงแห่งใหม่จัดเตรียมที่นอน อาหารร้อน และน้ำดื่มสะอาด พร้อมมุมสำหรับเด็กและผู้สูงอายุ ผู้ที่ต้องการที่พักสามารถติดต่อเจ้าหน้าที่ประจำศูนย์ได้ทุกวัน",
  },
  {
    title: "เตรียมกระเป๋าฉุกเฉิน 72 ชั่วโมง ก่อนภัยพิบัติมาถึง ต้องมีอะไรบ้าง",
    source: "ศูนย์เตือนภัยปันใจ",
    time: "9 ชั่วโมงที่แล้ว",
    cat: "ประกาศเตือนภัย",
    body: "ควรมีน้ำดื่ม อาหารแห้ง ไฟฉาย แบตเตอรี่สำรอง ยาประจำตัว และสำเนาเอกสารสำคัญใส่ถุงกันน้ำ วางไว้ในจุดที่หยิบได้ง่ายและบอกคนในบ้านให้รู้ตำแหน่ง",
  },
  {
    title: "ตรวจวัดแผ่นดินไหวขนาดเล็กต่อเนื่อง 3 ครั้ง ยังไม่พบรายงานความเสียหาย",
    source: "ทีมสำรวจธรณีวิทยา",
    time: "10 ชั่วโมงที่แล้ว",
    cat: "แผ่นดินไหว",
    body: "แรงสั่นไหวขนาดเล็กเกิดขึ้นต่อเนื่องในช่วงดึก ผู้เชี่ยวชาญระบุว่าเป็นการปรับตัวของรอยเลื่อนตามปกติ แต่ยังเฝ้าติดตามอย่างใกล้ชิดและขอให้ประชาชนไม่ตื่นตระหนก",
  },
  {
    title: "มรสุมแรงขึ้นในอ่าวไทย เรือเล็กควรงดออกจากฝั่งชั่วคราว",
    source: "ศูนย์เตือนภัยปันใจ",
    time: "12 ชั่วโมงที่แล้ว",
    cat: "พายุ",
    body: "คลื่นสูง 2 – 3 เมตรในบางช่วง ชาวประมงและผู้ประกอบการเรือท่องเที่ยวควรตรวจสอบประกาศก่อนออกเรือทุกครั้ง และเตรียมอุปกรณ์ชูชีพให้พร้อม",
  },
  {
    title: "ระดับน้ำเจ้าพระยาทรงตัว ยังไม่มีคำสั่งอพยพ แต่ขอให้เฝ้าระวัง",
    source: "ศูนย์ข้อมูลสถานการณ์น้ำ",
    time: "14 ชั่วโมงที่แล้ว",
    cat: "น้ำท่วม",
    body: "ระดับน้ำยังอยู่ต่ำกว่าคันกั้นน้ำ เจ้าหน้าที่ตรวจสอบแนวป้องกันตลอดวัน หากมีการเปลี่ยนแปลงจะแจ้งเตือนผ่านช่องทางของหน่วยงานทันที",
  },
  {
    title: "อาสาสมัครแจกถุงยังชีพ ให้ครัวเรือนที่ได้รับผลกระทบกว่า 800 หลังคาเรือน",
    source: "เครือข่ายอาสาปันใจ",
    time: "16 ชั่วโมงที่แล้ว",
    cat: "การช่วยเหลือ",
    body: "ทีมอาสาแบ่งสายส่งถุงยังชีพถึงบ้านที่เข้าถึงยาก โดยให้ความสำคัญกับครัวเรือนที่มีผู้สูงอายุ ผู้ป่วย และเด็กเล็กเป็นลำดับแรก",
  },
  {
    title: "ถนนสายรองถูกตัดขาดหลังดินสไลด์ เจ้าหน้าที่เร่งเปิดเส้นทาง",
    source: "ปันใจนิวส์",
    time: "เมื่อวาน",
    cat: "ดินถล่ม",
    body: "ดินและหินไหลลงปิดผิวถนนเป็นช่วงยาว รถบรรทุกเล็กผ่านไม่ได้ เจ้าหน้าที่ใช้รถแบ็กโฮเปิดเส้นทางและแนะนำให้ผู้เดินทางใช้เส้นทางอ้อมไปก่อน",
  },
  {
    title: "ซ้อมแผนอพยพแผ่นดินไหวในโรงเรียนและอาคารสูง ผู้ปกครองควรรู้อะไร",
    source: "ศูนย์เตือนภัยปันใจ",
    time: "เมื่อวาน",
    cat: "ประกาศเตือนภัย",
    body: "ควรซ้อมหมอบ ป้องกันศีรษะ และยึดเกาะที่กำบังเมื่อรู้สึกสั่นไหว รู้เส้นทางหนีไฟและจุดรวมพล และไม่ใช้ลิฟต์ขณะอพยพ",
  },
  {
    title: "แรงสั่นไหวระดับ 3 รับรู้ได้ในอาคารสูง ผู้เชี่ยวชาญแนะตรวจรอยร้าว",
    source: "ทีมสำรวจธรณีวิทยา",
    time: "เมื่อวาน",
    cat: "แผ่นดินไหว",
    body: "ผู้อาศัยในอาคารสูงรู้สึกถึงการสั่นไหวเล็กน้อยครู่หนึ่ง แนะนำให้ตรวจดูรอยร้าวบนผนังและเสา หากพบรอยร้าวผิดปกติให้แจ้งนิติบุคคลหรือวิศวกรตรวจสอบ",
  },
  {
    title: "หน่วยแพทย์เคลื่อนที่ออกตรวจสุขภาพผู้ประสบภัย พร้อมแจกยาสามัญประจำบ้าน",
    source: "ปันใจนิวส์",
    time: "2 วันที่แล้ว",
    cat: "การช่วยเหลือ",
    body: "ทีมแพทย์และพยาบาลอาสาตั้งจุดตรวจในชุมชนที่น้ำเพิ่งลด ให้บริการตรวจสุขภาพเบื้องต้น ทำแผล และแจกยาสามัญ โดยไม่มีค่าใช้จ่าย",
  },
  {
    title: "เตือนระวังโรคที่มากับน้ำท่วม ลุยน้ำแล้วควรล้างเท้าและทำให้แห้ง",
    source: "ศูนย์เตือนภัยปันใจ",
    time: "2 วันที่แล้ว",
    cat: "ประกาศเตือนภัย",
    body: "หลีกเลี่ยงการแช่น้ำนานโดยไม่จำเป็น สวมรองเท้าบู๊ตเมื่อต้องลุยน้ำ ล้างเท้าด้วยน้ำสะอาดและเช็ดให้แห้ง หากมีบาดแผลหรือมีไข้ควรไปพบแพทย์",
  },
  {
    title: "ชุมชนร่วมแรงล้างบ้านและซ่อมถนน หลังน้ำลดในหลายพื้นที่",
    source: "เครือข่ายอาสาปันใจ",
    time: "3 วันที่แล้ว",
    cat: "การช่วยเหลือ",
    body: "ชาวบ้านและอาสาสมัครช่วยกันขนโคลน ล้างบ้าน และซ่อมแซมถนนในชุมชน ขณะที่หน่วยงานท้องถิ่นเตรียมแจกวัสดุทำความสะอาดและสำรวจความเสียหายเพื่อประสานความช่วยเหลือ",
  },
];

function NewsThumb({ cat, seed, className }: { cat: NewsCat; seed: number; className?: string }) {
  const o = (seed % 4) * 5; // ขยับองค์ประกอบเล็กน้อย ให้ข่าวหมวดเดียวกันไม่หน้าตาเหมือนกันเป๊ะ
  let scene: ReactNode;
  switch (cat) {
    case "น้ำท่วม":
      scene = (
        <>
          <rect width="160" height="120" fill="#cfe3ee" />
          <ellipse cx={46 + o} cy="26" rx="26" ry="8" fill="#fff" opacity=".75" />
          <ellipse cx={118 - o} cy="38" rx="22" ry="6" fill="#fff" opacity=".6" />
          <g fill="#8d7f6c">
            <path d="M14 66V46l15-11 15 11v20z" />
            <path d="M100 66V50l13-10 13 10v16z" />
          </g>
          <path d="M0 64h160v56H0z" fill="#b48a55" />
          <path d="M0 76q10-6 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0v44H0z" fill="#a37641" />
          <path d="M0 94q10-6 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0v26H0z" fill="#8c6232" />
        </>
      );
      break;
    case "แผ่นดินไหว":
      scene = (
        <>
          <rect width="160" height="120" fill="#f1e4d1" />
          <circle cx={118 - o} cy="30" r="8" fill="none" stroke="#c4673a" strokeWidth="2.5" />
          <circle cx={118 - o} cy="30" r="16" fill="none" stroke="#c4673a" strokeWidth="2" opacity=".6" />
          <circle cx={118 - o} cy="30" r="25" fill="none" stroke="#c4673a" strokeWidth="1.6" opacity=".35" />
          <path d="M0 80h160v40H0z" fill="#b99a76" />
          <g fill="#8b775f">
            <rect x="20" y="42" width="28" height="38" />
            <path d="M62 80V56l18-8 8 32z" />
          </g>
          <g fill="#f1e4d1">
            <rect x="26" y="50" width="6" height="7" />
            <rect x="36" y="50" width="6" height="7" />
            <rect x="26" y="64" width="6" height="7" />
            <rect x="36" y="64" width="6" height="7" />
          </g>
          <path
            d="M96 80l-6 12 9 8-8 12 6 8"
            fill="none"
            stroke="#4a3722"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );
      break;
    case "พายุ":
      scene = (
        <>
          <rect width="160" height="120" fill="#55607a" />
          <g fill="#8a93a8">
            <ellipse cx={42 + o} cy="32" rx="32" ry="13" />
            <ellipse cx={92 + o / 2} cy="26" rx="38" ry="15" />
            <ellipse cx="128" cy="40" rx="26" ry="11" />
          </g>
          <path d="M86 42l-12 24h11l-9 26 22-32H87l9-18z" fill="#ffd84a" />
          <path
            d="M30 64l-5 14M48 70l-5 14M66 62l-5 14M110 64l-5 14M128 72l-5 14M146 62l-5 14"
            stroke="#cfe0f5"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity=".8"
          />
          <path d="M0 104h160v16H0z" fill="#3b4457" />
        </>
      );
      break;
    case "ดินถล่ม":
      scene = (
        <>
          <rect width="160" height="120" fill="#dfe8cf" />
          <circle cx={128 - o} cy="26" r="10" fill="#fff6c9" />
          <path d="M0 46L160 100v20H0z" fill="#7f9c5c" />
          <path d={`M${54 + o} 56l34 14-14 24-36-12z`} fill="#9b6a42" />
          <g fill="#7b6a58">
            <circle cx={86 + o} cy="82" r="5" />
            <circle cx={100 + o} cy="92" r="4" />
            <circle cx={72 + o} cy="94" r="3.4" />
          </g>
          <g fill="#4b7a3d">
            <path d="M16 74l7-16 7 16z" />
            <path d="M30 80l6-14 6 14z" />
            <path d="M128 104l7-16 7 16z" />
          </g>
        </>
      );
      break;
    case "ประกาศเตือนภัย":
      scene = (
        <>
          <rect width="160" height="120" fill="#fff0b8" />
          <circle cx="80" cy="64" r="52" fill="#ffe27a" opacity=".6" />
          <circle cx="80" cy="64" r="36" fill="#ffd54a" opacity=".7" />
          <path d="M80 26l34 60H46z" fill="#facc15" stroke="#785300" strokeWidth="4.5" strokeLinejoin="round" />
          <rect x="77.5" y="46" width="5" height="22" rx="2.5" fill="#785300" />
          <circle cx="80" cy="76" r="3.4" fill="#785300" />
        </>
      );
      break;
    default:
      scene = (
        <>
          <rect width="160" height="120" fill="#d9efe3" />
          <path d="M0 88h160v32H0z" fill="#a8d5be" />
          <circle cx={34 + o / 2} cy="54" r="8" fill="#3f8f6c" />
          <path d="M22 88V76a12 12 0 0 1 24 0v12z" fill="#3f8f6c" />
          <circle cx={126 - o / 2} cy="54" r="8" fill="#2f7a5a" />
          <path d="M114 88V76a12 12 0 0 1 24 0v12z" fill="#2f7a5a" />
          <rect x="54" y="42" width="52" height="46" rx="6" fill="#e6b565" />
          <path d="M54 58h52" stroke="#b9843a" strokeWidth="3" />
          <path d="M80 82s-13-7.5-13-15a7 7 0 0 1 13-3.5A7 7 0 0 1 93 67c0 7.5-13 15-13 15z" fill="#e0524a" />
        </>
      );
  }
  return (
    <svg
      className={className}
      viewBox="0 0 160 120"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="ภาพประกอบข่าวจำลอง"
    >
      {scene}
    </svg>
  );
}
function NewsMedia({ item, index, className = "" }: { item: NewsItem; index: number; className?: string }) {
  if (item.photo !== undefined) {
    return (
      <img
        className={className}
        src={`${import.meta.env.BASE_URL}relief-${item.photo}.jpg`}
        alt="ภาพประกอบข่าวจำลอง"
      />
    );
  }
  return <NewsThumb cat={item.cat} seed={index} className={`news-thumb ${className}`.trim()} />;
}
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
  const [splash, setSplash] = useState<"pocket" | "thumbs" | "fading" | "done">("pocket");
  const [screen, setScreen] = useState(0); // เริ่มที่หน้าล็อกอิน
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
  const [centerId, setCenterId] = useState<number | null>(null);
  const [donateStep, setDonateStep] = useState<null | "form" | "qr" | "success">(null);
  const [donateOrigin, setDonateOrigin] = useState<"list" | "detail">("list");
  const [qrSecondsLeft, setQrSecondsLeft] = useState(5);
  const [lastDonation, setLastDonation] = useState<{ org: string; amount: number; date: string } | null>(null);
  const [raised, setRaised] = useState(() => centers.map((c) => c.raised));
  const [donors, setDonors] = useState(() => centers.map((c) => c.donors));
  const lastCenterRef = useRef<number | null>(null);
  const [amountInput, setAmountInput] = useState("300");
  const amount = Number(amountInput);
  const validAmount =
    /^[0-9]+$/.test(amountInput) && Number.isSafeInteger(amount) && amount > 0 && amount <= maxDonation;
  const formattedAmount = validAmount ? money(amount) : "";
  const [total, setTotal] = useState(1500);
  const [history, setHistory] = useState([
    { org: centers[0].name, date: "2 ธ.ค. 2569", amount: 500, status: "บริจาคสำเร็จ" },
    { org: centers[1].name, date: "25 พ.ย. 2569", amount: 1000, status: "บริจาคสำเร็จ" },
  ]);
  const [name, setName] = useState("สมชาย ใจดี");
  const [address, setAddress] = useState("แขวงลาดยาว เขตจตุจักร กรุงเทพมหานคร");
  const [alerts, setAlerts] = useState(true);
  const [signup, setSignup] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [modal, setModal] = useState<{ title: string; body: ReactNode } | null>(null);

  useEffect(() => {
    if (splash === "done") return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (splash === "pocket") {
      const timer = window.setTimeout(() => setSplash("thumbs"), reduced ? 160 : 950);
      return () => window.clearTimeout(timer);
    }
    if (splash === "thumbs") {
      const timer = window.setTimeout(() => setSplash("fading"), reduced ? 180 : 1000);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => setSplash("done"), reduced ? 120 : 620);
    return () => window.clearTimeout(timer);
  }, [splash]);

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
    if (splash === "pocket" || splash === "thumbs") setSplash("fading");
    setScreen(next);
    setCenterId(null);
    setDonateStep(null);
    setModal(null);
    setChatOpen(false);
    if (next === 0) setSignup(false);
  }
  function openDonateForm(preferredId = nearestCenters[0].id) {
    if (splash === "pocket" || splash === "thumbs") setSplash("fading");
    setScreen(3);
    setCenterId(preferredId);
    setDonateOrigin("list");
    setDonateStep("form");
    setModal(null);
    setChatOpen(false);
  }
  function startQrDonation(origin: "list" | "detail") {
    if (centerId === null || !validAmount) return;
    setDonateOrigin(origin);
    setQrSecondsLeft(5);
    setDonateStep("qr");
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
  useEffect(() => {
    if (screen !== 3 || donateStep !== "qr" || centerId === null) return;
    const targetCenterId = centerId;
    const targetAmount = amount;
    if (!Number.isSafeInteger(targetAmount) || targetAmount <= 0) return;

    const waitMs = 5000;
    const startedAt = Date.now();
    setQrSecondsLeft(5);

    const tickTimer = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const left = Math.max(1, Math.ceil((waitMs - elapsed) / 1000));
      setQrSecondsLeft(left);
    }, 200);

    const doneTimer = window.setTimeout(() => {
      window.clearInterval(tickTimer);
      const c = centers.find((item) => item.id === targetCenterId) ?? centers[0];
      const date = new Date().toLocaleDateString("th-TH", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
      setRaised((all) => all.map((v, i) => (i === c.id ? v + targetAmount : v)));
      setDonors((all) => all.map((v, i) => (i === c.id ? v + 1 : v)));
      setTotal((t) => t + targetAmount);
      setHistory((all) => [{ org: c.name, date, amount: targetAmount, status: "บริจาคสำเร็จ" }, ...all]);
      setLastDonation({ org: c.name, amount: targetAmount, date });
      setDonateStep("success");
    }, waitMs);

    return () => {
      window.clearTimeout(doneTimer);
      window.clearInterval(tickTimer);
    };
  }, [screen, donateStep, centerId, amount]);
  // หลังกลับจากรายละเอียดศูนย์ ให้โฟกัสกลับไปที่การ์ดที่เพิ่งเปิด
  useEffect(() => {
    if (centerId === null && lastCenterRef.current !== null) {
      document.getElementById(`center-${lastCenterRef.current}`)?.focus();
    }
    lastCenterRef.current = centerId;
  }, [centerId]);
  const totalRaised = raised.reduce((sum, v) => sum + v, 0);
  const totalDonors = donors.reduce((sum, v) => sum + v, 0);
  const center = centerId === null ? null : centers[centerId];
  const centerPct = center ? Math.min(100, Math.round((raised[center.id] / center.goal) * 100)) : 0;
  const myGift = center ? history.find((h) => h.org === center.name) : undefined;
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
  function renderAmountControls(inputId: string, helpId: string) {
    return (
      <>
        <div className="checks amounts" role="group" aria-label="ยอดบริจาคที่แนะนำ">
          {[100, 300, 500, 1000].map((a) => (
            <button
              key={a}
              type="button"
              className={validAmount && a === amount ? "checked" : ""}
              aria-pressed={validAmount && a === amount}
              onClick={() => setAmountInput(String(a))}
            >
              {money(a)} บาท
            </button>
          ))}
        </div>
        <label className="amount-label" htmlFor={inputId}>
          หรือระบุจำนวนเงินเอง
        </label>
        <div className="field amount-field">
          <input
            id={inputId}
            inputMode="numeric"
            maxLength={9}
            value={amountInput}
            placeholder="กรอกจำนวนเงิน"
            aria-invalid={amountInput !== "" && !validAmount}
            aria-describedby={!validAmount ? helpId : undefined}
            onChange={(e) =>
              setAmountInput(
                e.target.value.replace(/[๐-๙]/g, (digit) => String(digit.charCodeAt(0) - 0x0e50)),
              )
            }
          />
          <span>บาท</span>
        </div>
        {!validAmount && (
          <p className="amount-note" id={helpId}>
            กรุณากรอกจำนวนเต็มตั้งแต่ 1 ถึง {money(maxDonation)} บาท
          </p>
        )}
      </>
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
            <span>๖ หน้าจอ</span>
          </div>
          <div className="flow-list">
            {screens.map((s, i) => {
              const isDonatePage = screen === 3 && donateStep !== null;
              const isCurrent = i === 5 ? isDonatePage : i === 3 ? screen === 3 && !isDonatePage : screen === i;
              return (
                <button
                  key={s.title}
                  className={`flow ${isCurrent ? "current" : ""}`}
                  onClick={() => (i === 5 ? openDonateForm() : go(i))}
                  aria-current={isCurrent ? "page" : undefined}
                >
                  <span className="flow-icon">
                    <Icon name={s.icon} size={18} />
                  </span>
                  <span className="flow-name">{s.title}</span>
                  <small>{s.detail}</small>
                  <span className="flow-end">
                    <Icon name={isCurrent ? "arrow" : "right"} size={16} />
                  </span>
                </button>
              );
            })}
          </div>
        </section>
        <section className="showcase" aria-label="ตัวอย่างแอปปันใจ">
          <div className="halo" />
          <Contours />
          <div className="device-side side-one" />
          <div className="device-side side-two" />
          <div className={`device${screen === 3 ? " device-donation" : ""}`}>
            <div className="device-inner" data-splash={splash}>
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
                      <Mascot size={92} className="login-mascot" />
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
                          <Mascot size={38} className="chat-launcher-mascot" />
                          <span className="chat-launcher-badge" aria-hidden="true">
                            <Icon name="chat" size={10} />
                          </span>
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
                      {["ทั้งหมด", ...newsCats].map((f) => (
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
                    <div className="scroller news-list" key={filter}>
                      {news.map(
                        (n, i) =>
                          (filter === "ทั้งหมด" || filter === n.cat) && (
                            <button
                              className={`news-card cat-${catClass[n.cat]}`}
                              key={n.title}
                              onClick={() =>
                                setModal({
                                  title: n.title,
                                  body: (
                                    <>
                                      <NewsMedia item={n} index={i} className="article-image" />
                                      <div className="article-meta">
                                        <span className="source">{n.source}</span>
                                        <small>
                                          {n.time} · {n.cat}
                                        </small>
                                      </div>
                                      <p>{n.body}</p>
                                      <small>ข่าวตัวอย่างเพื่อสาธิตหน้าจอ</small>
                                    </>
                                  ),
                                })
                              }
                            >
                              <NewsMedia item={n} index={i} />
                              <div>
                                <span className="source">{n.source}</span>
                                <h3>{n.title}</h3>
                                <small>
                                  <Icon name="clock" size={12} />
                                  {n.time} · {n.cat}
                                </small>
                              </div>
                            </button>
                          ),
                      )}
                    </div>
                  </>
                )}
                {screen === 3 && !center && !donateStep && (
                  <div
                    className="scroller donation-screen overscroll-y-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent-ink)]"
                    role="region"
                    aria-label="ศูนย์รับบริจาคใกล้ตำแหน่งของคุณ"
                    tabIndex={0}
                  >
                    {header("ศูนย์รับบริจาค", "ใกล้ตำแหน่งของคุณ")}
                    <div className="donation-body">
                      <div className="near-you">
                        <span className="near-icon">
                          <Icon name="locate" size={16} />
                        </span>
                        <div>
                          <small>ตำแหน่งของคุณ</small>
                          <strong>{address}</strong>
                        </div>
                      </div>
                      <section className="raised-card" aria-label="ยอดบริจาครวมทุกศูนย์">
                        <span className="raised-label">ยอดบริจาครวมทุกศูนย์</span>
                        <strong className="raised-total">
                          <CountUp value={totalRaised} /> <small>บาท</small>
                        </strong>
                        <p>
                          จากผู้ร่วมบริจาค {money(totalDonors)} คน · {centers.length} ศูนย์
                        </p>
                        <button
                          type="button"
                          className="raised-donate-cta"
                          onClick={() => openDonateForm(nearestCenters[0].id)}
                        >
                          <Icon name="qr" size={15} />
                          <span>เปิดหน้าบริจาค · สแกน QR Code</span>
                          <Icon name="right" size={14} />
                        </button>
                      </section>
                      <p className="money-note">
                        <Icon name="info" size={14} />
                        <span>ทุกศูนย์รับบริจาคเป็นเงินเท่านั้น ไม่รับสิ่งของ</span>
                      </p>
                      <div className="list-head">
                        <h3>ศูนย์รับบริจาคใกล้คุณ</h3>
                        <span>เรียงจากใกล้ไปไกล</span>
                      </div>
                      <ol className="center-list">
                        {nearestCenters.map((c, rank) => (
                          <li key={c.id}>
                            <button
                              type="button"
                              id={`center-${c.id}`}
                              className="center-card"
                              onClick={() => setCenterId(c.id)}
                            >
                              <span className="center-rank" aria-hidden="true">
                                {rank + 1}
                              </span>
                              <span className="center-main">
                                <strong>{c.name}</strong>
                                <small>
                                  <Icon name="pin" size={12} />
                                  เขต{c.district} · ห่างจากคุณ {c.distance} กม.
                                  {rank === 0 && <em className="nearest">ใกล้ที่สุด</em>}
                                </small>
                                <span className="meter" aria-hidden="true">
                                  <i style={{ width: `${Math.min(100, (raised[c.id] / c.goal) * 100)}%` }} />
                                </span>
                                <span className="center-raised">
                                  รับบริจาคแล้ว <b>{money(raised[c.id])}</b> บาท
                                </span>
                              </span>
                              <Icon name="right" size={16} />
                            </button>
                          </li>
                        ))}
                      </ol>
                      <p className="demo-note">ศูนย์รับบริจาค ที่อยู่ ระยะทาง และยอดเงินเป็นข้อมูลจำลองเพื่อสาธิตหน้าจอ</p>
                    </div>
                  </div>
                )}
                {screen === 3 && center && !donateStep && (
                  <div
                    key={center.id}
                    className="scroller donation-screen overscroll-y-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent-ink)]"
                    role="region"
                    aria-label={`รายละเอียด ${center.name}`}
                    tabIndex={0}
                  >
                    <div className="detail-bar">
                      <button
                        type="button"
                        className="icon-button"
                        aria-label="กลับไปรายการศูนย์รับบริจาค"
                        onClick={() => setCenterId(null)}
                        autoFocus
                      >
                        <Icon name="back" size={18} />
                      </button>
                      <span>รายละเอียดศูนย์รับบริจาค</span>
                    </div>
                    <div className="donation-body">
                      <div className="center-hero">
                        <span className="org-badge">
                          <Icon name="heart" size={12} />
                          มูลนิธิ
                        </span>
                        <h3>{center.name}</h3>
                        <p>
                          <Icon name="pin" size={13} />
                          {center.address}
                        </p>
                        <div className="info-chips">
                          <span>
                            <Icon name="locate" size={12} />
                            ห่างจากคุณ {center.distance} กม.
                          </span>
                          <span>
                            <Icon name="clock" size={12} />
                            {center.hours}
                          </span>
                        </div>
                      </div>
                      <section className="raised-card" aria-label="ยอดบริจาครวมของศูนย์นี้">
                        <span className="raised-label">ยอดบริจาครวมของศูนย์นี้</span>
                        <strong className="raised-total">
                          <CountUp value={raised[center.id]} /> <small>บาท</small>
                        </strong>
                        <span
                          className="meter"
                          role="progressbar"
                          aria-label="ความคืบหน้าเทียบกับเป้าหมาย"
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={centerPct}
                        >
                          <i style={{ width: `${centerPct}%` }} />
                        </span>
                        <span className="raised-meta">
                          <span>
                            เป้าหมาย {money(center.goal)} บาท ({centerPct}%)
                          </span>
                          <span>ผู้ร่วมบริจาค {money(donors[center.id])} คน</span>
                        </span>
                      </section>
                      <section className="info-block">
                        <h4>เกี่ยวกับมูลนิธิ</h4>
                        <p>{center.about}</p>
                      </section>
                      <section className="info-block">
                        <h4>เงินบริจาคนำไปใช้</h4>
                        <ul className="uses">
                          {center.uses.map((u) => (
                            <li key={u}>
                              <Icon name="check" size={13} />
                              {u}
                            </li>
                          ))}
                        </ul>
                      </section>
                      <section className="info-block">
                        <h4>ผู้ร่วมบริจาคล่าสุด</h4>
                        <ul className="donor-list">
                          {myGift && (
                            <li className="mine">
                              <span>คุณ</span>
                              <b>{money(myGift.amount)} บาท</b>
                              <small>{myGift.date}</small>
                            </li>
                          )}
                          {[0, 1, 2].map((k) => {
                            const d = recentDonors[(center.id + k) % recentDonors.length];
                            return (
                              <li key={k}>
                                <span>{d.who}</span>
                                <b>{money(d.amount)} บาท</b>
                                <small>{d.time}</small>
                              </li>
                            );
                          })}
                        </ul>
                      </section>
                      <section className="donate-panel" aria-label="บริจาคเงินให้ศูนย์นี้">
                        <h4>บริจาคเงินให้ศูนย์นี้</h4>
                        <p className="money-note">
                          <Icon name="info" size={14} />
                          <span>ศูนย์นี้รับบริจาคเป็นเงินเท่านั้น ไม่รับสิ่งของ และต้นแบบนี้ไม่มีการชำระเงินจริง</span>
                        </p>
                        {renderAmountControls("donation-amount", "amount-help")}
                      </section>
                    </div>
                    <div className="donate-bar">
                      <button
                        type="button"
                        className="primary"
                        onClick={() => startQrDonation("detail")}
                        disabled={!validAmount}
                      >
                        <Icon name="heart" size={17} />
                        {validAmount ? `บริจาค ${formattedAmount} บาท` : "ระบุยอดบริจาค"}
                      </button>
                    </div>
                  </div>
                )}
                {screen === 3 && donateStep === "form" && center && (
                  <div
                    className="scroller donation-screen overscroll-y-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent-ink)]"
                    role="region"
                    aria-label="หน้าบริจาค"
                    tabIndex={0}
                  >
                    <div className="detail-bar">
                      <button
                        type="button"
                        className="icon-button"
                        aria-label="กลับไปรายการศูนย์รับบริจาค"
                        onClick={() => {
                          setDonateStep(null);
                          setCenterId(null);
                        }}
                        autoFocus
                      >
                        <Icon name="back" size={18} />
                      </button>
                      <span>หน้าบริจาค</span>
                    </div>
                    <div className="donation-body">
                      <section className="info-block donate-center-picker" aria-label="เลือกมูลนิธิที่ต้องการบริจาค">
                        <h4>เลือกศูนย์รับบริจาค</h4>
                        <label className="donate-select-wrap">
                          <span className="donate-select-icon">
                            <Icon name="heart" size={16} />
                          </span>
                          <select
                            aria-label="เลือกศูนย์รับบริจาค"
                            value={center.id}
                            onChange={(e) => setCenterId(Number(e.target.value))}
                          >
                            {nearestCenters.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name} ({c.distance} กม.)
                              </option>
                            ))}
                          </select>
                          <Icon name="down" size={15} />
                        </label>
                        <p className="donate-center-meta">
                          <Icon name="pin" size={12} />
                          <span>{center.address}</span>
                        </p>
                      </section>
                      <section className="donate-panel" aria-label="ระบุจำนวนเงินบริจาค">
                        <h4>ระบุจำนวนเงินบริจาค</h4>
                        <p className="money-note">
                          <Icon name="info" size={14} />
                          <span>รับบริจาคเป็นเงินเท่านั้น · เมื่อกดบริจาคจะแสดง QR Code ตัวอย่าง</span>
                        </p>
                        {renderAmountControls("donate-page-amount", "donate-page-amount-help")}
                      </section>
                    </div>
                    <div className="donate-bar">
                      <button
                        type="button"
                        className="primary"
                        onClick={() => startQrDonation("list")}
                        disabled={!validAmount}
                      >
                        <Icon name="qr" size={17} />
                        {validAmount ? `บริจาค ${formattedAmount} บาท` : "ระบุยอดบริจาค"}
                      </button>
                    </div>
                  </div>
                )}
                {screen === 3 && donateStep === "qr" && center && (
                  <div
                    className="scroller donation-screen overscroll-y-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent-ink)]"
                    role="region"
                    aria-label="หน้าบริจาค QR Code"
                    tabIndex={0}
                  >
                    <div className="detail-bar">
                      <button
                        type="button"
                        className="icon-button"
                        aria-label="ย้อนกลับ"
                        onClick={() => setDonateStep(donateOrigin === "detail" ? null : "form")}
                        autoFocus
                      >
                        <Icon name="back" size={18} />
                      </button>
                      <span>หน้าบริจาค</span>
                    </div>
                    <div className="donation-body qr-page-body">
                      <section className="qr-donate-card" aria-label="สแกน QR Code เพื่อบริจาค">
                        <div className="qr-brand-bar">
                          <span className="qr-brand-title">THAI QR PAYMENT</span>
                          <span className="qr-brand-pill">พร้อมเพย์</span>
                        </div>
                        <div className="qr-summary">
                          <span className="org-badge">
                            <Icon name="heart" size={11} />
                            {center.name}
                          </span>
                          <strong className="qr-amount">
                            {formattedAmount} <small>บาท</small>
                          </strong>
                        </div>
                        <div className="qr-frame">
                          <DonateQrCode seed={`${center.id}-${amount}`} size={176} />
                          <div className="qr-scan-line" aria-hidden="true" />
                        </div>
                        <p className="qr-ref">
                          รหัสพร้อมเพย์จำลอง: 099-4-000{100 + center.id}-{center.id + 1}9
                        </p>
                      </section>
                      <section className="qr-wait-box" role="status" aria-live="polite">
                        <div className="qr-wait-row">
                          <span className="qr-spinner" aria-hidden="true" />
                          <span>กำลังรอการชำระเงินผ่าน QR Code ({qrSecondsLeft} วินาที)</span>
                        </div>
                        <div className="qr-wait-bar" aria-hidden="true">
                          <i />
                        </div>
                        <small>ระบบจะแสดงผลยืนยันอัตโนมัติในประมาณ 5 วินาที (ข้อมูลจำลอง)</small>
                      </section>
                    </div>
                  </div>
                )}
                {screen === 3 && donateStep === "success" && lastDonation && (
                  <div
                    className="scroller donation-screen overscroll-y-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent-ink)]"
                    role="region"
                    aria-label="ขอบคุณ ที่บริจาค"
                    tabIndex={0}
                  >
                    <div className="detail-bar">
                      <button
                        type="button"
                        className="icon-button"
                        aria-label="กลับไปหน้าศูนย์รับบริจาค"
                        onClick={() => {
                          setDonateStep(null);
                          setCenterId(null);
                        }}
                        autoFocus
                      >
                        <Icon name="back" size={18} />
                      </button>
                      <span>หน้าบริจาค</span>
                    </div>
                    <div className="donation-body thanks-body">
                      <section className="donate-thanks-card">
                        <div className="thanks-visual">
                          <img
                            src={punjaiMascotThumbsUp}
                            width={116}
                            height={116}
                            alt=""
                            aria-hidden="true"
                            className="thanks-mascot"
                          />
                          <span className="thanks-check" aria-hidden="true">
                            <Icon name="check" size={18} />
                          </span>
                        </div>
                        <h3>ขอบคุณ ที่บริจาค</h3>
                        <p className="thanks-sub">
                          น้ำใจของคุณส่งต่อถึง <b>{lastDonation.org}</b> เรียบร้อยแล้ว
                        </p>
                        <div className="thanks-receipt">
                          <div>
                            <span>จำนวนเงินบริจาค</span>
                            <strong>{money(lastDonation.amount)} บาท</strong>
                          </div>
                          <div>
                            <span>วันที่ทำรายการ</span>
                            <strong>{lastDonation.date}</strong>
                          </div>
                          <div>
                            <span>สถานะ</span>
                            <span className="history-status">บริจาคสำเร็จ</span>
                          </div>
                        </div>
                        <div className="thanks-actions">
                          <button type="button" className="primary" onClick={() => go(4)}>
                            <Icon name="check" size={17} />
                            ดูประวัติการบริจาค
                          </button>
                          <button
                            type="button"
                            className="secondary-btn"
                            onClick={() => {
                              setDonateStep(null);
                              setCenterId(null);
                            }}
                          >
                            กลับหน้าศูนย์รับบริจาค
                          </button>
                        </div>
                      </section>
                    </div>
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
                          <Icon name="check" size={18} />
                          <span>จำนวนครั้งที่บริจาค</span>
                          <strong>
                            <CountUp value={history.length} /> <small>ครั้ง</small>
                          </strong>
                        </div>
                      </div>
                      <h3 className="history-title">ประวัติการบริจาคของฉัน</h3>
                      <div className="history-list">
                        {history.map((h, i) => (
                          <div
                            className="history-card"
                            key={`${h.org}|${h.date}|${h.amount}|${history.slice(i + 1).filter((x) => x.org === h.org && x.date === h.date && x.amount === h.amount).length}`}
                          >
                            <div className="history-icon">
                              <Icon name="heart" size={16} />
                            </div>
                            <div>
                              <strong>{h.org}</strong>
                              <p>บริจาคเงิน · {money(h.amount)} บาท</p>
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
                            title: "ที่อยู่และตำแหน่งของฉัน",
                            icon: "pin",
                            action: () =>
                              setModal({
                                title: "ที่อยู่และตำแหน่งของฉัน",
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
              {screen !== 1 && splash === "done" && (
                <button
                  ref={chatButtonRef}
                  className={`chat-launcher chat-launcher-float${screen === 0 ? " no-nav" : ""}`}
                  aria-label="คุยกับผู้ช่วยปันใจ"
                  title="คุยกับผู้ช่วยปันใจ"
                  aria-haspopup="dialog"
                  aria-expanded={chatOpen}
                  onClick={() => setChatOpen(true)}
                >
                  <Mascot size={38} className="chat-launcher-mascot" />
                  <span className="chat-launcher-badge" aria-hidden="true">
                    <Icon name="chat" size={10} />
                  </span>
                </button>
              )}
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
              {splash !== "done" && (
                <div
                  className={`splash-screen${splash === "fading" ? " fading" : ""}`}
                  data-phase={splash}
                  role="status"
                  aria-label="กำลังโหลดแอปปันใจ"
                  onClick={() => {
                    if (splash === "pocket" || splash === "thumbs") setSplash("fading");
                  }}
                >
                  <div className="splash-center">
                    <div className="splash-glow" aria-hidden="true" />
                    <div
                      className={`splash-mascot-stage${
                        splash === "thumbs" || splash === "fading" ? " is-thumbs" : ""
                      }`}
                    >
                      <img
                        src={punjaiMascotPocket}
                        width={196}
                        height={196}
                        alt="ปันใจ"
                        decoding="sync"
                        className={`splash-mascot-frame${splash === "pocket" ? " is-active" : ""}`}
                      />
                      <img
                        src={punjaiMascotThumbsUp}
                        width={196}
                        height={196}
                        alt=""
                        aria-hidden="true"
                        decoding="sync"
                        className={`splash-mascot-frame${splash !== "pocket" ? " is-active" : ""}`}
                      />
                    </div>
                    <div className="splash-shadow" aria-hidden="true" />
                    <div className="splash-brand-text" aria-hidden="true">
                      <strong>ปันใจ</strong>
                      <span>ช่วยเหลือและแจ้งเตือนภัยพิบัติ</span>
                    </div>
                    <div className="splash-loader" aria-hidden="true">
                      <span />
                      <span />
                      <span />
                    </div>
                  </div>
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
    question: "เข้าสู่ระบบอย่างไร",
    topic: /ล็อกอิน|เข้าสู่ระบบ|สมัคร|รหัสผ่าน/,
    reply: "กรอกอีเมลหรือเบอร์โทรกับรหัสผ่าน แล้วกด «เข้าสู่ระบบ» หรือเลือก LINE, Facebook, Google ได้ค่ะ ต้นแบบนี้ใช้ข้อมูลสมมติ ไม่ต้องใช้บัญชีจริงนะคะ",
  },
  {
    question: "ดูความเสี่ยงจังหวัด",
    topic: /เสี่ยง|จังหวัด|อุทกภัย|น้ำท่วม|แผ่นดินไหว|พายุ|ดินถล่ม/,
    reply: "แตะจังหวัดบนแผนที่ หรือเลือกชื่อจังหวัดจากเมนูด้านบน เพื่อดูระดับความเสี่ยงตามประเภทภัยพิบัติค่ะ",
  },
  {
    question: "หาจุดช่วยเหลือ",
    topic: /ช่วยเหลือ|เส้นทาง|ฉุกเฉิน/,
    reply: "โยนคนปักหมุดในจังหวัดที่ต้องการ แล้วกด «นำทางไปจุดช่วยเหลือ» เพื่อดูเส้นทางตัวอย่างนะคะ แผนที่นี้ไม่ใช่ข้อมูลสำหรับใช้เดินทางจริงค่ะ",
  },
  {
    question: "บริจาคอย่างไร",
    topic: /บริจาค/,
    reply:
      "ไปที่เมนู «บริจาค» สามารถกดเปิดหน้าบริจาค หรือแตะศูนย์รับบริจาคที่ต้องการเพื่อดูรายละเอียด ระบุจำนวนเงิน แล้วกดบริจาคเพื่อสแกน QR Code ตัวอย่างได้เลยค่ะ ทุกศูนย์รับบริจาคเป็นเงินเท่านั้น และต้นแบบนี้ไม่มีการชำระเงินจริง",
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
          <span className="chat-avatar chat-avatar-lg">
            <Mascot size={36} />
          </span>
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
              {!fromUser && (
                <span className="chat-avatar chat-avatar-sm">
                  <Mascot size={24} />
                </span>
              )}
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

export default App;
