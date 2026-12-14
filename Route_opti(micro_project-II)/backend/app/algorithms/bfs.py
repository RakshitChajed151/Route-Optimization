"""Breadth-First Search (BFS) shortest-edge route optimizer with execution tracking."""

from __future__ import annotations

from collections import deque
import time
from typing import Optional

from ..graph import BusNetworkGraph
from ..models import FrontierEntry, QueueOperation, RouteSearchResponse
from ..reconstruction import build_path_edge_details, path_to_edges, reconstruct_path
from ..tracker import ExecutionTracker


def _build_queue_snapshot(
    graph: BusNetworkGraph,
    queue: deque[str],
    hop_counts: dict[str, int],
    cumulative_km: dict[str, float],
    parents: dict[str, Optional[str]],
) -> list[FrontierEntry]:
    return [
        FrontierEntry(
            stop_id=sid,
            stop_name=graph.get_stop(sid).short_name,
            depth=hop_counts[sid],
            distance_km=cumulative_km[sid],
            parent=parents.get(sid),
        )
        for sid in queue
    ]


def run_bfs(
    graph: BusNetworkGraph,
    start_id: str,
    end_id: str,
) -> RouteSearchResponse:
    """Execute unweighted BFS on the bus graph to minimize the number of edges (hops).

    Args:
        graph: Undirected weighted BusNetworkGraph (BFS ignores weights during search,
            then computes the actual geographical distance of the resulting path).
        start_id: Origin bus stop ID.
        end_id: Destination bus stop ID.

    Returns:
        RouteSearchResponse containing the optimal path, metrics, and ordered execution steps.
    """
    start_stop = graph.get_stop(start_id)
    end_stop = graph.get_stop(end_id)

    t0_ns = time.perf_counter_ns()
    tracker = ExecutionTracker()

    queue: deque[str] = deque([start_id])
    discovered: set[str] = {start_id}
    visited_nodes: list[str] = []
    traversal_order: list[str] = []
    parents: dict[str, Optional[str]] = {start_id: None}
    hop_counts: dict[str, int] = {start_id: 0}
    cumulative_km: dict[str, Optional[float]] = {start_id: 0.0}

    tracker.record(
        event_type="init",
        description=f"Initialized FIFO queue with origin {start_stop.short_name} (0 hops).",
        current_node=None,
        visited_nodes=visited_nodes,
        traversal_order=traversal_order,
        frontier=_build_queue_snapshot(graph, queue, hop_counts, cumulative_km, parents),
        tentative_distances=cumulative_km,
        hop_counts=hop_counts,
        parents=parents,
        queue_operation=QueueOperation(
            operation="enqueue",
            stop_id=start_id,
            detail=f"Enqueued {start_stop.short_name} (depth 0)",
        ),
    )

    found = False
    nodes_explored = 0

    while queue:
        u = queue.popleft()
        stop_u = graph.get_stop(u)
        nodes_explored += 1
        traversal_order.append(u)

        tracker.record(
            event_type="dequeue",
            description=f"Dequeued {stop_u.short_name} (hop {hop_counts[u]}, cumulative {cumulative_km[u]:.2f} km).",
            current_node=u,
            visited_nodes=visited_nodes,
            traversal_order=traversal_order,
            frontier=_build_queue_snapshot(graph, queue, hop_counts, cumulative_km, parents),
            tentative_distances=cumulative_km,
            hop_counts=hop_counts,
            parents=parents,
            queue_operation=QueueOperation(
                operation="dequeue",
                stop_id=u,
                detail=f"Dequeued {stop_u.short_name} at hop {hop_counts[u]}",
            ),
        )

        if u == end_id:
            found = True
            visited_nodes.append(u)
            path = reconstruct_path(parents, start_id, end_id)
            optimal_edges = path_to_edges(path)
            path_details, total_km = build_path_edge_details(graph, path)

            tracker.record(
                event_type="target_found",
                description=(
                    f"Destination {end_stop.short_name} reached in {max(0, len(path) - 1)} "
                    f"connection(s) ({total_km:.2f} km)."
                ),
                current_node=u,
                visited_nodes=visited_nodes,
                traversal_order=traversal_order,
                frontier=_build_queue_snapshot(graph, queue, hop_counts, cumulative_km, parents),
                tentative_distances=cumulative_km,
                hop_counts=hop_counts,
                parents=parents,
                optimal_path=path,
                optimal_edges=optimal_edges,
            )
            break

        for nbr in graph.neighbors(u):
            v = nbr.target_id
            stop_v = graph.get_stop(v)

            if v not in discovered:
                discovered.add(v)
                parents[v] = u
                hop_counts[v] = hop_counts[u] + 1
                cumulative_km[v] = round((cumulative_km[u] or 0.0) + nbr.distance_km, 3)
                queue.append(v)

                tracker.record(
                    event_type="enqueue",
                    description=(
                        f"Explored {stop_u.short_name} -> {stop_v.short_name}: "
                        f"enqueued {stop_v.short_name} at hop {hop_counts[v]}."
                    ),
                    current_node=u,
                    active_edge=(u, v),
                    visited_nodes=visited_nodes,
                    traversal_order=traversal_order,
                    frontier=_build_queue_snapshot(
                        graph, queue, hop_counts, cumulative_km, parents
                    ),
                    tentative_distances=cumulative_km,
                    hop_counts=hop_counts,
                    parents=parents,
                    queue_operation=QueueOperation(
                        operation="enqueue",
                        stop_id=v,
                        detail=f"Enqueued {stop_v.short_name} (hop {hop_counts[v]})",
                    ),
                )
            elif v != parents.get(u):
                tracker.record(
                    event_type="visit_neighbor",
                    description=(
                        f"Checked {stop_u.short_name} -> {stop_v.short_name}: "
                        f"{stop_v.short_name} already discovered (hop {hop_counts[v]})."
                    ),
                    current_node=u,
                    active_edge=(u, v),
                    visited_nodes=visited_nodes,
                    traversal_order=traversal_order,
                    frontier=_build_queue_snapshot(
                        graph, queue, hop_counts, cumulative_km, parents
                    ),
                    tentative_distances=cumulative_km,
                    hop_counts=hop_counts,
                    parents=parents,
                )

        visited_nodes.append(u)

    if not found:
        tracker.record(
            event_type="unreachable",
            description=(
                f"Queue exhausted after exploring {nodes_explored} stop(s). "
                f"Destination {end_stop.short_name} is unreachable from {start_stop.short_name}."
            ),
            current_node=None,
            visited_nodes=visited_nodes,
            traversal_order=traversal_order,
            frontier=[],
            tentative_distances=cumulative_km,
            hop_counts=hop_counts,
            parents=parents,
        )
        elapsed_ms = round((time.perf_counter_ns() - t0_ns) / 1_000_000.0, 4)
        return RouteSearchResponse(
            algorithm="bfs",
            algorithm_label="Breadth-First Search (BFS)",
            optimization_goal="Minimum number of edges (connections/hops), treating every edge equally.",
            start_stop=start_stop,
            end_stop=end_stop,
            reachable=False,
            path=[],
            path_stops=[],
            edges_in_path=[],
            total_distance_km=0.0,
            num_stops=0,
            num_edges=0,
            nodes_explored=nodes_explored,
            edges_explored=tracker.unique_edges_explored,
            traversal_order=traversal_order,
            execution_time_ms=elapsed_ms,
            steps=tracker.steps,
            error_message=(
                f"No bus route connects {start_stop.name} to {end_stop.name} in the active graph."
            ),
        )

    elapsed_ms = round((time.perf_counter_ns() - t0_ns) / 1_000_000.0, 4)
    path_stops = [graph.get_stop(sid) for sid in path]

    return RouteSearchResponse(
        algorithm="bfs",
        algorithm_label="Breadth-First Search (BFS)",
        optimization_goal="Minimum number of edges (connections/hops), treating every edge equally.",
        start_stop=start_stop,
        end_stop=end_stop,
        reachable=True,
        path=path,
        path_stops=path_stops,
        edges_in_path=path_details,
        total_distance_km=total_km,
        num_stops=len(path),
        num_edges=max(0, len(path) - 1),
        nodes_explored=nodes_explored,
        edges_explored=tracker.unique_edges_explored,
        traversal_order=traversal_order,
        execution_time_ms=elapsed_ms,
        steps=tracker.steps,
        error_message=None,
    )
