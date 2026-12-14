import { useEffect, useMemo, useRef, useState } from "react";
import * as d3 from "d3";
import {
  Compass,
  Expand,
  Maximize2,
  Minimize2,
  Network,
  Tag,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { AlgorithmName, AlgorithmStep, EdgeInfo, StopInfo } from "../types";
import {
  ALGO_COLORS,
  canonicalEdgeKey,
  deriveStepSets,
  resolveEdgeVisual,
  resolveNodeVisual,
} from "../utils/graphState";

interface GraphVisualizerProps {
  stops: StopInfo[];
  edges: EdgeInfo[];
  startId: string;
  endId: string;
  algorithm: AlgorithmName;
  currentStep: AlgorithmStep | null;
  onSelectStart?: (stopId: string) => void;
  onSelectEnd?: (stopId: string) => void;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  heightClass?: string;
}

interface PositionedNode extends StopInfo {
  x: number;
  y: number;
}

type LayoutMode = "geo" | "force";

const SVG_WIDTH = 920;
const SVG_HEIGHT = 600;
const PAD_X = 68;
const PAD_Y = 52;

/**
 * Computes spacious Bangalore positions that preserve real cardinal geography
 * while radially expanding dense inner-city hubs so labels do not overlap.
 */
function computeGeoAlignedPositions(
  stops: StopInfo[],
  edges: EdgeInfo[]
): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>();
  if (stops.length === 0) return positions;

  const mainStops = stops.filter((s) => s.data_category === "verified_bmtc_corridor");
  const simStops = stops.filter((s) => s.data_category === "simulated_sample");

  // Anchor radial expansion around central Bangalore (Majestic / Shivajinagar / Corp area)
  const centerLat = 12.968;
  const centerLon = 77.602;

  // Compute radially compressed coordinates (r^0.58) so inner CBD stops get ~2.5x breathing room
  // while peripheral terminals (KIA Airport, Bannerghatta, Whitefield, Kengeri) stay nicely framed.
  const projected = mainStops.map((s) => {
    const dLon = s.lon - centerLon;
    const dLat = s.lat - centerLat;
    const r = Math.hypot(dLon, dLat);
    const scale = r > 1e-6 ? Math.pow(r, 0.56) / r : 0;
    return {
      stop: s,
      px: dLon * scale,
      py: -dLat * scale, // north up
    };
  });

  const minPx = Math.min(...projected.map((p) => p.px));
  const maxPx = Math.max(...projected.map((p) => p.px));
  const minPy = Math.min(...projected.map((p) => p.py));
  const maxPy = Math.max(...projected.map((p) => p.py));

  const spanX = Math.max(0.01, maxPx - minPx);
  const spanY = Math.max(0.01, maxPy - minPy);

  const usableW = SVG_WIDTH - 2 * PAD_X;
  const usableH = SVG_HEIGHT - 2 * PAD_Y;

  const simNodes: PositionedNode[] = projected.map(({ stop, px, py }) => ({
    ...stop,
    x: PAD_X + ((px - minPx) / spanX) * usableW,
    y: PAD_Y + ((py - minPy) / spanY) * usableH,
  }));

  const nodeById = new Map(simNodes.map((n) => [n.id, n]));
  const simLinks = edges
    .filter((e) => nodeById.has(e.source) && nodeById.has(e.target))
    .map((e) => ({ source: e.source, target: e.target }));

  const targets = new Map(simNodes.map((n) => [n.id, { x: n.x, y: n.y }]));

  // Collision-free refinement keeping geographic anchors strong
  const sim = d3
    .forceSimulation<PositionedNode>(simNodes)
    .force(
      "x",
      d3.forceX<PositionedNode>((d) => targets.get(d.id)?.x ?? d.x).strength(0.65)
    )
    .force(
      "y",
      d3.forceY<PositionedNode>((d) => targets.get(d.id)?.y ?? d.y).strength(0.65)
    )
    .force("collide", d3.forceCollide<PositionedNode>(37).iterations(5))
    .force(
      "link",
      d3
        .forceLink<PositionedNode, { source: string; target: string }>(simLinks)
        .id((d) => d.id)
        .distance(68)
        .strength(0.06)
    )
    .stop();

  for (let i = 0; i < 160; i++) sim.tick();

  for (const n of simNodes) {
    positions.set(n.id, {
      x: Math.max(PAD_X, Math.min(SVG_WIDTH - PAD_X, n.x)),
      y: Math.max(PAD_Y, Math.min(SVG_HEIGHT - PAD_Y, n.y)),
    });
  }

  // Place simulated isolated nodes neatly inside a dedicated bottom-left inset zone
  simStops.forEach((s, idx) => {
    positions.set(s.id, {
      x: 74 + idx * 104,
      y: SVG_HEIGHT - 44,
    });
  });

  return positions;
}

