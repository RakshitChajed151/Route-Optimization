import { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  Bus,
  Database,
  GitCompare,
  LayoutDashboard,
  Menu,
  Route,
  Server,
  X,
} from "lucide-react";
import {
  compareAlgorithms,
  fetchAnalytics,
  fetchNetwork,
  searchOptimalRoute,
} from "./api";
import { ComparisonView } from "./components/ComparisonView";
import { DashboardView } from "./components/DashboardView";
import { DatasetView } from "./components/DatasetView";
import { RouteSearchView } from "./components/RouteSearchView";
import type {
  AlgorithmName,
  AnalyticsResponse,
  ComparisonResponse,
  NetworkResponse,
  RouteSearchResponse,
} from "./types";

type NavTab = "search" | "dashboard" | "comparison" | "dataset";

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>("search");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [network, setNetwork] = useState<NetworkResponse | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [initError, setInitError] = useState<string | null>(null);

  // Route Search & Animation State
  const [startId, setStartId] = useState<string>("KBS");
  const [endId, setEndId] = useState<string>("BELL");
  const [algorithm, setAlgorithm] = useState<AlgorithmName>("dijkstra");
  const [searchResult, setSearchResult] = useState<RouteSearchResponse | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [stepIndex, setStepIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speedMs, setSpeedMs] = useState<number>(420);

  // Comparison State
  const [cmpStartId, setCmpStartId] = useState<string>("KBS");
  const [cmpEndId, setCmpEndId] = useState<string>("BELL");
  const [comparison, setComparison] = useState<ComparisonResponse | null>(null);
  const [cmpLoading, setCmpLoading] = useState(false);
  const [cmpError, setCmpError] = useState<string | null>(null);

  const refreshAnalytics = useCallback(async () => {
    try {
      const data = await fetchAnalytics();
      setAnalytics(data);
    } catch {
      // ignore background analytics refresh error
    }
  }, []);

  const handleFindPath = useCallback(
    async (
      overrideStart?: string,
      overrideEnd?: string,
      overrideAlgo?: AlgorithmName
    ) => {
      const sId = overrideStart ?? startId;
      const eId = overrideEnd ?? endId;
      const algo = overrideAlgo ?? algorithm;

      if (overrideStart) setStartId(overrideStart);
      if (overrideEnd) setEndId(overrideEnd);
      if (overrideAlgo) setAlgorithm(overrideAlgo);

      setSearchLoading(true);
      setSearchError(null);
      setIsPlaying(false);

      try {
        const res = await searchOptimalRoute(sId, eId, algo);
        setSearchResult(res);
        setStepIndex(0);
        setIsPlaying(res.steps.length > 1);
        await refreshAnalytics();
      } catch (err) {
        setSearchError(err instanceof Error ? err.message : "Failed to optimize route.");
      } finally {
        setSearchLoading(false);
      }
    },
    [startId, endId, algorithm, refreshAnalytics]
  );

  const handleRunCompare = useCallback(
    async (overrideStart?: string, overrideEnd?: string) => {
      const sId = overrideStart ?? cmpStartId;
      const eId = overrideEnd ?? cmpEndId;
      if (overrideStart) setCmpStartId(overrideStart);
      if (overrideEnd) setCmpEndId(overrideEnd);

      setCmpLoading(true);
      setCmpError(null);
      try {
        const res = await compareAlgorithms(sId, eId);
        setComparison(res);
        await refreshAnalytics();
      } catch (err) {
        setCmpError(err instanceof Error ? err.message : "Comparison request failed.");
      } finally {
        setCmpLoading(false);
      }
    },
    [cmpStartId, cmpEndId, refreshAnalytics]
  );

  // Initial data load
  useEffect(() => {
    let active = true;
    async function bootstrap() {
      try {
        const [netData, analyticsData] = await Promise.all([
          fetchNetwork(),
          fetchAnalytics(),
        ]);
        if (!active) return;
        setNetwork(netData);
        setAnalytics(analyticsData);

        // Run initial search and initial comparison so UI opens rich & ready
        const [initialSearch, initialCompare] = await Promise.all([
          searchOptimalRoute("KBS", "BELL", "dijkstra"),
          compareAlgorithms("KBS", "BELL"),
        ]);
        if (!active) return;
        setSearchResult(initialSearch);
        setStepIndex(Math.max(0, initialSearch.steps.length - 1));
        setComparison(initialCompare);
        const updatedAnalytics = await fetchAnalytics();
        if (active) setAnalytics(updatedAnalytics);
      } catch (err) {
        if (active) {
          setInitError(
            err instanceof Error
              ? err.message
              : "Could not reach Python FastAPI backend on /api."
          );
        }
      }
    }
    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  // Playback timer
  useEffect(() => {
    if (!isPlaying || !searchResult) return;
    const total = searchResult.steps.length;
    if (total === 0 || stepIndex >= total - 1) {
      setIsPlaying(false);
      return;
    }

    const timer = window.setTimeout(() => {
      setStepIndex((prev) => {
        if (prev + 1 >= total - 1) {
          setIsPlaying(false);
        }
        return Math.min(total - 1, prev + 1);
      });
    }, speedMs);

    return () => window.clearTimeout(timer);
  }, [isPlaying, stepIndex, searchResult, speedMs]);

  const handlePlay = () => {
    if (!searchResult || searchResult.steps.length === 0) return;
    if (stepIndex >= searchResult.steps.length - 1) {
      setStepIndex(0);
    }
    setIsPlaying(true);
  };

  const handlePause = () => {
    setIsPlaying(false);
  };

  const handleReset = () => {
    setIsPlaying(false);
    setStepIndex(0);
  };

  const handleStepForward = () => {
    if (!searchResult) return;
    setIsPlaying(false);
    setStepIndex((prev) => Math.min(searchResult.steps.length - 1, prev + 1));
  };

  const handleStepBackward = () => {
    setIsPlaying(false);
    setStepIndex((prev) => Math.max(0, prev - 1));
  };

  const handleSeekStep = (idx: number) => {
    setIsPlaying(false);
    setStepIndex(idx);
  };

  const stops = network?.stops ?? [];
  const edges = network?.edges ?? [];
  const currentStep = searchResult?.steps[stepIndex] ?? null;

  const navItems: Array<{ id: NavTab; label: string; icon: typeof Route; desc: string }> = [
    {
      id: "search",
      label: "Route Optimizer",
      icon: Route,
      desc: "Search & live animation",
    },
    {
      id: "dashboard",
      label: "Analytics Dashboard",
      icon: LayoutDashboard,
      desc: "Network KPIs & history",
    },
    {
      id: "comparison",
      label: "BFS vs Dijkstra",
      icon: GitCompare,
      desc: "Algorithm trade-offs",
    },
    {
      id: "dataset",
      label: "Dataset & Provenance",
      icon: Database,
      desc: "BMTC routes & limits",
    },
  ];

  const pageMeta: Record<NavTab, { title: string; subtitle: string }> = {
    search: {
      title: "Bangalore Bus Route Optimizer & Graph Visualizer",
      subtitle:
        "Real-time BFS (minimum edges) and Dijkstra (minimum km) execution over Bengaluru's transit graph",
    },
    dashboard: {
      title: "Transport Network Analytics Dashboard",
      subtitle:
        "Live network topology telemetry, route search history, and comparative execution metrics",
    },
    comparison: {
      title: "Algorithm Comparison: BFS vs Dijkstra",
      subtitle:
        "Edge-count optimality vs weighted distance optimality across documented BMTC corridors",
    },
    dataset: {
      title: "Dataset Documentation & Route Provenance",
      subtitle:
        "Transparent distinction between verified BMTC route corridors and simulated test nodes",
    },
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Dark Navy Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-68 flex-col bg-[#0B1221] text-slate-100 transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileNavOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-sky-600 shadow-sm">
              <Bus className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold tracking-tight text-white">
                Bangalore Bus Route
              </h1>
              <p className="text-[11px] font-medium text-teal-400">
                Optimizer &amp; Graph Lab
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1.5 px-3 py-5">
          <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">
            Navigation
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileNavOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left transition ${
                  active
                    ? "bg-gradient-to-r from-teal-600/25 to-sky-600/20 text-white ring-1 ring-teal-500/40"
                    : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-teal-400" : "text-slate-400"
                  }`}
                />
                <div>
                  <p className="text-xs font-semibold">{item.label}</p>
                  <p className="text-[10px] text-slate-400">{item.desc}</p>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Network Summary Footer */}
        <div className="border-t border-slate-800/80 p-4 space-y-3">
          <div className="rounded-xl bg-slate-900/90 p-3 ring-1 ring-slate-800">
            <div className="flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1.5 font-medium text-slate-300">
                <Server className="h-3.5 w-3.5 text-teal-400" />
                FastAPI Engine
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  network
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "bg-rose-500/15 text-rose-300"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    network ? "bg-emerald-400" : "bg-rose-400"
                  }`}
                />
                {network ? "Connected" : "Offline"}
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2 border-t border-slate-800 pt-2 font-mono text-[11px]">
              <div>
                <p className="text-slate-500">Vertices</p>
                <p className="font-bold text-slate-100">{stops.length} stops</p>
              </div>
              <div>
                <p className="text-slate-500">Edges</p>
                <p className="font-bold text-slate-100">{edges.length} links</p>
              </div>
            </div>
          </div>
          <p className="px-1 text-[10px] text-slate-500">
            Weighted Undirected Graph · Distance in km (Haversine)
          </p>
        </div>
      </aside>

      {/* Mobile overlay */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Clean White Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-200 bg-white/85 px-5 py-3.5 shadow-sm backdrop-blur-md">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                {pageMeta[activeTab].title}
              </h2>
              <p className="text-xs text-slate-500">{pageMeta[activeTab].subtitle}</p>
            </div>
          </div>

          <div className="hidden items-center gap-2 sm:flex">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700">
              <BarChart3 className="h-3.5 w-3.5 text-teal-600" />
              {analytics?.routes_searched ?? 0} searches logged
            </span>
          </div>
        </header>

        <main className="flex-1 p-5 lg:p-6">
          {initError ? (
            <div className="mx-auto max-w-xl rounded-xl border border-rose-200 bg-white p-6 text-center shadow-xs">
              <p className="text-sm font-bold text-rose-700">Backend Connection Error</p>
              <p className="mt-1 text-xs text-slate-600">{initError}</p>
              <p className="mt-3 rounded bg-slate-100 p-2 font-mono text-[11px] text-slate-700">
                Start FastAPI backend: python backend/main.py
              </p>
            </div>
          ) : !network ? (
            <div className="flex h-64 flex-col items-center justify-center gap-3 text-sm text-slate-500">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-teal-500 border-t-transparent" />
              Loading Bangalore bus network graph...
            </div>
          ) : (
            <div key={activeTab} className="view-enter mx-auto max-w-[1600px]">
              {activeTab === "search" && (
                <RouteSearchView
                  stops={stops}
                  edges={edges}
                  startId={startId}
                  endId={endId}
                  algorithm={algorithm}
                  searchResult={searchResult}
                  stepIndex={stepIndex}
                  isPlaying={isPlaying}
                  speedMs={speedMs}
                  loading={searchLoading}
                  error={searchError}
                  onChangeStart={(id) => {
                    setStartId(id);
                    setIsPlaying(false);
                  }}
                  onChangeEnd={(id) => {
                    setEndId(id);
                    setIsPlaying(false);
                  }}
                  onChangeAlgorithm={setAlgorithm}
                  onSwapStops={() => {
                    const prevS = startId;
                    setStartId(endId);
                    setEndId(prevS);
                    setIsPlaying(false);
                  }}
                  onFindPath={handleFindPath}
                  onPlay={handlePlay}
                  onPause={handlePause}
                  onReset={handleReset}
                  onStepForward={handleStepForward}
                  onStepBackward={handleStepBackward}
                  onSeekStep={handleSeekStep}
                  onSpeedChange={setSpeedMs}
                  onOpenCompare={() => {
                    setCmpStartId(startId);
                    setCmpEndId(endId);
                    setActiveTab("comparison");
                    handleRunCompare(startId, endId);
                  }}
                />
              )}

              {activeTab === "dashboard" && (
                <DashboardView
                  analytics={analytics}
                  stops={stops}
                  edges={edges}
                  startId={startId}
                  endId={endId}
                  currentStep={currentStep}
                  onReplayRecentSearch={(sId, eId, algo) => {
                    setActiveTab("search");
                    handleFindPath(sId, eId, algo);
                  }}
                  onNavigateToSearch={() => setActiveTab("search")}
                  onNavigateToComparison={() => setActiveTab("comparison")}
                />
              )}

              {activeTab === "comparison" && (
                <ComparisonView
                  stops={stops}
                  startId={cmpStartId}
                  endId={cmpEndId}
                  comparison={comparison}
                  benchmarks={analytics?.preset_benchmarks ?? []}
                  loading={cmpLoading}
                  error={cmpError}
                  onChangeStart={setCmpStartId}
                  onChangeEnd={setCmpEndId}
                  onSwapStops={() => {
                    const prev = cmpStartId;
                    setCmpStartId(cmpEndId);
                    setCmpEndId(prev);
                  }}
                  onRunCompare={handleRunCompare}
                  onAnimateAlgorithm={(sId, eId, algo) => {
                    setActiveTab("search");
                    handleFindPath(sId, eId, algo);
                  }}
                />
              )}

              {activeTab === "dataset" && (
                <DatasetView
                  metadata={network.metadata}
                  stops={stops}
                  edges={edges}
                />
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
