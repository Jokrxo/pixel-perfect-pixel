from __future__ import annotations

from typing import Any

import pandas as pd

try:
    import MetaTrader5 as mt5
except ImportError:  # pragma: no cover - optional at runtime
    mt5 = None

from .config import settings


class Mt5DataProvider:
    def __init__(self) -> None:
        self._connected = False

    def connect(self) -> bool:
        if not settings.mt5_available:
            return False
        if mt5 is None:
            return False

        if not mt5.initialize(
            login=settings.mt5_login,
            password=settings.mt5_password,
            server=settings.mt5_server,
            path=settings.mt5_path,
        ):
            return False

        self._connected = True
        return True

    def disconnect(self) -> None:
        if mt5 is not None and self._connected:
            mt5.shutdown()
            self._connected = False

    def get_ohlc(self, symbol: str, timeframes: list[int], limit: int = 200) -> dict[int, pd.DataFrame]:
        if not self._connected or mt5 is None:
            return {}

        results: dict[int, pd.DataFrame] = {}
        for tf in timeframes:
            rates = mt5.copy_rates_range(symbol, tf, 0, limit)
            if rates is None:
                continue
            frame = pd.DataFrame(rates)
            if frame.empty:
                continue
            frame["time"] = pd.to_datetime(frame["time"], unit="s", utc=True)
            frame = frame.rename(columns={"time": "timestamp"})
            results[tf] = frame
        return results

    def get_last_price(self, symbol: str) -> float | None:
        if not self._connected or mt5 is None:
            return None
        tick = mt5.symbol_info_tick(symbol)
        if tick is None:
            return None
        return float(tick.ask or tick.bid or 0.0)
