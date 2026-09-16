# ICT Companion

A simple local Python companion service designed to support an existing MetaTrader 5 Expert Advisor without taking execution control.

## What it does

- Pulls OHLC data from MetaTrader 5 when available
- Detects higher-timeframe bias for NAS100 and XAUUSD
- Identifies simple fair value gaps, order blocks, and liquidity points
- Classifies the 15-minute Power of Three phase
- Exposes a FastAPI endpoint layer for the EA or dashboard to consume
- Provides a news-mode flag for high-impact events

## Setup

1. Create a virtual environment
   ```bash
   python -m venv .venv
   source .venv/bin/activate
   ```
2. Install dependencies
   ```bash
   pip install -r requirements.txt
   ```
3. Copy the example environment
   ```bash
   cp .env.example .env
   ```
4. Fill in your MT5 and Telegram settings in `.env`
5. Start the service
   ```bash
   uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
   ```

## API

- `GET /health`
- `GET /bias`
- `GET /power-of-three`
- `GET /news-mode`

## Notes

This is intentionally a minimal MVP. It is meant to run locally alongside the MetaTrader 5 terminal and provide context to the EA rather than placing trades.
