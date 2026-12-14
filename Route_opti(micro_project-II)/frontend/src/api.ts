import type {
  AlgorithmName,
  AnalyticsResponse,
  ComparisonResponse,
  NetworkResponse,
  RouteSearchResponse,
} from "./types";

const API_BASE = import.meta.env.VITE_API_BASE ?? "";

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
    },
    ...init,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const errBody = await response.json();
      if (typeof errBody?.detail === "string") {
        message = errBody.detail;
      }
    } catch {
      // keep status fallback
    }
    throw new Error(message);
  }

  return response.json() as Promise<T>;
}

export function fetchNetwork(): Promise<NetworkResponse> {
  return requestJson<NetworkResponse>("/api/network");
}

export function fetchAnalytics(): Promise<AnalyticsResponse> {
  return requestJson<AnalyticsResponse>("/api/analytics");
}

export function searchOptimalRoute(
  startId: string,
  endId: string,
  algorithm: AlgorithmName
): Promise<RouteSearchResponse> {
  return requestJson<RouteSearchResponse>("/api/search", {
    method: "POST",
    body: JSON.stringify({
      start_id: startId,
      end_id: endId,
      algorithm,
    }),
  });
}

export function compareAlgorithms(
  startId: string,
  endId: string
): Promise<ComparisonResponse> {
  return requestJson<ComparisonResponse>("/api/compare", {
    method: "POST",
    body: JSON.stringify({
      start_id: startId,
      end_id: endId,
    }),
  });
}
