# ThinkMarkets broker capability record

**Source:** Written ThinkMarkets response, reproduced verbatim in Appendix A of
`AI_Trading_Team_Devin_Prompt_v2.2` (issued 31 December 2026).
**Status:** Project artefact. These are hard environmental facts. Any future
claim about ThinkTrader capabilities is unverified until the user supplies new
written confirmation from ThinkMarkets.

## Verbatim response

> Thank you for your patience. We appreciate the detailed overview of your project.
>
> 1. OFFICIAL THINKTRADER API AND SDK — ThinkMarkets does not currently provide a
>    public REST API, WebSocket execution API, FIX interface, or standalone Python
>    SDK that allows retail clients to connect custom external applications
>    directly to their ThinkTrader accounts.
>
> 2. AUTOMATED ORDER EXECUTION — Unattended, autonomous execution through an
>    external application is not currently supported on ThinkTrader. Trade
>    placements, order modifications, and position closures must be initiated
>    directly through our supported trading interfaces or through supported
>    assistant integrations requiring explicit client confirmation.
>
> 3. CHELSEAAI / MCP LIMITATIONS — ChelseaAI MCP operates as an interactive
>    conversational assistant using the Model Context Protocol (MCP). It is
>    designed to work with supported conversational AI clients, such as Claude by
>    Anthropic. Explicit client instructions and confirmation are required for
>    trading actions. It cannot be integrated into a headless Python application,
>    automated loop, or event-driven service for scheduled or unattended trade
>    execution.
>
> 4. AUTHENTICATION AND SECURITY — Access to ChelseaAI MCP is provided through
>    the official MCP endpoint (mcp.thinktrader.com/v1/mcp). Clients can establish
>    a connection through WebTrader by navigating to the AI Assistant panel and
>    selecting the option to connect an MCP client. Available permissions include
>    Read-Only access and Full Access for supported trading operations. However,
>    deposits, withdrawals, and internal fund transfers are not supported through
>    MCP, regardless of the permission level selected. As external custom
>    applications are not supported, dedicated API credentials or token-management
>    endpoints for independent Python applications are not available.
>
> 5. WINDOWS VPS COMPATIBILITY — Because ThinkTrader does not expose a direct
>    programmatic trading API, and ChelseaAI MCP requires active user-prompted
>    sessions, hosting an external Python script on a dedicated VPS to
>    autonomously send order instructions to ThinkTrader is not currently
>    supported with this setup.
>
> 6. DEVELOPMENT AND TESTING — As there is no public standalone trading API or
>    SDK, we are unable to provide external API documentation, endpoint
>    specifications, or integration examples for independent applications.
>    However, you may explore ChelseaAI MCP's conversational capabilities using a
>    ThinkMarkets demo account and a supported AI client through the MCP
>    connection available in WebTrader.
>
> 7. ACCOUNT ELIGIBILITY AND ALTERNATIVE INTERFACES — ChelseaAI MCP is available
>    to eligible South African retail accounts under TF Global Markets (South
>    Africa) (Pty) Ltd (TFSA), subject to the interactive confirmation
>    requirements outlined above. Regarding alternative execution interfaces:
>    MetaTrader — MetaTrader 4 and MetaTrader 5 have been discontinued under our
>    South African entity. Therefore, MT4/MT5 accounts and their associated
>    Expert Advisor or Python-based integrations are not available for accounts
>    under our South Africa entity. TradingView — ThinkMarkets supports trading
>    through TradingView. However, this integration operates through the
>    TradingView interface and does not provide an open execution API for
>    external Python applications.

## Consequences (v2.2 §2)

- `ThinkTraderBrokerAdapter` is **cancelled**. It must not be implemented,
  stubbed against a guessed endpoint, or planned as a future phase.
- No headless MCP client: no client against `mcp.thinktrader.com`, no automated
  chat session, no token persistence/replay, no scripted interaction with the
  AI Assistant panel.
- ThinkMarkets ThinkTrader remains the exclusive intended broker. Any change of
  broker is a separate, explicit user decision — never proposed by Devin.
- Execution model: simulation + attended (human-confirmed) execution only.
