# Devin Prompt – ICT Companion Prototype

**Purpose:** Build a basic hybrid trading prototype that works alongside an existing MetaTrader 5 Expert Advisor (MQL5 EA).

---

## Goal

Create a simple, clean Python-based companion service that:

1. Calculates higher-timeframe ICT structure bias (Weekly / Daily Order Blocks, Fair Value Gaps, Liquidity levels)
2. Detects Power of Three phases on the 15-minute timeframe
3. Reads a news calendar and sets a “News Mode” flag
4. Exposes the bias + key levels + News Mode status so the existing MQL5 EA can consume them
5. Sends simple Telegram alerts when a high-probability setup is detected

> **Important:** This is **NOT** a full trading bot.  
> The MQL5 EA remains responsible for actual order execution on FxPro MT5.  
> This Python service only provides higher-timeframe context and alerts.

---

## Tech Stack (keep it simple)

- Python 3.11+
- FastAPI (for a tiny local API)
- pandas + numpy
- MetaTrader5 Python package (for reading OHLC data)
- python-telegram-bot (optional alerts)
- SQLite for storing key levels and historical spike data
- `.env` for configuration

---

## Core Features (MVP only)

### 1. Data Feed
- Connect to MetaTrader 5 terminal and pull OHLC for **NAS100** (or USTEC) and **XAUUSD**
- Timeframes: Weekly, Daily, 4H, 1H, and 15M

### 2. ICT Structure Engine
- Detect simple Fair Value Gaps (3-candle imbalances)
- Identify basic Order Block zones (last opposing candle before impulsive move)
- Mark recent Swing Highs / Swing Lows as liquidity
- Output a clear bias: **Bullish / Bearish / Neutral** for the higher timeframe

### 3. Power of Three Detector (15M)
- Simple heuristic: detect consolidation → liquidity sweep (manipulation) → expansion
- Return phase: `Accumulation` / `Manipulation` / `Expansion`

### 4. News Mode
- Hard-coded or simple calendar of major events (CPI, NFP, FOMC) for the next 7 days
- When within 60 minutes of a high-impact event → set `NewsMode = True`

### 5. API Endpoints (FastAPI)
| Endpoint            | Description                              |
|---------------------|------------------------------------------|
| `GET /bias`         | Returns current higher-TF bias + key levels |
| `GET /power-of-three` | Returns current 15M phase              |
| `GET /news-mode`    | Returns `true` / `false`                 |
| `GET /health`       | Simple health check                      |

### 6. Telegram Alerts (optional but nice)
- When a high-probability confluence is detected (HTF bias + 15M Expansion + FVG), send a short message.

### 7. Configuration
- All symbols, risk percentages, and Telegram token stored in `.env`

---

## Project Structure

```text
ict-companion/
├── app/
│   ├── main.py
│   ├── mt5_data.py
│   ├── ict_engine.py
│   ├── power_of_three.py
│   ├── news.py
│   └── alerts.py
├── requirements.txt
├── .env.example
└── README.md
```

---

## Constraints & Style

- Keep the code clean, well-commented, and beginner-friendly
- No machine learning, no complex backtesting engine, no web frontend for now
- Focus on readability over performance
- Assume the user already has MetaTrader 5 installed and logged into a demo account
- Make it easy to later expand (e.g. add more symbols or a simple dashboard)

---

## Deliverables

1. Working FastAPI service that can be started with `uvicorn`
2. Clear README with setup instructions
3. Example `.env` file
4. At least one test script that prints the current bias and Power of Three phase

---

## Notes for Future Integration

Once the prototype is running, the existing MQL5 EA will be updated separately to read the bias/levels from this service (via file, Global Variables, or simple HTTP call).

---

**End of Prompt**
