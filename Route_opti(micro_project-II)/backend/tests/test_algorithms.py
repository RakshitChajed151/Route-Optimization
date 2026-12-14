"""Unit tests for graph construction, distance calculation, BFS, Dijkstra, and step traces."""

from __future__ import annotations

from pathlib import Path
import sys
import unittest

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.algorithms import run_bfs, run_dijkstra  # noqa: E402
from app.dataset import load_bangalore_network  # noqa: E402
from app.distance import calculate_path_distance_km, haversine_km  # noqa: E402
from app.graph import StopNotFoundError, build_graph_from_dict  # noqa: E402


class TestGraphAndAlgorithms(unittest.TestCase):
    """Test suite verifying real BFS, Dijkstra, graph construction, and traces."""

    @classmethod
    def setUpClass(cls) -> None:
        cls.network = load_bangalore_network()

    def test_dataset_loading_and_provenance(self) -> None:
        meta = self.network.metadata
        self.assertGreaterEqual(meta.total_stops, 35)
        self.assertGreaterEqual(meta.total_edges, 50)
        self.assertGreater(meta.verified_stops, 30)
        self.assertEqual(meta.simulated_stops, 2)
        self.assertEqual(meta.simulated_edges, 1)
        self.assertEqual(meta.connected_components, 2)

        # Undirected symmetry & positive edge weights
        for edge in self.network.edges:
            self.assertGreater(edge.distance_km, 0.0)
            rev = self.network.get_edge(edge.target, edge.source)
            self.assertIsNotNone(rev)
            self.assertEqual(rev.distance_km, edge.distance_km)

    def test_haversine_distance_consistency(self) -> None:
        kbs = self.network.get_stop("KBS")
        krm = self.network.get_stop("KRM")
        d = haversine_km(kbs.lat, kbs.lon, krm.lat, krm.lon)
        self.assertGreater(d, 0.5)
        self.assertLess(d, 3.0)
        edge = self.network.get_edge("KBS", "KRM")
        self.assertIsNotNone(edge)
        self.assertEqual(edge.distance_km, d)

    def test_bfs_vs_dijkstra_on_synthetic_trap_graph(self) -> None:
        """BFS must pick fewer hops (1 edge, 20 km) while Dijkstra picks shorter km (3 edges, 6 km)."""
        raw = {
            "metadata": {"dataset_name": "Synthetic Trap"},
            "stops": [
                {"id": "A", "name": "Stop A", "short_name": "A", "lat": 12.9, "lon": 77.5, "zone": "T", "hub_type": "T", "data_category": "simulated_sample"},
                {"id": "B", "name": "Stop B", "short_name": "B", "lat": 12.91, "lon": 77.51, "zone": "T", "hub_type": "T", "data_category": "simulated_sample"},
                {"id": "C", "name": "Stop C", "short_name": "C", "lat": 12.92, "lon": 77.52, "zone": "T", "hub_type": "T", "data_category": "simulated_sample"},
                {"id": "D", "name": "Stop D", "short_name": "D", "lat": 12.93, "lon": 77.53, "zone": "T", "hub_type": "T", "data_category": "simulated_sample"},
                {"id": "Z", "name": "Isolated Z", "short_name": "Z", "lat": 12.8, "lon": 77.4, "zone": "T", "hub_type": "T", "data_category": "simulated_sample"},
            ],
            "edges": [
                {"source": "A", "target": "D", "distance_km": 20.0, "data_category": "simulated_sample"},
                {"source": "A", "target": "B", "distance_km": 2.0, "data_category": "simulated_sample"},
                {"source": "B", "target": "C", "distance_km": 2.0, "data_category": "simulated_sample"},
                {"source": "C", "target": "D", "distance_km": 2.0, "data_category": "simulated_sample"},
            ],
        }
        g = build_graph_from_dict(raw)

        bfs_res = run_bfs(g, "A", "D")
        dijk_res = run_dijkstra(g, "A", "D")

        self.assertTrue(bfs_res.reachable)
        self.assertEqual(bfs_res.path, ["A", "D"])
        self.assertEqual(bfs_res.num_edges, 1)
        self.assertEqual(bfs_res.num_stops, 2)
        self.assertEqual(bfs_res.total_distance_km, 20.0)

        self.assertTrue(dijk_res.reachable)
        self.assertEqual(dijk_res.path, ["A", "B", "C", "D"])
        self.assertEqual(dijk_res.num_edges, 3)
        self.assertEqual(dijk_res.num_stops, 4)
        self.assertEqual(dijk_res.total_distance_km, 6.0)

        # Unreachable check
        unreach_bfs = run_bfs(g, "A", "Z")
        unreach_dijk = run_dijkstra(g, "A", "Z")
        self.assertFalse(unreach_bfs.reachable)
        self.assertFalse(unreach_dijk.reachable)
        self.assertEqual(unreach_bfs.steps[-1].event_type, "unreachable")
        self.assertEqual(unreach_dijk.steps[-1].event_type, "unreachable")

    def test_real_bangalore_bfs_vs_dijkstra_divergence(self) -> None:
        """Verify real Bangalore corridors where BFS (min hops) and Dijkstra (min km) diverge."""
        pairs = [("KBS", "BELL"), ("VIJ", "BSK"), ("KBS", "ITPL"), ("HEB", "SILK"), ("YPR", "ECITY")]
        diverged = False

        for start_id, end_id in pairs:
            bfs_res = run_bfs(self.network, start_id, end_id)
            dijk_res = run_dijkstra(self.network, start_id, end_id)

            self.assertTrue(bfs_res.reachable, f"BFS failed for {start_id}->{end_id}")
            self.assertTrue(dijk_res.reachable, f"Dijkstra failed for {start_id}->{end_id}")
            self.assertLessEqual(bfs_res.num_edges, dijk_res.num_edges)
            self.assertLessEqual(dijk_res.total_distance_km, bfs_res.total_distance_km + 1e-6)

            # Verify edge lookup distance matches reported total_distance_km
            edge_map = {(e.source, e.target): e.distance_km for e in self.network.edges}
            self.assertAlmostEqual(
                calculate_path_distance_km(bfs_res.path, edge_map),
                bfs_res.total_distance_km,
                places=3,
            )
            self.assertAlmostEqual(
                calculate_path_distance_km(dijk_res.path, edge_map),
                dijk_res.total_distance_km,
                places=3,
            )
            if bfs_res.path != dijk_res.path:
                diverged = True

        self.assertTrue(diverged, "Expected at least one Bangalore O-D pair with distinct BFS vs Dijkstra paths.")

    def test_step_trace_integrity(self) -> None:
        for algo_fn in (run_bfs, run_dijkstra):
            res = algo_fn(self.network, "KBS", "BELL")
            self.assertGreater(len(res.steps), 3)
            self.assertEqual(res.steps[0].event_type, "init")
            self.assertEqual(res.steps[-1].event_type, "target_found")
            self.assertEqual(res.steps[-1].optimal_path, res.path)
            self.assertEqual(
                [s.step_index for s in res.steps],
                list(range(len(res.steps))),
            )
            self.assertEqual(res.traversal_order[0], "KBS")
            self.assertEqual(res.traversal_order[-1], "BELL")

        # Dijkstra tentative distances must match optimal distance at end
        dijk_res = run_dijkstra(self.network, "KBS", "BELL")
        final_step = dijk_res.steps[-1]
        self.assertAlmostEqual(
            final_step.tentative_distances["BELL"],
            dijk_res.total_distance_km,
            places=3,
        )
        relax_steps = [s for s in dijk_res.steps if s.event_type == "relax_update"]
        self.assertGreater(len(relax_steps), 0)
        for s in relax_steps:
            self.assertIsNotNone(s.relaxation_event)
            self.assertTrue(s.relaxation_event.relaxed)
            if s.relaxation_event.previous_distance_km is not None:
                self.assertLess(
                    s.relaxation_event.candidate_distance_km,
                    s.relaxation_event.previous_distance_km,
                )

    def test_same_origin_and_destination(self) -> None:
        for algo_fn in (run_bfs, run_dijkstra):
            res = algo_fn(self.network, "KBS", "KBS")
            self.assertTrue(res.reachable)
            self.assertEqual(res.path, ["KBS"])
            self.assertEqual(res.num_stops, 1)
            self.assertEqual(res.num_edges, 0)
            self.assertEqual(res.total_distance_km, 0.0)
            self.assertEqual(res.steps[-1].event_type, "target_found")

    def test_unreachable_simulated_component(self) -> None:
        bfs_res = run_bfs(self.network, "KBS", "BID_SIM")
        dijk_res = run_dijkstra(self.network, "KBS", "BID_SIM")
        self.assertFalse(bfs_res.reachable)
        self.assertFalse(dijk_res.reachable)
        self.assertEqual(bfs_res.path, [])
        self.assertEqual(dijk_res.path, [])
        self.assertEqual(bfs_res.steps[-1].event_type, "unreachable")
        self.assertEqual(dijk_res.steps[-1].event_type, "unreachable")
        self.assertEqual(bfs_res.nodes_explored, 40)
        self.assertEqual(dijk_res.nodes_explored, 40)

        # Within the simulated isolated component, search still works
        sim_res = run_dijkstra(self.network, "BID_SIM", "RAM_SIM")
        self.assertTrue(sim_res.reachable)
        self.assertEqual(sim_res.path, ["BID_SIM", "RAM_SIM"])

    def test_invalid_stop_raises(self) -> None:
        with self.assertRaises(StopNotFoundError):
            run_bfs(self.network, "INVALID_STOP", "KBS")
        with self.assertRaises(StopNotFoundError):
            run_dijkstra(self.network, "KBS", "MISSING_STOP")


if __name__ == "__main__":
    unittest.main()
