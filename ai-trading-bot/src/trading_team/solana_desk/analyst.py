"""AGENT 3: ANALYST — xAI Grok scoring over an OpenAI-compatible API.

Blueprint: score survivors 0.0-1.0 on momentum vs rug risk; >= 0.60
required to reach EXECUTOR. Output is parsed as a bare float — anything
unparseable scores 0.0 (fail-closed). Errors map to the shared LLM
exception hierarchy; they never reach callers.

Missing XAI_API_KEY => the analyst is disabled, callers see
LLMUnavailable. Spend is metered by the caller via ledger.require_budget
/ record_call when a DB session is supplied.
"""

from __future__ import annotations

import json
import urllib.error
import urllib.request

from ..exceptions import LLMRateLimited, LLMTimeout, LLMUnavailable
from ..logconf import get_logger

log = get_logger("solana_desk.analyst")

SYSTEM = ("You are a quantitative crypto risk analyst. "
          "Output only a number 0.0 to 1.0.")


class XaiAnalyst:
    def __init__(self, api_key: str | None, base_url: str,
                 model: str, timeout: int = 30) -> None:
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")
        self.model = model
        self.timeout = timeout

    def score(self, symbol: str, metrics: dict) -> tuple[float, dict]:
        """Return (score, usage). Raises LLM* — never returns silently."""
        if not self.api_key:
            raise LLMUnavailable("XAI_API_KEY unset — ANALYST disabled")

        prompt = (
            f"Analyze Solana token ${symbol}. Metrics: {json.dumps(metrics)}. "
            "Check organic momentum vs rug risk. "
            "Return ONLY a float between 0.0 and 1.0."
        )
        body = json.dumps({
            "model": self.model,
            "temperature": 0.1,
            "messages": [
                {"role": "system", "content": SYSTEM},
                {"role": "user", "content": prompt},
            ],
        }).encode("utf-8")
        req = urllib.request.Request(
            f"{self.base_url}/chat/completions",
            data=body,
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {self.api_key}",
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as r:
                data = json.loads(r.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            if e.code == 429:
                raise LLMRateLimited(f"xAI 429 for ${symbol}") from e
            raise LLMUnavailable(f"xAI HTTP {e.code} for ${symbol}") from e
        except TimeoutError as e:
            raise LLMTimeout(f"xAI timeout for ${symbol}") from e
        except (urllib.error.URLError, json.JSONDecodeError, OSError) as e:
            raise LLMUnavailable(f"xAI call failed for ${symbol}: {e}") from e

        usage = data.get("usage") or {}
        try:
            raw = data["choices"][0]["message"]["content"].strip()
        except (KeyError, IndexError, TypeError) as e:
            raise LLMUnavailable(f"xAI malformed response for ${symbol}") from e
        try:
            score = float(raw)
        except ValueError:
            log.warning("unparseable score %r for $%s -> 0.0", raw[:40], symbol)
            score = 0.0
        return max(0.0, min(1.0, score)), {
            "input_tokens": usage.get("prompt_tokens", 0),
            "output_tokens": usage.get("completion_tokens", 0),
        }
