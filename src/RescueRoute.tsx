import { provinceAt, provinceInfo } from "./DisasterFX";
import type { Pin } from "./PersonPin";

/* Simulated data: one help point per province and an illustrative route, not real roads. */

// Thailand spans about 1,648 km north to south, which is 1,022 map units.
const KM_PER_UNIT = 1648 / 1022;
const compass = ["เหนือ", "ตะวันออกเฉียงเหนือ", "ตะวันออก", "ตะวันออกเฉียงใต้", "ใต้", "ตะวันตกเฉียงใต้", "ตะวันตก", "ตะวันตกเฉียงเหนือ"];

export function helpPoint(province: string): [number, number] {
  const p = provinceInfo.find((info) => info.name === province)!;
  return [p.ax, p.ay];
}

export function rescueRoute(pin: Pin) {
  const [tx, ty] = helpPoint(pin.province);
  const dx = tx - pin.x;
  const dy = ty - pin.y;
  const bends = [0.12, -0.09, 0.06].map((offset, i): [number, number] => {
    const t = (i + 1) / 4;
    const x = pin.x + dx * t;
    const y = pin.y + dy * t;
    const bent: [number, number] = [x - dy * offset, y + dx * offset];
    // never bend out of the province
    return provinceAt(...bent) === pin.province ? bent : [x, y];
  });
  const points: [number, number][] = [[pin.x, pin.y], ...bends, [tx, ty]];
  const length = points.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - points[i][0], y - points[i][1]), 0);
  const bearing = (Math.atan2(dx, -dy) * 180) / Math.PI;
  return {
    points,
    d: `M${points.map((p) => p.join(" ")).join("L")}`,
    km: Math.max(1, Math.round(length * KM_PER_UNIT)),
    direction: compass[Math.round((bearing + 360) / 45) % 8],
  };
}

/** Help points appear only in provinces that have a pin. */
export function RescueLayer({
  pins,
  route,
  onSelect,
}: {
  pins: Pin[];
  route: string | null;
  onSelect: (pin: Pin) => void;
}) {
  const byProvince = [...new Map(pins.map((pin) => [pin.province, pin])).values()];
  return (
    <>
      {route &&
        [
          { color: "#fff", width: 7 },
          { color: "#2870e0", width: 4 },
        ].map(({ color, width }) => (
          <path
            key={`${color}${route}`}
            d={route}
            pathLength={160}
            fill="none"
            stroke={color}
            strokeLinecap="round"
            strokeLinejoin="round"
            pointerEvents="none"
            style={{
              strokeWidth: `calc(var(--fx-s, 1) * ${width}px)`,
              strokeDasharray: 160,
              animation: "routeDraw 1.1s ease-out backwards",
            }}
          />
        ))}
      {byProvince.map((pin) => {
        const [x, y] = helpPoint(pin.province);
        return (
          <g
            key={pin.province}
            role="button"
            tabIndex={0}
            aria-label={`จุดช่วยเหลือจำลอง ${pin.province}`}
            className="cursor-pointer"
            style={{ transform: `translate(${x}px, ${y}px) scale(var(--fx-s, 1))` }}
            onClick={() => onSelect(pin)}
            onKeyDown={(e) => {
              if (e.key !== "Enter" && e.key !== " ") return;
              e.preventDefault();
              onSelect(pin);
            }}
          >
            <circle r="13" fill="#16745d" stroke="#fff" strokeWidth="2.5" />
            <path d="M-6 0H6M0-6V6" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
          </g>
        );
      })}
    </>
  );
}
