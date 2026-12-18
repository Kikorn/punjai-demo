import { useEffect, useMemo, useRef, useState } from "react";
import {
  Map as LibreMap,
  Marker,
  setWorkerUrl,
  type GeoJSONSource,
  type LayerSpecification,
  type StyleSpecification,
} from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  THAILAND_BOUNDS,
  buildAccuracyCircle,
  provinceBoundsLonLat,
  provinceCenterLonLat,
  provinceMetas,
  resolveProvinceFromLatLon,
  simulatedRescueRoute,
  thailandGeoJson,
} from "./thailandGeo";
import type { SosRequest, UserLocation } from "./prototypeStore";

setWorkerUrl(workerUrl);

const OPENFREEMAP_STYLE_URL = "https://tiles.openfreemap.org/styles/positron";

export type GeoPin = {
  id: number;
  lat: number;
  lon: number;
  province: string;
};

export type MapFocusCommand =
  | { id: number; type: "country" }
  | { id: number; type: "province"; name: string }
  | { id: number; type: "coords"; lon: number; lat: number; zoom: number };

const LIGHT_PALETTE = {
  bg: "#f2ede0",
  residential: "#f6f2e6",
  park: "#dfe8cb",
  water: "#cde1ea",
  waterway: "#b4cfdc",
  building: "#e7dec6",
  path: "#d8ceb2",
  minor: "#ffffff",
  majorCasing: "#cbb063",
  majorInner: "#fde799",
  majorSubtle: "#e8d89c",
  motorwayCasing: "#b08212",
  motorwayInner: "#facc15",
  motorwaySubtle: "#e7c44b",
  railway: "#c6bea8",
  labelText: "#24231e",
  labelHalo: "#fffdf5",
  roadLabelText: "#473b1a",
  roadLabelHalo: "#fffdf7",
  border: "#6e6243",
  selectedCasing: "#b45309",
  selectedLine: "#facc15",
  boundary2: "#a89d80",
  riskFill: ["#fffcf7", "#f7ba9e", "#e47764", "#b8353c"],
};

const DARK_PALETTE = {
  bg: "#151411",
  residential: "#1c1b16",
  park: "#21271a",
  water: "#18242b",
  waterway: "#233640",
  building: "#24221c",
  path: "#353024",
  minor: "#3d372a",
  majorCasing: "#5f4d18",
  majorInner: "#96781f",
  majorSubtle: "#6c581c",
  motorwayCasing: "#8c6d12",
  motorwayInner: "#d4a91d",
  motorwaySubtle: "#80661a",
  railway: "#454034",
  labelText: "#f6f3e9",
  labelHalo: "#151411",
  roadLabelText: "#efe5c6",
  roadLabelHalo: "#151411",
  border: "#9a8a63",
  selectedCasing: "#713f12",
  selectedLine: "#facc15",
  boundary2: "#4f493b",
  riskFill: ["#2b2922", "#6e4332", "#8e3a32", "#a82d35"],
};

function makeFallbackStyle(dark: boolean): StyleSpecification {
  const p = dark ? DARK_PALETTE : LIGHT_PALETTE;
  return {
    version: 8,
    name: "punjai-fallback",
    sources: {},
    layers: [
      {
        id: "background",
        type: "background",
        paint: { "background-color": p.bg },
      },
    ],
  };
}

const THAI_LABEL_FIELD = [
  "coalesce",
  ["get", "name:nonlatin"],
  ["get", "name:th"],
  ["get", "name"],
  ["get", "name_en"],
];

