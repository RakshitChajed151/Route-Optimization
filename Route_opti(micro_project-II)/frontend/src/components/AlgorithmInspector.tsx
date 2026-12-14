import type { ReactNode } from "react";
import {
  Activity,
  FastForward,
  ListOrdered,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Table2,
} from "lucide-react";
import type { AlgorithmName, AlgorithmStep, StopInfo } from "../types";

interface PlaybackControlsProps {
  steps: AlgorithmStep[];
  stepIndex: number;
  isPlaying: boolean;
  speedMs: number;
  onPlay: () => void;
  onPause: () => void;
  onReset: () => void;
  onStepForward: () => void;
  onStepBackward: () => void;
  onSeekStep: (idx: number) => void;
  onSpeedChange: (ms: number) => void;
  extraRight?: ReactNode;
}

interface AlgorithmInspectorProps {
  algorithm: AlgorithmName;
  steps: AlgorithmStep[];
  stepIndex: number;
  stopsMap: Map<string, StopInfo>;
}

const SPEED_OPTIONS = [
  { label: "0.25x", ms: 1200 },
  { label: "0.5x", ms: 750 },
  { label: "1x", ms: 420 },
  { label: "2x", ms: 200 },
  { label: "4x", ms: 90 },
];

export function PlaybackControls({
  steps,
  stepIndex,
  isPlaying,
  speedMs,
  onPlay,
  onPause,
  onReset,
  onStepForward,
  onStepBackward,
  onSeekStep,
  onSpeedChange,
  extraRight,
}: PlaybackControlsProps) {
  const currentStep = steps[stepIndex] ?? null;
  const totalSteps = steps.length;
  const atEnd = totalSteps === 0 || stepIndex >= totalSteps - 1;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onPlay}
            disabled={totalSteps === 0 || isPlaying}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Play className="h-3.5 w-3.5" />
            {atEnd && totalSteps > 1 && !isPlaying ? "Replay" : "Play"}
          </button>

          <button
            type="button"
            onClick={onPause}
            disabled={!isPlaying}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Pause className="h-3.5 w-3.5 text-amber-600" />
            Pause
          </button>

          <button
            type="button"
            onClick={onStepBackward}
            disabled={totalSteps === 0 || stepIndex <= 0}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
            title="Step Backward"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onStepForward}
            disabled={totalSteps === 0 || atEnd}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <SkipForward className="h-3.5 w-3.5 text-sky-600" />
            Step Forward
          </button>

          <button
            type="button"
            onClick={onReset}
            disabled={totalSteps === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <FastForward className="h-3.5 w-3.5 text-teal-600" />
            <span className="font-medium">Speed</span>
            <input
              type="range"
              min={60}
              max={1200}
              step={20}
              value={1260 - speedMs}
              onChange={(e) => onSpeedChange(1260 - Number(e.target.value))}
              aria-label="Animation Speed"
              className="h-1.5 w-24 cursor-pointer accent-teal-600"
            />
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
            {SPEED_OPTIONS.map((opt) => (
              <button
                key={opt.label}
                type="button"
                onClick={() => onSpeedChange(opt.ms)}
                className={`rounded-md px-2 py-0.5 font-mono font-medium transition ${
                  Math.abs(speedMs - opt.ms) <= 60
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {extraRight}
        </div>
      </div>

      {currentStep ? (
        <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
              Step {stepIndex + 1} / {totalSteps}
            </span>
            <input
              type="range"
              min={0}
              max={Math.max(0, totalSteps - 1)}
              value={stepIndex}
              onChange={(e) => onSeekStep(Number(e.target.value))}
              aria-label="Execution Step Scrubber"
              className="h-1.5 flex-1 cursor-pointer accent-sky-600"
            />
            <span
              className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase ${
                currentStep.event_type === "target_found"
                  ? "bg-emerald-100 text-emerald-800"
                  : currentStep.event_type === "unreachable"
                  ? "bg-rose-100 text-rose-800"
                  : currentStep.event_type === "relax_update"
                  ? "bg-amber-100 text-amber-800"
                  : "bg-sky-50 text-sky-800"
              }`}
            >
              {currentStep.event_type.replace("_", " ")}
            </span>
          </div>

          <div className="flex items-start gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-xs text-slate-100">
            <Activity className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-400" />
            <span className="leading-relaxed">{currentStep.description}</span>
          </div>
        </div>
      ) : (
        <div className="mt-3 rounded-lg bg-slate-50 px-3.5 py-2 text-xs text-slate-500">
          Select an origin and destination stop and click{" "}
          <strong className="text-slate-800">Find Optimal Path</strong> to record and animate real
          execution steps.
        </div>
      )}
    </div>
  );
}

