import { useMemo, useState } from "react";
import { AlertCircle, Bus, CheckCircle2, Database, FileText, Search } from "lucide-react";
import type { DatasetMetadata, EdgeInfo, StopInfo } from "../types";

interface DatasetViewProps {
  metadata: DatasetMetadata | null;
  stops: StopInfo[];
  edges: EdgeInfo[];
}

export function DatasetView({ metadata, stops, edges }: DatasetViewProps) {
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<
    "all" | "verified_bmtc_corridor" | "simulated_sample"
  >("all");

  const stopMap = useMemo(() => new Map(stops.map((s) => [s.id, s])), [stops]);

  const filteredEdges = useMemo(() => {
    const q = query.trim().toLowerCase();
    return edges.filter((e) => {
      if (categoryFilter !== "all" && e.data_category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      const sName = stopMap.get(e.source)?.name.toLowerCase() ?? "";
      const tName = stopMap.get(e.target)?.name.toLowerCase() ?? "";
      return (
        e.source.toLowerCase().includes(q) ||
        e.target.toLowerCase().includes(q) ||
        sName.includes(q) ||
        tName.includes(q) ||
        e.corridor.toLowerCase().includes(q) ||
        e.bmtc_routes.some((r) => r.toLowerCase().includes(q))
      );
    });
  }, [edges, query, categoryFilter, stopMap]);

  return (
    <div className="space-y-5">
      {/* Dataset Provenance & Limitations Header */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600/10 text-teal-700">
              <Database className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {metadata?.dataset_name ?? "Bangalore Bus Network Dataset"}
              </h2>
              <p className="text-xs text-slate-500">
                {metadata?.city} · {metadata?.graph_type.replace("_", " ")} · Unit:{" "}
                {metadata?.distance_unit}
              </p>
            </div>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-slate-700">
            {metadata?.provenance_policy}
          </p>

          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-bold text-slate-800">Distance Calculation Method</p>
            <p className="mt-1 font-mono text-[11px] text-slate-600">
              {metadata?.distance_method}
            </p>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-teal-200 bg-teal-50/60 p-3">
              <p className="text-[11px] font-semibold text-teal-800">Verified Stops</p>
              <p className="mt-1 font-mono text-xl font-bold text-teal-900">
                {metadata?.verified_stops ?? 0}
              </p>
            </div>
            <div className="rounded-lg border border-teal-200 bg-teal-50/60 p-3">
              <p className="text-[11px] font-semibold text-teal-800">Verified Edges</p>
              <p className="mt-1 font-mono text-xl font-bold text-teal-900">
                {metadata?.verified_edges ?? 0}
              </p>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
              <p className="text-[11px] font-semibold text-amber-800">Simulated Stops</p>
              <p className="mt-1 font-mono text-xl font-bold text-amber-900">
                {metadata?.simulated_stops ?? 0}
              </p>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
              <p className="text-[11px] font-semibold text-amber-800">Components</p>
              <p className="mt-1 font-mono text-xl font-bold text-amber-900">
                {metadata?.connected_components ?? 1}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <FileText className="h-4 w-4 text-amber-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Documented Dataset Limitations
            </h3>
          </div>
          <ul className="mt-3 space-y-2.5">
            {(metadata?.limitations ?? []).map((item, idx) => (
              <li key={idx} className="flex items-start gap-2 text-xs text-slate-700">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span className="leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Filterable Graph Connections Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Network Connections &amp; BMTC Route Provenance ({filteredEdges.length})
            </h3>
            <p className="text-xs text-slate-500">
              Every edge explicitly identifies verified BMTC routes or simulated test provenance.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter stop, corridor, or route..."
                className="rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 focus:border-teal-500 focus:outline-none"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(
                  e.target.value as "all" | "verified_bmtc_corridor" | "simulated_sample"
                )
              }
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-teal-500 focus:outline-none"
            >
              <option value="all">All Provenance</option>
              <option value="verified_bmtc_corridor">Verified BMTC Only</option>
              <option value="simulated_sample">Simulated Sample Only</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Connection</th>
                <th className="px-4 py-2.5">Weight (km)</th>
                <th className="px-4 py-2.5">Corridor</th>
                <th className="px-4 py-2.5">BMTC Routes</th>
                <th className="px-4 py-2.5">Provenance</th>
                <th className="px-4 py-2.5">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredEdges.map((edge) => {
                const src = stopMap.get(edge.source);
                const dst = stopMap.get(edge.target);
                const isVerified = edge.data_category === "verified_bmtc_corridor";

                return (
                  <tr key={edge.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                      {src?.short_name ?? edge.source} ↔ {dst?.short_name ?? edge.target}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-teal-700 whitespace-nowrap">
                      {edge.distance_km.toFixed(3)} km
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">{edge.corridor}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        {edge.bmtc_routes.map((r) => (
                          <span
                            key={r}
                            className="inline-flex items-center gap-0.5 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700"
                          >
                            <Bus className="h-2.5 w-2.5 text-teal-600" />
                            {r}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      {isVerified ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-800">
                          <CheckCircle2 className="h-3 w-3" /> Verified BMTC
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          <AlertCircle className="h-3 w-3" /> Simulated Sample
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-slate-500 max-w-xs">{edge.provenance_note}</td>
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
