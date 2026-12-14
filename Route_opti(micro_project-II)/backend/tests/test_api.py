"""Integration tests for FastAPI endpoints."""

from __future__ import annotations

from pathlib import Path
import sys
import unittest

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.api import create_app  # noqa: E402


class TestFastAPIEndpoints(unittest.TestCase):
    """End-to-end API contract verification using FastAPI TestClient."""

    def setUp(self) -> None:
        self.client = TestClient(create_app())

    def test_health_and_network_endpoints(self) -> None:
        health = self.client.get("/api/health")
        self.assertEqual(health.status_code, 200)
        self.assertEqual(health.json()["status"], "ok")

        network = self.client.get("/api/network")
        self.assertEqual(network.status_code, 200)
        body = network.json()
        self.assertIn("metadata", body)
        self.assertIn("stops", body)
        self.assertIn("edges", body)
        self.assertEqual(body["metadata"]["total_stops"], len(body["stops"]))
        self.assertEqual(body["metadata"]["total_edges"], len(body["edges"]))

        info = self.client.get("/api/dataset-info")
        self.assertEqual(info.status_code, 200)
        self.assertEqual(info.json()["distance_unit"], "km")

    def test_search_endpoint_bfs_and_dijkstra(self) -> None:
        bfs_resp = self.client.post(
            "/api/search",
            json={"start_id": "KBS", "end_id": "BELL", "algorithm": "bfs"},
        )
        self.assertEqual(bfs_resp.status_code, 200)
        bfs_data = bfs_resp.json()
        self.assertEqual(bfs_data["algorithm"], "bfs")
        self.assertTrue(bfs_data["reachable"])
        self.assertGreater(len(bfs_data["steps"]), 1)

        dijk_resp = self.client.post(
            "/api/search",
            json={"start_id": "KBS", "end_id": "BELL", "algorithm": "dijkstra"},
        )
        self.assertEqual(dijk_resp.status_code, 200)
        dijk_data = dijk_resp.json()
        self.assertEqual(dijk_data["algorithm"], "dijkstra")
        self.assertTrue(dijk_data["reachable"])
        self.assertLessEqual(dijk_data["total_distance_km"], bfs_data["total_distance_km"])

    def test_compare_and_analytics_endpoints(self) -> None:
        cmp_resp = self.client.post(
            "/api/compare",
            json={"start_id": "VIJ", "end_id": "BSK"},
        )
        self.assertEqual(cmp_resp.status_code, 200)
        cmp_data = cmp_resp.json()
        self.assertFalse(cmp_data["same_path"])
        self.assertGreater(cmp_data["distance_difference_km"], 0.0)
        self.assertIn("edge count", cmp_data["explanation"].lower())

        analytics = self.client.get("/api/analytics")
        self.assertEqual(analytics.status_code, 200)
        a_data = analytics.json()
        self.assertEqual(a_data["routes_searched"], 2)
        self.assertGreaterEqual(len(a_data["recent_searches"]), 2)
        self.assertGreaterEqual(len(a_data["preset_benchmarks"]), 5)

    def test_invalid_and_unreachable_routes_via_api(self) -> None:
        bad_resp = self.client.post(
            "/api/search",
            json={"start_id": "NO_SUCH_STOP", "end_id": "KBS", "algorithm": "bfs"},
        )
        self.assertEqual(bad_resp.status_code, 404)

        bad_cmp = self.client.post(
            "/api/compare",
            json={"start_id": "KBS", "end_id": "NO_SUCH_STOP"},
        )
        self.assertEqual(bad_cmp.status_code, 404)

        unreach_resp = self.client.post(
            "/api/search",
            json={"start_id": "KBS", "end_id": "BID_SIM", "algorithm": "dijkstra"},
        )
        self.assertEqual(unreach_resp.status_code, 200)
        u_data = unreach_resp.json()
        self.assertFalse(u_data["reachable"])
        self.assertEqual(u_data["steps"][-1]["event_type"], "unreachable")


if __name__ == "__main__":
    unittest.main()