function applyPunjaiThemeToBaseStyle(style: StyleSpecification, dark: boolean): StyleSpecification {
  const p = dark ? DARK_PALETTE : LIGHT_PALETTE;
  const cloned = JSON.parse(JSON.stringify(style)) as StyleSpecification;

  cloned.layers = (cloned.layers ?? []).map((layer) => {
    const id = layer.id;
    const paint = { ...(layer as { paint?: Record<string, unknown> }).paint };
    const layout = { ...(layer as { layout?: Record<string, unknown> }).layout };
    let minzoom = (layer as { minzoom?: number }).minzoom;

    if (id === "background") {
      paint["background-color"] = p.bg;
    } else if (id === "park" || id === "landcover_wood") {
      paint["fill-color"] = p.park;
      paint["fill-opacity"] = dark ? 0.9 : 0.85;
    } else if (id === "landuse_residential") {
      paint["fill-color"] = p.residential;
    } else if (id === "water") {
      paint["fill-color"] = p.water;
    } else if (id === "waterway") {
      paint["line-color"] = p.waterway;
      paint["line-width"] = ["interpolate", ["linear"], ["zoom"], 8, 0.8, 14, 3, 18, 8];
    } else if (id === "building") {
      paint["fill-color"] = p.building;
      paint["fill-opacity"] = ["interpolate", ["linear"], ["zoom"], 13, 0.35, 16, 0.82];
      paint["fill-outline-color"] = dark ? "#2f2c23" : "#d8ceb0";
    } else if (id === "highway_path") {
      minzoom = 13.5;
      paint["line-color"] = p.path;
      paint["line-width"] = ["interpolate", ["linear"], ["zoom"], 13.5, 0.8, 17, 2.2];
    } else if (id === "highway_minor") {
      // ซอย ตรอก และถนนย่อย — เน้นให้เห็นชัดเมื่อซูมเข้าระดับพื้นที่
      minzoom = 11.5;
      paint["line-color"] = p.minor;
      paint["line-opacity"] = ["interpolate", ["linear"], ["zoom"], 11.5, 0.55, 13, 0.95, 16, 1];
      paint["line-width"] = ["interpolate", ["linear"], ["zoom"], 11.5, 0.65, 13.5, 1.8, 15.5, 4.2, 18, 10];
    } else if (id === "highway_major_casing") {
      paint["line-color"] = p.majorCasing;
      paint["line-width"] = ["interpolate", ["linear"], ["zoom"], 11, 2.4, 14, 6.2, 18, 15];
    } else if (id === "highway_major_inner") {
      paint["line-color"] = p.majorInner;
      paint["line-width"] = ["interpolate", ["linear"], ["zoom"], 11, 1.4, 14, 4.4, 18, 12];
    } else if (id === "highway_major_subtle") {
      paint["line-color"] = p.majorSubtle;
    } else if (id === "highway_motorway_casing" || id === "highway_motorway_bridge_casing" || id === "tunnel_motorway_casing") {
      paint["line-color"] = p.motorwayCasing;
    } else if (id === "highway_motorway_inner" || id === "highway_motorway_bridge_inner" || id === "tunnel_motorway_inner") {
      paint["line-color"] = p.motorwayInner;
    } else if (id === "highway_motorway_subtle") {
      paint["line-color"] = p.motorwaySubtle;
    } else if (id.startsWith("railway")) {
      paint["line-color"] = p.railway;
    } else if (id === "boundary_3") {
      // ซ่อนเส้นขอบจังหวัดเดิมของฐานแผนที่ เพื่อไม่ให้ซ้อนกับขอบเขต 77 จังหวัดจริงของเรา
      layout["visibility"] = "none";
    } else if (id === "boundary_2" || id === "boundary_disputed") {
      paint["line-color"] = p.boundary2;
      paint["line-opacity"] = 0.45;
    } else if (id === "highway-name-minor") {
      // แสดงชื่อซอยและตรอกเร็วขึ้นตั้งแต่ซูม 13.5 เป็นภาษาไทยก่อน
      minzoom = 13.5;
      layout["text-field"] = THAI_LABEL_FIELD;
      layout["text-size"] = ["interpolate", ["linear"], ["zoom"], 13.5, 9.5, 16, 11.5];
      paint["text-color"] = p.roadLabelText;
      paint["text-halo-color"] = p.roadLabelHalo;
      paint["text-halo-width"] = 1.6;
    } else if (id === "highway-name-path") {
      minzoom = 14.5;
      layout["text-field"] = THAI_LABEL_FIELD;
      paint["text-color"] = p.roadLabelText;
      paint["text-halo-color"] = p.roadLabelHalo;
      paint["text-halo-width"] = 1.4;
    } else if (id === "highway-name-major") {
      minzoom = 11.5;
      layout["text-field"] = THAI_LABEL_FIELD;
      paint["text-color"] = p.roadLabelText;
      paint["text-halo-color"] = p.roadLabelHalo;
      paint["text-halo-width"] = 1.8;
    } else if (
      id === "waterway_line_label" ||
      id === "water_name_line_label" ||
      id === "water_name_point_label"
    ) {
      layout["text-field"] = THAI_LABEL_FIELD;
      paint["text-color"] = dark ? "#93c5fd" : "#3b6e82";
      paint["text-halo-color"] = p.labelHalo;
    } else if (id.startsWith("label_")) {
      layout["text-field"] = THAI_LABEL_FIELD;
      paint["text-color"] = p.labelText;
      paint["text-halo-color"] = p.labelHalo;
      paint["text-halo-width"] = 1.6;
    }

    return {
      ...layer,
      ...(minzoom !== undefined ? { minzoom } : {}),
      ...(Object.keys(paint).length ? { paint } : {}),
      ...(Object.keys(layout).length ? { layout } : {}),
    } as LayerSpecification;
  });

  // Add a crisp subtle minor-road casing directly under highway_minor so white sois stand out sharply
  const minorIdx = cloned.layers.findIndex((l) => l.id === "highway_minor");
  if (minorIdx >= 0) {
    cloned.layers.splice(minorIdx, 0, {
      id: "punjai_minor_casing",
      type: "line",
      source: (cloned.layers[minorIdx] as { source: string }).source,
      "source-layer": "transportation",
      minzoom: 12,
      filter: [
        "all",
        ["match", ["geometry-type"], ["LineString", "MultiLineString"], true, false],
        ["match", ["get", "class"], ["minor", "service", "track"], true, false],
      ],
      paint: {
        "line-color": dark ? "#242017" : "#dfd6bd",
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 12, 0.35, 13.5, 0.85],
        "line-width": ["interpolate", ["linear"], ["zoom"], 12, 1.4, 13.5, 3, 15.5, 5.8, 18, 12.2],
      },
    } as LayerSpecification);
  }

  return cloned;
}

