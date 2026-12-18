import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { CycloneIcon, FloodIcon, QuakeIcon, RainIcon, SlopeIcon } from "./DisasterFX";
import {
  color,
  eventLevel,
  eventTitle,
  ringSecs,
  type ContinentId,
  type HazardEvent,
  type HazardKind,
} from "./WorldMap";
import { createGlobe, MARKER_PX, type GlobeHandle } from "./globeScene";

/* แท็บ "ทั่วโลก": ลูกโลก 3 มิติ (โหลดแบบ lazy จาก WorldMap.tsx)
   ตัว canvas และการวางตำแหน่งจุดเหตุการณ์อยู่ใน globeScene.ts
   ไฟล์นี้ดูแลวงจรชีวิต (สร้าง/ล้าง) และหน้าตาของจุดเหตุการณ์ */

type Props = {
  events: HazardEvent[];
  selected: HazardEvent | null;
  continent: ContinentId | null;
  focusTick: number;
  dark: boolean;
  onSelect: (e: HazardEvent) => void;
  onProvince: (name: string) => void;
  onContinent: (id: ContinentId | null) => void;
};

const Glyph = ({ kind }: { kind: HazardKind }) =>
  kind === "flood" ? <FloodIcon /> : kind === "quake" ? <QuakeIcon /> : kind === "storm" ? <CycloneIcon /> : kind === "rain" ? <RainIcon /> : <SlopeIcon />;

/** จุดเหตุการณ์ (DOM) ตำแหน่ง/การซ่อนถูกกำหนดจาก globeScene.ts โดยตรง (style.transform และ attribute data-hide)
    React ดูแลเฉพาะรูปร่างและสถานะ "เลือกอยู่" */
const GlobeMarker = memo(function GlobeMarker({
  e,
  index,
  on,
  refs,
  onSelect,
}: {
  e: HazardEvent;
  index: number;
  on: boolean;
  refs: { current: (HTMLButtonElement | null)[] };
  onSelect: (e: HazardEvent) => void;
}) {
  const level = eventLevel(e);
  const size = MARKER_PX[level];
  return (
    <button
      type="button"
      ref={(el: HTMLButtonElement | null) => {
        refs.current[index] = el;
      }}
      data-hide=""
      className="wg-marker"
      style={{ zIndex: on ? 30 : level }}
      aria-label={`${eventTitle(e)} ${e.place}`}
      aria-pressed={on}
      onClick={() => onSelect(e)}
    >
      <svg viewBox="-12 -12 24 24" width={size} height={size} overflow="visible" aria-hidden="true" focusable="false">
        <circle
          className="wm-ring"
          r="12"
          fill="none"
          stroke={color[e.kind]}
          strokeWidth="1.6"
          vectorEffect="non-scaling-stroke"
          style={{ "--dur": `${ringSecs[e.kind]}s`, "--delay": `${(index % 5) * 0.35}s` } as CSSProperties}
        />
        <g className="fx-pop" style={{ "--d": `${0.1 + index * 0.05}s` } as CSSProperties}>
          <Glyph kind={e.kind} />
        </g>
        {e.kind === "storm" && (
          <path
            className="wm-bolt"
            d="M9.4-12.4L5.4-6.2h2.8L6-.4l4.6-7H7.8l2-5Z"
            fill="#ffd43b"
            stroke="#a8740f"
            strokeWidth=".5"
            strokeLinejoin="round"
            style={{ "--delay": `${(index % 4) * 0.8}s` } as CSSProperties}
          />
        )}
        {on && <circle r="15.5" fill="none" stroke="var(--text)" strokeWidth="2" vectorEffect="non-scaling-stroke" />}
      </svg>
    </button>
  );
});

export default function WorldGlobe({ events, selected, continent, focusTick, dark, onSelect, onProvince, onContinent }: Props) {
  const canvasHost = useRef<HTMLDivElement>(null);
  const markerEls = useRef<(HTMLButtonElement | null)[]>([]);
  const handle = useRef<GlobeHandle | null>(null);
  const [failed, setFailed] = useState(false);
  const eventsRef = useRef(events);
  eventsRef.current = events;

  // callback ล่าสุดเสมอ โดยไม่ต้องสร้างลูกโลกใหม่เมื่อ App re-render
  const cb = useRef({ onSelect, onProvince, onContinent });
  useLayoutEffect(() => {
    cb.current = { onSelect, onProvince, onContinent };
  });
  const select = useCallback((e: HazardEvent) => cb.current.onSelect(e), []);

  useEffect(() => {
    const host = canvasHost.current;
    if (!host) return;
    let globe: GlobeHandle;
    try {
      globe = createGlobe(host, markerEls.current, cb);
    } catch {
      setFailed(true); // เช่นอุปกรณ์ไม่รองรับ WebGL: ยังเลือกทวีปจากปุ่มด้านบนได้
      return;
    }
    handle.current = globe;
    globe.setEvents(eventsRef.current);
    return () => {
      handle.current = null;
      globe.dispose();
    };
  }, []);

  // เปลี่ยนชุดเหตุการณ์ (เช่น ข้อมูลจริงโหลดเสร็จ / สลับโหมด) โดยไม่สร้างลูกโลกใหม่ ตำแหน่งหมุน/ซูมจึงไม่รีเซ็ต
  // ต้องอยู่ก่อน sync เพราะ sync อ้างถึงเหตุการณ์ที่เลือกอยู่
  useEffect(() => {
    markerEls.current.length = events.length;
    handle.current?.setEvents(events);
  }, [events, failed]);

  useEffect(() => {
    handle.current?.sync({ continent, selected, dark, focus: focusTick });
  }, [continent, selected, dark, focusTick, events]);

  if (failed) {
    return (
      <div role="status" className="grid h-full w-full place-items-center px-6 text-center text-[12px] font-semibold text-[var(--muted)]">
        อุปกรณ์นี้แสดงลูกโลก 3 มิติไม่ได้ เลือกทวีปจากปุ่มด้านบนเพื่อดูรายละเอียด
      </div>
    );
  }

  return (
    <div className="absolute inset-0">
      <div ref={canvasHost} className="absolute inset-0" />
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {events.map((e, i) => (
          <GlobeMarker key={e.id ?? e.kind + e.place} e={e} index={i} on={selected === e} refs={markerEls} onSelect={select} />
        ))}
      </div>
    </div>
  );
}
