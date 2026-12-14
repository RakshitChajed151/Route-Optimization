"""Uvicorn entry point for the Bangalore Bus Route Optimizer backend."""

from __future__ import annotations

from pathlib import Path
import sys

import uvicorn

_BACKEND_DIR = str(Path(__file__).resolve().parent)
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

from app.api import create_app  # noqa: E402

app = create_app()

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8000, reload=False)
