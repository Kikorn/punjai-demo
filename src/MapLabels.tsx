import { memo, useMemo } from "react";
import { provinceInfo } from "./DisasterFX";

/** 6 ภาคตามการแบ่งทางภูมิศาสตร์ (ราชบัณฑิตยสถาน) รวม 77 จังหวัด */
const regions = [
  { name: "ภาคเหนือ", lines: ["ภาคเหนือ"], at: "เชียงใหม่ ลำปาง แพร่",
    list: "เชียงราย เชียงใหม่ น่าน พะเยา แพร่ แม่ฮ่องสอน ลำปาง ลำพูน อุตรดิตถ์" },
  { name: "ภาคตะวันออกเฉียงเหนือ", lines: ["ภาคตะวันออก", "เฉียงเหนือ"], at: "ขอนแก่น มหาสารคาม",
    list: "กาฬสินธุ์ ขอนแก่น ชัยภูมิ นครพนม นครราชสีมา บึงกาฬ บุรีรัมย์ มหาสารคาม มุกดาหาร ยโสธร ร้อยเอ็ด เลย สกลนคร สุรินทร์ ศรีสะเกษ หนองคาย หนองบัวลำภู อุดรธานี อุบลราชธานี อำนาจเจริญ" },
  { name: "ภาคกลาง", lines: ["ภาคกลาง"], at: "นครสวรรค์ ลพบุรี",
    list: "กรุงเทพมหานคร กำแพงเพชร ชัยนาท นครนายก นครปฐม นครสวรรค์ นนทบุรี ปทุมธานี พระนครศรีอยุธยา พิจิตร พิษณุโลก เพชรบูรณ์ ลพบุรี สมุทรปราการ สมุทรสงคราม สมุทรสาคร สิงห์บุรี สุโขทัย สุพรรณบุรี สระบุรี อ่างทอง อุทัยธานี" },
  { name: "ภาคตะวันออก", lines: ["ภาคตะวันออก"], at: "ชลบุรี ระยอง จันทบุรี",
    list: "จันทบุรี ฉะเชิงเทรา ชลบุรี ตราด ปราจีนบุรี ระยอง สระแก้ว" },
  { name: "ภาคตะวันตก", lines: ["ภาคตะวันตก"], at: "กาญจนบุรี",
    list: "กาญจนบุรี ตาก ประจวบคีรีขันธ์ เพชรบุรี ราชบุรี" },
  { name: "ภาคใต้", lines: ["ภาคใต้"], at: "สุราษฎร์ธานี นครศรีธรรมราช",
    list: "กระบี่ ชุมพร ตรัง นครศรีธรรมราช นราธิวาส ปัตตานี พังงา พัทลุง ภูเก็ต ยะลา ระนอง สงขลา สตูล สุราษฎร์ธานี" },
];

export function regionOf(province: string) {
  return regions.find((r) => r.list.split(" ").includes(province))?.name ?? "";
}

const major =
  "กรุงเทพมหานคร เชียงใหม่ นครราชสีมา สงขลา ขอนแก่น อุบลราชธานี สุราษฎร์ธานี ภูเก็ต ชลบุรี เชียงราย นครสวรรค์ กาญจนบุรี อุดรธานี".split(" ");
const rank = (n: string) => (major.includes(n) ? major.indexOf(n) : major.length);
const ordered = [...provinceInfo].sort((a, b) => rank(a.name) - rank(b.name));

const regionPoints = regions.map((r) => {
  const ps = provinceInfo.filter((p) => r.at.split(" ").includes(p.name));
  return {
    ...r,
    x: ps.reduce((s, p) => s + p.ax, 0) / ps.length,
    y: ps.reduce((s, p) => s + p.ay, 0) / ps.length,
  };
});

/** approximate on-screen text width; Thai vowel / tone marks take no width */
const textWidth = (t: string, size: number) =>
  t.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, "").length * size * 0.6;

type Box = { x: number; y: number; w: number; h: number };

/**
 * Region and province names. Text keeps a constant screen size; a province name is shown only when
 * it does not collide with anything of higher priority, so more names appear as the map zooms in.
 */
export const MapLabels = memo(function MapLabels({
  scale,
  boxWidth,
  showRegions,
  selected,
  risks,
}: {
  /** screen px per map unit */
  scale: number;
  boxWidth: number;
  showRegions: boolean;
  selected: string | null;
  risks: number[];
}) {
  const shown = useMemo(() => {
    // all boxes are in screen px (panning does not change overlaps)
    const used: Box[] = showRegions
      ? regionPoints.map((r) => ({
          x: r.x * scale,
          y: r.y * scale,
          w: Math.max(...r.lines.map((l) => textWidth(l, 13))),
          h: r.lines.length * 17,
        }))
      : [];
    // hazard badges (see FxIcons) stay uncovered
    const badge = (i: number) =>
      risks[i] >= 2 ? (12 * (risks[i] === 3 ? 1 : 0.82) * boxWidth) / 520 : 0;
    for (const p of provinceInfo) {
      const r = badge(p.i);
      if (r) used.push({ x: p.ax * scale, y: p.ay * scale, w: r * 2, h: r * 2 });
    }
    const list = [...ordered].sort((a, b) => Number(b.name === selected) - Number(a.name === selected));
    return list.flatMap((p) => {
      const text = p.name === "กรุงเทพมหานคร" ? "กรุงเทพฯ" : p.name;
      const active = p.name === selected;
      const r = badge(p.i);
      const dy = r ? r + 7 : 0;
      const box = {
        x: p.ax * scale,
        y: p.ay * scale + dy,
        w: textWidth(text, active ? 11 : 9.5) + 3,
        h: 13,
      };
      const hit = used.some(
        (u) => Math.abs(u.x - box.x) * 2 < u.w + box.w && Math.abs(u.y - box.y) * 2 < u.h + box.h,
      );
      if (hit && !active) return [];
      used.push(box);
      return [{ name: p.name, text, active, x: p.ax, y: p.ay + dy / scale }];
    });
  }, [scale, boxWidth, showRegions, selected, risks]);

  return (
    <g aria-hidden="true">
      {shown.map((l) => (
        <text
          key={l.name}
          className={l.active ? "map-label map-active" : "map-label"}
          x={l.x}
          y={l.y}
        >
          {l.text}
        </text>
      ))}
      {showRegions &&
        regionPoints.map((r) => (
          <text key={r.name} className="map-label map-region" x={r.x} y={r.y}>
            {r.lines.map((line, i) => (
              <tspan key={line} x={r.x} dy={i ? "1.35em" : `${(1 - r.lines.length) * 0.675}em`}>
                {line}
              </tspan>
            ))}
          </text>
        ))}
    </g>
  );
});
