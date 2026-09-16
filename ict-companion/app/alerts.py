from __future__ import annotations

from typing import Any


try:
    from telegram import Bot
except ImportError:  # pragma: no cover
    Bot = None


async def send_alert(message: str, token: str | None = None, chat_id: str | None = None) -> bool:
    if not token or not chat_id or Bot is None:
        return False

    bot = Bot(token=token)
    await bot.send_message(chat_id=chat_id, text=message)
    return True


def build_alert(symbol: str, bias: str, phase: str) -> str:
    return (
        f"ICT context alert: {symbol} is {bias} with {phase} phase. "
        "Check confluence before executing."
    )
