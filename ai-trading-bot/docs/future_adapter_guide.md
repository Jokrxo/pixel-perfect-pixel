# Future adapter guide — documentation only

Status: **no implementation is permitted or planned.** This document explains
how an *authorised* execution adapter could be added later without rewriting
the core, per v2.2 §6.5. It exists so the boundary stays clean — not to start
work on it.

## The contract the core will depend on

From v2.2 §6.1 the engine talks only to an abstract `BrokerAdapter` whose
contract is a **ticket lifecycle**, not automatic order submission:

```python
class BrokerAdapter(Protocol):
    def get_account_snapshot(self) -> AccountSnapshot: ...
    def get_positions(self) -> list[Position]: ...
    def issue_execution_ticket(self, ticket: ExecutionTicket) -> TicketReceipt: ...
    def record_confirmation(self, ticket_id: str, confirmation: TicketConfirmation) -> None: ...
    def record_closure(self, ticket_id: str, closure: ClosureConfirmation) -> None: ...
```

Key properties the core already assumes (and a future adapter must honour):

- **Every ticket carries a broker-side stop-loss.** A ticket without one is
  rejected by the risk engine before issue — never issued with a warning.
- **Unknown outcomes are never assumed.** A ticket whose fill status is
  uncertain blocks new tickets until reconciled.
- **The account mirror is not the source of truth** and is labelled
  UNVERIFIED MIRROR; stale snapshots fail closed.
- **No adapter code may be reached by an agent.** The only path to a ticket is
  proposal → deterministic risk engine → adapter.

## What a future adapter would require

1. A *documented, authorised* interface (written broker confirmation, as in
   `docs/broker_capability_record.md`) that permits the required operations.
2. Typed request/response models versioned alongside the core.
3. Explicit capability declarations: unsupported operations must be stated,
   not approximated.
4. Reconciliation semantics equivalent to the simulation adapter's.
5. The same fail-closed behaviour: stale data, uncertain outcomes and missing
   configuration must block, not warn.

## What is permanently out of scope

- `ThinkTraderBrokerAdapter` — cancelled by the broker's own response.
- Any headless MCP client, automated chat session or scripted ChelseaAI
  interaction.
- Any MT4/MT5 component, bridge or library.
- Any browser automation against ThinkTrader/WebTrader.
- Any adapter for a different broker — that is the user's decision, not Devin's.