export function AlgorithmInspector({
  algorithm,
  steps,
  stepIndex,
  stopsMap,
}: AlgorithmInspectorProps) {
  const currentStep = steps[stepIndex] ?? null;

  if (!currentStep) return null;

  const distanceEntries = Object.entries(currentStep.tentative_distances)
    .filter(([, dist]) => dist !== null)
    .sort((a, b) => (a[1] ?? Infinity) - (b[1] ?? Infinity));

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {/* Frontier Data Structure Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              {algorithm === "bfs"
                ? "FIFO Queue State (collections.deque)"
                : "Min-Heap Priority Queue (heapq)"}
            </h4>
            <p className="text-[11px] text-slate-500">
              {algorithm === "bfs"
                ? "Front (left) dequeued first · New neighbors appended to back"
                : "Ordered by lowest tentative distance (km) · Stale entries skipped on pop"}
            </p>
          </div>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
            {currentStep.frontier.length} item(s)
          </span>
        </div>

        {currentStep.queue_operation && (
          <div className="mt-2.5 rounded-md border border-teal-200 bg-teal-50/70 px-2.5 py-1.5 font-mono text-[11px] font-medium text-teal-900">
            Op: {currentStep.queue_operation.detail}
          </div>
        )}

        <div className="mt-3 flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
          {currentStep.frontier.length === 0 ? (
            <span className="text-xs italic text-slate-400">Queue is empty</span>
          ) : (
            currentStep.frontier.map((item, idx) => (
              <div
                key={`${item.stop_id}-${idx}`}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                  item.is_stale
                    ? "border-slate-200 bg-slate-50 text-slate-400 line-through"
                    : idx === 0
                    ? "border-amber-300 bg-amber-50 text-amber-900"
                    : "border-slate-200 bg-slate-50 text-slate-800"
                }`}
              >
                <span className="font-semibold">{item.stop_name}</span>
                <span className="font-mono text-[11px] text-slate-600">
                  {algorithm === "bfs"
                    ? `h=${item.depth ?? 0}`
                    : `${(item.distance_km ?? 0).toFixed(2)} km`}
                </span>
              </div>
            ))
          )}
        </div>

        {/* Traversal Order */}
        <div className="mt-4 border-t border-slate-100 pt-3">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-800">
            <ListOrdered className="h-3.5 w-3.5 text-sky-600" />
            Traversal Order ({currentStep.traversal_order.length})
          </div>
          <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
            {currentStep.traversal_order.length === 0 ? (
              <span className="text-xs italic text-slate-400">No nodes popped yet</span>
            ) : (
              currentStep.traversal_order.map((sid, idx) => {
                const st = stopsMap.get(sid);
                const isCurr = currentStep.current_node === sid;
                return (
                  <span
                    key={`${sid}-${idx}`}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                      isCurr
                        ? "bg-amber-100 text-amber-900 ring-1 ring-amber-400"
                        : "bg-sky-50 text-sky-800"
                    }`}
                  >
                    <span className="font-mono text-[10px] text-slate-500">{idx + 1}.</span>
                    {st?.short_name ?? sid}
                  </span>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Tentative Distances / Hop Table + Active Relaxation */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div className="flex items-center gap-1.5">
            <Table2 className="h-4 w-4 text-teal-600" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              {algorithm === "dijkstra"
                ? "Tentative Distances & Edge Relaxations"
                : "Discovered Stops & Hop Depths"}
            </h4>
          </div>
          <span className="font-mono text-[11px] text-slate-500">
            {distanceEntries.length} reached
          </span>
        </div>

        {currentStep.relaxation_event && (
          <div
            className={`mt-2.5 rounded-lg border px-3 py-2 text-xs ${
              currentStep.relaxation_event.relaxed
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-slate-200 bg-slate-50 text-slate-700"
            }`}
          >
            <span className="font-semibold">
              {currentStep.relaxation_event.relaxed ? "Relaxation Applied: " : "No Relaxation: "}
            </span>
            {stopsMap.get(currentStep.relaxation_event.from_stop)?.short_name} →{" "}
            {stopsMap.get(currentStep.relaxation_event.to_stop)?.short_name} (+
            {currentStep.relaxation_event.edge_weight_km.toFixed(2)} km) ·{" "}
            <span className="font-mono">
              {currentStep.relaxation_event.previous_distance_km === null
                ? "∞"
                : `${currentStep.relaxation_event.previous_distance_km.toFixed(2)} km`}
              {" → "}
              {currentStep.relaxation_event.candidate_distance_km.toFixed(2)} km
            </span>
          </div>
        )}

        <div className="mt-3 max-h-56 overflow-y-auto rounded-lg border border-slate-100">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-2.5 py-1.5">Stop</th>
                <th className="px-2.5 py-1.5">
                  {algorithm === "dijkstra" ? "Best Dist" : "Hops"}
                </th>
                <th className="px-2.5 py-1.5">
                  {algorithm === "dijkstra" ? "Hops" : "Path Dist"}
                </th>
                <th className="px-2.5 py-1.5">Parent</th>
                <th className="px-2.5 py-1.5">State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {distanceEntries.map(([sid, dist]) => {
                const st = stopsMap.get(sid);
                const isVisited = currentStep.visited_nodes.includes(sid);
                const isCurr = currentStep.current_node === sid;
                const isOpt = currentStep.optimal_path.includes(sid);
                const parentId = currentStep.parents[sid];
                const hops = currentStep.hop_counts[sid];

                return (
                  <tr
                    key={sid}
                    className={
                      isCurr
                        ? "bg-amber-50/80"
                        : isOpt
                        ? "bg-emerald-50/70"
                        : "hover:bg-slate-50"
                    }
                  >
                    <td className="px-2.5 py-1.5 font-medium text-slate-900">
                      {st?.short_name ?? sid}
                    </td>
                    <td className="px-2.5 py-1.5 font-mono text-slate-700">
                      {algorithm === "dijkstra"
                        ? `${(dist ?? 0).toFixed(2)} km`
                        : `${hops ?? 0}`}
                    </td>
                    <td className="px-2.5 py-1.5 font-mono text-slate-500">
                      {algorithm === "dijkstra"
                        ? `${hops ?? "—"}`
                        : `${(dist ?? 0).toFixed(2)} km`}
                    </td>
                    <td className="px-2.5 py-1.5 text-slate-600">
                      {parentId ? stopsMap.get(parentId)?.short_name ?? parentId : "—"}
                    </td>
                    <td className="px-2.5 py-1.5">
                      <span
                        className={`inline-block rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                          isOpt
                            ? "bg-emerald-100 text-emerald-800"
                            : isCurr
                            ? "bg-amber-100 text-amber-900"
                            : isVisited
                            ? "bg-blue-100 text-blue-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {isOpt
                          ? "Optimal"
                          : isCurr
                          ? "Exploring"
                          : isVisited
                          ? "Visited"
                          : "Queued"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
