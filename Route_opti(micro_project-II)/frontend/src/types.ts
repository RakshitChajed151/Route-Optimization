export type DataCategory = "verified_bmtc_corridor" | "simulated_sample";
export type AlgorithmName = "bfs" | "dijkstra";

export type StepEventType =
  | "init"
  | "dequeue"
  | "pop_min"
  | "skip_stale"
  | "visit_neighbor"
  | "enqueue"
  | "relax_update"
  | "no_relax"
  | "target_found"
  | "unreachable"
  | "complete";

export interface StopInfo {
  id: string;
  name: string;
  short_name: string;
  lat: number;
  lon: number;
  zone: string;
  hub_type: string;
  data_category: DataCategory;
  notes: string;
  degree: number;
}

export interface EdgeInfo {
  id: string;
  source: string;
  target: string;
  distance_km: number;
  bmtc_routes: string[];
  corridor: string;
  data_category: DataCategory;
  provenance_note: string;
}

export interface DatasetMetadata {
  dataset_name: string;
  version: string;
  city: string;
  graph_type: string;
  distance_unit: string;
  distance_method: string;
  provenance_policy: string;
  limitations: string[];
  total_stops: number;
  total_edges: number;
  verified_stops: number;
  simulated_stops: number;
  verified_edges: number;
  simulated_edges: number;
  connected_components: number;
}

export interface NetworkResponse {
  metadata: DatasetMetadata;
  stops: StopInfo[];
  edges: EdgeInfo[];
}

export interface FrontierEntry {
  stop_id: string;
  stop_name: string;
  depth: number | null;
  distance_km: number | null;
  parent: string | null;
  is_stale: boolean;
}

export interface RelaxationEvent {
  from_stop: string;
  to_stop: string;
  edge_weight_km: number;
  previous_distance_km: number | null;
  candidate_distance_km: number;
  relaxed: boolean;
}

export interface QueueOperation {
  operation: "enqueue" | "dequeue" | "push" | "pop" | "skip_stale";
  stop_id: string;
  detail: string;
}

export interface AlgorithmStep {
  step_index: number;
  event_type: StepEventType;
  description: string;
  current_node: string | null;
  active_edge: [string, string] | null;
  visited_nodes: string[];
  explored_edges: [string, string][];
  traversal_order: string[];
  frontier: FrontierEntry[];
  tentative_distances: Record<string, number | null>;
  hop_counts: Record<string, number>;
  parents: Record<string, string | null>;
  relaxation_event: RelaxationEvent | null;
  queue_operation: QueueOperation | null;
  optimal_path: string[];
  optimal_edges: [string, string][];
}

export interface PathEdgeDetail {
  from_stop: string;
  to_stop: string;
  from_name: string;
  to_name: string;
  distance_km: number;
  bmtc_routes: string[];
  corridor: string;
  data_category: DataCategory;
}

export interface RouteSearchResponse {
  algorithm: AlgorithmName;
  algorithm_label: string;
  optimization_goal: string;
  start_stop: StopInfo;
  end_stop: StopInfo;
  reachable: boolean;
  path: string[];
  path_stops: StopInfo[];
  edges_in_path: PathEdgeDetail[];
  total_distance_km: number;
  num_stops: number;
  num_edges: number;
  nodes_explored: number;
  edges_explored: number;
  traversal_order: string[];
  execution_time_ms: number;
  steps: AlgorithmStep[];
  error_message: string | null;
}

export interface ComparisonResponse {
  start_stop: StopInfo;
  end_stop: StopInfo;
  same_path: boolean;
  distance_difference_km: number;
  hop_difference: number;
  explanation: string;
  bfs: RouteSearchResponse;
  dijkstra: RouteSearchResponse;
}

export interface SearchHistoryEntry {
  id: string;
  timestamp: string;
  start_id: string;
  start_name: string;
  end_id: string;
  end_name: string;
  algorithm: AlgorithmName;
  reachable: boolean;
  total_distance_km: number;
  num_stops: number;
  num_edges: number;
  nodes_explored: number;
  edges_explored: number;
  execution_time_ms: number;
}

export interface PresetBenchmark {
  label: string;
  start_id: string;
  end_id: string;
  bfs_distance_km: number;
  dijkstra_distance_km: number;
  bfs_stops: number;
  dijkstra_stops: number;
  bfs_edges: number;
  dijkstra_edges: number;
  bfs_nodes_explored: number;
  dijkstra_nodes_explored: number;
  bfs_edges_explored: number;
  dijkstra_edges_explored: number;
  bfs_time_ms: number;
  dijkstra_time_ms: number;
  same_path: boolean;
}

export interface AnalyticsResponse {
  total_stops: number;
  total_connections: number;
  verified_connections: number;
  simulated_connections: number;
  routes_searched: number;
  shortest_distance_found_km: number | null;
  last_execution_time_ms: number | null;
  avg_bfs_time_ms: number | null;
  avg_dijkstra_time_ms: number | null;
  recent_searches: SearchHistoryEntry[];
  preset_benchmarks: PresetBenchmark[];
}
