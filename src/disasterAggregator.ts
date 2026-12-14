import { provinceAtLatLon, provinceMetas, resolveProvinceFromLatLon } from "./thailandGeo";
import { readStorage, writeStorage } from "./prototypeStore";
import type { ContinentId, HazardEvent } from "./WorldMap";

/* =====================================================================
   Simple Multi-Agency Disaster Data Aggregator (Frontend-only for Demo)
   Collects -> Normalizes -> Geo-Maps -> Caches from 3 free CORS APIs:
   1. USGS Earthquake GeoJSON Feed (Seismic)
   2. Open-Meteo Forecast API (Rain, Wind, 3-day accumulation)
   3. Open-Meteo GloFAS Flood API (River discharge m³/s vs historical mean)
   ===================================================================== */

export type AgencyStatus = "ok" | "error" | "idle";

export type AgencyInfo = {
  id: "usgs" | "openmeteo" | "glofas";
  name: string;
  role: string;
  status: AgencyStatus;
  count: number;
  detail: string;
};

export type ProvinceLiveMetric = {
  province: string;
  lat: number;
  lon: number;
  rainMm: number;
  windKmh: number;
  rain3dMm: number;
  dischargeM3s: number;
  dischargeMeanM3s: number;
  quakeMaxMag: number;
  quakeDetail?: string;
  risks: [number, number, number, number]; // [flood, quake, storm, landslide]
};

export type AggregatedFeed = {
  fetchedAt: number;
  fetchedLabel: string;
  agencies: AgencyInfo[];
  stationMetrics: Record<string, ProvinceLiveMetric>;
  liveEarthquakes: HazardEvent[];
  thailandQuakes: {
    id: string;
    title: string;
    mag: number;
    lat: number;
    lon: number;
    province: string | null;
    timeLabel: string;
  }[];
};

const CACHE_KEY = "liveFeedCache";
const CACHE_TTL_MS = 10 * 60 * 1000;

/** 16 representative monitoring coordinates covering all 6 Thai regions. */
const MONITOR_PROVINCES = [
  "เชียงใหม่",
  "เชียงราย",
  "แม่ฮ่องสอน",
  "ตาก",
  "เพชรบูรณ์",
  "อุบลราชธานี",
  "ขอนแก่น",
  "นครราชสีมา",
  "กรุงเทพมหานคร",
  "ปทุมธานี",
  "นนทบุรี",
  "พระนครศรีอยุธยา",
  "ชลบุรี",
  "สุราษฎร์ธานี",
  "สงขลา",
  "ภูเก็ต",
];

function guessContinent(lon: number, lat: number): ContinentId {
  if (lat < -60) return "antarctica";
  if (lon < -30) return lat >= 12 ? "north-america" : "south-america";
  if (lon >= 110 && lat < -10) return "oceania";
  if (lon >= 26 && lat >= -35 && lat <= 80) {
    return lon < 60 && lat < 32 ? "africa" : "asia";
  }
  if (lon >= -25 && lon <= 45) return lat >= 35 ? "europe" : "africa";
  return "asia";
}

