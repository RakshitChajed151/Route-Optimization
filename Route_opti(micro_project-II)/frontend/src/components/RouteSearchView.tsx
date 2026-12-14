import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Bus,
  CheckCircle2,
  Clock,
  Columns2,
  GitFork,
  MapPin,
  Route,
  Rows2,
  Search,
  Sparkles,
} from "lucide-react";
import type { AlgorithmName, EdgeInfo, RouteSearchResponse, StopInfo } from "../types";
import { AlgorithmInspector, PlaybackControls } from "./AlgorithmInspector";
import { BangaloreMap } from "./BangaloreMap";
import { GraphVisualizer } from "./GraphVisualizer";

interface RouteSearchViewProps {
  stops: StopInfo[];
  edges: EdgeInfo[];
  startId: string;
  endId: string;
  algorithm: AlgorithmName;
  searchResult: RouteSearchResponse | null;
  stepIndex: number;
  isPlaying: boolean;
  speedMs: number;
  loading: boolean;
  error: string | null;
  onChangeStart: (id: string) => void;
  onChangeEnd: (id: string) => void;
  onChangeAlgorithm: (algo: AlgorithmName) => void;
  onSwapStops: () => void;
  onFindPath: (overrideStart?: string, overrideEnd?: string, overrideAlgo?: AlgorithmName) => void;
  onPlay: () => void;
  onPause: () => void;
  onReset: () => void;
  onStepForward: () => void;
  onStepBackward: () => void;
  onSeekStep: (idx: number) => void;
  onSpeedChange: (ms: number) => void;
  onOpenCompare: () => void;
}

type WorkspaceLayout = "split" | "stacked";
type ExpandedPanel = "none" | "graph" | "map";

const PRESET_SCENARIOS: Array<{
  label: string;
  startId: string;
  endId: string;
  algorithm: AlgorithmName;
}> = [
  { label: "Majestic -> Bellandur (Dijkstra)", startId: "KBS", endId: "BELL", algorithm: "dijkstra" },
  { label: "Majestic -> Bellandur (BFS)", startId: "KBS", endId: "BELL", algorithm: "bfs" },
  { label: "Vijayanagar -> Banashankari (BFS)", startId: "VIJ", endId: "BSK", algorithm: "bfs" },
  { label: "KR Market -> BLR Airport", startId: "KRM", endId: "KIA", algorithm: "dijkstra" },
  { label: "Unreachable Test (Bidadi Sim)", startId: "KBS", endId: "BID_SIM", algorithm: "bfs" },
];

