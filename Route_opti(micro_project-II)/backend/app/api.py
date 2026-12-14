"""FastAPI application factory and route handlers."""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from typing import Optional
import uuid

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .algorithms import run_bfs, run_dijkstra
from .dataset import load_bangalore_network
from .graph import BusNetworkGraph, StopNotFoundError
from .models import (
    AnalyticsResponse,
    CompareRequest,
    ComparisonResponse,
    DatasetMetadata,
    NetworkResponse,
    RouteSearchRequest,
    RouteSearchResponse,
    SearchHistoryEntry,
)

BENCHMARK_PAIRS: list[tuple[str, str, str]] = [
    ("KBS", "BELL", "Majestic -> Bellandur"),
    ("VIJ", "BSK", "Vijayanagar -> Banashankari"),
    ("KRM", "KIA", "KR Market -> BLR Airport"),
    ("TIN", "SILK", "Tin Factory -> Silk Board"),
    ("YPR", "ECITY", "Yeshwanthpur -> Electronic City"),
    ("KBS", "ITPL", "Majestic -> ITPL Whitefield"),
]


class AnalyticsStore:
    """In-memory analytics history store for executed route searches."""

    def __init__(self, max_entries: int = 50) -> None:
        self._max_entries = max_entries
        self._entries: list[SearchHistoryEntry] = []
        self.routes_searched: int = 0
        self.shortest_distance_found_km: Optional[float] = None
        self.last_execution_time_ms: Optional[float] = None

    def record(self, result: RouteSearchResponse) -> None:
        self.routes_searched += 1
        self.last_execution_time_ms = result.execution_time_ms

        if result.reachable and result.num_edges > 0:
            if (
                self.shortest_distance_found_km is None
                or result.total_distance_km < self.shortest_distance_found_km
            ):
                self.shortest_distance_found_km = result.total_distance_km

        entry = SearchHistoryEntry(
            id=str(uuid.uuid4())[:8],
            timestamp=datetime.now(timezone.utc).isoformat(),
            start_id=result.start_stop.id,
            start_name=result.start_stop.short_name,
            end_id=result.end_stop.id,
            end_name=result.end_stop.short_name,
            algorithm=result.algorithm,
            reachable=result.reachable,
            total_distance_km=result.total_distance_km,
            num_stops=result.num_stops,
            num_edges=result.num_edges,
            nodes_explored=result.nodes_explored,
            edges_explored=result.edges_explored,
            execution_time_ms=result.execution_time_ms,
        )
        self._entries.insert(0, entry)
        if len(self._entries) > self._max_entries:
            self._entries = self._entries[: self._max_entries]

    @property
    def entries(self) -> list[SearchHistoryEntry]:
        return list(self._entries)


def _compute_preset_benchmarks(graph: BusNetworkGraph) -> list[dict]:
    benchmarks: list[dict] = []
    for start_id, end_id, label in BENCHMARK_PAIRS:
        if not (graph.has_stop(start_id) and graph.has_stop(end_id)):
            continue
        bfs_res = run_bfs(graph, start_id, end_id)
        dijk_res = run_dijkstra(graph, start_id, end_id)
        benchmarks.append(
            {
                "label": label,
                "start_id": start_id,
                "end_id": end_id,
                "bfs_distance_km": bfs_res.total_distance_km,
                "dijkstra_distance_km": dijk_res.total_distance_km,
                "bfs_stops": bfs_res.num_stops,
                "dijkstra_stops": dijk_res.num_stops,
                "bfs_edges": bfs_res.num_edges,
                "dijkstra_edges": dijk_res.num_edges,
                "bfs_nodes_explored": bfs_res.nodes_explored,
                "dijkstra_nodes_explored": dijk_res.nodes_explored,
                "bfs_edges_explored": bfs_res.edges_explored,
                "dijkstra_edges_explored": dijk_res.edges_explored,
                "bfs_time_ms": bfs_res.execution_time_ms,
                "dijkstra_time_ms": dijk_res.execution_time_ms,
                "same_path": bfs_res.path == dijk_res.path,
            }
        )
    return benchmarks


def _build_comparison_explanation(
    bfs_res: RouteSearchResponse,
    dijk_res: RouteSearchResponse,
) -> str:
    if not bfs_res.reachable or not dijk_res.reachable:
        return (
            "Both BFS and Dijkstra exhaustively explored the connected component containing "
            f"{bfs_res.start_stop.short_name} and confirmed that {bfs_res.end_stop.short_name} is unreachable."
        )
    if bfs_res.path == dijk_res.path:
        return (
            "For this origin-destination pair, the fewest-edge path found by BFS also happens to have "
            f"the shortest geographical distance ({dijk_res.total_distance_km:.2f} km across "
            f"{dijk_res.num_edges} connection(s))."
        )
    dist_saved = round(bfs_res.total_distance_km - dijk_res.total_distance_km, 3)
    extra_edges = dijk_res.num_edges - bfs_res.num_edges
    return (
        f"BFS optimizes edge count (treating every bus connection as weight 1), finding a path with "
        f"{bfs_res.num_edges} connection(s) spanning {bfs_res.total_distance_km:.2f} km. "
        f"Dijkstra optimizes total geographical distance in kilometres, saving {dist_saved:.2f} km "
        f"({dijk_res.total_distance_km:.2f} km total) while using {extra_edges:+d} connection(s)."
    )