function haversineDistKm(aLat: number, aLon: number, bLat: number, bLon: number) {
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

function classifyWeatherRisks(
  rainMm: number,
  windKmh: number,
  rain3dMm: number,
  discharge: number,
  meanDischarge: number,
  quakeMaxMag: number,
): [number, number, number, number] {
  const ratio = discharge / Math.max(0.5, meanDischarge);
  const flood =
    rainMm >= 35 || ratio >= 3.2
      ? 3
      : rainMm >= 15 || ratio >= 2.0 || rain3dMm >= 90
        ? 2
        : rainMm >= 3 || ratio >= 1.35 || rain3dMm >= 40
          ? 1
          : 0;
  const quake = quakeMaxMag >= 5.5 ? 3 : quakeMaxMag >= 4.2 ? 2 : quakeMaxMag >= 2.8 ? 1 : 0;
  const storm = windKmh >= 62 ? 3 : windKmh >= 39 || rainMm >= 20 ? 2 : windKmh >= 24 ? 1 : 0;
  const landslide =
    rain3dMm >= 180 ? 3 : rain3dMm >= 100 ? 2 : rain3dMm >= 50 ? 1 : 0;
  return [flood, quake, storm, landslide];
}

export function readCachedFeed(): AggregatedFeed | null {
  const cached = readStorage<AggregatedFeed | null>(CACHE_KEY, null);
  if (!cached || !cached.fetchedAt) return null;
  if (Date.now() - cached.fetchedAt > CACHE_TTL_MS) return cached; // still usable as fallback if offline
  return cached;
}

export function isFeedFresh(feed: AggregatedFeed | null): boolean {
  return Boolean(feed && Date.now() - feed.fetchedAt <= CACHE_TTL_MS);
}

type UsgsResponse = {
  features?: {
    id?: string;
    properties?: { mag?: number | null; place?: string | null; time?: number | null; title?: string | null };
    geometry?: { coordinates?: [number, number, number?] };
  }[];
};

type OpenMeteoWeatherItem = {
  current?: { rain?: number; wind_speed_10m?: number };
  daily?: { precipitation_sum?: number[] };
};

type OpenMeteoFloodItem = {
  daily?: { river_discharge?: (number | null)[]; river_discharge_mean?: (number | null)[] };
};

/** Fetch and normalize live disaster data from USGS, Open-Meteo Weather, and GloFAS Flood. */
export async function fetchMultiAgencyFeed(extraPoint?: {
  lat: number;
  lon: number;
  province?: string | null;
}): Promise<AggregatedFeed> {
  const stations = MONITOR_PROVINCES.map((name) => {
    const meta = provinceMetas.find((m) => m.name === name)!;
    return { name, lat: meta.lat, lon: meta.lon };
  });

  if (
    extraPoint &&
    extraPoint.province &&
    !stations.some((s) => s.name === extraPoint.province)
  ) {
    stations.push({
      name: extraPoint.province,
      lat: extraPoint.lat,
      lon: extraPoint.lon,
    });
  }

  const lats = stations.map((s) => s.lat.toFixed(4)).join(",");
  const lons = stations.map((s) => s.lon.toFixed(4)).join(",");

  const usgsUrl = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson";
  const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=rain,wind_speed_10m&daily=precipitation_sum&forecast_days=3&timezone=Asia%2FBangkok`;
  const floodUrl = `https://flood-api.open-meteo.com/v1/flood?latitude=${lats}&longitude=${lons}&daily=river_discharge,river_discharge_mean&forecast_days=1`;

  const [usgsRes, weatherRes, floodRes] = await Promise.allSettled([
    fetch(usgsUrl).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<UsgsResponse>;
    }),
    fetch(weatherUrl).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<OpenMeteoWeatherItem[] | OpenMeteoWeatherItem>;
    }),
    fetch(floodUrl).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<OpenMeteoFloodItem[] | OpenMeteoFloodItem>;
    }),
  ]);

  const agencies: AgencyInfo[] = [];
  const liveEarthquakes: HazardEvent[] = [];
  const thailandQuakes: AggregatedFeed["thailandQuakes"] = [];

  // 1. Normalize USGS Seismic
  if (usgsRes.status === "fulfilled") {
    const features = usgsRes.value.features ?? [];
    for (const f of features) {
      const coords = f.geometry?.coordinates;
      const mag = Number(f.properties?.mag ?? 0);
      if (!coords || coords.length < 2 || !Number.isFinite(mag)) continue;
      const [lon, lat] = coords;
      const place = f.properties?.place ?? "ไม่ระบุพิกัด";
      const prov = provinceAtLatLon(lat, lon);
      const nearThailand = lat >= 4 && lat <= 22 && lon >= 95 && lon <= 107;
      if (nearThailand || prov) {
        const nearestProv = prov ?? resolveProvinceFromLatLon(lat, lon).province;
        thailandQuakes.push({
          id: f.id ?? `${lat}-${lon}`,
          title: f.properties?.title ?? `M ${mag.toFixed(1)} · ${place}`,
          mag,
          lat,
          lon,
          province: nearestProv,
          timeLabel: f.properties?.time
            ? new Date(f.properties.time).toLocaleString("th-TH", {
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })
            : "ล่าสุด",
        });
      }
      if (liveEarthquakes.length < 36 && (mag >= 4.3 || nearThailand)) {
        liveEarthquakes.push({
          kind: "quake",
          place: prov ?? place,
          lon,
          lat,
          value: Math.round(mag * 10) / 10,
          province: prov,
          continent: guessContinent(lon, lat),
        });
      }
    }
    agencies.push({
      id: "usgs",
      name: "USGS Earthquake",
      role: "แผ่นดินไหวเรียลไทม์ (7 วัน)",
      status: "ok",
      count: features.length,
      detail: `ใกล้ไทย ${thailandQuakes.length} ครั้ง · ทั่วโลก ${features.length} ครั้ง`,
    });
  } else {
    agencies.push({
      id: "usgs",
      name: "USGS Earthquake",
      role: "แผ่นดินไหวเรียลไทม์ (7 วัน)",
      status: "error",
      count: 0,
      detail: "เชื่อมต่อไม่สำเร็จ ใช้ข้อมูลสำรอง",
    });
  }

  // 2. Normalize Open-Meteo Weather
  const weatherList =
    weatherRes.status === "fulfilled"
      ? Array.isArray(weatherRes.value)
        ? weatherRes.value
        : [weatherRes.value]
      : [];
  agencies.push({
    id: "openmeteo",
    name: "Open-Meteo Weather",
    role: "ปริมาณฝน & ความเร็วลมรายจังหวัด",
    status: weatherRes.status === "fulfilled" ? "ok" : "error",
    count: weatherList.length,
    detail:
      weatherRes.status === "fulfilled"
        ? `ดึงข้อมูลอากาศสำเร็จ ${weatherList.length} สถานี`
        : "เชื่อมต่อไม่สำเร็จ",
  });

  // 3. Normalize Open-Meteo GloFAS River Discharge
  const floodList =
    floodRes.status === "fulfilled"
      ? Array.isArray(floodRes.value)
        ? floodRes.value
        : [floodRes.value]
      : [];
  agencies.push({
    id: "glofas",
    name: "GloFAS Flood Model",
    role: "อัตราการไหลน้ำท่า & เกณฑ์น้ำล้นตลิ่ง",
    status: floodRes.status === "fulfilled" ? "ok" : "error",
    count: floodList.length,
    detail:
      floodRes.status === "fulfilled"
        ? `ดึงข้อมูลลุ่มน้ำสำเร็จ ${floodList.length} จุด`
        : "เชื่อมต่อไม่สำเร็จ",
  });

  // 4. Merge into unified ProvinceLiveMetric per station + interpolate for all 77 provinces
  const stationOnly: ProvinceLiveMetric[] = stations.map((s, i) => {
    const w = weatherList[i];
    const fl = floodList[i];
    const rainMm = Number(w?.current?.rain ?? 0);
    const windKmh = Number(w?.current?.wind_speed_10m ?? 0);
    const rain3dMm = (w?.daily?.precipitation_sum ?? []).reduce((sum, v) => sum + (v || 0), 0);
    const dischargeM3s = Number(fl?.daily?.river_discharge?.[0] ?? 0);
    const dischargeMeanM3s = Number(fl?.daily?.river_discharge_mean?.[0] ?? 1);
    const matchingQuake = thailandQuakes
      .filter((q) => q.province === s.name || haversineDistKm(s.lat, s.lon, q.lat, q.lon) <= 120)
      .sort((a, b) => b.mag - a.mag)[0];
    const quakeMaxMag = matchingQuake?.mag ?? 0;

    return {
      province: s.name,
      lat: s.lat,
      lon: s.lon,
      rainMm: Math.round(rainMm * 10) / 10,
      windKmh: Math.round(windKmh * 10) / 10,
      rain3dMm: Math.round(rain3dMm * 10) / 10,
      dischargeM3s: Math.round(dischargeM3s * 100) / 100,
      dischargeMeanM3s: Math.round(dischargeMeanM3s * 100) / 100,
      quakeMaxMag,
      quakeDetail: matchingQuake?.title,
      risks: classifyWeatherRisks(
        rainMm,
        windKmh,
        rain3dMm,
        dischargeM3s,
        dischargeMeanM3s,
        quakeMaxMag,
      ),
    };
  });

  const stationByProv = new Map(stationOnly.map((m) => [m.province, m]));
  const stationMetrics: Record<string, ProvinceLiveMetric> = {};

  for (const meta of provinceMetas) {
    const direct = stationByProv.get(meta.name);
    if (direct) {
      stationMetrics[meta.name] = direct;
    } else if (stationOnly.length > 0) {
      // Map non-station provinces to the nearest monitoring station
      let nearest = stationOnly[0];
      let bestD = Infinity;
      for (const st of stationOnly) {
        const d = haversineDistKm(meta.lat, meta.lon, st.lat, st.lon);
        if (d < bestD) {
          bestD = d;
          nearest = st;
        }
      }
      stationMetrics[meta.name] = { ...nearest, province: meta.name };
    }
  }

  const result: AggregatedFeed = {
    fetchedAt: Date.now(),
    fetchedLabel: new Date().toLocaleTimeString("th-TH", {
      hour: "2-digit",
      minute: "2-digit",
    }),
    agencies,
    stationMetrics,
    liveEarthquakes,
    thailandQuakes,
  };
  writeStorage(CACHE_KEY, result);
  return result;
}
