import rawProvinces from "./thailandProvinces.json";

/* =====================================================================
   Accurate WGS84 (EPSG:4326) Thailand 77-province geography helper
   Source: chingchai/OpenGISData-Thailand (provinces.geojson, simplified tol=0.001°)
   All lookups use true [lon, lat] polygons — zero SVG projection drift.
   ===================================================================== */

export type LonLat = [number, number];
export type GeoBBox = [number, number, number, number]; // [minLon, minLat, maxLon, maxLat]

export type ProvinceProperties = {
  name: string;
  en: string;
  region: "North" | "West" | "Central" | "Northeast" | "East" | "South";
  code: string;
  lat: number;
  lon: number;
};

export type ProvinceGeoFeature = {
  type: "Feature";
  id: number;
  properties: ProvinceProperties;
  geometry:
    | { type: "Polygon"; coordinates: LonLat[][] }
    | { type: "MultiPolygon"; coordinates: LonLat[][][] };
};

export type ProvinceFeatureCollection = {
  type: "FeatureCollection";
  features: ProvinceGeoFeature[];
};

const regionThaiMap: Record<ProvinceProperties["region"], string> = {
  North: "ภาคเหนือ",
  Northeast: "ภาคตะวันออกเฉียงเหนือ",
  Central: "ภาคกลาง",
  East: "ภาคตะวันออก",
  West: "ภาคตะวันตก",
  South: "ภาคใต้",
};

export const thailandGeoJson = rawProvinces as unknown as ProvinceFeatureCollection;

function computeBBox(geometry: ProvinceGeoFeature["geometry"]): GeoBBox {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  const polys = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  for (const poly of polys) {
    for (const ring of poly) {
      for (const [x, y] of ring) {
        if (x < x0) x0 = x;
        if (y < y0) y0 = y;
        if (x > x1) x1 = x;
        if (y > y1) y1 = y;
      }
    }
  }
  return [x0, y0, x1, y1];
}

export type ProvinceMeta = ProvinceProperties & {
  id: number;
  index: number;
  regionTh: string;
  bbox: GeoBBox;
};

export const provinceMetas: ProvinceMeta[] = thailandGeoJson.features.map((f, index) => ({
  ...f.properties,
  id: f.id,
  index,
  regionTh: regionThaiMap[f.properties.region] ?? "ภาคกลาง",
  bbox: computeBBox(f.geometry),
}));

const metaByName = new Map(provinceMetas.map((m) => [m.name, m]));

export const accurateProvinceNames: string[] = provinceMetas
  .map((m) => m.name)
  .sort((a, b) => a.localeCompare(b, "th"));

export function thaiRegionOf(name: string): string {
  return metaByName.get(name)?.regionTh ?? "";
}

export function provinceCenterLonLat(name: string): LonLat {
  const m = metaByName.get(name);
  return m ? [m.lon, m.lat] : [100.525, 14.0208];
}

export function provinceBoundsLonLat(name: string): [[number, number], [number, number]] {
  const m = metaByName.get(name);
  if (!m) return [
    [97.3, 5.6],
    [105.7, 20.5],
  ];
  const [x0, y0, x1, y1] = m.bbox;
  return [
    [x0, y0],
    [x1, y1],
  ];
}

export const THAILAND_BOUNDS: [[number, number], [number, number]] = [
  [97.2, 5.5],
  [105.8, 20.6],
];

