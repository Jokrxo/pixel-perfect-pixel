"""NVIDIA NIM provider — OpenAI-compatible chat completions.

Thin stdlib client (no new dependencies). Used ONLY by the Phase 2
advisory path — it never places orders and is never invoked unless
PHASE2_ADVISORY_ENABLED=true and the spend-ledger caps pass upstream.

Error mapping (caught by the advisory runner, never raised to callers):
- HTTP 429            -> LLMRateLimited
- timeout             -> LLMTimeout
- any other failure   -> LLMUnavailable
"""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request

from ..exceptions import LLMRateLimited, LLMTimeout, LLMUnavailable

DEFAULT_BASE_URL = "https://integrate.api.nvidia.com/v1"
DEFAULT_MODEL = "meta/llama-3.3-70b-instruct"


class NvidiaProvider:
    """LLMProvider implementation for NVIDIA NIM."""

    def __init__(
        self,
        api_key: str | None = None,
        base_url: str | None = None,
        model: str | None = None,
        timeout_seconds: int = 30,
    ) -> None:
        self.api_key = api_key or os.environ.get("NVIDIA_API_KEY") or os.environ.get("LLM_API_KEY")
        self.base_url = (base_url or os.environ.get("LLM_BASE_URL") or DEFAULT_BASE_URL).rstrip("/")
        self.model = model or os.environ.get("LLM_MODEL") or DEFAULT_MODEL
        self.timeout = timeout_seconds
        self.last_usage: dict = {}   # usage from the most recent response
        if not self.api_key:
            raise LLMUnavailable("no NVIDIA_API_KEY / LLM_API_KEY configured")

    def complete(self, agent: str, prompt: str, schema: type | None = None) -> str:
        body = json.dumps({
            "model": self.model,
            "messages": [{"role": "user", "content": prompt}],
            "temperature": 0.1,
            "max_tokens": 1024,
        }).encode()
        req = urllib.request.Request(
            f"{self.base_url}/chat/completions",
            data=body,
            headers={
                "Authorization": f"Bearer {self.api_key}",
                "Content-Type": "application/json",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as r:
                payload = json.loads(r.read().decode())
        except urllib.error.HTTPError as e:
            if e.code == 429:
                raise LLMRateLimited(f"{agent}: provider returned 429") from e
            raise LLMUnavailable(f"{agent}: HTTP {e.code}") from e
        except TimeoutError as e:
            raise LLMTimeout(f"{agent}: timed out after {self.timeout}s") from e
        except (urllib.error.URLError, OSError, json.JSONDecodeError) as e:
            if isinstance(e, urllib.error.URLError) and "timed out" in str(e.reason):
                raise LLMTimeout(f"{agent}: timed out after {self.timeout}s") from e
            raise LLMUnavailable(f"{agent}: {e}") from e
        try:
            self.last_usage = payload.get("usage") or {}
            return payload["choices"][0]["message"]["content"]
        except (KeyError, IndexError, TypeError) as e:
            raise LLMUnavailable(f"{agent}: malformed provider response") from e
