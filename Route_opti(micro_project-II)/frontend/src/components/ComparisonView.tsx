import {
  ArrowLeftRight,
  GitCompare,
  Info,
  Play,
  Route,
  Sparkles,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  AlgorithmName,
  ComparisonResponse,
  PresetBenchmark,
  StopInfo,
} from "../types";
import { formatCorridorTick } from "../utils/graphState";

interface ComparisonViewProps {
  stops: StopInfo[];
  startId: string;
  endId: string;
  comparison: ComparisonResponse | null;
  benchmarks: PresetBenchmark[];
  loading: boolean;
  error: string | null;
  onChangeStart: (id: string) => void;
  onChangeEnd: (id: string) => void;
  onSwapStops: () => void;
  onRunCompare: (overrideStart?: string, overrideEnd?: string) => void;
  onAnimateAlgorithm: (startId: string, endId: string, algo: AlgorithmName) => void;
}

const COMPARE_PRESETS = [
  { label: "Majestic -> Bellandur", startId: "KBS", endId: "BELL" },
  { label: "Vijayanagar -> Banashankari", startId: "VIJ", endId: "BSK" },
  { label: "KR Market -> BLR Airport", startId: "KRM", endId: "KIA" },
  { label: "Tin Factory -> Silk Board", startId: "TIN", endId: "SILK" },
  { label: "Majestic -> ITPL Whitefield", startId: "KBS", endId: "ITPL" },
];