def create_app(graph: Optional[BusNetworkGraph] = None) -> FastAPI:
    """Build and configure the FastAPI application."""
    network = graph or load_bangalore_network()
    analytics = AnalyticsStore()
    preset_benchmarks = _compute_preset_benchmarks(network)

    app = FastAPI(
        title="Bangalore Bus Route Optimizer API",
        version="1.0.0",
        description="Graph algorithm execution and route optimization API for Bangalore's BMTC bus network.",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Expose state for testing/inspection
    app.state.network = network
    app.state.analytics = analytics

    @app.get("/api/health")
    def health_check() -> dict:
        return {
            "status": "ok",
            "city": network.metadata.city,
            "total_stops": network.metadata.total_stops,
            "total_edges": network.metadata.total_edges,
        }

    @app.get("/api/network", response_model=NetworkResponse)
    def get_network() -> NetworkResponse:
        return NetworkResponse(
            metadata=network.metadata,
            stops=network.stops,
            edges=network.edges,
        )

    @app.get("/api/dataset-info", response_model=DatasetMetadata)
    def get_dataset_info() -> DatasetMetadata:
        return network.metadata

    @app.post("/api/search", response_model=RouteSearchResponse)
    def search_route(payload: RouteSearchRequest) -> RouteSearchResponse:
        start_id = payload.start_id.strip()
        end_id = payload.end_id.strip()
        try:
            if payload.algorithm == "bfs":
                result = run_bfs(network, start_id, end_id)
            else:
                result = run_dijkstra(network, start_id, end_id)
        except StopNotFoundError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc

        analytics.record(result)
        return result

    @app.post("/api/compare", response_model=ComparisonResponse)
    def compare_algorithms(payload: CompareRequest) -> ComparisonResponse:
        start_id = payload.start_id.strip()
        end_id = payload.end_id.strip()
        try:
            bfs_res = run_bfs(network, start_id, end_id)
            dijk_res = run_dijkstra(network, start_id, end_id)
        except StopNotFoundError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc

        analytics.record(bfs_res)
        analytics.record(dijk_res)

        dist_diff = round(bfs_res.total_distance_km - dijk_res.total_distance_km, 3)
        hop_diff = dijk_res.num_edges - bfs_res.num_edges

        return ComparisonResponse(
            start_stop=bfs_res.start_stop,
            end_stop=bfs_res.end_stop,
            same_path=(bfs_res.path == dijk_res.path),
            distance_difference_km=dist_diff,
            hop_difference=hop_diff,
            explanation=_build_comparison_explanation(bfs_res, dijk_res),
            bfs=bfs_res,
            dijkstra=dijk_res,
        )

    @app.get("/api/analytics", response_model=AnalyticsResponse)
    def get_analytics() -> AnalyticsResponse:
        entries = analytics.entries
        bfs_times = [e.execution_time_ms for e in entries if e.algorithm == "bfs"]
        dijk_times = [e.execution_time_ms for e in entries if e.algorithm == "dijkstra"]

        if not bfs_times:
            bfs_times = [b["bfs_time_ms"] for b in preset_benchmarks]
        if not dijk_times:
            dijk_times = [b["dijkstra_time_ms"] for b in preset_benchmarks]

        return AnalyticsResponse(
            total_stops=network.metadata.total_stops,
            total_connections=network.metadata.total_edges,
            verified_connections=network.metadata.verified_edges,
            simulated_connections=network.metadata.simulated_edges,
            routes_searched=analytics.routes_searched,
            shortest_distance_found_km=analytics.shortest_distance_found_km,
            last_execution_time_ms=analytics.last_execution_time_ms,
            avg_bfs_time_ms=round(sum(bfs_times) / len(bfs_times), 4) if bfs_times else None,
            avg_dijkstra_time_ms=(
                round(sum(dijk_times) / len(dijk_times), 4) if dijk_times else None
            ),
            recent_searches=entries,
            preset_benchmarks=preset_benchmarks,
        )

    # Serve production frontend build if present
    frontend_dist = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
    if frontend_dist.exists() and (frontend_dist / "index.html").exists():
        assets_dir = frontend_dist / "assets"
        if assets_dir.exists():
            app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

        @app.get("/{full_path:path}", include_in_schema=False)
        def serve_spa(full_path: str) -> FileResponse:
            if full_path.startswith("api/"):
                raise HTTPException(status_code=404, detail="API endpoint not found.")
            candidate = frontend_dist / full_path
            if full_path and candidate.exists() and candidate.is_file():
                return FileResponse(candidate)
            return FileResponse(frontend_dist / "index.html")

    return app
