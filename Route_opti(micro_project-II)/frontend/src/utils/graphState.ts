import type { AlgorithmStep } from "../types";

export const ALGO_COLORS = {
  unvisited: {
    fill: "#94a3b8",
    stroke: "#475569",
    label: "Unvisited",
  },
  exploring: {
    fill: "#facc15",
    stroke: "#a16207",
    label: "Currently Exploring",
  },
  visited: {
    fill: "#2563eb",
    stroke: "#1d4ed8",
    label: "Visited",
  },
  optimal: {
    fill: "#10b981",
    stroke: "#047857",
    label: "Optimal Path",
  },
  destination: {
    fill: "#ef4444",
    stroke: "#b91c1c",
    label: "Destination",
  },
} as const;

export type NodeVisualState =
  | "unvisited"
  | "exploring"
  | "visited"
  | "optimal"
  | "destination";

export type EdgeVisualState = "unvisited" | "explored" | "active" | "optimal";

export function canonicalEdgeKey(u: string, v: string): string {
  return u < v ? `${u}__${v}` : `${v}__${u}`;
}

export interface DerivedStepSets {
  visitedSet: Set<string>;
  frontierSet: Set<string>;
  exploredEdgeSet: Set<string>;
  optimalNodeSet: Set<string>;
  optimalEdgeSet: Set<string>;
  activeEdgeKey: string | null;
}

export function deriveStepSets(step: AlgorithmStep | null): DerivedStepSets {
  if (!step) {
    return {
      visitedSet: new Set<string>(),
      frontierSet: new Set<string>(),
      exploredEdgeSet: new Set<string>(),
      optimalNodeSet: new Set<string>(),
      optimalEdgeSet: new Set<string>(),
      activeEdgeKey: null,
    };
  }

  const visitedSet = new Set(step.visited_nodes);
  const frontierSet = new Set(
    step.frontier.filter((f) => !f.is_stale).map((f) => f.stop_id)
  );
  const exploredEdgeSet = new Set(
    step.explored_edges.map(([u, v]) => canonicalEdgeKey(u, v))
  );
  const optimalNodeSet = new Set(step.optimal_path);
  const optimalEdgeSet = new Set(
    step.optimal_edges.map(([u, v]) => canonicalEdgeKey(u, v))
  );
  const activeEdgeKey = step.active_edge
    ? canonicalEdgeKey(step.active_edge[0], step.active_edge[1])
    : null;

  return {
    visitedSet,
    frontierSet,
    exploredEdgeSet,
    optimalNodeSet,
    optimalEdgeSet,
    activeEdgeKey,
  };
}

export function resolveNodeVisual(
  stopId: string,
  endId: string,
  step: AlgorithmStep | null,
  sets: DerivedStepSets
): {
  state: NodeVisualState;
  fill: string;
  stroke: string;
  outerRing: string | null;
} {
  const isDestination = stopId === endId;
  const isExploring = step?.current_node === stopId;
  const hasOptimal = sets.optimalNodeSet.size > 0;

  if (hasOptimal && sets.optimalNodeSet.has(stopId)) {
    if (isDestination) {
      return {
        state: "destination",
        fill: ALGO_COLORS.destination.fill,
        stroke: ALGO_COLORS.destination.stroke,
        outerRing: ALGO_COLORS.optimal.fill,
      };
    }
    return {
      state: "optimal",
      fill: ALGO_COLORS.optimal.fill,
      stroke: ALGO_COLORS.optimal.stroke,
      outerRing: null,
    };
  }

  if (isExploring) {
    return {
      state: "exploring",
      fill: ALGO_COLORS.exploring.fill,
      stroke: ALGO_COLORS.exploring.stroke,
      outerRing: isDestination ? ALGO_COLORS.destination.fill : null,
    };
  }

  if (isDestination) {
    return {
      state: "destination",
      fill: ALGO_COLORS.destination.fill,
      stroke: ALGO_COLORS.destination.stroke,
      outerRing: null,
    };
  }

  if (sets.visitedSet.has(stopId)) {
    return {
      state: "visited",
      fill: ALGO_COLORS.visited.fill,
      stroke: ALGO_COLORS.visited.stroke,
      outerRing: null,
    };
  }

  return {
    state: "unvisited",
    fill: ALGO_COLORS.unvisited.fill,
    stroke: ALGO_COLORS.unvisited.stroke,
    outerRing: sets.frontierSet.has(stopId) ? "#0d9488" : null,
  };
}

export function resolveEdgeVisual(
  u: string,
  v: string,
  sets: DerivedStepSets
): EdgeVisualState {
  const key = canonicalEdgeKey(u, v);
  if (sets.optimalEdgeSet.has(key)) return "optimal";
  if (sets.activeEdgeKey === key) return "active";
  if (sets.exploredEdgeSet.has(key)) return "explored";
  return "unvisited";
}

export function formatCorridorTick(startId: string, endId: string): string {
  return `${startId} → ${endId}`;
}

