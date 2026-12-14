"""Geographical distance calculations in kilometres."""

from __future__ import annotations

import math
from typing import Iterable, Mapping

EARTH_RADIUS_KM = 6371.0


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Compute the great-circle geographical distance between two WGS84 coordinates in km.

    Args:
        lat1: Latitude of first point in decimal degrees.
        lon1: Longitude of first point in decimal degrees.
        lat2: Latitude of second point in decimal degrees.
        lon2: Longitude of second point in decimal degrees.

    Returns:
        Distance in kilometres rounded to 3 decimal places.
    """
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)

    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return round(EARTH_RADIUS_KM * c, 3)


def calculate_path_distance_km(
    path: Iterable[str],
    edge_lookup: Mapping[tuple[str, str], float],
) -> float:
    """Calculate total geographical distance in km along an ordered sequence of stop IDs.

    Args:
        path: Ordered list/iterable of stop IDs.
        edge_lookup: Mapping of canonical or directed (u, v) stop pairs to distance in km.

    Returns:
        Total path distance in km rounded to 3 decimal places.

    Raises:
        ValueError: If any consecutive stop pair is missing from the edge lookup.
    """
    stops = list(path)
    if len(stops) <= 1:
        return 0.0

    total = 0.0
    for u, v in zip(stops, stops[1:]):
        if (u, v) in edge_lookup:
            total += edge_lookup[(u, v)]
        elif (v, u) in edge_lookup:
            total += edge_lookup[(v, u)]
        else:
            raise ValueError(f"No direct edge exists between '{u}' and '{v}'.")
    return round(total, 3)
