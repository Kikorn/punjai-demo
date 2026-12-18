import { useEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import { provinceAt } from "./DisasterFX";

export type Pin = { id: number; x: number; y: number; province: string };
type Figure = { x: number; y: number; angle: number };
type Sample = { x: number; y: number; t: number };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function Person() {
  return (
    <svg width="34" height="46" viewBox="0 0 34 46" aria-hidden="true">
      <g stroke="#fff" strokeWidth="7" strokeLinecap="round" fill="none">
        <path d="M17 18v12M17 21 6 13M17 21l11-8M17 30l-7 12M17 30l7 12" />
        <circle cx="17" cy="9" r="4" />
      </g>
      <g strokeWidth="4" strokeLinecap="round" fill="none">
        <path d="M17 21 6 13M17 21l11-8" stroke="#e8a874" />
        <path d="M17 30l-7 12M17 30l7 12" stroke="#34415c" />
        <path d="M17 19v11" stroke="#16745d" strokeWidth="8" />
      </g>
      <circle cx="17" cy="9" r="6" fill="#f0bf8e" />
      <path d="M11 9a6 6 0 0 1 12 0c-4-3-8-3-12 0Z" fill="#4a3022" />
    </svg>
  );
}

/** Drag the person off the button and let go (or flick) to drop a pin on the map. */
export function PersonThrower({
  mapRef,
  svgRef,
  describe,
  onLand,
}: {
  mapRef: RefObject<HTMLDivElement | null>;
  svgRef: RefObject<SVGSVGElement | null>;
  describe: (province: string) => string;
  onLand: (x: number, y: number, province: string) => void;
}) {
  const [figure, setFigure] = useState<Figure | null>(null);
  const [message, setMessage] = useState("");
  const grab = useRef<{ id: number; start: Sample; samples: Sample[]; moved: boolean } | null>(null);
  const raf = useRef(0);
  const timer = useRef(0);

  useEffect(
    () => () => {
      cancelAnimationFrame(raf.current);
      window.clearTimeout(timer.current);
    },
    [],
  );

  function say(text: string, ms = 2200) {
    window.clearTimeout(timer.current);
    setMessage(text);
    if (ms) timer.current = window.setTimeout(() => setMessage(""), ms);
  }

  /** (x, y) are pixels inside the map box -> map coordinates and the province there */
  function locate(x: number, y: number) {
    const box = mapRef.current!.getBoundingClientRect();
    const matrix = svgRef.current!.getScreenCTM()!.inverse();
    const p = new DOMPoint(box.left + x, box.top + y).matrixTransform(matrix);
    return { x: p.x, y: p.y, province: provinceAt(p.x, p.y) };
  }

  /** where the person's feet are for a given pointer position */
  function feet(clientX: number, clientY: number) {
    const box = mapRef.current!.getBoundingClientRect();
    return {
      x: clamp(clientX - box.left, 8, box.width - 8),
      y: clamp(clientY - box.top + 32, 40, box.height - 4),
    };
  }

  function fly(from: { x: number; y: number }, vx: number, vy: number) {
    const box = mapRef.current!.getBoundingClientRect();
    const speed = Math.hypot(vx, vy);
    const reach = speed > 0.35 ? Math.min(150, speed * 140) : 0;
    const to = {
      x: clamp(from.x + (reach ? (vx / speed) * reach : 0), 8, box.width - 8),
      y: clamp(from.y + (reach ? (vy / speed) * reach : 0), 40, box.height - 4),
    };
    const land = () => {
      setFigure(null);
      const hit = locate(to.x, to.y);
      if (!hit.province) return say("ตรงนี้อยู่นอกประเทศไทย ลองโยนใหม่อีกครั้ง");
      say(`ปักหมุดที่${hit.province}แล้ว`);
      onLand(hit.x, hit.y, hit.province);
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return land();

    const start = performance.now();
    const duration = 280 + reach * 1.8;
    const tick = (now: number) => {
      const t = clamp((now - start) / duration, 0, 1);
      if (t === 1) return land();
      // a throw follows an arc and spins; a gentle release just falls
      const lift = reach ? (30 + reach * 0.4) * 4 * t * (1 - t) : 38 * (1 - t * t);
      setFigure({
        x: from.x + (to.x - from.x) * t,
        y: from.y + (to.y - from.y) * t - lift,
        angle: reach > 50 ? Math.sign(vx || 1) * 360 * t : 0,
      });
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }

  function onPointerDown(e: PointerEvent<HTMLButtonElement>) {
    if (grab.current || e.button !== 0) return;
    cancelAnimationFrame(raf.current);
    setFigure(null);
    e.currentTarget.setPointerCapture(e.pointerId);
    const start = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    grab.current = { id: e.pointerId, start, samples: [start], moved: false };
  }

  function onPointerMove(e: PointerEvent<HTMLButtonElement>) {
    const g = grab.current;
    if (!g || g.id !== e.pointerId) return;
    if (!g.moved && Math.hypot(e.clientX - g.start.x, e.clientY - g.start.y) < 8) return;
    g.moved = true;
    const previous = g.samples[g.samples.length - 1];
    g.samples = [...g.samples.slice(-7), { x: e.clientX, y: e.clientY, t: e.timeStamp }];
    const at = feet(e.clientX, e.clientY);
    setFigure({ ...at, angle: clamp((previous.x - e.clientX) * 3, -30, 30) });
    const { province } = locate(at.x, at.y);
    say(province ? describe(province) : "นอกประเทศไทย", 0);
  }

  function onPointerUp(e: PointerEvent<HTMLButtonElement>) {
    const g = grab.current;
    if (!g || g.id !== e.pointerId) return;
    grab.current = null;
    if (!g.moved) return say("ลากคนไปบนแผนที่ แล้วปล่อยหรือเหวี่ยงเพื่อปักหมุด");
    const box = mapRef.current!.getBoundingClientRect();
    const outside =
      e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom;
    if (outside) return cancel();
    // velocity over the last 90ms only, so pausing before release means "drop here"
    const first = g.samples.find((s) => e.timeStamp - s.t < 90);
    const dt = first ? Math.max(16, e.timeStamp - first.t) : 1;
    const vx = first ? (e.clientX - first.x) / dt : 0;
    const vy = first ? (e.clientY - first.y) / dt : 0;
    say("", 0);
    fly(feet(e.clientX, e.clientY), vx, vy);
  }

  function cancel() {
    grab.current = null;
    setFigure(null);
    say("", 0);
  }

  return (
    <>
      <button
        type="button"
        className="absolute right-[66px] bottom-[10px] grid h-[46px] w-[46px] cursor-grab touch-none place-items-center rounded-full border border-[#f4bb06] bg-[var(--pale)] shadow-[0_4px_12px_#3e301a38] transition duration-200 hover:-translate-y-0.5 hover:brightness-105 hover:shadow-[0_6px_16px_#3e301a4d] active:scale-95 active:cursor-grabbing"
        aria-label="โยนคนลงแผนที่เพื่อปักหมุด"
        title="ลากแล้วโยนลงแผนที่เพื่อปักหมุด"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={cancel}
        onClick={(e) => {
          // keyboard activation (detail 0): drop at the middle of the map
          if (e.detail !== 0) return;
          const box = mapRef.current!.getBoundingClientRect();
          fly({ x: box.width / 2, y: box.height / 2 }, 0, 0);
        }}
      >
        <span className={`block scale-[.72] transition-opacity ${figure ? "opacity-20" : ""}`}>
          <Person />
        </span>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-1 -right-1 grid h-[19px] w-[19px] place-items-center rounded-full border-2 border-[var(--surface)] bg-[#facc15] text-[#292103]"
        >
          <svg
            width="10"
            height="10"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
            <circle cx="12" cy="10" r="2.5" />
          </svg>
        </span>
      </button>
      {figure && (
        <div
          className="pointer-events-none absolute z-10"
          style={{ left: figure.x, top: figure.y }}
        >
          <span className="absolute -top-1.5 -left-3 h-3 w-6 rounded-[50%] border-2 border-[#282720] bg-white/60" />
          <span
            className="absolute -top-11 -left-[17px] block drop-shadow-md"
            style={{ transform: `rotate(${figure.angle}deg)` }}
          >
            <Person />
          </span>
        </div>
      )}
      <div
        role="status"
        className={`pointer-events-none absolute bottom-[62px] left-1/2 w-max max-w-[90%] -translate-x-1/2 rounded-lg bg-[#282720] px-2.5 py-1.5 text-center text-[11px] font-bold text-white ${message ? "" : "sr-only"}`}
      >
        {message}
      </div>
    </>
  );
}

/** Pins live inside the map <svg>, so they pan and zoom with it. */
export function PinMarkers({
  pins,
  active,
  onSelect,
}: {
  pins: Pin[];
  active: number | null;
  onSelect: (pin: Pin) => void;
}) {
  return (
    <>
      {pins.map((pin) => (
        <g
          key={pin.id}
          role="button"
          tabIndex={0}
          aria-label={`หมุดที่${pin.province}`}
          className="cursor-pointer"
          style={{ transform: `translate(${pin.x}px, ${pin.y}px) scale(var(--fx-s, 1))` }}
          onClick={() => onSelect(pin)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault();
            onSelect(pin);
          }}
        >
          <g className="fx-pop">
            <ellipse rx="9" ry="3" fill="#000" opacity=".25" />
            <path
              d="M0 0C-4-9-15-16-15-27a15 15 0 1 1 30 0C15-16 4-9 0 0Z"
              fill={pin.id === active ? "#facc15" : "#282720"}
              stroke="#fff"
              strokeWidth="2.5"
            />
            <g fill={pin.id === active ? "#282720" : "#fff"}>
              <circle cy="-32" r="4.2" />
              <path d="M-7-19c0-11 14-11 14 0Z" />
            </g>
          </g>
        </g>
      ))}
    </>
  );
}
