from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


class Settings:
    mt5_login: int = int(os.getenv("MT5_LOGIN", "0"))
    mt5_password: str = os.getenv("MT5_PASSWORD", "")
    mt5_server: str = os.getenv("MT5_SERVER", "")
    mt5_path: str = os.getenv("MT5_PATH", "")
    telegram_token: str = os.getenv("TELEGRAM_TOKEN", "")
    telegram_chat_id: str = os.getenv("TELEGRAM_CHAT_ID", "")
    news_window_minutes: int = int(os.getenv("NEWS_WINDOW_MINUTES", "60"))
    app_env: str = os.getenv("APP_ENV", "development")

    @property
    def mt5_available(self) -> bool:
        return bool(self.mt5_login and self.mt5_server and self.mt5_path)


settings = Settings()
