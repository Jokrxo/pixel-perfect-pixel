from __future__ import annotations

import pandas as pd

from app.ict_engine import compute_bias
from app.news import news_mode_for_window


if __name__ == "__main__":
    sample = {
        15: pd.DataFrame(
            {
                "timestamp": [
                    pd.Timestamp("2024-01-01T00:00:00Z"),
                    pd.Timestamp("2024-01-01T00:15:00Z"),
                    pd.Timestamp("2024-01-01T00:30:00Z"),
                ],
                "open": [100.0, 100.7, 101.2],
                "high": [101.3, 101.9, 102.3],
                "low": [99.8, 100.1, 100.8],
                "close": [100.9, 101.5, 101.8],
            }
        )
    }

    print(compute_bias("NAS100", sample))
    print(news_mode_for_window(window_minutes=60))
