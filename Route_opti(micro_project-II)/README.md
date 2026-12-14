# Bangalore Bus Route Optimizer

An interactive **graph algorithms visualization and transit route optimization platform** for Bengaluru's bus network, powered by a modular **Python FastAPI** graph engine and a **React + Vite + Tailwind CSS + D3.js + Leaflet + Recharts** analytics frontend.

---

## Key Features

1. **Weighted, Undirected Bangalore Bus Network Graph**
   - **42 bus stops** (40 verified real-world BMTC hubs/TTMCs + 2 clearly tagged simulated isolated test stops).
   - **66 undirected connections** (65 verified BMTC route corridors + 1 simulated isolated test edge).
   - **Edge weights** computed in **kilometres (km)** using the Haversine geographical distance formula.

2. **Two Distinct Graph Search Algorithms**
   - **Breadth-First Search (BFS):** Unweighted search using an explicit FIFO queue (`collections.deque`) that finds the path with the **minimum number of edges (hops)** and computes the resulting total geographical distance.
   - **Dijkstra's Algorithm:** Weighted shortest-path search using a min-heap priority queue (`heapq`) that finds the path with the **minimum total geographical distance (km)**.

3. **Animated Step-by-Step Algorithm Visualization (D3.js + SVG)**
   - Playback uses the **real ordered execution trace** returned by the Python backend.
   - Supports **Play**, **Pause**, **Reset**, **Step Forward**, **Step Backward**, **Step Scrubber**, and **Animation Speed Slider** (`0.25x` to `4x`).
   - Exact state color encoding:
     - **Grey:** Unvisited
     - **Yellow:** Currently exploring
     - **Blue:** Visited
     - **Green:** Optimal path
     - **Red:** Destination
   - Live inspectors for **FIFO Queue (BFS)**, **Min-Heap Priority Queue (Dijkstra)**, **Tentative Distances & Edge Relaxations**, and **Traversal Order**.
   - Supports both **Geo-Aligned Layout** and **Force-Directed Layout**, zoom/pan, and edge weight display.

4. **Synchronized Bangalore Network Map (Leaflet + OpenStreetMap)**
   - Displays all Bangalore bus stops, direct connections, explored edges, and the optimal path synchronized frame-by-frame with the animation playback.

5. **Analytics Dashboard & BFS vs Dijkstra Comparison**
   - Dashboard KPIs: Total bus stops, total connections, routes searched, shortest distance found, and execution time, plus recent search history and Recharts performance charts.
   - Dedicated **Comparison Page** with side-by-side metrics table, Recharts bar charts, and corridor benchmarks explaining edge-count vs edge-weight optimization.

6. **Documented Dataset & Provenance Transparency**
   - Clearly distinguishes `verified_bmtc_corridor` routes from `simulated_sample` nodes/edges (`BID_SIM`, `RAM_SIM` used to test unreachable-destination handling). See [DATASET.md](DATASET.md) for full details and limitations.

---

## Project Architecture

```text
backend/
  app/
    algorithms/
      bfs.py            # Real unweighted BFS + execution tracking
      dijkstra.py       # Real weighted Dijkstra (heapq) + execution tracking
    api.py              # FastAPI endpoints & analytics store
    dataset.py          # JSON dataset loader
    distance.py         # Haversine distance (km) & path sum helpers
    graph.py            # Weighted, undirected adjacency-list graph
    models.py           # Pydantic schemas for network, traces, comparison
    reconstruction.py   # Parent-pointer route reconstruction
    tracker.py          # Step-by-step execution trace recorder
  data/
    bangalore_bus_network.json
  tests/
    test_algorithms.py  # Algorithm, edge-case & trace tests
    test_api.py         # FastAPI integration tests
  main.py               # Uvicorn entry point
frontend/
  src/
    components/
      AlgorithmInspector.tsx
      BangaloreMap.tsx
      ComparisonView.tsx
      DashboardView.tsx
      DatasetView.tsx
      GraphVisualizer.tsx
      RouteSearchView.tsx
    utils/graphState.ts
    api.ts
    App.tsx
    types.ts
DATASET.md
```

---

## Running Locally

### 1. Run Backend Tests
```bash
cd backend
npm test
```

### 2. Start the Backend Server (FastAPI on port 8000)
```bash
cd backend
npm run dev
```
*(When `frontend/dist` is built, FastAPI serves both `/api/*` and the production SPA directly on `http://127.0.0.1:8000`. You can also run `python backend/main.py` directly if `python` is on your `PATH`.)*

### 3. Run Frontend Development Server (optional hot reload on port 5173)
```bash
cd frontend
npm install
npm run dev
```

### 4. Build Frontend for Production
```bash
cd frontend
npm run build
```

---

## API Endpoints

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health and dataset counts |
| `GET` | `/api/network` | Full graph metadata, stops, and undirected edges |
| `GET` | `/api/dataset-info` | Dataset provenance policy and limitations |
| `POST` | `/api/search` | Runs `bfs` or `dijkstra` and returns final route + ordered `steps` |
| `POST` | `/api/compare` | Runs both `bfs` and `dijkstra` and returns comparative analysis |
| `GET` | `/api/analytics` | Session KPIs, recent searches, and benchmark comparisons |
