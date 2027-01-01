"""Solana memecoin desk — ported from the Grok 6-agent blueprint.

Separate subsystem from the XAUUSD/MT5 core. Six agents with hard
handoffs: SCOUT -> FILTER -> ANALYST -> EXECUTOR -> RISK -> LOGGER.
Paper-first by default; the live swap path is never reachable unless
SOLANA_LIVE_ENABLED=true AND a wallet keypair is provisioned out of
band — neither is the default.

See docs/solana_desk_blueprint.md.
"""