function firstLabelLayerId(map: LibreMap): string | undefined {
  const layers = map.getStyle().layers ?? [];
  const target = layers.find(
    (l) =>
      l.id === "highway-name-minor" ||
      l.id === "highway-name-major" ||
      l.id === "waterway_line_label" ||
      l.id === "label_village" ||
      l.id === "label_town" ||
      l.id === "label_city",
  );
  return target?.id;
}

function buildProvincesWithRisks(risks: Record<string, number>) {
  return {
    type: "FeatureCollection" as const,
    features: thailandGeoJson.features.map((f) => ({
      ...f,
      properties: {
        ...f.properties,
        severity: risks[f.properties.name] ?? 0,
      },
    })),
  };
}

function ensureOverlayLayers(
  map: LibreMap,
  risks: Record<string, number>,
  selectedProvince: string | null,
  dark: boolean,
) {
  const p = dark ? DARK_PALETTE : LIGHT_PALETTE;
  const beforeId = firstLabelLayerId(map);

  if (!map.getSource("th-provinces")) {
    map.addSource("th-provinces", {
      type: "geojson",
      data: buildProvincesWithRisks(risks),
    });
  } else {
    (map.getSource("th-provinces") as GeoJSONSource).setData(buildProvincesWithRisks(risks));
  }

  if (!map.getLayer("th-provinces-fill")) {
    map.addLayer(
      {
        id: "th-provinces-fill",
        type: "fill",
        source: "th-provinces",
        paint: {
          "fill-color": [
            "match",
            ["get", "severity"],
            1,
            p.riskFill[1],
            2,
            p.riskFill[2],
            3,
            p.riskFill[3],
            p.riskFill[0],
          ],
          // ชัดเป็นแผนที่ความเสี่ยงตอนซูมออก และจางลงอัตโนมัติเมื่อซูมเข้าเพื่อโชว์ตรอกซอย/ถนนจริง
          "fill-opacity": [
            "interpolate",
            ["linear"],
            ["zoom"],
            5,
            0.78,
            8.5,
            0.52,
            10.5,
            0.22,
            12.8,
            0.09,
            15,
            0.04,
          ],
        },
      },
      beforeId,
    );
  }

  if (!map.getLayer("th-provinces-border")) {
    map.addLayer(
      {
        id: "th-provinces-border",
        type: "line",
        source: "th-provinces",
        paint: {
          "line-color": p.border,
          "line-width": ["interpolate", ["linear"], ["zoom"], 5, 0.7, 9, 1.3, 13, 2, 16, 2.5],
          "line-opacity": ["interpolate", ["linear"], ["zoom"], 5, 0.78, 12, 0.7, 15, 0.55],
        },
      },
      beforeId,
    );
  }

  if (!map.getLayer("th-provinces-selected-casing")) {
    map.addLayer(
      {
        id: "th-provinces-selected-casing",
        type: "line",
        source: "th-provinces",
        filter: ["==", ["get", "name"], selectedProvince ?? ""],
        paint: {
          "line-color": p.selectedCasing,
          "line-width": ["interpolate", ["linear"], ["zoom"], 5, 4, 12, 5.5],
          "line-opacity": 0.9,
        },
      },
      beforeId,
    );
  }

  if (!map.getLayer("th-provinces-selected")) {
    map.addLayer(
      {
        id: "th-provinces-selected",
        type: "line",
        source: "th-provinces",
        filter: ["==", ["get", "name"], selectedProvince ?? ""],
        paint: {
          "line-color": p.selectedLine,
          "line-width": ["interpolate", ["linear"], ["zoom"], 5, 2, 12, 3],
          "line-opacity": 1,
        },
      },
      beforeId,
    );
  }

  if (!map.getSource("gps-accuracy")) {
    map.addSource("gps-accuracy", {
      type: "geojson",
      data: { type: "FeatureCollection", features: [] },
    });
  }
  if (!map.getLayer("gps-accuracy-fill")) {
    map.addLayer({
      id: "gps-accuracy-fill",
      type: "fill",
      source: "gps-accuracy",
      paint: { "fill-color": "#3b82f6", "fill-opacity": 0.14 },
    });
    map.addLayer({
      id: "gps-accuracy-line",
      type: "line",
      source: "gps-accuracy",
      paint: { "line-color": "#2563eb", "line-width": 1.5, "line-opacity": 0.45 },
    });
  }

  if (!map.getSource("rescue-route")) {
    map.addSource("rescue-route", {
      type: "geojson",
      data: { type: "FeatureCollection", features: [] },
    });
  }
  if (!map.getLayer("rescue-route-casing")) {
    map.addLayer({
      id: "rescue-route-casing",
      type: "line",
      source: "rescue-route",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": "#ffffff", "line-width": 7, "line-opacity": 0.95 },
    });
    map.addLayer({
      id: "rescue-route-line",
      type: "line",
      source: "rescue-route",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": "#2563eb", "line-width": 4, "line-dasharray": [2, 1.4] },
    });
  }
}