export function ComparisonView({
  stops,
  startId,
  endId,
  comparison,
  benchmarks,
  loading,
  error,
  onChangeStart,
  onChangeEnd,
  onSwapStops,
  onRunCompare,
  onAnimateAlgorithm,
}: ComparisonViewProps) {
  const bfs = comparison?.bfs;
  const dijk = comparison?.dijkstra;

  const pairMetricsData =
    bfs && dijk
      ? [
          {
            metric: "Stops",
            BFS: bfs.num_stops,
            Dijkstra: dijk.num_stops,
          },
          {
            metric: "Edges (Hops)",
            BFS: bfs.num_edges,
            Dijkstra: dijk.num_edges,
          },
          {
            metric: "Distance (km)",
            BFS: Number(bfs.total_distance_km.toFixed(2)),
            Dijkstra: Number(dijk.total_distance_km.toFixed(2)),
          },
          {
            metric: "Nodes Explored",
            BFS: bfs.nodes_explored,
            Dijkstra: dijk.nodes_explored,
          },
          {
            metric: "Edges Explored",
            BFS: bfs.edges_explored,
            Dijkstra: dijk.edges_explored,
          },
        ]
      : [];

  const benchmarkChartData = benchmarks.map((b) => ({
    corridor: formatCorridorTick(b.start_id, b.end_id),
    fullLabel: b.label.replace(" -> ", " → "),
    "BFS (km)": Number(b.bfs_distance_km.toFixed(2)),
    "Dijkstra (km)": Number(b.dijkstra_distance_km.toFixed(2)),
    "BFS Edges": b.bfs_edges,
    "Dijkstra Edges": b.dijkstra_edges,
  }));

  return (
    <div className="space-y-5">
      {/* Selector & Action Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4">
          <h2 className="text-base font-bold text-slate-900">
            BFS vs Dijkstra Algorithmic Comparison
          </h2>
          <p className="text-xs text-slate-500">
            Execute both algorithms on the exact same Bangalore origin-destination pair and
            inspect path, distance, exploration effort, and runtime trade-offs.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
          <div className="md:col-span-4">
            <label
              htmlFor="cmp-start-select"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Origin Bus Stop
            </label>
            <select
              id="cmp-start-select"
              value={startId}
              onChange={(e) => onChangeStart(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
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
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
              title="Swap Origin & Destination"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="cmp-end-select"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Destination Bus Stop
            </label>
            <select
              id="cmp-end-select"
              value={endId}
              onChange={(e) => onChangeEnd(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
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
              onClick={() => onRunCompare()}
              disabled={loading || !startId || !endId}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-50"
            >
              <GitCompare className="h-4 w-4 text-teal-400" />
              {loading ? "Comparing..." : "Compare Algorithms"}
            </button>
          </div>
        </div>

        <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 mr-1">
            <Sparkles className="h-3 w-3 text-teal-600" /> Divergent Corridors:
          </span>
          {COMPARE_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => onRunCompare(p.startId, p.endId)}
              className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-sky-300 hover:bg-sky-50 hover:text-sky-900"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Core Theoretical Explanation Card (Explicitly Required) */}
      <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4 text-sm text-sky-950">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-sky-700" />
          <div className="space-y-1">
            <h3 className="font-bold text-sky-950">
              Why BFS and Dijkstra Can Choose Different Routes
            </h3>
            <p className="text-xs leading-relaxed text-sky-900">
              <strong>Breadth-First Search (BFS)</strong> optimizes the{" "}
              <strong>number of edges</strong> (bus connections/hops), treating every direct link
              as having equal unit cost (1). In contrast, <strong>Dijkstra&apos;s Algorithm</strong>{" "}
              optimizes the <strong>total edge weight</strong> (geographical distance in
              kilometres). As a result, BFS may pick a route with fewer hops that takes a longer
              outer corridor, while Dijkstra may add an intermediate stop if it produces a shorter
              total geographical distance.
            </p>
            {comparison && (
              <p className="mt-2 rounded-lg bg-white/90 px-3 py-2 text-xs font-medium text-slate-800 ring-1 ring-sky-200">
                <strong>Current Pair Insight:</strong> {comparison.explanation}
              </p>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-800">
          {error}
        </div>
      )}

      {/* Comparison Table & Path Breakdown */}
      {comparison && bfs && dijk && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-5 py-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {comparison.start_stop.short_name} → {comparison.end_stop.short_name} · Side-by-Side
                Metrics
              </h3>
              <p className="text-xs text-slate-500">
                {comparison.same_path
                  ? "Both algorithms converged on the exact same route."
                  : `Algorithms diverged: Dijkstra saves ${comparison.distance_difference_km.toFixed(
                      2
                    )} km while using ${comparison.hop_difference >= 0 ? "+" : ""}${
                      comparison.hop_difference
                    } edge(s).`}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  onAnimateAlgorithm(comparison.start_stop.id, comparison.end_stop.id, "bfs")
                }
                className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
              >
                <Play className="h-3 w-3" /> Animate BFS
              </button>
              <button
                type="button"
                onClick={() =>
                  onAnimateAlgorithm(
                    comparison.start_stop.id,
                    comparison.end_stop.id,
                    "dijkstra"
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
              >
                <Play className="h-3 w-3" /> Animate Dijkstra
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-5 py-3">Evaluation Metric</th>
                  <th className="px-5 py-3 text-sky-800">BFS (Min Edges)</th>
                  <th className="px-5 py-3 text-teal-800">Dijkstra (Min Distance km)</th>
                  <th className="px-5 py-3">Difference / Winner</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                <tr>
                  <td className="px-5 py-3 font-semibold text-slate-800">Route Reachable</td>
                  <td className="px-5 py-3 font-mono">{bfs.reachable ? "Yes" : "No"}</td>
                  <td className="px-5 py-3 font-mono">{dijk.reachable ? "Yes" : "No"}</td>
                  <td className="px-5 py-3 text-slate-500">
                    {bfs.reachable ? "Connected component" : "Disconnected component"}
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-3 font-semibold text-slate-800">
                    Number of Stops (Edges)
                  </td>
                  <td className="px-5 py-3 font-mono font-bold text-sky-700">
                    {bfs.num_stops} stops ({bfs.num_edges} edges)
                  </td>
                  <td className="px-5 py-3 font-mono font-bold text-teal-700">
                    {dijk.num_stops} stops ({dijk.num_edges} edges)
                  </td>
                  <td className="px-5 py-3 font-mono text-slate-700">
                    {bfs.num_edges === dijk.num_edges
                      ? "Tied"
                      : `BFS uses ${dijk.num_edges - bfs.num_edges} fewer edge(s)`}
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-3 font-semibold text-slate-800">Total Distance (km)</td>
                  <td className="px-5 py-3 font-mono font-bold text-sky-700">
                    {bfs.reachable ? `${bfs.total_distance_km.toFixed(2)} km` : "—"}
                  </td>
                  <td className="px-5 py-3 font-mono font-bold text-teal-700">
                    {dijk.reachable ? `${dijk.total_distance_km.toFixed(2)} km` : "—"}
                  </td>
                  <td className="px-5 py-3 font-mono font-semibold text-emerald-700">
                    {!bfs.reachable
                      ? "—"
                      : comparison.distance_difference_km > 0
                      ? `Dijkstra saves ${comparison.distance_difference_km.toFixed(2)} km`
                      : "Equal distance"}
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-3 font-semibold text-slate-800">Nodes Explored</td>
                  <td className="px-5 py-3 font-mono">{bfs.nodes_explored}</td>
                  <td className="px-5 py-3 font-mono">{dijk.nodes_explored}</td>
                  <td className="px-5 py-3 font-mono text-slate-600">
                    {bfs.nodes_explored === dijk.nodes_explored
                      ? "Equal"
                      : bfs.nodes_explored < dijk.nodes_explored
                      ? `BFS explored ${dijk.nodes_explored - bfs.nodes_explored} fewer`
                      : `Dijkstra explored ${bfs.nodes_explored - dijk.nodes_explored} fewer`}
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-3 font-semibold text-slate-800">Edges Explored</td>
                  <td className="px-5 py-3 font-mono">{bfs.edges_explored}</td>
                  <td className="px-5 py-3 font-mono">{dijk.edges_explored}</td>
                  <td className="px-5 py-3 font-mono text-slate-600">
                    {bfs.edges_explored === dijk.edges_explored
                      ? "Equal"
                      : bfs.edges_explored < dijk.edges_explored
                      ? `BFS inspected ${dijk.edges_explored - bfs.edges_explored} fewer`
                      : `Dijkstra inspected ${bfs.edges_explored - dijk.edges_explored} fewer`}
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-3 font-semibold text-slate-800">Execution Time</td>
                  <td className="px-5 py-3 font-mono">{bfs.execution_time_ms.toFixed(3)} ms</td>
                  <td className="px-5 py-3 font-mono">{dijk.execution_time_ms.toFixed(3)} ms</td>
                  <td className="px-5 py-3 font-mono text-slate-600">
                    Δ {Math.abs(bfs.execution_time_ms - dijk.execution_time_ms).toFixed(3)} ms
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Resulting Path Chips Comparison */}
          {bfs.reachable && dijk.reachable && (
            <div className="grid grid-cols-1 gap-4 border-t border-slate-200 bg-slate-50/50 p-5 md:grid-cols-2">
              <div className="rounded-lg border border-sky-200 bg-white p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-bold text-sky-900">
                  <Route className="h-3.5 w-3.5 text-sky-600" />
                  BFS Path ({bfs.num_edges} edges · {bfs.total_distance_km.toFixed(2)} km)
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  {bfs.path_stops.map((st, idx) => (
                    <span key={`${st.id}-${idx}`} className="inline-flex items-center gap-1">
                      <span className="rounded bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-900 ring-1 ring-sky-200">
                        {st.short_name}
                      </span>
                      {idx < bfs.path_stops.length - 1 && (
                        <span className="text-slate-400">→</span>
                      )}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-teal-200 bg-white p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-bold text-teal-900">
                  <Route className="h-3.5 w-3.5 text-teal-600" />
                  Dijkstra Path ({dijk.num_edges} edges · {dijk.total_distance_km.toFixed(2)} km)
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  {dijk.path_stops.map((st, idx) => (
                    <span key={`${st.id}-${idx}`} className="inline-flex items-center gap-1">
                      <span className="rounded bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-900 ring-1 ring-teal-200">
                        {st.short_name}
                      </span>
                      {idx < dijk.path_stops.length - 1 && (
                        <span className="text-slate-400">→</span>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Comparison Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900">
            Selected Route Metrics Breakdown
          </h3>
          <p className="mb-3 text-xs text-slate-500">
            Stops, hops, distance (km), and traversal exploration comparison
          </p>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pairMetricsData} margin={{ top: 8, right: 16, left: 0, bottom: 12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="metric" tick={{ fontSize: 11, fill: "#475569" }} tickMargin={8} />
                <YAxis tick={{ fontSize: 11, fill: "#475569" }} width={44} />
                <Tooltip />
                <Legend
                  verticalAlign="top"
                  align="right"
                  height={34}
                  iconType="circle"
                  wrapperStyle={{ fontSize: 12 }}
                />
                <Bar dataKey="BFS" fill="#0284c7" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Dijkstra" fill="#0d9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900">
            Bangalore Benchmark Corridors: Distance vs Hops
          </h3>
          <p className="mb-3 text-xs text-slate-500">
            Across 6 documented corridors, Dijkstra guarantees ≤ BFS distance
          </p>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={benchmarkChartData}
                margin={{ top: 8, right: 16, left: 4, bottom: 12 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="corridor"
                  tick={{ fontSize: 11, fill: "#475569", fontWeight: 500 }}
                  tickMargin={8}
                  interval={0}
                />
                <YAxis tick={{ fontSize: 11, fill: "#475569" }} unit=" km" width={54} />
                <Tooltip
                  labelFormatter={(_, payload) =>
                    String(payload?.[0]?.payload?.fullLabel ?? "")
                  }
                />
                <Legend
                  verticalAlign="top"
                  align="right"
                  height={34}
                  iconType="circle"
                  wrapperStyle={{ fontSize: 12 }}
                />
                <Bar dataKey="BFS (km)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Dijkstra (km)" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
