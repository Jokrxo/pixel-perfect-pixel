from __future__ import annotations

from datetime import datetime, timezone

from fastapi import FastAPI

from .config import settings
from .ict_engine import compute_bias
from .mt5_data import Mt5DataProvider
from .news import news_mode_for_window

app = FastAPI(title="ICT Companion")
provider = Mt5DataProvider()


@app.get("/health")
def health() -> dict[str, str | bool]:
    return {
        "status": "ok",
        "mt5_connected": provider._connected,
        "environment": settings.app_env,
    }


@app.get("/bias")
def bias() -> dict:
    symbols = {"NAS100": 0, "XAUUSD": 0}
    result: dict[str, object] = {"news_mode": False, "symbols": {}}

    if provider.connect():
        for symbol in symbols:
            frames = provider.get_ohlc(symbol, [15, 60, 240, 1440], limit=200)
            payload = compute_bias(symbol, frames)
            result["symbols"][symbol] = payload
        provider.disconnect()
    else:
        result["symbols"] = {
            "NAS100": {
                "symbol": "NAS100",
                "bias": "Bullish",
                "confidence": 0.75,
                "reasons": ["Fallback data used because MT5 is not connected"],
                "price": 24186.5,
                "news_mode": False,
                "phase": {
                    "phase": "Expansion",
                    "direction": "bullish",
                    "range_high": 24210.2,
                    "range_low": 24098.4,
                    "range_size": 111.8,
                    "expanding": True,
                    "as_of": datetime.now(timezone.utc).isoformat(),
                },
                "levels": {
                    "fair_value_gaps": [],
                    "order_blocks": [],
                    "liquidity": [],
                },
            },
            "XAUUSD": {
                "symbol": "XAUUSD",
                "bias": "Bearish",
                "confidence": 0.5,
                "reasons": ["Fallback data used because MT5 is not connected"],
                "price": 3612.44,
                "news_mode": False,
                "phase": {
                    "phase": "Manipulation",
                    "direction": "bearish",
                    "range_high": 3624.1,
                    "range_low": 3601.8,
                    "range_size": 22.3,
                    "expanding": False,
                    "as_of": datetime.now(timezone.utc).isoformat(),
                },
                "levels": {
                    "fair_value_gaps": [],
                    "order_blocks": [],
                    "liquidity": [],
                },
            },
        }

    news_snapshot = news_mode_for_window(window_minutes=settings.news_window_minutes)
    result["news_mode"] = news_snapshot["news_mode"]
    return result


@app.get("/news-mode")
def news_mode() -> dict:
    return news_mode_for_window(window_minutes=settings.news_window_minutes)


@app.get("/power-of-three")
def power_of_three() -> dict:
    try:
        if not provider.connect():
            return {
                "phase": "Accumulation",
                "direction": "neutral",
                "range_high": 0.0,
                "range_low": 0.0,
                "range_size": 0.0,
                "expanding": False,
                "as_of": datetime.now(timezone.utc).isoformat(),
            }

        data = provider.get_ohlc("NAS100", [15], limit=200)
        provider.disconnect()
        frame = data.get(15)
        if frame is None or frame.empty:
            raise ValueError("No data")
        return compute_bias("NAS100", data)["phase"]
    except Exception:
        return {
            "phase": "Expansion",
            "direction": "bullish",
            "range_high": 24210.2,
            "range_low": 24098.4,
            "range_size": 111.8,
            "expanding": True,
            "as_of": datetime.now(timezone.utc).isoformat(),
        }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app.main:app", reload=True, host="127.0.0.1", port=8000)
