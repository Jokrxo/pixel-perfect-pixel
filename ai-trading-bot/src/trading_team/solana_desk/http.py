"""Shared stdlib HTTP helpers — no new dependencies.

GET helpers raise DataQualityError on any failure; callers decide
whether that means 'skip this candidate' or 'abort the cycle'.
"""

from __future__ import annotations

import json
import urllib.error
import urllib.request

from ..exceptions import DataQualityError


def get_json(url: str, timeout: int) -> object:
    req = urllib.request.Request(url, headers={"Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read().decode("utf-8"))
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, OSError) as e:
        raise DataQualityError(f"GET {url} failed: {e}") from e
