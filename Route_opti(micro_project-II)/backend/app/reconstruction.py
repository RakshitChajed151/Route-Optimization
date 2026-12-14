"""Route reconstruction helpers from parent maps."""

from __future__ import annotations

from typing import TYPE_CHECKING, Mapping, Optional

from .distance import calculate_path_distance_km
from .models import PathEdgeDetail

if TYPE_CHECKING:
    from .graph import BusNetworkGraph


def reconstruct_path(
    parents: Mapping[str, Optional[str]],
    start_id: str,
    end_id: str,
) -> list[str]:
    """Reconstruct an ordered stop ID path from start_id to end_id using parent pointers.

    Returns an empty list if end_id was never reached (unless start_id == end_id).
    """
    if start_id == end_id:
        return [start_id]

    if end_id not in parents:
        return []

    path: list[str] = []
    cursor: Optional[str] = end_id
    seen: set[str] = set()

    while cursor is not None:
        if cursor in seen:
            raise ValueError("Cycle detected in parent map during route reconstruction.")
        seen.add(cursor)
        path.append(cursor)
        if cursor == start_id:
            break
        cursor = parents.get(cursor)

    if not path or path[-1] != start_id:
        return []

    path.reverse()
    return path


def path_to_edges(path: list[str]) -> list[tuple[str, str]]:
    """Convert an ordered node path into consecutive (u, v) edge tuples."""
    if len(path) <= 1:
        return []
    return list(zip(path, path[1:]))


def build_path_edge_details(
    graph: BusNetworkGraph,
    path: list[str],
) -> tuple[list[PathEdgeDetail], float]:
    """Build detailed segment descriptions and verify total km distance along a path."""
    details: list[PathEdgeDetail] = []
    edge_lookup: dict[tuple[str, str], float] = {}

    for u, v in path_to_edges(path):
        edge = graph.get_edge(u, v)
        if edge is None:
            raise ValueError(f"Missing graph edge between '{u}' and '{v}'.")
        stop_u = graph.get_stop(u)
        stop_v = graph.get_stop(v)
        edge_lookup[(u, v)] = edge.distance_km
        details.append(
            PathEdgeDetail(
                from_stop=u,
                to_stop=v,
                from_name=stop_u.short_name,
                to_name=stop_v.short_name,
                distance_km=edge.distance_km,
                bmtc_routes=list(edge.bmtc_routes),
                corridor=edge.corridor,
                data_category=edge.data_category,
            )
        )

    total_km = calculate_path_distance_km(path, edge_lookup)
    return details, total_km
