import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import {
  Compass,
  Expand,
  LocateFixed,
  MapPin,
  Minimize2,
  MousePointerClick,
  Navigation,
} from "lucide-react";
import type { AlgorithmStep, EdgeInfo, StopInfo } from "../types";
import {
  ALGO_COLORS,
  deriveStepSets,
  resolveEdgeVisual,
  resolveNodeVisual,
} from "../utils/graphState";

interface BangaloreMapProps {
  stops: StopInfo[];
  edges: EdgeInfo[];
  startId: string;
  endId: string;
  currentStep: AlgorithmStep | null;
  onSelectStart?: (stopId: string) => void;
  onSelectEnd?: (stopId: string) => void;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  layoutKey?: string;
  heightClass?: string;
}

const BENGALURU_CENTER: [number, number] = [12.968, 77.605];
const OSM_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const FALLBACK_TILE_URL = "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png";

export function BangaloreMap({
  stops,
  edges,
  startId,
  endId,
  currentStep,
  onSelectStart,
  onSelectEnd,
  isExpanded = false,
  onToggleExpand,
  layoutKey = "default",
  heightClass = "h-[520px]",
}: BangaloreMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const edgesLayerRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const edgePolylinesRef = useRef<Map<string, L.Polyline>>(new Map());
  const stopMarkersRef = useRef<Map<string, L.CircleMarker>>(new Map());
  const hasAutoFittedRef = useRef(false);
  const tileErrorCountRef = useRef(0);
  const usingFallbackRef = useRef(false);

  const onSelectStartRef = useRef(onSelectStart);
  const onSelectEndRef = useRef(onSelectEnd);
  onSelectStartRef.current = onSelectStart;
  onSelectEndRef.current = onSelectEnd;

  const [tileError, setTileError] = useState(false);
  const [scrollZoomEnabled, setScrollZoomEnabled] = useState(false);

  const stopMap = useMemo(() => new Map(stops.map((s) => [s.id, s])), [stops]);
  const stepSets = useMemo(() => deriveStepSets(currentStep), [currentStep]);

  const verifiedBounds = useMemo(() => {
    const coords = stops
      .filter((s) => s.data_category === "verified_bmtc_corridor")
      .map((s) => [s.lat, s.lon] as [number, number]);
    return coords.length > 0 ? L.latLngBounds(coords) : null;
  }, [stops]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: BENGALURU_CENTER,
      zoom: 11.5,
      zoomSnap: 0.5,
      zoomDelta: 0.5,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    const tileLayer = L.tileLayer(OSM_TILE_URL, {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    });

    tileLayer.on("tileerror", () => {
      tileErrorCountRef.current += 1;
      if (!usingFallbackRef.current && tileErrorCountRef.current >= 3) {
        usingFallbackRef.current = true;
        tileErrorCountRef.current = 0;
        tileLayer.setUrl(FALLBACK_TILE_URL);
      } else if (usingFallbackRef.current && tileErrorCountRef.current >= 3) {
        setTileError(true);
      }
    });
    tileLayer.on("tileload", () => {
      setTileError(false);
    });
    tileLayer.addTo(map);

    const edgesLayer = L.layerGroup().addTo(map);
    const markersLayer = L.layerGroup().addTo(map);

    mapRef.current = map;
    tileLayerRef.current = tileLayer;
    edgesLayerRef.current = edgesLayer;
    markersLayerRef.current = markersLayer;

    // Observe container resize so Leaflet always tracks exact dimensions and redraws tiles cleanly
    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      edgesLayerRef.current = null;
      markersLayerRef.current = null;
      edgePolylinesRef.current.clear();
      stopMarkersRef.current.clear();
      hasAutoFittedRef.current = false;
      tileErrorCountRef.current = 0;
      usingFallbackRef.current = false;
    };
  }, []);

  // Re-invalidate and re-fit cleanly whenever Split / Wide Stack / Expand layout changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const timer = window.setTimeout(() => {
      map.invalidateSize({ animate: false });
      if (verifiedBounds) {
        map.fitBounds(verifiedBounds, { padding: [20, 20], maxZoom: 12 });
      }
    }, 90);

    return () => window.clearTimeout(timer);
  }, [layoutKey, heightClass, verifiedBounds]);

  // Toggle scroll wheel zoom cleanly when user clicks button
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (scrollZoomEnabled) {
      map.scrollWheelZoom.enable();
    } else {
      map.scrollWheelZoom.disable();
    }
  }, [scrollZoomEnabled]);

  // Build static geometry layers when stops/edges change
  useEffect(() => {
    const map = mapRef.current;
    const edgesLayer = edgesLayerRef.current;
    const markersLayer = markersLayerRef.current;
    if (!map || !edgesLayer || !markersLayer) return;

    edgesLayer.clearLayers();
    markersLayer.clearLayers();
    edgePolylinesRef.current.clear();
    stopMarkersRef.current.clear();

    for (const edge of edges) {
      const s = stopMap.get(edge.source);
      const t = stopMap.get(edge.target);
      if (!s || !t) continue;

      const isSim = edge.data_category === "simulated_sample";
      const polyline = L.polyline(
        [
          [s.lat, s.lon],
          [t.lat, t.lon],
        ],
        {
          color: isSim ? "#f59e0b" : "#94a3b8",
          weight: 2.2,
          opacity: 0.65,
          dashArray: isSim ? "6 5" : undefined,
        }
      );

      polyline.bindTooltip(
        `<div style="font-size:12px;">
          <strong>${s.short_name} ↔ ${t.short_name}</strong><br/>
          <span style="font-family:monospace;">${edge.distance_km.toFixed(2)} km</span> · ${edge.corridor}<br/>
          <span style="color:#475569;">BMTC: ${edge.bmtc_routes.join(", ") || "N/A"}</span>
        </div>`,
        { sticky: true }
      );

      polyline.addTo(edgesLayer);
      edgePolylinesRef.current.set(edge.id, polyline);
    }

    for (const stop of stops) {
      const marker = L.circleMarker([stop.lat, stop.lon], {
        radius: 6.5,
        fillColor: ALGO_COLORS.unvisited.fill,
        color: "#ffffff",
        weight: 2,
        fillOpacity: 0.96,
      });

      marker.bindTooltip(`${stop.short_name} (${stop.zone})`, {
        direction: "top",
        offset: [0, -8],
      });

      marker.on("click", () => {
        const popupEl = document.createElement("div");
        popupEl.className = "text-xs space-y-1.5 min-w-[180px]";

        const title = document.createElement("div");
        title.className = "font-bold text-slate-900";
        title.textContent = stop.name;

        const meta = document.createElement("div");
        meta.className = "text-slate-600";
        meta.textContent = `${stop.zone} Zone · ${stop.hub_type}`;

        const badge = document.createElement("div");
        badge.className =
          stop.data_category === "verified_bmtc_corridor"
            ? "inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold bg-teal-50 text-teal-700"
            : "inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold bg-amber-50 text-amber-800";
        badge.textContent =
          stop.data_category === "verified_bmtc_corridor"
            ? "Verified BMTC Stop"
            : "Simulated Isolated Node";

        const btnRow = document.createElement("div");
        btnRow.className = "flex gap-1.5 pt-1";

        if (onSelectStartRef.current) {
          const btnStart = document.createElement("button");
          btnStart.type = "button";
          btnStart.textContent = "Set Start";
          btnStart.className =
            "flex-1 rounded bg-teal-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-teal-700 cursor-pointer";
          btnStart.onclick = () => {
            onSelectStartRef.current?.(stop.id);
            marker.closePopup();
          };
          btnRow.appendChild(btnStart);
        }

        if (onSelectEndRef.current) {
          const btnEnd = document.createElement("button");
          btnEnd.type = "button";
          btnEnd.textContent = "Set End";
          btnEnd.className =
            "flex-1 rounded bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 cursor-pointer";
          btnEnd.onclick = () => {
            onSelectEndRef.current?.(stop.id);
            marker.closePopup();
          };
          btnRow.appendChild(btnEnd);
        }

        popupEl.appendChild(title);
        popupEl.appendChild(meta);
        popupEl.appendChild(badge);
        if (btnRow.childElementCount > 0) popupEl.appendChild(btnRow);

        marker.bindPopup(popupEl).openPopup();
      });

      marker.addTo(markersLayer);
      stopMarkersRef.current.set(stop.id, marker);
    }

    if (verifiedBounds && !hasAutoFittedRef.current) {
      hasAutoFittedRef.current = true;
      window.requestAnimationFrame(() => {
        window.setTimeout(() => {
          if (!mapRef.current) return;
          mapRef.current.invalidateSize({ animate: false });
          mapRef.current.fitBounds(verifiedBounds, { padding: [20, 20], maxZoom: 12 });
        }, 80);
      });
    }
  }, [stops, edges, stopMap, verifiedBounds]);

  // Synchronize colors and highlights on every animation step or route change
  useEffect(() => {
    for (const edge of edges) {
      const polyline = edgePolylinesRef.current.get(edge.id);
      if (!polyline) continue;

      const visual = resolveEdgeVisual(edge.source, edge.target, stepSets);
      const isSim = edge.data_category === "simulated_sample";

      if (visual === "optimal") {
        polyline.setStyle({
          color: ALGO_COLORS.optimal.fill,
          weight: 5.5,
          opacity: 1,
          dashArray: undefined,
        });
        polyline.bringToFront();
      } else if (visual === "active") {
        polyline.setStyle({
          color: ALGO_COLORS.exploring.fill,
          weight: 5,
          opacity: 1,
          dashArray: undefined,
        });
        polyline.bringToFront();
      } else if (visual === "explored") {
        polyline.setStyle({
          color: "#0284c7",
          weight: 3.2,
          opacity: 0.85,
          dashArray: isSim ? "6 5" : undefined,
        });
        polyline.bringToFront();
      } else {
        polyline.setStyle({
          color: isSim ? "#f59e0b" : "#94a3b8",
          weight: 2,
          opacity: 0.5,
          dashArray: isSim ? "6 5" : undefined,
        });
      }
    }

    for (const stop of stops) {
      const marker = stopMarkersRef.current.get(stop.id);
      if (!marker) continue;

      const visual = resolveNodeVisual(stop.id, endId, currentStep, stepSets);
      const isStart = stop.id === startId;
      const isEnd = stop.id === endId;

      marker.setStyle({
        radius:
          isStart || isEnd
            ? 9.5
            : visual.state === "optimal" || visual.state === "exploring"
            ? 8
            : 6,
        fillColor: visual.fill,
        color: visual.outerRing ?? (isStart ? "#0f172a" : "#ffffff"),
        weight: isStart || isEnd || visual.outerRing ? 3 : 1.8,
        fillOpacity: 0.96,
      });

      if (isStart || isEnd || visual.state === "optimal" || visual.state === "exploring") {
        marker.bringToFront();
      }
    }
  }, [stops, edges, startId, endId, currentStep, stepSets]);

  const handleFitBangalore = () => {
    if (!mapRef.current || !verifiedBounds) return;
    mapRef.current.invalidateSize({ animate: false });
    mapRef.current.fitBounds(verifiedBounds, { padding: [20, 20], maxZoom: 12 });
  };

  const handleFitRoute = () => {
    if (!mapRef.current) return;
    const activeIds =
      currentStep && currentStep.optimal_path.length > 0
        ? currentStep.optimal_path
        : [startId, endId].filter(Boolean);

    const coords = activeIds
      .map((id) => stopMap.get(id))
      .filter((s): s is StopInfo => Boolean(s))
      .map((s) => [s.lat, s.lon] as [number, number]);

    if (coords.length > 0) {
      mapRef.current.invalidateSize({ animate: false });
      mapRef.current.fitBounds(L.latLngBounds(coords), { padding: [45, 45], maxZoom: 14 });
    }
  };

  const handleFitAllWithSimulated = () => {
    if (!mapRef.current) return;
    const coords = stops.map((s) => [s.lat, s.lon] as [number, number]);
    if (coords.length > 0) {
      mapRef.current.invalidateSize({ animate: false });
      mapRef.current.fitBounds(L.latLngBounds(coords), { padding: [26, 26] });
    }
  };

  return (
    <div className="flex flex-col rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-sky-600/10 text-sky-700">
            <MapPin className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Bangalore Network Map (OpenStreetMap)
            </h3>
            <p className="text-xs text-slate-500">
              Synchronized live with algorithm traversal &amp; route optimization
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleFitRoute}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Navigation className="h-3.5 w-3.5 text-teal-600" />
            Fit Route
          </button>
          <button
            type="button"
            onClick={handleFitBangalore}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <LocateFixed className="h-3.5 w-3.5 text-sky-600" />
            Bangalore
          </button>
          <button
            type="button"
            onClick={handleFitAllWithSimulated}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            title="Zoom out to include Bidadi & Ramanagara simulated isolated stops"
          >
            <Compass className="h-3.5 w-3.5 text-amber-600" />
            All + Sim
          </button>
          <button
            type="button"
            onClick={() => setScrollZoomEnabled((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition ${
              scrollZoomEnabled
                ? "border-sky-300 bg-sky-50 text-sky-800"
                : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
            }`}
            title="Toggle mouse wheel zoom on map"
          >
            <MousePointerClick className="h-3.5 w-3.5" />
            Wheel
          </button>
          {onToggleExpand && (
            <button
              type="button"
              onClick={onToggleExpand}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              title={isExpanded ? "Return to split view" : "Expand map full width"}
            >
              {isExpanded ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Expand className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Endpoint Summary Strip matching Graph legend height */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-white px-4 py-1.5 text-[11px] text-slate-600">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-teal-600 ring-2 ring-slate-900" />
            Start:{" "}
            <strong className="text-slate-900">
              {stopMap.get(startId)?.short_name ?? startId}
            </strong>
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-rose-500 ring-1 ring-rose-700" />
            Destination:{" "}
            <strong className="text-slate-900">
              {stopMap.get(endId)?.short_name ?? endId}
            </strong>
          </span>
        </div>
        <span className="text-[11px] text-slate-400">
          Click any stop marker to set Start / End
        </span>
      </div>

      <div className="relative">
        <div ref={containerRef} className={`${heightClass} w-full z-0`} />
        {tileError && (
          <div className="pointer-events-none absolute bottom-3 left-3 z-[400] rounded-lg border border-slate-200 bg-white/95 px-2.5 py-1 text-[11px] text-slate-600 shadow-xs">
            Map basemap tiles unavailable offline — interactive vector stop/route overlay active.
          </div>
        )}
      </div>
    </div>
  );
}