function makeUserMarkerEl(isGps: boolean, provinceLabel: string | null) {
  const wrap = document.createElement("button");
  wrap.type = "button";
  wrap.setAttribute("aria-label", isGps ? "ตำแหน่ง GPS ของคุณ (แตะเพื่อซูมดูซอย)" : "ตำแหน่งจำลอง (แตะเพื่อซูมดูถนน)");
  wrap.style.cssText =
    "position:relative;display:flex;flex-direction:column;align-items:center;background:none;border:0;padding:0;cursor:pointer;";
  wrap.innerHTML = `
    <span style="position:relative;display:grid;place-items:center;width:28px;height:28px;">
      <span style="position:absolute;inset:0;border-radius:9999px;background:#3b82f6;opacity:0.26;animation:userPulse 2s ease-out infinite;"></span>
      <span style="position:relative;width:14px;height:14px;border-radius:9999px;background:#2563eb;border:2.5px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></span>
    </span>
    <span style="margin-top:2px;white-space:nowrap;border-radius:6px;background:rgba(255,255,255,0.96);color:#1e293b;padding:2px 6px;font-size:10px;font-weight:800;box-shadow:0 1px 4px rgba(0,0,0,0.18);border:1px solid #cbd5e1;">
      ${isGps ? "GPS" : "จำลอง"}${provinceLabel ? ` · ${provinceLabel}` : ""}
    </span>
  `;
  return wrap;
}

function makeSosMarkerEl(req: SosRequest) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.setAttribute("aria-label", `SOS ${req.province} ${req.peopleCount} คน`);
  btn.style.cssText =
    "position:relative;width:26px;height:26px;border-radius:9999px;background:#dc2626;border:2.5px solid #fff;color:#fff;font-size:8px;font-weight:800;display:grid;place-items:center;box-shadow:0 2px 8px rgba(220,38,38,0.55);cursor:pointer;";
  btn.textContent = "SOS";
  return btn;
}

function makePinMarkerEl(active: boolean) {
  const el = document.createElement("button");
  el.type = "button";
  el.setAttribute("aria-label", "หมุดที่ปักไว้");
  el.style.cssText = `width:${active ? 26 : 22}px;height:${active ? 26 : 22}px;border-radius:9999px 9999px 9999px 0;transform:rotate(-45deg);background:${active ? "#16745d" : "#0f766e"};border:2.5px solid #fff;box-shadow:0 3px 8px rgba(0,0,0,0.3);display:grid;place-items:center;cursor:pointer;`;
  el.innerHTML = `<span style="width:7px;height:7px;border-radius:9999px;background:#facc15;transform:rotate(45deg);"></span>`;
  return el;
}

function makeHelpMarkerEl() {
  const el = document.createElement("div");
  el.setAttribute("aria-label", "จุดช่วยเหลือจำลอง");
  el.style.cssText =
    "width:24px;height:24px;border-radius:9999px;background:#16745d;border:2.5px solid #fff;color:#fff;font-size:14px;font-weight:900;display:grid;place-items:center;box-shadow:0 2px 8px rgba(22,116,93,0.5);";
  el.textContent = "+";
  return el;
}

