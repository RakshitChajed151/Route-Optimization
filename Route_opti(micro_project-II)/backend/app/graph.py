"""Weighted, undirected adjacency-list graph construction and querying."""

from __future__ import annotations

from collections import deque
from dataclasses import dataclass
from typing import Optional

from .distance import haversine_km
from .models import DatasetMetadata, EdgeInfo, StopInfo


@dataclass(frozen=True)
class NeighborEdge:
    """Adjacency entry representing an undirected link from a vertex to a neighbor."""

    target_id: str
    distance_km: float
    edge_id: str


class StopNotFoundError(KeyError):
    """Raised when a requested bus stop ID does not exist in the network graph."""


class BusNetworkGraph:
    """Weighted, undirected bus stop graph backed by an explicit adjacency list."""

    def __init__(
        self,
        stops: list[StopInfo],
        edges: list[EdgeInfo],
        raw_metadata: dict,
    ) -> None:
        self._stops: dict[str, StopInfo] = {}
        self._adjacency: dict[str, list[NeighborEdge]] = {}
        self._edges_by_pair: dict[tuple[str, str], EdgeInfo] = {}
        self._edges_list: list[EdgeInfo] = []

        for stop in stops:
            if stop.id in self._stops:
                raise ValueError(f"Duplicate stop ID detected: '{stop.id}'.")
            self._stops[stop.id] = stop
            self._adjacency[stop.id] = []

        for edge in edges:
            self._add_undirected_edge(edge)

        # Deterministic neighbor ordering so algorithm traces are reproducible.
        for stop_id, neighbors in self._adjacency.items():
            neighbors.sort(key=lambda n: n.target_id)
            self._stops[stop_id] = self._stops[stop_id].model_copy(
                update={"degree": len(neighbors)}
            )

        self.metadata = self._build_metadata(raw_metadata)

    def _add_undirected_edge(self, edge: EdgeInfo) -> None:
        if edge.source not in self._stops:
            raise ValueError(f"Edge '{edge.id}' references unknown source stop '{edge.source}'.")
        if edge.target not in self._stops:
            raise ValueError(f"Edge '{edge.id}' references unknown target stop '{edge.target}'.")
        if edge.source == edge.target:
            raise ValueError(f"Self-loop edge detected on stop '{edge.source}'.")
        if edge.distance_km <= 0:
            raise ValueError(
                f"Edge '{edge.id}' has non-positive distance {edge.distance_km} km."
            )

        pair = self._canonical_pair(edge.source, edge.target)
        if pair in self._edges_by_pair:
            raise ValueError(f"Duplicate undirected edge detected between '{pair[0]}' and '{pair[1]}'.")

        self._edges_by_pair[pair] = edge
        self._edges_list.append(edge)
        self._adjacency[edge.source].append(
            NeighborEdge(target_id=edge.target, distance_km=edge.distance_km, edge_id=edge.id)
        )
        self._adjacency[edge.target].append(
            NeighborEdge(target_id=edge.source, distance_km=edge.distance_km, edge_id=edge.id)
        )

    @staticmethod
    def _canonical_pair(u: str, v: str) -> tuple[str, str]:
        return (u, v) if u <= v else (v, u)

    def _build_metadata(self, raw_metadata: dict) -> DatasetMetadata:
        verified_stops = sum(
            1 for s in self._stops.values() if s.data_category == "verified_bmtc_corridor"
        )
        simulated_stops = len(self._stops) - verified_stops
        verified_edges = sum(
            1 for e in self._edges_list if e.data_category == "verified_bmtc_corridor"
        )
        simulated_edges = len(self._edges_list) - verified_edges

        return DatasetMetadata(
            dataset_name=raw_metadata.get("dataset_name", "Bangalore Bus Network"),
            version=raw_metadata.get("version", "1.0.0"),
            city=raw_metadata.get("city", "Bengaluru"),
            graph_type=raw_metadata.get("graph_type", "weighted_undirected"),
            distance_unit=raw_metadata.get("distance_unit", "km"),
            distance_method=raw_metadata.get("distance_method", "Haversine distance (km)"),
            provenance_policy=raw_metadata.get("provenance_policy", ""),
            limitations=list(raw_metadata.get("limitations", [])),
            total_stops=len(self._stops),
            total_edges=len(self._edges_list),
            verified_stops=verified_stops,
            simulated_stops=simulated_stops,
            verified_edges=verified_edges,
            simulated_edges=simulated_edges,
            connected_components=self.count_connected_components(),
        )

    def count_connected_components(self) -> int:
        """Count connected components in the undirected graph."""
        visited: set[str] = set()
        components = 0
        for stop_id in self._stops:
            if stop_id in visited:
                continue
            components += 1
            queue = deque([stop_id])
            visited.add(stop_id)
            while queue:
                curr = queue.popleft()
                for nbr in self._adjacency[curr]:
                    if nbr.target_id not in visited:
                        visited.add(nbr.target_id)
                        queue.append(nbr.target_id)
        return components

    def has_stop(self, stop_id: str) -> bool:
        """Check whether stop_id exists in the graph."""
        return stop_id in self._stops

    def get_stop(self, stop_id: str) -> StopInfo:
        """Return StopInfo for stop_id or raise StopNotFoundError."""
        if stop_id not in self._stops:
            raise StopNotFoundError(f"Invalid bus stop ID: '{stop_id}'.")
        return self._stops[stop_id]

    def get_edge(self, u: str, v: str) -> Optional[EdgeInfo]:
        """Return the EdgeInfo between u and v if directly connected, else None."""
        return self._edges_by_pair.get(self._canonical_pair(u, v))

    def neighbors(self, stop_id: str) -> list[NeighborEdge]:
        """Return all incident neighbors for stop_id from the adjacency list."""
        if stop_id not in self._adjacency:
            raise StopNotFoundError(f"Invalid bus stop ID: '{stop_id}'.")
        return self._adjacency[stop_id]

    @property
    def stops(self) -> list[StopInfo]:
        """Return all stops sorted alphabetically by full name."""
        return sorted(self._stops.values(), key=lambda s: s.name)

    @property
    def edges(self) -> list[EdgeInfo]:
        """Return all undirected edges in insertion order."""
        return list(self._edges_list)

    @property
    def adjacency_list(self) -> dict[str, list[NeighborEdge]]:
        """Expose a shallow copy of the adjacency list."""
        return {k: list(v) for k, v in self._adjacency.items()}


