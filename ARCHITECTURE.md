# Tradeify Assessment Architecture

## Overview

This solution is split into two subsystems:

1. **Real-time multi-broker dashboard pipeline** (Problem 1)
2. **Outage remediation and reconciliation engine** (Problem 2)

The design prioritizes deterministic processing, idempotency, and explicit risk controls.

## Problem 1: Real-time Dashboard Service

### Processing pipeline

- **Ingestion:** Broker execution streams and market price stream are ingested concurrently.
- **Event log:** every market and execution event is appended to a JSONL event log.
- **State engine:** `AccountStateEngine` processes events and maintains per-account live state.
- **Risk engine:** `RiskEngine` evaluates configured rules every update.
- **Distribution:** WebSocket and SSE endpoints broadcast account updates immediately to subscribers.

### Data flow

1. Incoming execution event is deduplicated by `execution_id`.
2. Timestamp guard rejects stale out-of-order execution events.
3. Position ledger is updated per account+instrument.
4. Realized and unrealized PnL are recomputed.
5. Trade metrics (trade count, win rate) are updated.
6. Risk rules are evaluated.
7. Updated account snapshot is emitted to all connected dashboard clients.

### State model

Maintained account fields:

- net position
- average price
- realized PnL
- unrealized PnL
- daily PnL
- trade count
- win rate
- risk status + active violations

### Risk rules

- Max Daily Loss: `-2500`
- Max Position Size: `10`
- Max Contracts Per Trade: `5`
- Trailing Drawdown: `3000`

Rules are checked in-line after each event and after repricing.

### Reliability and failure handling

- **Duplicate executions:** dropped via processed execution ID set.
- **Out-of-order events:** deterministic reject by account last processed timestamp.
- **Network latency:** event timestamp checks decouple transport arrival from state logic.
- **Burst traffic:** event handling is O(1)-ish per event, no blocking I/O in hot path.
- **Account reconnections:** on WebSocket connect, server sends full current account snapshot.
- **SSE fallback:** browser clients can use SSE if WebSocket is blocked.
- **State recovery:** replay mode rebuilds in-memory state from persisted event log (`data/events.jsonl`).

### Production hardening path

To scale this to production:

- Replace in-memory feed with Kafka/Redis Streams.
- Partition by account for ordered processing.
- Persist processed execution IDs and state snapshots (Redis/Postgres).
- Add replay from append-only event log.
- Add dead-letter handling for malformed events.

## Problem 2: Brokerage Outage Remediation

### Core remediation algorithm

1. Select trades where entry or exit intersects outage window.
2. Compute trade PnL:
   - `PnL = (exit - entry) * qty * contract_multiplier`
   - multipliers: ES=50, NQ=20
3. Keep profitable trades unchanged.
4. For losing trades:
   - add absolute loss back to account balance
   - remove impact from PnL history
   - mark trade as remediated
5. Emit audit events for each action.
6. Run reconciliation flow markers: pull broker records, rebuild state, verify parity.

### Integrity guarantees

- **Idempotent reruns:** each trade checked against `remediated_trades` before applying.
- **No double remediation:** repeated executions skip already remediated IDs.
- **Auditability:** every decision and adjustment written to structured audit log.

### Determinism

All inputs (trades, outage window, multipliers) are explicit and pure, making reruns reproducible.

## Assumptions

- Trades are already closed (entry and exit known) for remediation.
- Timestamps are normalized to UTC in input data.
- Contract symbol prefix maps to multiplier (`ES*`, `NQ*`).
- For the coding exercise, in-memory storage is acceptable.