function pointInRing(lon: number, lat: number, ring: LonLat[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function pointInPolygon(lon: number, lat: number, rings: LonLat[][]): boolean {
  if (!rings.length || !pointInRing(lon, lat, rings[0])) return false;
  for (let h = 1; h < rings.length; h++) {
    if (pointInRing(lon, lat, rings[h])) return false;
  }
  return true;
}

/** Exact WGS84 province lookup using Thailand 77-province real boundaries. */
export function provinceAtLatLon(lat: number, lon: number): string | null {
  for (let i = 0; i < thailandGeoJson.features.length; i++) {
    const meta = provinceMetas[i];
    const [x0, y0, x1, y1] = meta.bbox;
    if (lon < x0 || lon > x1 || lat < y0 || lat > y1) continue;
    const geom = thailandGeoJson.features[i].geometry;
    if (geom.type === "Polygon") {
      if (pointInPolygon(lon, lat, geom.coordinates)) return meta.name;
    } else if (geom.coordinates.some((poly) => pointInPolygon(lon, lat, poly))) {
      return meta.name;
    }
  }
  return null;
}

export function isInThailandGeo(lat: number, lon: number): boolean {
  return lat >= 5.5 && lat <= 20.6 && lon >= 97.2 && lon <= 105.8;
}

/** Exact lookup with nearest-province fallback only near coastlines/borders. */
export function resolveProvinceFromLatLon(lat: number, lon: number): {
  province: string | null;
  inThailand: boolean;
} {
  if (!isInThailandGeo(lat, lon)) return { province: null, inThailand: false };
  const exact = provinceAtLatLon(lat, lon);
  if (exact) return { province: exact, inThailand: true };
  let best = provinceMetas[0];
  let bestD = Infinity;
  for (const m of provinceMetas) {
    const d = (m.lat - lat) ** 2 + (m.lon - lon) ** 2;
    if (d < bestD) {
      bestD = d;
      best = m;
    }
  }
  return { province: best?.name ?? null, inThailand: true };
}

/** Build a GeoJSON circle polygon approximating GPS accuracy radius (meters). */
export function buildAccuracyCircle(
  lon: number,
  lat: number,
  radiusMeters: number,
  steps = 48,
): GeoJSON.Feature<GeoJSON.Polygon> {
  const clamped = Math.max(15, Math.min(5000, radiusMeters));
  const dLat = clamped / 111320;
  const dLon = clamped / (111320 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  const ring: LonLat[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    ring.push([lon + Math.cos(a) * dLon, lat + Math.sin(a) * dLat]);
  }
  return {
    type: "Feature",
    properties: {},
    geometry: { type: "Polygon", coordinates: [ring] },
  };
}

const compass = [
  "เหนือ",
  "ตะวันออกเฉียงเหนือ",
  "ตะวันออก",
  "ตะวันออกเฉียงใต้",
  "ใต้",
  "ตะวันตกเฉียงใต้",
  "ตะวันตก",
  "ตะวันตกเฉียงเหนือ",
];

function distKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const R = 6371;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLon = ((bLon - aLon) * Math.PI) / 180;
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLon / 2);
  const h =
    s1 * s1 +
    Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * s2 * s2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Deterministic nearby simulated help point & route curve around a dropped pin. */
export function simulatedRescueRoute(pin: { id: number; lat: number; lon: number; province: string }) {
  const angle = ((pin.id * 137.5 + 35) % 360) * (Math.PI / 180);
  const distDegLat = 0.012 + ((pin.id * 7) % 10) * 0.0012; // ~1.3 - 2.6 km
  const distDegLon = distDegLat / Math.max(0.5, Math.cos((pin.lat * Math.PI) / 180));
  const tLat = pin.lat + Math.sin(angle) * distDegLat;
  const tLon = pin.lon + Math.cos(angle) * distDegLon;
  const dx = tLon - pin.lon;
  const dy = tLat - pin.lat;
  const coords: LonLat[] = [
    [pin.lon, pin.lat],
    [pin.lon + dx * 0.32 - dy * 0.14, pin.lat + dy * 0.32 + dx * 0.14],
    [pin.lon + dx * 0.68 + dy * 0.11, pin.lat + dy * 0.68 - dx * 0.11],
    [tLon, tLat],
  ];
  let km = 0;
  for (let i = 1; i < coords.length; i++) {
    km += distKm(coords[i - 1][1], coords[i - 1][0], coords[i][1], coords[i][0]);
  }
  const bearing = (Math.atan2(dx, dy) * 180) / Math.PI;
  return {
    target: [tLon, tLat] as LonLat,
    coords,
    km: Math.max(0.3, Math.round(km * 10) / 10),
    direction: compass[Math.round((bearing + 360) / 45) % 8],
  };
}
