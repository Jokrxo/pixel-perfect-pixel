"""AGENT 6: LOGGER — append-only JSONL event log.

Every scanned pair, every filter rejection (with reason), every score,
every fill and every exit is recorded — the blueprint's 'morning recap'
input. Default path: data/solana_desk/desk_log.jsonl.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path


class DeskLog:
    def __init__(self, path: Path | str) -> None:
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)

    def event(self, kind: str, cycle_id: str, **fields) -> None:
        row = {
            "ts": datetime.now(timezone.utc).isoformat(),
            "cycle_id": cycle_id,
            "event": kind,
            **fields,
        }
        with self.path.open("a", encoding="utf-8") as f:
            f.write(json.dumps(row, default=str) + "\n")
