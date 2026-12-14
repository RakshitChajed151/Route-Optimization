"""Dijkstra's shortest-distance algorithm with min-heap priority queue and step tracking."""

from __future__ import annotations

import heapq
import time
from typing import Optional

from ..graph import BusNetworkGraph
from ..models import (
    FrontierEntry,
    QueueOperation,
    RelaxationEvent,
    RouteSearchResponse,
)
from ..reconstruction import build_path_edge_details, path_to_edges, reconstruct_path
from ..tracker import ExecutionTracker


def _build_pq_snapshot(
    graph: BusNetworkGraph,
    heap: list[tuple[float, int, str]],
    best_dist: dict[str, Optional[float]],
    visited_set: set[str],
    parents: dict[str, Optional[str]],
) -> list[FrontierEntry]:
    """Return sorted snapshot of current priority queue entries, marking stale heap items."""
    sorted_items = sorted(heap, key=lambda item: (item[0], item[1]))
    entries: list[FrontierEntry] = []
    for dist_val, _seq, sid in sorted_items:
        current_best = best_dist.get(sid)
        is_stale = sid in visited_set or (
            current_best is not None and dist_val > current_best + 1e-9
        )
        entries.append(
            FrontierEntry(
                stop_id=sid,
                stop_name=graph.get_stop(sid).short_name,
                distance_km=round(dist_val, 3),
                parent=parents.get(sid),
                is_stale=is_stale,
            )
        )
    return entries


