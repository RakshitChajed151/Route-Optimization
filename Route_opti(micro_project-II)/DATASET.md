# Bangalore Bus Network Dataset & Provenance Documentation

## Overview

The **Bangalore Bus Route Optimizer** models Bengaluru's bus transit system as a **weighted, undirected graph** $G = (V, E)$:
- **Vertices ($V$):** 42 transit stops (40 real-world Bengaluru BMTC hubs/TTMC junctions + 2 clearly tagged simulated isolated test stops).
- **Edges ($E$):** 66 undirected connections (65 verified BMTC hub-to-hub corridor links + 1 simulated isolated test link).
- **Edge Weights:** Geographical great-circle distance in **kilometres (km)** computed via the Haversine formula ($R = 6371.0\text{ km}$) from WGS84 stop coordinates.

---

## Verified Real-World BMTC Corridor Data vs Simulated Data

This project strictly separates verified real-world route corridors from simulated sample data via the `data_category` attribute on every stop and edge:

### 1. Verified BMTC Corridor Data (`verified_bmtc_corridor`)
- **40 stops** representing major Bengaluru bus stations, Traffic and Transit Management Centres (TTMCs), and arterial interchanges (e.g., Kempegowda Bus Station / Majestic, Shivajinagar, Shantinagar TTMC, Koramangala TTMC, Central Silk Board, Banashankari TTMC, Jayanagar 4th Block TTMC, Kengeri TTMC, Yeshwanthpur TTMC, Hebbal Bridge, Whitefield TTMC, ITPL, Electronic City, Kempegowda International Airport).
- **65 edges** corresponding to consecutive major-hub sequences along documented BMTC bus routes, including:
  - **Outer Ring Road (ORR) Trunk Fleet:** `V-500D`, `500A`, `500CA`, `500`
  - **East / Whitefield Corridors:** `335E`, `305D`, `201R`, `314`
  - **South / Bannerghatta / Electronic City Corridors:** `356C`, `365`, `600F`, `215`
  - **West / North-West / Orbital Routes:** `401K`, `248`, `252`, `276`, `375D`, `225C`, `226`, `80`
  - **Central / North / Airport Services:** `KIA-7A`, `KIA-9`, `94E`, `141K`, `166`, `284`, `298M`, `290E`

Every verified edge records the specific `bmtc_routes`, `corridor`, and `provenance_note` in `backend/data/bangalore_bus_network.json`.

### 2. Simulated / Sample Data (`simulated_sample`)
- **2 stops:** `BID_SIM` (*Bidadi Test Depot [Simulated Isolated]*) and `RAM_SIM` (*Ramanagara Outpost [Simulated Isolated]*).
- **1 edge:** `BID_SIM <-> RAM_SIM` (`SIMULATED-TEST`).
- **Purpose:** These synthetic outstation nodes form a separate disconnected component ($2$ components total across the graph) so users and evaluators can test **unreachable-destination** behavior from any main Bengaluru stop without artificially breaking connectivity between real BMTC hubs. They are clearly labeled `[Simulated]` in dropdowns, amber-badged in tables/panels, and never presented as real BMTC routes.

---

## Dataset Limitations

1. **Major-Hub Abstraction:** Edges represent inter-hub corridor links along documented BMTC routes. Intermediate local stops between major hubs are omitted for topological clarity and step-by-step visualization readability.
2. **Undirected Graph Approximation:** Real-world BMTC routes occasionally traverse one-way inner-city loops or directional flyover ramps. Here, connections are modeled symmetrically ($w(u, v) = w(v, u)$).
3. **Haversine Distance vs Road Odometer Distance:** Edge weights represent great-circle geographical distance (km) between WGS84 coordinates rather than street-network driving distance or GPS odometer mileage.
4. **No Temporal, Frequency, or Transfer Constraints:** Consistent with pure graph optimization requirements, no timetable wait times, bus frequencies, peak-hour congestion weights, or ticket fares are included. BFS strictly minimizes edge count (hops); Dijkstra strictly minimizes total geographical distance (km).
5. **Coordinate Precision:** Stop coordinates correspond to approximate hub/junction centroids across Bengaluru.
