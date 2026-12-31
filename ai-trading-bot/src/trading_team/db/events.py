"""Audit writers: system_events and error_logs.

These are the audit trail of record — independent of the log file.
"""

from __future__ import annotations

import traceback as tb

from sqlalchemy.orm import Session

from .models import ErrorLog, SystemEvent


def system_event(
    session: Session, level: str, event_type: str, message: str, **payload
) -> SystemEvent:
    ev = SystemEvent(level=level, event_type=event_type, message=message,
                     payload_json=payload)
    session.add(ev)
    return ev


def error_log(
    session: Session, source: str, exc: BaseException, **context
) -> ErrorLog:
    row = ErrorLog(
        source=source,
        error_type=type(exc).__name__,
        message=str(exc),
        traceback="".join(tb.format_exception(exc)),
        context_json=context,
    )
    session.add(row)
    return row