def build_graph_from_dict(raw_data: dict) -> BusNetworkGraph:
    """Construct a BusNetworkGraph from a parsed JSON dictionary, computing km edge weights."""
    stops_raw = raw_data.get("stops", [])
    edges_raw = raw_data.get("edges", [])
    metadata_raw = raw_data.get("metadata", {})

    stops = [StopInfo(**s) for s in stops_raw]
    stop_map = {s.id: s for s in stops}

    edges: list[EdgeInfo] = []
    for idx, e in enumerate(edges_raw):
        src = e["source"]
        dst = e["target"]
        if src not in stop_map or dst not in stop_map:
            raise ValueError(f"Edge #{idx} references missing stop: {src} -> {dst}")

        # Always compute consistent geographical Haversine distance in km unless explicit override
        distance_km = e.get("distance_km")
        if distance_km is None:
            distance_km = haversine_km(
                stop_map[src].lat,
                stop_map[src].lon,
                stop_map[dst].lat,
                stop_map[dst].lon,
            )

        edge_id = e.get("id") or f"{min(src, dst)}__{max(src, dst)}"
        edges.append(
            EdgeInfo(
                id=edge_id,
                source=src,
                target=dst,
                distance_km=float(distance_km),
                bmtc_routes=list(e.get("bmtc_routes", [])),
                corridor=e.get("corridor", ""),
                data_category=e.get("data_category", "verified_bmtc_corridor"),
                provenance_note=e.get("provenance_note", ""),
            )
        )

    return BusNetworkGraph(stops=stops, edges=edges, raw_metadata=metadata_raw)
