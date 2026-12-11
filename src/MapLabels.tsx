import { memo, type CSSProperties } from "react";
import { provinceInfo } from "./DisasterFX";
import { REGIONS, layoutProvinceLabels } from "./labelLayout";

/* =====================================================================
   Names drawn on the province map.
   - RegionLabels: the 4 ภาค, shown on the national view
   - ProvinceLabels: all 77 province names; each one fades in at its own zoom level
   Both are pure CSS-driven: App.tsx writes the map's view width to the --view-w
   variable on the <svg> every frame, and index.css turns that into opacity,
   so zooming never re-renders React.
   ===================================================================== */

const provinceLabels = layoutProvinceLabels(
  provinceInfo.map(({ name, path, ax, ay }) => ({ name, path, ax, ay })),
);

/** Region names (ภาคเหนือ / ภาคกลาง / ภาคอีสาน / ภาคใต้) */
export const RegionLabels = memo(function RegionLabels() {
  return (
    <g className="region-labels" aria-hidden="true">
      {REGIONS.map((r) => (
        <text key={r.id} className="region-label" x={r.x} y={r.y} dy=".35em">
          {r.name}
        </text>
      ))}
    </g>
  );
});

/** Province names; `active` is the selected province, which keeps its name visible */
export const ProvinceLabels = memo(function ProvinceLabels({ active }: { active: string }) {
  return (
    <g className="province-labels">
      {provinceLabels.map((l) => {
        const isActive = l.name === active;
        return (
          <text
            key={l.name}
            className={isActive ? "map-label prov-label map-active" : "map-label prov-label"}
            x={l.x}
            y={l.y}
            dy=".35em"
            style={{ "--t": isActive ? Math.max(l.t, 352) : l.t } as CSSProperties}
          >
            {l.name}
          </text>
        );
      })}
    </g>
  );
});
