"""Pydantic data models for graph entities, algorithm traces, and API responses."""

from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field

DataCategory = Literal["verified_bmtc_corridor", "simulated_sample"]
AlgorithmName = Literal["bfs", "dijkstra"]
StepEventType = Literal[
    "init",
    "dequeue",
    "pop_min",
    "skip_stale",
    "visit_neighbor",
    "enqueue",
    "relax_update",
    "no_relax",
    "target_found",
    "unreachable",
    "complete",
]


class StopInfo(BaseModel):
    """Bus stop vertex metadata."""

    id: str
    name: str
    short_name: str
    lat: float
    lon: float
    zone: str
    hub_type: str
    data_category: DataCategory
    notes: str = ""
    degree: int = 0


class EdgeInfo(BaseModel):
    """Undirected bus network connection metadata."""

    id: str
    source: str
    target: str
    distance_km: float
    bmtc_routes: list[str] = Field(default_factory=list)
    corridor: str = ""
    data_category: DataCategory
    provenance_note: str = ""


class DatasetMetadata(BaseModel):
    """Dataset documentation and provenance summary."""

    dataset_name: str
    version: str
    city: str
    graph_type: str
    distance_unit: str
    distance_method: str
    provenance_policy: str
    limitations: list[str]
    total_stops: int
    total_edges: int
    verified_stops: int
    simulated_stops: int
    verified_edges: int
    simulated_edges: int
    connected_components: int


class NetworkResponse(BaseModel):
    """Full graph representation returned to the frontend."""

    metadata: DatasetMetadata
    stops: list[StopInfo]
    edges: list[EdgeInfo]


class FrontierEntry(BaseModel):
    """Snapshot entry in the BFS queue or Dijkstra min-heap priority queue."""

    stop_id: str
    stop_name: str
    depth: Optional[int] = None
    distance_km: Optional[float] = None
    parent: Optional[str] = None
    is_stale: bool = False


class RelaxationEvent(BaseModel):
    """Details of a Dijkstra edge relaxation attempt."""

    from_stop: str
    to_stop: str
    edge_weight_km: float
    previous_distance_km: Optional[float] = None
    candidate_distance_km: float
    relaxed: bool


class QueueOperation(BaseModel):
    """Structured queue or priority-queue operation recorded at a step."""

    operation: Literal["enqueue", "dequeue", "push", "pop", "skip_stale"]
    stop_id: str
    detail: str


class AlgorithmStep(BaseModel):
    """Single recorded step from actual BFS or Dijkstra execution."""

    step_index: int
    event_type: StepEventType
    description: str
    current_node: Optional[str] = None
    active_edge: Optional[tuple[str, str]] = None
    visited_nodes: list[str] = Field(default_factory=list)
    explored_edges: list[tuple[str, str]] = Field(default_factory=list)
    traversal_order: list[str] = Field(default_factory=list)
    frontier: list[FrontierEntry] = Field(default_factory=list)
    tentative_distances: dict[str, Optional[float]] = Field(default_factory=dict)
    hop_counts: dict[str, int] = Field(default_factory=dict)
    parents: dict[str, Optional[str]] = Field(default_factory=dict)
    relaxation_event: Optional[RelaxationEvent] = None
    queue_operation: Optional[QueueOperation] = None
    optimal_path: list[str] = Field(default_factory=list)
    optimal_edges: list[tuple[str, str]] = Field(default_factory=list)


class PathEdgeDetail(BaseModel):
    """Detailed segment along the reconstructed route."""

    from_stop: str
    to_stop: str
    from_name: str
    to_name: str
    distance_km: float
    bmtc_routes: list[str] = Field(default_factory=list)
    corridor: str = ""
    data_category: DataCategory


class RouteSearchRequest(BaseModel):
    """Request payload for running BFS or Dijkstra."""

    start_id: str = Field(..., min_length=1)
    end_id: str = Field(..., min_length=1)
    algorithm: AlgorithmName = "dijkstra"


class CompareRequest(BaseModel):
    """Request payload for comparing BFS and Dijkstra on the same O-D pair."""

    start_id: str = Field(..., min_length=1)
    end_id: str = Field(..., min_length=1)


class RouteSearchResponse(BaseModel):
    """Complete result and execution trace for one algorithm run."""

    algorithm: AlgorithmName
    algorithm_label: str
    optimization_goal: str
    start_stop: StopInfo
    end_stop: StopInfo
    reachable: bool
    path: list[str]
    path_stops: list[StopInfo]
    edges_in_path: list[PathEdgeDetail]
    total_distance_km: float
    num_stops: int
    num_edges: int
    nodes_explored: int
    edges_explored: int
    traversal_order: list[str]
    execution_time_ms: float
    steps: list[AlgorithmStep]
    error_message: Optional[str] = None


class AlgorithmComparisonMetric(BaseModel):
    """Summary metrics for one algorithm in a comparison view."""

    algorithm: AlgorithmName
    algorithm_label: str
    optimization_goal: str
    reachable: bool
    num_stops: int
    num_edges: int
    total_distance_km: float
    nodes_explored: int
    edges_explored: int
    execution_time_ms: float
    path: list[str]
    path_names: list[str]


class ComparisonResponse(BaseModel):
    """Side-by-side comparison of BFS and Dijkstra for a given origin and destination."""

    start_stop: StopInfo
    end_stop: StopInfo
    same_path: bool
    distance_difference_km: float
    hop_difference: int
    explanation: str
    bfs: RouteSearchResponse
    dijkstra: RouteSearchResponse


class SearchHistoryEntry(BaseModel):
    """Logged route search entry for the analytics dashboard."""

    id: str
    timestamp: str
    start_id: str
    start_name: str
    end_id: str
    end_name: str
    algorithm: AlgorithmName
    reachable: bool
    total_distance_km: float
    num_stops: int
    num_edges: int
    nodes_explored: int
    edges_explored: int
    execution_time_ms: float


class AnalyticsResponse(BaseModel):
    """Aggregated analytics for the dashboard."""

    total_stops: int
    total_connections: int
    verified_connections: int
    simulated_connections: int
    routes_searched: int
    shortest_distance_found_km: Optional[float] = None
    last_execution_time_ms: Optional[float] = None
    avg_bfs_time_ms: Optional[float] = None
    avg_dijkstra_time_ms: Optional[float] = None
    recent_searches: list[SearchHistoryEntry] = Field(default_factory=list)
    preset_benchmarks: list[dict] = Field(default_factory=list)