function computeForcePositions(
  stops: StopInfo[],
  edges: EdgeInfo[]
): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>();
  if (stops.length === 0) return positions;

  const mainStops = stops.filter((s) => s.data_category === "verified_bmtc_corridor");
  const simStops = stops.filter((s) => s.data_category === "simulated_sample");
  const geoInit = computeGeoAlignedPositions(stops, edges);

  const simNodes: PositionedNode[] = mainStops.map((s) => {
    const p = geoInit.get(s.id) ?? { x: SVG_WIDTH / 2, y: SVG_HEIGHT / 2 };
    return { ...s, x: p.x, y: p.y };
  });
  const nodeById = new Set(simNodes.map((n) => n.id));
  const simLinks = edges
    .filter((e) => nodeById.has(e.source) && nodeById.has(e.target))
    .map((e) => ({ source: e.source, target: e.target }));

  const sim = d3
    .forceSimulation<PositionedNode>(simNodes)
    .force("charge", d3.forceManyBody().strength(-390))
    .force(
      "link",
      d3
        .forceLink<PositionedNode, { source: string; target: string }>(simLinks)
        .id((d) => d.id)
        .distance(95)
        .strength(0.65)
    )
    .force("center", d3.forceCenter(SVG_WIDTH / 2, SVG_HEIGHT / 2))
    .force("collide", d3.forceCollide<PositionedNode>(38).iterations(4))
    .stop();

  for (let i = 0; i < 240; i++) sim.tick();

  // Normalize fitted force coordinates neatly into SVG bounds
  const xs = simNodes.map((n) => n.x);
  const ys = simNodes.map((n) => n.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);

  for (const n of simNodes) {
    positions.set(n.id, {
      x: PAD_X + ((n.x - minX) / spanX) * (SVG_WIDTH - 2 * PAD_X),
      y: PAD_Y + ((n.y - minY) / spanY) * (SVG_HEIGHT - 2 * PAD_Y - 30),
    });
  }

  simStops.forEach((s, idx) => {
    positions.set(s.id, {
      x: 74 + idx * 104,
      y: SVG_HEIGHT - 44,
    });
  });

  return positions;
}

