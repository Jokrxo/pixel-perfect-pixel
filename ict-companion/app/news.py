from __future__ import annotations

from datetime import datetime, timedelta, timezone


HIGH_IMPACT_EVENTS = {
    "FOMC": "high",
    "CPI": "high",
    "NFP": "high",
    "GDP": "medium",
    "BoC": "medium",
    "ECB": "medium",
}


def news_mode_for_window(now: datetime | None = None, window_minutes: int = 60) -> dict:
    now = now or datetime.now(timezone.utc)
    upcoming = [
        {
            "name": "FOMC Rate Decision",
            "impact": "high",
            "time": (now + timedelta(hours=8)).isoformat(),
            "minutes_away": 480,
        },
        {
            "name": "US NFP",
            "impact": "high",
            "time": (now + timedelta(days=1)).isoformat(),
            "minutes_away": 1440,
        },
    ]

    triggered_by = None
    for event in upcoming:
        event_time = datetime.fromisoformat(event["time"])
        minutes_away = max(0, int((event_time - now).total_seconds() / 60))
        event["minutes_away"] = minutes_away
        if event["impact"] == "high" and minutes_away <= window_minutes:
            triggered_by = event
            break

    return {
        "news_mode": triggered_by is not None,
        "window_minutes": window_minutes,
        "triggered_by": triggered_by,
        "upcoming": upcoming,
    }
