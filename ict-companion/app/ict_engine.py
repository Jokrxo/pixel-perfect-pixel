from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd


def compute_bias(symbol: str, frames: dict[int, pd.DataFrame]) -> dict[str, Any]:
    if not frames:
        return {
            "symbol": symbol,
            "bias": "Neutral",
            "confidence": 0.5,
            "reasons": ["No market data available"],
            "price": 0.0,
            "news_mode": False,
            "levels": {"fair_value_gaps": [], "order_blocks": [], "liquidity": []},
            "phase": {
                "phase": "Accumulation",
                "direction": "neutral",
                "range_high": 0.0,
                "range_low": 0.0,
                "range_size": 0.0,
                "expanding": False,
                "as_of": "1970-01-01T00:00:00Z",
            },
        }

    latest_15m = frames.get(15)
    latest_1h = frames.get(60)
    latest_4h = frames.get(240)
    latest_day = frames.get(1440)

    if latest_15m is None or latest_1h is None:
        return {
            "symbol": symbol,
            "bias": "Neutral",
            "confidence": 0.5,
            "reasons": ["Insufficient timeframe coverage"],
            "price": float(latest_15m["close"].iloc[-1]) if latest_15m is not None else 0.0,
            "news_mode": False,
            "levels": {"fair_value_gaps": [], "order_blocks": [], "liquidity": []},
            "phase": {
                "phase": "Accumulation",
                "direction": "neutral",
                "range_high": float(latest_15m["high"].max()) if latest_15m is not None else 0.0,
                "range_low": float(latest_15m["low"].min()) if latest_15m is not None else 0.0,
                "range_size": 0.0,
                "expanding": False,
                "as_of": "1970-01-01T00:00:00Z",
            },
        }

    close = float(latest_15m["close"].iloc[-1])
    day_close = float(latest_day["close"].iloc[-1]) if latest_day is not None and not latest_day.empty else close
    hourly_close = float(latest_1h["close"].iloc[-1]) if not latest_1h.empty else close
    high = float(latest_15m["high"].max())
    low = float(latest_15m["low"].min())

    bullish_bias = hourly_close > day_close and close > hourly_close * 0.995
    bearish_bias = hourly_close < day_close and close < hourly_close * 1.005

    if bullish_bias:
        bias = "Bullish"
    elif bearish_bias:
        bias = "Bearish"
    else:
        bias = "Neutral"

    confidence = 0.65 if bias != "Neutral" else 0.5
    reasons: list[str] = []
    if latest_day is not None and not latest_day.empty:
        reasons.append(f"Daily close is {('above' if day_close > latest_day['close'].iloc[-2] else 'below')} prior daily close")
    reasons.append(f"15M range: {low:.2f} - {high:.2f}")

    fair_value_gaps = detect_fair_value_gaps(latest_15m)
    order_blocks = detect_order_blocks(latest_15m)
    liquidity = detect_liquidity(latest_15m)

    phase = detect_power_of_three(latest_15m)

    return {
        "symbol": symbol,
        "bias": bias,
        "confidence": confidence,
        "reasons": reasons,
        "price": close,
        "news_mode": False,
        "levels": {
            "fair_value_gaps": fair_value_gaps,
            "order_blocks": order_blocks,
            "liquidity": liquidity,
        },
        "phase": phase,
    }


def detect_fair_value_gaps(frame: pd.DataFrame) -> list[dict[str, Any]]:
    gaps: list[dict[str, Any]] = []
    if len(frame) < 3:
        return gaps

    for idx in range(2, len(frame)):
        prev_high = float(frame["high"].iloc[idx - 2])
        prev_low = float(frame["low"].iloc[idx - 2])
        current_open = float(frame["open"].iloc[idx])
        current_close = float(frame["close"].iloc[idx])

        if current_close > prev_high and current_open > prev_high:
            gaps.append({
                "direction": "bullish",
                "low": prev_high,
                "high": max(current_open, current_close),
                "time": frame["timestamp"].iloc[idx].isoformat(),
            })
        elif current_close < prev_low and current_open < prev_low:
            gaps.append({
                "direction": "bearish",
                "low": min(current_open, current_close),
                "high": prev_low,
                "time": frame["timestamp"].iloc[idx].isoformat(),
            })

    return gaps[-5:]


def detect_order_blocks(frame: pd.DataFrame) -> list[dict[str, Any]]:
    blocks: list[dict[str, Any]] = []
    if len(frame) < 5:
        return blocks

    for idx in range(2, len(frame) - 1):
        prev = frame.iloc[idx - 1]
        current = frame.iloc[idx]
        next_bar = frame.iloc[idx + 1]

        impulse_up = current["close"] > current["open"] and next_bar["close"] > current["close"]
        impulse_down = current["close"] < current["open"] and next_bar["close"] < current["close"]

        if impulse_up and prev["close"] < current["open"]:
            blocks.append({
                "direction": "bullish",
                "low": float(current["low"]),
                "high": float(current["high"]),
                "time": current["timestamp"].isoformat(),
            })
        elif impulse_down and prev["close"] > current["open"]:
            blocks.append({
                "direction": "bearish",
                "low": float(current["low"]),
                "high": float(current["high"]),
                "time": current["timestamp"].isoformat(),
            })

    return blocks[-5:]


def detect_liquidity(frame: pd.DataFrame) -> list[dict[str, Any]]:
    if frame.empty:
        return []

    recent = frame.tail(30)
    swing_high = float(recent["high"].max())
    swing_low = float(recent["low"].min())

    return [
        {"kind": "swing_high", "price": swing_high, "time": recent["timestamp"].iloc[-1].isoformat()},
        {"kind": "swing_low", "price": swing_low, "time": recent["timestamp"].iloc[-1].isoformat()},
    ]


def detect_power_of_three(frame: pd.DataFrame) -> dict[str, Any]:
    if frame.empty:
        return {
            "phase": "Accumulation",
            "direction": "neutral",
            "range_high": 0.0,
            "range_low": 0.0,
            "range_size": 0.0,
            "expanding": False,
            "as_of": "1970-01-01T00:00:00Z",
        }

    recent = frame.tail(20)
    range_high = float(recent["high"].max())
    range_low = float(recent["low"].min())
    direction = "bullish" if recent["close"].iloc[-1] >= recent["close"].mean() else "bearish"
    phase = "Expansion" if np.std(recent["close"].to_numpy()) > 0.002 else "Accumulation"

    if phase == "Accumulation":
        phase = "Manipulation" if direction == "bearish" else "Accumulation"

    return {
        "phase": phase,
        "direction": direction,
        "range_high": range_high,
        "range_low": range_low,
        "range_size": range_high - range_low,
        "expanding": phase == "Expansion",
        "as_of": recent["timestamp"].iloc[-1].isoformat(),
    }