export function RouteSearchView({
  stops,
  edges,
  startId,
  endId,
  algorithm,
  searchResult,
  stepIndex,
  isPlaying,
  speedMs,
  loading,
  error,
  onChangeStart,
  onChangeEnd,
  onChangeAlgorithm,
  onSwapStops,
  onFindPath,
  onPlay,
  onPause,
  onReset,
  onStepForward,
  onStepBackward,
  onSeekStep,
  onSpeedChange,
  onOpenCompare,
}: RouteSearchViewProps) {
  const stopsMap = useMemo(() => new Map(stops.map((s) => [s.id, s])), [stops]);
  const steps = searchResult?.steps ?? [];
  const currentStep = steps[stepIndex] ?? null;
  const activeAlgorithm = searchResult?.algorithm ?? algorithm;

  const [workspaceLayout, setWorkspaceLayout] = useState<WorkspaceLayout>("split");
  const [expandedPanel, setExpandedPanel] = useState<ExpandedPanel>("none");

  const showGraph = expandedPanel !== "map";
  const showMap = expandedPanel !== "graph";
  const isStackedOrExpanded = workspaceLayout === "stacked" || expandedPanel !== "none";

  const layoutToggle = (
    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
      <button
        type="button"
        onClick={() => {
          setExpandedPanel("none");
          setWorkspaceLayout("split");
        }}
        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium transition ${
          workspaceLayout === "split" && expandedPanel === "none"
            ? "bg-slate-900 text-white"
            : "text-slate-600 hover:text-slate-900"
        }`}
        title="Show Graph and Map side-by-side"
      >
        <Columns2 className="h-3 w-3" /> Split
      </button>
      <button
        type="button"
        onClick={() => {
          setExpandedPanel("none");
          setWorkspaceLayout("stacked");
        }}
        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium transition ${
          workspaceLayout === "stacked" && expandedPanel === "none"
            ? "bg-slate-900 text-white"
            : "text-slate-600 hover:text-slate-900"
        }`}
        title="Stack Graph and Map full-width"
      >
        <Rows2 className="h-3 w-3" /> Wide Stack
      </button>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Search Controls Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
          <div>
            <h2 className="text-base font-bold text-slate-900">Route Search &amp; Path Optimizer</h2>
            <p className="text-xs text-slate-500">
              Choose origin, destination, and algorithm — watch the real Python graph traversal
              step-by-step on both graph and map.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenCompare}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-800 transition hover:bg-sky-100"
          >
            <GitFork className="h-3.5 w-3.5" />
            Compare BFS vs Dijkstra
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
          <div className="md:col-span-4">
            <label
              htmlFor="start-stop-select"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Starting Bus Stop
            </label>
            <select
              id="start-stop-select"
              value={startId}
              onChange={(e) => onChangeStart(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            >
              {stops.map((stop) => (
                <option key={stop.id} value={stop.id}>
                  {stop.name} ({stop.zone})
                  {stop.data_category === "simulated_sample" ? " [SIMULATED]" : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-center md:col-span-1">
            <button
              type="button"
              onClick={onSwapStops}
              title="Swap Origin & Destination"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="end-stop-select"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Destination Bus Stop
            </label>
            <select
              id="end-stop-select"
              value={endId}
              onChange={(e) => onChangeEnd(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            >
              {stops.map((stop) => (
                <option key={stop.id} value={stop.id}>
                  {stop.name} ({stop.zone})
                  {stop.data_category === "simulated_sample" ? " [SIMULATED]" : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <button
              type="button"
              onClick={() => onFindPath()}
              disabled={loading || !startId || !endId}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Search className="h-4 w-4" />
              {loading ? "Optimizing..." : "Find Optimal Path"}
            </button>
          </div>
        </div>

        {/* Algorithm Toggle + Presets */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">Algorithm:</span>
            <button
              type="button"
              onClick={() => onChangeAlgorithm("bfs")}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                algorithm === "bfs"
                  ? "border-sky-600 bg-sky-600 text-white shadow-xs"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              BFS (Min Edges / Hops)
            </button>
            <button
              type="button"
              onClick={() => onChangeAlgorithm("dijkstra")}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                algorithm === "dijkstra"
                  ? "border-teal-600 bg-teal-600 text-white shadow-xs"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              Dijkstra (Min Distance km)
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 mr-1">
              <Sparkles className="h-3 w-3 text-teal-600" /> Quick Scenarios:
            </span>
            {PRESET_SCENARIOS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => onFindPath(preset.startId, preset.endId, preset.algorithm)}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-900"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* API Error or Unreachable Alert */}
      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <div>
            <p className="font-semibold">Route Request Error</p>
            <p className="text-xs text-rose-700 mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {searchResult && !searchResult.reachable && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-bold">Destination Unreachable</p>
            <p className="mt-0.5 text-xs text-amber-900">
              {searchResult.error_message} {searchResult.algorithm_label} explored{" "}
              <span className="font-mono font-semibold">{searchResult.nodes_explored}</span>{" "}
              reachable stop(s) and{" "}
              <span className="font-mono font-semibold">{searchResult.edges_explored}</span>{" "}
              connection(s) in{" "}
              <span className="font-mono font-semibold">
                {searchResult.execution_time_ms.toFixed(3)} ms
              </span>{" "}
              before exhausting the frontier.
            </p>
          </div>
        </div>
      )}

      {/* Result KPI Banner */}
      {searchResult && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Algorithm
            </p>
            <p className="mt-1 text-sm font-bold text-slate-900">
              {searchResult.algorithm === "bfs" ? "BFS (Min Edges)" : "Dijkstra (Min km)"}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {searchResult.reachable ? "Optimal route found" : "Unreachable component"}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Total Distance
            </p>
            <p className="mt-1 font-mono text-xl font-bold text-teal-700">
              {searchResult.reachable ? `${searchResult.total_distance_km.toFixed(2)} km` : "—"}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Haversine route sum</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Stops / Connections
            </p>
            <p className="mt-1 font-mono text-xl font-bold text-sky-700">
              {searchResult.reachable ? `${searchResult.num_stops} stops` : "0 stops"}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {searchResult.reachable ? `${searchResult.num_edges} graph edge(s)` : "No valid path"}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Graph Explored
            </p>
            <p className="mt-1 font-mono text-xl font-bold text-slate-900">
              {searchResult.nodes_explored}{" "}
              <span className="text-xs font-medium text-slate-500">nodes</span>
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {searchResult.edges_explored} edge(s) inspected
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Execution Time
            </p>
            <p className="mt-1 flex items-center gap-1.5 font-mono text-xl font-bold text-slate-900">
              <Clock className="h-4 w-4 text-teal-600" />
              {searchResult.execution_time_ms.toFixed(3)} ms
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {searchResult.steps.length} recorded steps
            </p>
          </div>
        </div>
      )}

      {/* Docked Playback Controls directly above Graph + Map */}
      <PlaybackControls
        steps={steps}
        stepIndex={stepIndex}
        isPlaying={isPlaying}
        speedMs={speedMs}
        onPlay={onPlay}
        onPause={onPause}
        onReset={onReset}
        onStepForward={onStepForward}
        onStepBackward={onStepBackward}
        onSeekStep={onSeekStep}
        onSpeedChange={onSpeedChange}
        extraRight={layoutToggle}
      />

      {/* Synchronized Dual View: 7/5 spacious split or full-width stacked/expanded */}
      <div
        className={
          isStackedOrExpanded
            ? "grid grid-cols-1 gap-4"
            : "grid grid-cols-1 gap-4 xl:grid-cols-12"
        }
      >
        {showGraph && (
          <div className={isStackedOrExpanded ? "col-span-1" : "xl:col-span-7"}>
            <GraphVisualizer
              stops={stops}
              edges={edges}
              startId={startId}
              endId={endId}
              algorithm={activeAlgorithm}
              currentStep={currentStep}
              onSelectStart={onChangeStart}
              onSelectEnd={onChangeEnd}
              isExpanded={expandedPanel === "graph"}
              onToggleExpand={() =>
                setExpandedPanel((prev) => (prev === "graph" ? "none" : "graph"))
              }
              heightClass={isStackedOrExpanded ? "h-[560px]" : "h-[520px]"}
            />
          </div>
        )}

        {showMap && (
          <div className={isStackedOrExpanded ? "col-span-1" : "xl:col-span-5"}>
            <BangaloreMap
              stops={stops}
              edges={edges}
              startId={startId}
              endId={endId}
              currentStep={currentStep}
              onSelectStart={onChangeStart}
              onSelectEnd={onChangeEnd}
              isExpanded={expandedPanel === "map"}
              onToggleExpand={() =>
                setExpandedPanel((prev) => (prev === "map" ? "none" : "map"))
              }
              layoutKey={`${workspaceLayout}-${expandedPanel}`}
              heightClass={isStackedOrExpanded ? "h-[500px]" : "h-[520px]"}
            />
          </div>
        )}
      </div>

      {/* Live Queue / Priority Queue / Tentative Distances */}
      <AlgorithmInspector
        algorithm={activeAlgorithm}
        steps={steps}
        stepIndex={stepIndex}
        stopsMap={stopsMap}
      />

      {/* Turn-by-Turn Optimal Route Itinerary */}
      {searchResult && searchResult.reachable && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Optimal Route Itinerary ({searchResult.algorithm_label})
                </h3>
                <p className="text-xs text-slate-500">{searchResult.optimization_goal}</p>
              </div>
            </div>
            <span className="rounded-lg bg-emerald-50 px-3 py-1 font-mono text-xs font-bold text-emerald-800">
              {searchResult.total_distance_km.toFixed(2)} km · {searchResult.num_stops} stops ·{" "}
              {searchResult.num_edges} edges
            </span>
          </div>

          {searchResult.edges_in_path.length === 0 ? (
            <div className="mt-3 flex items-center gap-2 text-xs text-slate-600">
              <MapPin className="h-4 w-4 text-teal-600" />
              Origin and destination are the same stop:{" "}
              <strong>{searchResult.start_stop.name}</strong> (0.00 km).
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
              {searchResult.edges_in_path.map((leg, idx) => (
                <div
                  key={`${leg.from_stop}-${leg.to_stop}-${idx}`}
                  className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/60 p-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                        LEG {idx + 1}
                      </span>
                      <span className="font-mono text-xs font-bold text-teal-700">
                        {leg.distance_km.toFixed(2)} km
                      </span>
                    </div>
                    <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                      <Route className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      {leg.from_name} → {leg.to_name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">{leg.corridor}</p>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1 border-t border-slate-200/70 pt-2">
                    <div className="flex flex-wrap gap-1">
                      {leg.bmtc_routes.map((r) => (
                        <span
                          key={r}
                          className="inline-flex items-center gap-0.5 rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700 ring-1 ring-slate-200"
                        >
                          <Bus className="h-2.5 w-2.5 text-teal-600" />
                          {r}
                        </span>
                      ))}
                    </div>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                        leg.data_category === "verified_bmtc_corridor"
                          ? "bg-teal-50 text-teal-700"
                          : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {leg.data_category === "verified_bmtc_corridor" ? "Verified" : "Simulated"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
