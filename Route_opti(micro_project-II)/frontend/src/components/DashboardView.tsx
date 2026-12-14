import {
  Activity,
  ArrowRight,
  Clock,
  GitBranch,
  MapPin,
  Route,
  Search,
  TrendingDown,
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
  AlgorithmStep,
  AnalyticsResponse,
  EdgeInfo,
  StopInfo,
} from "../types";
import { BangaloreMap } from "./BangaloreMap";
import { formatCorridorTick } from "../utils/graphState";

interface DashboardViewProps {
  analytics: AnalyticsResponse | null;
  stops: StopInfo[];
  edges: EdgeInfo[];
  startId: string;
  endId: string;
  currentStep: AlgorithmStep | null;
  onReplayRecentSearch: (startId: string, endId: string, algorithm: AlgorithmName) => void;
  onNavigateToSearch: () => void;
  onNavigateToComparison: () => void;
}

export function DashboardView({
  analytics,
  stops,
  edges,
  startId,
  endId,
  currentStep,
  onReplayRecentSearch,
  onNavigateToSearch,
  onNavigateToComparison,
}: DashboardViewProps) {
  const benchmarks = analytics?.preset_benchmarks ?? [];
  const recentSearches = analytics?.recent_searches ?? [];

  const perfChartData = benchmarks.map((b) => ({
    corridor: formatCorridorTick(b.start_id, b.end_id),
    fullLabel: b.label.replace(" -> ", " → "),
    "BFS (ms)": Number(b.bfs_time_ms.toFixed(3)),
    "Dijkstra (ms)": Number(b.dijkstra_time_ms.toFixed(3)),
  }));

  const distanceChartData = benchmarks.map((b) => ({
    corridor: formatCorridorTick(b.start_id, b.end_id),
    fullLabel: b.label.replace(" -> ", " → "),
    "BFS Distance (km)": Number(b.bfs_distance_km.toFixed(2)),
    "Dijkstra Distance (km)": Number(b.dijkstra_distance_km.toFixed(2)),
  }));

  return (
    <div className="space-y-5">
      {/* Top 5 Dashboard KPI Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Total Bus Stops</span>
            <MapPin className="h-4 w-4 text-teal-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900">
            {analytics?.total_stops ?? stops.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {stops.filter((s) => s.data_category === "verified_bmtc_corridor").length} verified ·{" "}
            {stops.filter((s) => s.data_category === "simulated_sample").length} simulated
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Graph Connections</span>
            <GitBranch className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900">
            {analytics?.total_connections ?? edges.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {analytics?.verified_connections ?? 0} verified ·{" "}
            {analytics?.simulated_connections ?? 0} simulated
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Routes Searched</span>
            <Search className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900">
            {analytics?.routes_searched ?? 0}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Executed via FastAPI backend</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Shortest Distance Found</span>
            <TrendingDown className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald-700">
            {analytics?.shortest_distance_found_km != null
              ? `${analytics.shortest_distance_found_km.toFixed(2)} km`
              : "—"}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Min non-zero route in session</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Algorithm Exec Time</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900">
            {analytics?.last_execution_time_ms != null
              ? `${analytics.last_execution_time_ms.toFixed(3)} ms`
              : `${(analytics?.avg_dijkstra_time_ms ?? 0).toFixed(3)} ms`}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Avg BFS {(analytics?.avg_bfs_time_ms ?? 0).toFixed(3)} · Dijk{" "}
            {(analytics?.avg_dijkstra_time_ms ?? 0).toFixed(3)} ms
          </p>
        </div>
      </div>

      {/* Network Map Overview + Recent Searches */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <BangaloreMap
            stops={stops}
            edges={edges}
            startId={startId}
            endId={endId}
            currentStep={currentStep}
            heightClass="h-[380px]"
          />
        </div>

        <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-xs xl:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-teal-600" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">Recent Route Searches</h3>
                <p className="text-xs text-slate-500">Click any search to replay its animation</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onNavigateToSearch}
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
            >
              New Search <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-3 flex-1 space-y-2 overflow-y-auto max-h-[330px]">
            {recentSearches.length === 0 ? (
              <div className="flex h-48 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/50 p-4 text-center">
                <Route className="h-6 w-6 text-slate-400" />
                <p className="mt-2 text-xs font-medium text-slate-600">
                  No route searches logged yet in this session.
                </p>
                <button
                  type="button"
                  onClick={onNavigateToSearch}
                  className="mt-2.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  Run First Route Search
                </button>
              </div>
            ) : (
              recentSearches.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    onReplayRecentSearch(item.start_id, item.end_id, item.algorithm)
                  }
                  className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50/50 p-3 text-left transition hover:border-teal-300 hover:bg-teal-50/40"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900">
                        {item.start_name} → {item.end_name}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          item.algorithm === "bfs"
                            ? "bg-sky-100 text-sky-800"
                            : "bg-teal-100 text-teal-800"
                        }`}
                      >
                        {item.algorithm}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {item.reachable
                        ? `${item.num_stops} stops · ${item.num_edges} edges · ${item.nodes_explored} nodes explored`
                        : `Unreachable · ${item.nodes_explored} nodes explored`}
                    </p>
                  </div>
                  <div className="text-right font-mono">
                    <p className="text-xs font-bold text-slate-900">
                      {item.reachable ? `${item.total_distance_km.toFixed(2)} km` : "N/A"}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {item.execution_time_ms.toFixed(3)} ms
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Charts Row: BFS vs Dijkstra Distance + Algorithm Execution Time */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                BFS vs Dijkstra: Route Distance Across Bangalore Corridors
              </h3>
              <p className="text-xs text-slate-500">
                Real measured distances (km) computed by backend algorithms
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateToComparison}
              className="text-xs font-semibold text-sky-700 hover:underline"
            >
              Full Comparison
            </button>
          </div>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distanceChartData} margin={{ top: 8, right: 16, left: 4, bottom: 12 }}>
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
                <Bar dataKey="BFS Distance (km)" fill="#0284c7" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Dijkstra Distance (km)" fill="#0d9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-slate-900">
              Algorithm Execution Time Benchmark (ms)
            </h3>
            <p className="text-xs text-slate-500">
              Backend Python execution latency including step trace capture
            </p>
          </div>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={perfChartData} margin={{ top: 8, right: 16, left: 4, bottom: 12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="corridor"
                  tick={{ fontSize: 11, fill: "#475569", fontWeight: 500 }}
                  tickMargin={8}
                  interval={0}
                />
                <YAxis tick={{ fontSize: 11, fill: "#475569" }} unit=" ms" width={54} />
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
                <Bar dataKey="BFS (ms)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Dijkstra (ms)" fill="#14b8a6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
