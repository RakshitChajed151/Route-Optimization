"""Dataset loader for the Bangalore bus network."""

from __future__ import annotations

import json
from pathlib import Path

from .graph import BusNetworkGraph, build_graph_from_dict

DEFAULT_DATASET_PATH = (
    Path(__file__).resolve().parent.parent / "data" / "bangalore_bus_network.json"
)


def load_bangalore_network(dataset_path: Path | str | None = None) -> BusNetworkGraph:
    """Load and validate the Bangalore bus network dataset into a BusNetworkGraph."""
    path = Path(dataset_path) if dataset_path is not None else DEFAULT_DATASET_PATH
    if not path.exists():
        raise FileNotFoundError(f"Dataset file not found at '{path}'.")
    with path.open("r", encoding="utf-8") as fh:
        raw_data = json.load(fh)
    return build_graph_from_dict(raw_data)