def run_dijkstra(
    graph: BusNetworkGraph,
    start_id: str,
    end_id: str,
) -> RouteSearchResponse:
    """Execute Dijkstra's algorithm to minimize total geographical distance in kilometres.

    Args:
        graph: Undirected weighted BusNetworkGraph with edge weights in km.
        start_id: Origin bus stop ID.
        end_id: Destination bus stop ID.

    Returns:
        RouteSearchResponse containing shortest path, total distance (km), and execution trace.
    """
    start_stop = graph.get_stop(start_id)
    end_stop = graph.get_stop(end_id)

    t0_ns = time.perf_counter_ns()
    tracker = ExecutionTracker()

    # Initialize tentative distances to None (representing +infinity) for clarity in UI trace.
    tentative_distances: dict[str, Optional[float]] = {
        stop.id: None for stop in graph.stops
    }
    tentative_distances[start_id] = 0.0
    parents: dict[str, Optional[str]] = {start_id: None}
    hop_counts: dict[str, int] = {start_id: 0}

    heap: list[tuple[float, int, str]] = []
    push_counter = 0
    heapq.heappush(heap, (0.0, push_counter, start_id))
    push_counter += 1

    visited_set: set[str] = set()
    visited_nodes: list[str] = []
    traversal_order: list[str] = []

    tracker.record(
        event_type="init",
        description=(
            f"Initialized tentative distances (origin {start_stop.short_name} = 0.00 km, "
            "all other stops = ∞) and pushed origin to min-heap."
        ),
        current_node=None,
        visited_nodes=visited_nodes,
        traversal_order=traversal_order,
        frontier=_build_pq_snapshot(
            graph, heap, tentative_distances, visited_set, parents
        ),
        tentative_distances=tentative_distances,
        hop_counts=hop_counts,
        parents=parents,
        queue_operation=QueueOperation(
            operation="push",
            stop_id=start_id,
            detail=f"Pushed ({start_stop.short_name}, 0.00 km)",
        ),
    )

    found = False
    nodes_explored = 0
    path: list[str] = []
    path_details = []
    total_km = 0.0

    while heap:
        d_u, _seq, u = heapq.heappop(heap)
        stop_u = graph.get_stop(u)

        if u in visited_set:
            tracker.record(
                event_type="skip_stale",
                description=(
                    f"Popped stale heap entry {stop_u.short_name} ({d_u:.2f} km); "
                    f"already finalized at {tentative_distances[u]:.2f} km."
                ),
                current_node=None,
                visited_nodes=visited_nodes,
                traversal_order=traversal_order,
                frontier=_build_pq_snapshot(
                    graph, heap, tentative_distances, visited_set, parents
                ),
                tentative_distances=tentative_distances,
                hop_counts=hop_counts,
                parents=parents,
                queue_operation=QueueOperation(
                    operation="skip_stale",
                    stop_id=u,
                    detail=f"Skipped stale ({stop_u.short_name}, {d_u:.2f} km)",
                ),
            )
            continue

        nodes_explored += 1
        traversal_order.append(u)

        tracker.record(
            event_type="pop_min",
            description=(
                f"Popped minimum-distance node {stop_u.short_name} "
                f"(tentative distance = {d_u:.2f} km)."
            ),
            current_node=u,
            visited_nodes=visited_nodes,
            traversal_order=traversal_order,
            frontier=_build_pq_snapshot(
                graph, heap, tentative_distances, visited_set, parents
            ),
            tentative_distances=tentative_distances,
            hop_counts=hop_counts,
            parents=parents,
            queue_operation=QueueOperation(
                operation="pop",
                stop_id=u,
                detail=f"Popped ({stop_u.short_name}, {d_u:.2f} km)",
            ),
        )

        if u == end_id:
            found = True
            visited_set.add(u)
            visited_nodes.append(u)
            path = reconstruct_path(parents, start_id, end_id)
            optimal_edges = path_to_edges(path)
            path_details, total_km = build_path_edge_details(graph, path)

            tracker.record(
                event_type="target_found",
                description=(
                    f"Destination {end_stop.short_name} finalized with shortest distance "
                    f"{total_km:.2f} km across {max(0, len(path) - 1)} connection(s)."
                ),
                current_node=u,
                visited_nodes=visited_nodes,
                traversal_order=traversal_order,
                frontier=_build_pq_snapshot(
                    graph, heap, tentative_distances, visited_set, parents
                ),
                tentative_distances=tentative_distances,
                hop_counts=hop_counts,
                parents=parents,
                optimal_path=path,
                optimal_edges=optimal_edges,
            )
            break

        for nbr in graph.neighbors(u):
            v = nbr.target_id
            if v in visited_set:
                continue

            stop_v = graph.get_stop(v)
            prev_dist = tentative_distances[v]
            candidate_dist = round(d_u + nbr.distance_km, 3)

            if prev_dist is None or candidate_dist < prev_dist:
                tentative_distances[v] = candidate_dist
                parents[v] = u
                hop_counts[v] = hop_counts[u] + 1
                heapq.heappush(heap, (candidate_dist, push_counter, v))
                push_counter += 1

                prev_label = "∞" if prev_dist is None else f"{prev_dist:.2f} km"
                tracker.record(
                    event_type="relax_update",
                    description=(
                        f"Relaxed {stop_u.short_name} -> {stop_v.short_name} "
                        f"(+{nbr.distance_km:.2f} km): updated {stop_v.short_name} "
                        f"from {prev_label} to {candidate_dist:.2f} km."
                    ),
                    current_node=u,
                    active_edge=(u, v),
                    visited_nodes=visited_nodes,
                    traversal_order=traversal_order,
                    frontier=_build_pq_snapshot(
                        graph, heap, tentative_distances, visited_set, parents
                    ),
                    tentative_distances=tentative_distances,
                    hop_counts=hop_counts,
                    parents=parents,
                    relaxation_event=RelaxationEvent(
                        from_stop=u,
                        to_stop=v,
                        edge_weight_km=nbr.distance_km,
                        previous_distance_km=prev_dist,
                        candidate_distance_km=candidate_dist,
                        relaxed=True,
                    ),
                    queue_operation=QueueOperation(
                        operation="push",
                        stop_id=v,
                        detail=f"Pushed ({stop_v.short_name}, {candidate_dist:.2f} km)",
                    ),
                )
            else:
                tracker.record(
                    event_type="no_relax",
                    description=(
                        f"Checked {stop_u.short_name} -> {stop_v.short_name} "
                        f"(+{nbr.distance_km:.2f} km): candidate {candidate_dist:.2f} km "
                        f">= current {prev_dist:.2f} km (no relaxation)."
                    ),
                    current_node=u,
                    active_edge=(u, v),
                    visited_nodes=visited_nodes,
                    traversal_order=traversal_order,
                    frontier=_build_pq_snapshot(
                        graph, heap, tentative_distances, visited_set, parents
                    ),
                    tentative_distances=tentative_distances,
                    hop_counts=hop_counts,
                    parents=parents,
                    relaxation_event=RelaxationEvent(
                        from_stop=u,
                        to_stop=v,
                        edge_weight_km=nbr.distance_km,
                        previous_distance_km=prev_dist,
                        candidate_distance_km=candidate_dist,
                        relaxed=False,
                    ),
                )

        visited_set.add(u)
        visited_nodes.append(u)

    if not found:
        tracker.record(
            event_type="unreachable",
            description=(
                f"Priority queue exhausted after finalizing {nodes_explored} stop(s). "
                f"Destination {end_stop.short_name} is unreachable from {start_stop.short_name}."
            ),
            current_node=None,
            visited_nodes=visited_nodes,
            traversal_order=traversal_order,
            frontier=[],
            tentative_distances=tentative_distances,
            hop_counts=hop_counts,
            parents=parents,
        )
        elapsed_ms = round((time.perf_counter_ns() - t0_ns) / 1_000_000.0, 4)
        return RouteSearchResponse(
            algorithm="dijkstra",
            algorithm_label="Dijkstra's Algorithm",
            optimization_goal="Minimum total geographical distance in kilometres using edge weights.",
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
        algorithm="dijkstra",
        algorithm_label="Dijkstra's Algorithm",
        optimization_goal="Minimum total geographical distance in kilometres using edge weights.",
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