export function GraphVisualizer({
  stops,
  edges,
  startId,
  endId,
  algorithm,
  currentStep,
  onSelectStart,
  onSelectEnd,
  isExpanded = false,
  onToggleExpand,
  heightClass = "h-[520px]",
}: GraphVisualizerProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const zoomGroupRef = useRef<SVGGElement | null>(null);
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);

  const [layoutMode, setLayoutMode] = useState<LayoutMode>("geo");
  const [showAllWeights, setShowAllWeights] = useState<boolean>(false);
  const [hoveredStop, setHoveredStop] = useState<StopInfo | null>(null);
  const [hoveredEdge, setHoveredEdge] = useState<EdgeInfo | null>(null);
  const [selectedStopMenu, setSelectedStopMenu] = useState<StopInfo | null>(null);

  const positions = useMemo(() => {
    return layoutMode === "geo"
      ? computeGeoAlignedPositions(stops, edges)
      : computeForcePositions(stops, edges);
  }, [stops, edges, layoutMode]);

  const stepSets = useMemo(() => deriveStepSets(currentStep), [currentStep]);

  // Attach D3 pan & button/Ctrl+scroll zoom (never hijack normal page wheel scrolling)
  useEffect(() => {
    if (!svgRef.current || !zoomGroupRef.current) return;
    const svg = d3.select(svgRef.current);
    const g = d3.select(zoomGroupRef.current);

    const zoomBehavior = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.65, 3.6])
      .filter((event) => {
        // Allow drag pan and button controls; require Ctrl/Meta for wheel zoom so page scroll stays smooth
        if (event.type === "wheel") {
          return event.ctrlKey || event.metaKey;
        }
        return !event.button;
      })
      .on("zoom", (event) => {
        g.attr("transform", event.transform.toString());
      });

    svg.call(zoomBehavior);
    svg.call(zoomBehavior.transform, d3.zoomIdentity);
    zoomBehaviorRef.current = zoomBehavior;

    return () => {
      svg.on(".zoom", null);
    };
  }, [layoutMode]);

  const handleZoom = (factor: number) => {
    if (!svgRef.current || !zoomBehaviorRef.current) return;
    d3.select(svgRef.current)
      .transition()
      .duration(220)
      .call(zoomBehaviorRef.current.scaleBy, factor);
  };

  const handleResetView = () => {
    if (!svgRef.current || !zoomBehaviorRef.current) return;
    d3.select(svgRef.current)
      .transition()
      .duration(260)
      .call(zoomBehaviorRef.current.transform, d3.zoomIdentity);
  };

  const relax = currentStep?.relaxation_event ?? null;
  const activeKey =
    currentStep?.active_edge
      ? canonicalEdgeKey(currentStep.active_edge[0], currentStep.active_edge[1])
      : null;

  return (
    <div className="relative flex flex-col rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-teal-600/10 text-teal-700">
            <Network className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Interactive Graph Execution Canvas
            </h3>
            <p className="text-xs text-slate-500">
              {stops.length} stops · {edges.length} edges (km) · Drag to pan, Ctrl+scroll or +/− to zoom
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setLayoutMode("geo")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                layoutMode === "geo"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
              title="Radial-expanded Bangalore geographical schematic"
            >
              <Compass className="h-3.5 w-3.5" />
              Geo Schematic
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode("force")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                layoutMode === "force"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
              title="D3 Force-Directed topology layout"
            >
              <Network className="h-3.5 w-3.5" />
              Force
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowAllWeights((w) => !w)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
              showAllWeights
                ? "border-teal-300 bg-teal-50 text-teal-800"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
            title="Show distance labels on all 66 edges (otherwise shown on active/optimal/hovered edges)"
          >
            <Tag className="h-3.5 w-3.5" />
            {showAllWeights ? "All Weights" : "Route Weights"}
          </button>

          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => handleZoom(1.25)}
              className="p-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              title="Zoom In"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleZoom(0.8)}
              className="border-x border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              title="Zoom Out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleResetView}
              className="p-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              title="Reset Fit"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>

          {onToggleExpand && (
            <button
              type="button"
              onClick={onToggleExpand}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              title={isExpanded ? "Return to split view" : "Expand graph full width"}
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

      {/* Compact Single-Row Legend */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-slate-100 bg-white px-4 py-1.5 text-[11px]">
        <div className="flex flex-wrap items-center gap-3">
          {Object.entries(ALGO_COLORS).map(([key, item]) => (
            <span key={key} className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full border"
                style={{ backgroundColor: item.fill, borderColor: item.stroke }}
              />
              {item.label}
            </span>
          ))}
        </div>
        <div className="flex items-center gap-3 text-slate-500">
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-0.5 w-3.5 bg-slate-400" /> Verified BMTC
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-0.5 w-3.5 border-t-2 border-dashed border-amber-500" />{" "}
            Simulated
          </span>
        </div>
      </div>

      {/* SVG Interactive Canvas */}
      <div
        className={`relative ${heightClass} w-full bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] [background-size:22px_22px] bg-slate-50/35`}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
          preserveAspectRatio="xMidYMid meet"
          className="h-full w-full cursor-grab active:cursor-grabbing select-none"
          onClick={() => setSelectedStopMenu(null)}
        >
          <g ref={zoomGroupRef}>
            {/* Dedicated Simulated Isolated Inset Box */}
            <g>
              <rect
                x={22}
                y={SVG_HEIGHT - 86}
                width={208}
                height={70}
                rx={10}
                fill="#fffbeb"
                fillOpacity={0.88}
                stroke="#fcd34d"
                strokeDasharray="4 3"
                strokeWidth={1.2}
              />
              <text
                x={32}
                y={SVG_HEIGHT - 69}
                fontSize={9}
                fontWeight={700}
                fill="#92400e"
              >
                SIMULATED ISOLATED COMPONENT
              </text>
            </g>

            {/* Edges layer */}
            <g>
              {edges.map((edge) => {
                const p1 = positions.get(edge.source);
                const p2 = positions.get(edge.target);
                if (!p1 || !p2) return null;

                const visual = resolveEdgeVisual(edge.source, edge.target, stepSets);
                const isSimulated = edge.data_category === "simulated_sample";
                const isHovered = hoveredEdge?.id === edge.id;

                let stroke = isSimulated ? "#f59e0b" : "#cbd5e1";
                let strokeWidth = 1.6;
                let opacity = 0.72;

                if (visual === "explored") {
                  stroke = "#0284c7";
                  strokeWidth = 2.6;
                  opacity = 0.88;
                } else if (visual === "active") {
                  stroke = "#eab308";
                  strokeWidth = 4.5;
                  opacity = 1;
                } else if (visual === "optimal") {
                  stroke = "#10b981";
                  strokeWidth = 5.2;
                  opacity = 1;
                }

                if (isHovered) {
                  strokeWidth += 1.6;
                  opacity = 1;
                }

                const mx = (p1.x + p2.x) / 2;
                const my = (p1.y + p2.y) / 2;
                const isActiveEdge = activeKey === canonicalEdgeKey(edge.source, edge.target);
                const showWeightPill =
                  showAllWeights || visual === "active" || visual === "optimal" || isHovered;

                return (
                  <g
                    key={edge.id}
                    onMouseEnter={() => setHoveredEdge(edge)}
                    onMouseLeave={() => setHoveredEdge(null)}
                    className="cursor-pointer"
                  >
                    <line
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke="transparent"
                      strokeWidth={12}
                    />
                    <line
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                      strokeOpacity={opacity}
                      strokeLinecap="round"
                      strokeDasharray={
                        visual === "optimal"
                          ? "9 5"
                          : isSimulated
                          ? "5 4"
                          : undefined
                      }
                      className={visual === "optimal" ? "optimal-edge-flow" : undefined}
                    />
                    {showWeightPill && (
                      <g transform={`translate(${mx}, ${my})`}>
                        <rect
                          x={-18}
                          y={-8.5}
                          width={36}
                          height={17}
                          rx={4.5}
                          fill={
                            visual === "optimal"
                              ? "#ecfdf5"
                              : visual === "active"
                              ? "#fef9c3"
                              : "#ffffff"
                          }
                          fillOpacity={0.95}
                          stroke={
                            visual === "optimal"
                              ? "#10b981"
                              : visual === "active"
                              ? "#ca8a04"
                              : "#cbd5e1"
                          }
                          strokeWidth={1}
                        />
                        <text
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize={9}
                          fontFamily="JetBrains Mono, monospace"
                          fontWeight={600}
                          fill={
                            visual === "optimal"
                              ? "#065f46"
                              : visual === "active"
                              ? "#854d0e"
                              : "#334155"
                          }
                        >
                          {edge.distance_km.toFixed(1)}
                        </text>
                      </g>
                    )}

                    {/* Relaxation badge during Dijkstra */}
                    {isActiveEdge && relax && (
                      <g transform={`translate(${mx}, ${my - 20})`}>
                        <rect
                          x={-52}
                          y={-9.5}
                          width={104}
                          height={19}
                          rx={5}
                          fill={relax.relaxed ? "#15803d" : "#475569"}
                        />
                        <text
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize={9}
                          fontFamily="JetBrains Mono, monospace"
                          fontWeight={600}
                          fill="#ffffff"
                        >
                          {relax.relaxed
                            ? `${
                                relax.previous_distance_km === null
                                  ? "∞"
                                  : relax.previous_distance_km.toFixed(1)
                              } -> ${relax.candidate_distance_km.toFixed(1)} km`
                            : `keep ${relax.previous_distance_km?.toFixed(1)} km`}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </g>

            {/* Vertices layer */}
            <g>
              {stops.map((stop) => {
                const pos = positions.get(stop.id);
                if (!pos) return null;

                const visual = resolveNodeVisual(stop.id, endId, currentStep, stepSets);
                const isStart = stop.id === startId;
                const isEnd = stop.id === endId;
                const isExploring = currentStep?.current_node === stop.id;
                const isHovered = hoveredStop?.id === stop.id;
                const isSimulated = stop.data_category === "simulated_sample";
                const isOptimal = visual.state === "optimal";
                const radius = isStart || isEnd || isExploring ? 11 : isOptimal ? 9.5 : 8;

                const tentDist = currentStep?.tentative_distances?.[stop.id];
                const hopCount = currentStep?.hop_counts?.[stop.id];
                const isKeyMetricNode =
                  isStart || isEnd || isExploring || isOptimal || isHovered;
                const showMetricBadge =
                  currentStep !== null &&
                  isKeyMetricNode &&
                  (algorithm === "dijkstra"
                    ? tentDist !== undefined && tentDist !== null
                    : hopCount !== undefined);

                return (
                  <g
                    key={stop.id}
                    transform={`translate(${pos.x}, ${pos.y})`}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredStop(stop)}
                    onMouseLeave={() => setHoveredStop(null)}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedStopMenu(stop);
                    }}
                  >
                    {isExploring && (
                      <circle
                        r={radius + 8}
                        fill="#facc15"
                        fillOpacity={0.38}
                        className="graph-pulse-ring"
                      />
                    )}

                    {(visual.outerRing || isStart) && (
                      <circle
                        r={radius + 4}
                        fill="none"
                        stroke={visual.outerRing ?? "#0f172a"}
                        strokeWidth={2.3}
                        strokeDasharray={visual.outerRing === "#0d9488" ? "3 2" : undefined}
                      />
                    )}

                    <circle
                      r={radius}
                      fill={visual.fill}
                      stroke="#ffffff"
                      strokeWidth={1.8}
                    />
                    <circle
                      r={radius}
                      fill="none"
                      stroke={visual.stroke}
                      strokeWidth={1.6}
                    />

                    {/* Start / Destination tag */}
                    {(isStart || isEnd) && (
                      <g transform={`translate(0, ${-radius - 12})`}>
                        <rect
                          x={-20}
                          y={-8.5}
                          width={40}
                          height={15}
                          rx={4}
                          fill={isStart && isEnd ? "#0f172a" : isStart ? "#0d9488" : "#dc2626"}
                        />
                        <text
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize={8.5}
                          fontWeight={700}
                          fill="#ffffff"
                        >
                          {isStart && isEnd ? "S = D" : isStart ? "START" : "DEST"}
                        </text>
                      </g>
                    )}

                    {/* Clean stop label with crisp white halo */}
                    <text
                      y={radius + 13}
                      textAnchor="middle"
                      fontSize={isStart || isEnd || isOptimal || isExploring ? 10.5 : 9.5}
                      fontWeight={isStart || isEnd || isOptimal || isExploring ? 700 : 600}
                      fill={isSimulated ? "#b45309" : "#0f172a"}
                      style={{
                        paintOrder: "stroke",
                        stroke: "#ffffff",
                        strokeWidth: 3.8,
                        strokeLinejoin: "round",
                      }}
                    >
                      {stop.short_name}
                    </text>

                    {/* Metric pill only on active/optimal/endpoint/hovered nodes to keep canvas clean */}
                    {showMetricBadge && (
                      <g transform={`translate(0, ${radius + 27})`}>
                        <rect
                          x={-25}
                          y={-7.5}
                          width={50}
                          height={15}
                          rx={4}
                          fill="#0f172a"
                          fillOpacity={0.9}
                        />
                        <text
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize={8.5}
                          fontFamily="JetBrains Mono, monospace"
                          fontWeight={600}
                          fill="#f8fafc"
                        >
                          {algorithm === "dijkstra" && tentDist !== null && tentDist !== undefined
                            ? `${tentDist.toFixed(1)} km`
                            : `${hopCount} hop`}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </g>
          </g>
        </svg>

        {/* Hover Tooltip for Stop */}
        {hoveredStop && (
          <div className="pointer-events-none absolute top-3 left-3 z-20 max-w-xs rounded-lg border border-slate-200 bg-white/95 p-3 shadow-md backdrop-blur-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900">{hoveredStop.name}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                  hoveredStop.data_category === "verified_bmtc_corridor"
                    ? "bg-teal-50 text-teal-700"
                    : "bg-amber-50 text-amber-800"
                }`}
              >
                {hoveredStop.data_category === "verified_bmtc_corridor"
                  ? "Verified BMTC"
                  : "Simulated"}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              {hoveredStop.zone} Zone · {hoveredStop.hub_type} · Degree {hoveredStop.degree}
            </p>
            <p className="mt-1 font-mono text-[10px] text-slate-500">
              {hoveredStop.lat.toFixed(4)}° N, {hoveredStop.lon.toFixed(4)}° E
            </p>
            {currentStep && (
              <p className="mt-1.5 border-t border-slate-100 pt-1 text-[11px] font-medium text-slate-700">
                {algorithm === "dijkstra"
                  ? `Tentative distance: ${
                      currentStep.tentative_distances[hoveredStop.id] != null
                        ? `${currentStep.tentative_distances[hoveredStop.id]!.toFixed(2)} km`
                        : "∞ (unreached)"
                    }`
                  : `Hop depth: ${
                      currentStep.hop_counts[hoveredStop.id] !== undefined
                        ? `${currentStep.hop_counts[hoveredStop.id]} edge(s)`
                        : "Unreached"
                    }`}
              </p>
            )}
          </div>
        )}

        {/* Hover Tooltip for Edge */}
        {hoveredEdge && !hoveredStop && (
          <div className="pointer-events-none absolute top-3 left-3 z-20 max-w-xs rounded-lg border border-slate-200 bg-white/95 p-3 shadow-md backdrop-blur-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900">
                {hoveredEdge.source} ↔ {hoveredEdge.target}
              </span>
              <span className="font-mono text-xs font-semibold text-teal-700">
                {hoveredEdge.distance_km.toFixed(2)} km
              </span>
            </div>
            <p className="mt-1 text-[11px] font-medium text-slate-700">{hoveredEdge.corridor}</p>
            <div className="mt-1 flex flex-wrap gap-1">
              {hoveredEdge.bmtc_routes.map((r) => (
                <span
                  key={r}
                  className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700"
                >
                  {r}
                </span>
              ))}
            </div>
            <p className="mt-1.5 text-[10px] text-slate-500">{hoveredEdge.provenance_note}</p>
          </div>
        )}

        {/* Click Action Popover */}
        {selectedStopMenu && (
          <div
            className="absolute top-3 right-3 z-20 w-56 rounded-lg border border-slate-200 bg-white p-3 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-xs font-bold text-slate-900">{selectedStopMenu.name}</p>
            <p className="mt-0.5 text-[11px] text-slate-500">{selectedStopMenu.zone} Zone</p>
            <div className="mt-2.5 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onSelectStart?.(selectedStopMenu.id);
                  setSelectedStopMenu(null);
                }}
                className="flex-1 rounded-md bg-teal-600 px-2 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-700"
              >
                Set Start
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectEnd?.(selectedStopMenu.id);
                  setSelectedStopMenu(null);
                }}
                className="flex-1 rounded-md bg-rose-600 px-2 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-700"
              >
                Set End
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
