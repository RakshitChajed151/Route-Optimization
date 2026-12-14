"""Execution step tracker for recording real-time BFS and Dijkstra state transitions."""

from __future__ import annotations

from typing import Optional

from .models import (
    AlgorithmStep,
    FrontierEntry,
    QueueOperation,
    RelaxationEvent,
    StepEventType,
)


def canonical_edge(u: str, v: str) -> tuple[str, str]:
    """Return a canonical undirected edge pair ordered lexicographically."""
    return (u, v) if u <= v else (v, u)


class ExecutionTracker:
    """Records immutable step-by-step snapshots of graph search execution."""

    def __init__(self) -> None:
        self.steps: list[AlgorithmStep] = []
        self._explored_edges_order: list[tuple[str, str]] = []
        self._explored_edges_set: set[tuple[str, str]] = set()
        self.nodes_explored_count: int = 0

    def mark_edge_explored(self, u: str, v: str) -> None:
        """Register an undirected edge as explored without duplicating it."""
        edge = canonical_edge(u, v)
        if edge not in self._explored_edges_set:
            self._explored_edges_set.add(edge)
            self._explored_edges_order.append(edge)

    @property
    def unique_edges_explored(self) -> int:
        """Return count of distinct undirected edges examined so far."""
        return len(self._explored_edges_set)

    def record(
        self,
        *,
        event_type: StepEventType,
        description: str,
        current_node: Optional[str] = None,
        active_edge: Optional[tuple[str, str]] = None,
        visited_nodes: list[str],
        traversal_order: list[str],
        frontier: list[FrontierEntry],
        tentative_distances: Optional[dict[str, Optional[float]]] = None,
        hop_counts: Optional[dict[str, int]] = None,
        parents: Optional[dict[str, Optional[str]]] = None,
        relaxation_event: Optional[RelaxationEvent] = None,
        queue_operation: Optional[QueueOperation] = None,
        optimal_path: Optional[list[str]] = None,
        optimal_edges: Optional[list[tuple[str, str]]] = None,
    ) -> AlgorithmStep:
        """Append a deep-copied execution snapshot to the ordered step trace."""
        if active_edge is not None:
            self.mark_edge_explored(active_edge[0], active_edge[1])

        step = AlgorithmStep(
            step_index=len(self.steps),
            event_type=event_type,
            description=description,
            current_node=current_node,
            active_edge=active_edge,
            visited_nodes=list(visited_nodes),
            explored_edges=list(self._explored_edges_order),
            traversal_order=list(traversal_order),
            frontier=[entry.model_copy() for entry in frontier],
            tentative_distances=dict(tentative_distances or {}),
            hop_counts=dict(hop_counts or {}),
            parents=dict(parents or {}),
            relaxation_event=relaxation_event.model_copy() if relaxation_event else None,
            queue_operation=queue_operation.model_copy() if queue_operation else None,
            optimal_path=list(optimal_path or []),
            optimal_edges=list(optimal_edges or []),
        )
        self.steps.append(step)
        return step