function makeRiskDotEl(sev: number, name: string) {
  const color = sev === 3 ? "#991b1b" : "#c2410c";
  const el = document.createElement("div");
  el.title = name;
  el.style.cssText = `pointer-events:none;width:${sev === 3 ? 11 : 8}px;height:${sev === 3 ? 11 : 8}px;border-radius:9999px;background:${color};border:1.5px solid rgba(255,255,255,0.9);box-shadow:0 0 0 4px ${sev === 3 ? "rgba(185,28,28,0.25)" : "rgba(234,88,12,0.2)"};`;
  return el;
}

export function ThailandMap({
  dark,
  risksByProvince,
  selectedProvince,
  userLocation,
  gpsBusy,
  gpsMessage,
  pins,
  activePinId,
  routing,
  sosRequests,
  focusCmd,
  onPickProvince,
  onDropPin,
  onSelectPin,
  onSelectSos,
  onRequestGpsStreet,
  onResetCountry,
}: {
  dark: boolean;
  risksByProvince: Record<string, number>;
  selectedProvince: string | null;
  userLocation: UserLocation;
  gpsBusy: boolean;
  gpsMessage: string;
  pins: GeoPin[];
  activePinId: number | null;
  routing: boolean;
  sosRequests: SosRequest[];
  focusCmd: MapFocusCommand | null;
  onPickProvince: (name: string) => void;
  onDropPin: (lat: number, lon: number, province: string) => void;
  onSelectPin: (pin: GeoPin) => void;
  onSelectSos: (req: SosRequest) => void;
  onRequestGpsStreet: () => void;
  onResetCountry: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LibreMap | null>(null);
  const baseStyleRef = useRef<StyleSpecification | null>(null);
  const readyRef = useRef(false);
  const markersRef = useRef<Marker[]>([]);
  const userMarkerRef = useRef<Marker | null>(null);
  const riskMarkersRef = useRef<Marker[]>([]);

  const [zoom, setZoom] = useState(5.2);
  const [tileStatus, setTileStatus] = useState<"loading" | "online" | "offline">("loading");
  const [styleVersion, setStyleVersion] = useState(0);
  const [pinMode, setPinMode] = useState(false);

  const pinModeRef = useRef(pinMode);
  const onPickRef = useRef(onPickProvince);
  const onDropRef = useRef(onDropPin);
  const onSelectPinRef = useRef(onSelectPin);
  const onSelectSosRef = useRef(onSelectSos);
  const risksRef = useRef(risksByProvince);
  const selectedRef = useRef(selectedProvince);
  const darkRef = useRef(dark);

  useEffect(() => {
    pinModeRef.current = pinMode;
    onPickRef.current = onPickProvince;
    onDropRef.current = onDropPin;
    onSelectPinRef.current = onSelectPin;
    onSelectSosRef.current = onSelectSos;
    risksRef.current = risksByProvince;
    selectedRef.current = selectedProvince;
    darkRef.current = dark;
  });

  const activeRoute = useMemo(() => {
    if (!routing || activePinId === null) return null;
    const pin = pins.find((p) => p.id === activePinId);
    return pin ? simulatedRescueRoute(pin) : null;
  }, [routing, activePinId, pins]);

  // Initialize MapLibre once
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let disposed = false;

    const map = new LibreMap({
      container: el,
      style: makeFallbackStyle(darkRef.current),
      bounds: THAILAND_BOUNDS,
      fitBoundsOptions: { padding: 18 },
      minZoom: 4.5,
      maxZoom: 18.5,
      attributionControl: false,
      pitchWithRotate: false,
      dragRotate: false,
    });
    mapRef.current = map;

    map.on("load", () => {
      if (disposed) return;
      ensureOverlayLayers(map, risksRef.current, selectedRef.current, darkRef.current);
      readyRef.current = true;
      setStyleVersion((v) => v + 1);
      setZoom(map.getZoom());
    });

    map.on("zoomend", () => {
      if (!disposed) setZoom(map.getZoom());
    });

    // Exact WGS84 polygon lookup on every click — guaranteed consistent across zoom levels & style reloads
    map.on("click", (e) => {
      const { lat, lng } = e.lngLat;
      const hit = resolveProvinceFromLatLon(lat, lng);
      if (!hit.province) return;
      if (pinModeRef.current) {
        setPinMode(false);
        onDropRef.current(lat, lng, hit.province);
      } else {
        onPickRef.current(hit.province);
      }
    });

    // Fetch OpenFreeMap Positron vector style and re-skin it in Punjai's exact color palette
    fetch(OPENFREEMAP_STYLE_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<StyleSpecification>;
      })
      .then((style) => {
        if (disposed) return;
        baseStyleRef.current = style;
        const themed = applyPunjaiThemeToBaseStyle(style, darkRef.current);
        readyRef.current = false;
        map.setStyle(themed, { diff: false });
        map.once("style.load", () => {
          if (disposed) return;
          ensureOverlayLayers(map, risksRef.current, selectedRef.current, darkRef.current);
          readyRef.current = true;
          setTileStatus("online");
          setStyleVersion((v) => v + 1);
          setZoom(map.getZoom());
        });
      })
      .catch(() => {
        if (!disposed) setTileStatus("offline");
      });

    return () => {
      disposed = true;
      readyRef.current = false;
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      riskMarkersRef.current.forEach((m) => m.remove());
      riskMarkersRef.current = [];
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Re-apply Punjai light/dark theme without losing camera position
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    if (baseStyleRef.current) {
      const themed = applyPunjaiThemeToBaseStyle(baseStyleRef.current, dark);
      readyRef.current = false;
      map.setStyle(themed, { diff: false });
      map.once("style.load", () => {
        ensureOverlayLayers(map, risksRef.current, selectedRef.current, dark);
        readyRef.current = true;
        setStyleVersion((v) => v + 1);
      });
    } else {
      const p = dark ? DARK_PALETTE : LIGHT_PALETTE;
      if (map.getLayer("background")) map.setPaintProperty("background", "background-color", p.bg);
      ensureOverlayLayers(map, risksByProvince, selectedProvince, dark);
    }
  }, [dark]);

  // Update province risk colors & selected highlight instantaneously
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    const p = dark ? DARK_PALETTE : LIGHT_PALETTE;
    const src = map.getSource("th-provinces") as GeoJSONSource | undefined;
    if (src) src.setData(buildProvincesWithRisks(risksByProvince));
    if (map.getLayer("th-provinces-fill")) {
      map.setPaintProperty("th-provinces-fill", "fill-color", [
        "match",
        ["get", "severity"],
        1,
        p.riskFill[1],
        2,
        p.riskFill[2],
        3,
        p.riskFill[3],
        p.riskFill[0],
      ]);
    }
    if (map.getLayer("th-provinces-selected-casing")) {
      map.setFilter("th-provinces-selected-casing", ["==", ["get", "name"], selectedProvince ?? ""]);
    }
    if (map.getLayer("th-provinces-selected")) {
      map.setFilter("th-provinces-selected", ["==", ["get", "name"], selectedProvince ?? ""]);
    }
  }, [risksByProvince, selectedProvince, dark, styleVersion]);

  // Update User GPS marker & accuracy circle
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    userMarkerRef.current?.remove();
    const provLabel =
      resolveProvinceFromLatLon(userLocation.lat, userLocation.lon).province ??
      userLocation.province ??
      null;
    const el = makeUserMarkerEl(userLocation.source === "gps", provLabel);
    el.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      map.flyTo({
        center: [userLocation.lon, userLocation.lat],
        zoom: 15.5,
        duration: reduced ? 0 : 800,
      });
    });
    userMarkerRef.current = new Marker({ element: el, anchor: "center" })
      .setLngLat([userLocation.lon, userLocation.lat])
      .addTo(map);

    if (readyRef.current && map.getSource("gps-accuracy")) {
      const src = map.getSource("gps-accuracy") as GeoJSONSource;
      if (userLocation.source === "gps" && userLocation.accuracy) {
        src.setData({
          type: "FeatureCollection",
          features: [buildAccuracyCircle(userLocation.lon, userLocation.lat, userLocation.accuracy)],
        });
      } else {
        src.setData({ type: "FeatureCollection", features: [] });
      }
    }
  }, [userLocation, styleVersion]);

  // Update Dropped Pins, SOS markers, and Help Point / Route line
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    for (const pin of pins) {
      const el = makePinMarkerEl(pin.id === activePinId);
      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        onSelectPinRef.current(pin);
      });
      markersRef.current.push(
        new Marker({ element: el, anchor: "bottom" }).setLngLat([pin.lon, pin.lat]).addTo(map),
      );
    }

    for (const req of sosRequests) {
      const hasCoords = req.lat !== undefined && req.lon !== undefined;
      const [lon, lat] = hasCoords ? [req.lon!, req.lat!] : provinceCenterLonLat(req.province);
      const el = makeSosMarkerEl(req);
      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        onSelectSosRef.current(req);
      });
      markersRef.current.push(
        new Marker({ element: el, anchor: "center" }).setLngLat([lon, lat]).addTo(map),
      );
    }

    if (activeRoute) {
      markersRef.current.push(
        new Marker({ element: makeHelpMarkerEl(), anchor: "center" })
          .setLngLat(activeRoute.target)
          .addTo(map),
      );
    }

    if (readyRef.current && map.getSource("rescue-route")) {
      const src = map.getSource("rescue-route") as GeoJSONSource;
      src.setData(
        activeRoute
          ? {
              type: "FeatureCollection",
              features: [
                {
                  type: "Feature",
                  properties: {},
                  geometry: { type: "LineString", coordinates: activeRoute.coords },
                },
              ],
            }
          : { type: "FeatureCollection", features: [] },
      );
    }
  }, [pins, activePinId, sosRequests, activeRoute, styleVersion]);

  // Show subtle risk dots at national zoom, hide them when zoomed into streets/sois
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    riskMarkersRef.current.forEach((m) => m.remove());
    riskMarkersRef.current = [];
    if (zoom >= 9.2) return;
    for (const m of provinceMetas) {
      const sev = risksByProvince[m.name] ?? 0;
      if (sev < 2) continue;
      riskMarkersRef.current.push(
        new Marker({ element: makeRiskDotEl(sev, m.name), anchor: "center" })
          .setLngLat([m.lon, m.lat])
          .addTo(map),
      );
    }
  }, [risksByProvince, zoom >= 9.2]);

  // Execute external camera flyTo commands
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusCmd) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (focusCmd.type === "country") {
      map.fitBounds(THAILAND_BOUNDS, { padding: 18, duration: reduced ? 0 : 600 });
    } else if (focusCmd.type === "province") {
      map.fitBounds(provinceBoundsLonLat(focusCmd.name), {
        padding: { top: 32, bottom: 130, left: 26, right: 44 },
        maxZoom: 11.2,
        duration: reduced ? 0 : 700,
      });
    } else {
      map.flyTo({
        center: [focusCmd.lon, focusCmd.lat],
        zoom: focusCmd.zoom,
        duration: reduced ? 0 : 850,
      });
    }
  }, [focusCmd]);

  // ResizeObserver keeps WebGL canvas crisp when the detail sheet opens/closes
  useEffect(() => {
    const el = containerRef.current;
    const map = mapRef.current;
    if (!el || !map) return;
    const ro = new ResizeObserver(() => map.resize());
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const isStreetView = zoom >= 12;

  return (
    <div
      className={`relative min-h-[180px] flex-1 overflow-hidden border-t border-[var(--line)] ${
        pinMode ? "cursor-crosshair" : ""
      }`}
    >
      <div ref={containerRef} className="h-full w-full" aria-label="แผนที่ประเทศไทยและถนนตรอกซอย" />

      {/* Top status badge + quick street/soi shortcut */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 z-10 flex flex-col items-start gap-1">
        <div className="pointer-events-auto flex items-center gap-1.5">
          <div className="flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)]/95 px-2.5 py-1 text-[10.5px] font-bold shadow-sm backdrop-blur-sm">
            <span
              className={`h-2 w-2 rounded-full ${
                isStreetView ? "bg-[#16a34a]" : "bg-[#eab308]"
              }`}
            />
            <span>
              {isStreetView
                ? "มุมมองถนน / ตรอกซอย"
                : zoom >= 8.5
                  ? "มุมมองระดับจังหวัด"
                  : "ความเสี่ยง 77 จังหวัด"}
            </span>
          </div>
          {!isStreetView && (
            <button
              type="button"
              disabled={gpsBusy}
              onClick={onRequestGpsStreet}
              className="rounded-full border border-[#e8c658] bg-[var(--yellow)] px-2.5 py-1 text-[10px] font-extrabold text-[#24231e] shadow-sm hover:brightness-95 disabled:opacity-60"
            >
              {gpsBusy ? "กำลังหา GPS..." : "ดูถนน/ซอยฉัน"}
            </button>
          )}
        </div>
        {gpsMessage && (
          <div
            role="status"
            className="max-w-[230px] rounded-lg border border-[var(--line)] bg-[var(--surface)]/95 px-2.5 py-1 text-[10px] font-bold shadow-sm"
          >
            {gpsMessage}
          </div>
        )}
        {pinMode && (
          <div
            role="status"
            className="rounded-lg border border-[#e8c658] bg-[var(--yellow)] px-2.5 py-1 text-[10.5px] font-extrabold text-[#24231e] shadow-sm"
          >
            แตะตรงถนนหรือซอยที่ต้องการปักหมุด
          </div>
        )}
        {tileStatus === "offline" && (
          <div className="rounded-lg border border-[#fcd34d] bg-[#fef3c7] px-2 py-0.5 text-[9.5px] font-bold text-[#92400e]">
            โหลดชั้นถนนไม่สำเร็จ · แสดงขอบเขต 77 จังหวัดแบบออฟไลน์
          </div>
        )}
      </div>

      {/* Right map tool buttons */}
      <div className="map-tools" style={{ zIndex: 10 }}>
        <button
          type="button"
          className="icon-button"
          title="ซูมเข้า"
          aria-label="ซูมเข้า"
          onClick={() => mapRef.current?.zoomIn({ duration: 250 })}
        >
          <span className="text-[17px] leading-none font-bold">+</span>
        </button>
        <button
          type="button"
          className="icon-button"
          title="ซูมออก"
          aria-label="ซูมออก"
          onClick={() => mapRef.current?.zoomOut({ duration: 250 })}
        >
          <span className="text-[17px] leading-none font-bold">−</span>
        </button>
        <button
          type="button"
          className="icon-button"
          title="ดูแผนที่ประเทศไทยทั้งหมด"
          aria-label="ดูแผนที่ประเทศไทยทั้งหมด"
          onClick={onResetCountry}
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5" />
          </svg>
        </button>
        <button
          type="button"
          className="icon-button"
          title={gpsBusy ? "กำลังค้นหา GPS..." : "ซูมดูซอยและตำแหน่ง GPS ของฉัน"}
          aria-label="ซูมดูซอยและตำแหน่ง GPS ของฉัน"
          disabled={gpsBusy}
          onClick={onRequestGpsStreet}
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
            <circle cx="12" cy="12" r="7" />
            <circle cx="12" cy="12" r="2" />
            <path d="M12 2v3m0 14v3M2 12h3m14 0h3" />
          </svg>
        </button>
        <button
          type="button"
          className="col-span-2 flex h-8 items-center justify-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 text-[10.5px] font-extrabold shadow-sm"
          title={pinMode ? "ยกเลิกการปักหมุด" : "แตะแผนที่เพื่อปักหมุด"}
          aria-label={pinMode ? "ยกเลิกการปักหมุด" : "แตะแผนที่เพื่อปักหมุด"}
          aria-pressed={pinMode}
          onClick={() => setPinMode((v) => !v)}
          style={
            pinMode
              ? { background: "var(--yellow)", color: "#24231e", borderColor: "#b45309" }
              : undefined
          }
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
            <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
            <circle cx="12" cy="10" r="2.5" />
          </svg>
          <span>{pinMode ? "แตะถนน" : "ปักหมุด"}</span>
        </button>
      </div>

      {/* Bottom left legend — adapts between Risk mode and Street/Soi mode */}
      <div className="pointer-events-none absolute bottom-2 left-2.5 z-10 flex max-w-[calc(100%-5rem)] flex-col gap-0.5 rounded-xl border border-[var(--line)] bg-[var(--surface)]/95 px-2.5 py-1.5 text-[10px] font-bold shadow-sm backdrop-blur-sm">
        {isStreetView ? (
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1">
              <i className="inline-block h-1.5 w-3 rounded-sm border border-[#b08212] bg-[#facc15]" />
              ถนนหลัก
            </span>
            <span className="flex items-center gap-1">
              <i className="inline-block h-1.5 w-3 rounded-sm border border-[#cfc5a8] bg-white" />
              ถนน/ซอย
            </span>
            <span className="flex items-center gap-1">
              <i className="inline-block h-1.5 w-3 rounded-sm bg-[#cde1ea]" />
              คลอง/น้ำ
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <span>เสี่ยงต่ำ</span>
            <i
              className="inline-block h-[7px] w-14 rounded-full border border-[#8b182233]"
              style={{
                background:
                  "linear-gradient(90deg, #fffcf7 0%, #f7ba9e 35%, #e47764 68%, #b8353c 100%)",
              }}
            />
            <span>เสี่ยงสูง</span>
          </div>
        )}
        <span className="text-[8.5px] font-medium text-[var(--muted)]">
          ขอบเขตจังหวัด: OpenGISData-Thailand · ถนน: © OpenStreetMap / OpenFreeMap
        </span>
      </div>
    </div>
  );
}
