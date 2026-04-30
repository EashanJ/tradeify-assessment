# Tradeify Senior Full-Stack Assessment

This repository implements both required problems:

- **Problem 1:** Real-time multi-broker trading dashboard service
- **Problem 2:** Brokerage outage remediation engine

## Tech Stack

- Node.js
- TypeScript
- Express
- WebSocket (`ws`)

## Project Structure

- `src/index.ts` - app entrypoint (real-time service)
- `src/feedSimulator.ts` - simulated broker + market feed generator
- `src/stateEngine.ts` - account state engine (PnL, position, win rate)
- `src/riskEngine.ts` - real-time risk rule checks
- `src/server.ts` - REST + WebSocket dashboard API
- `src/eventLog.ts` - persisted JSONL event log and replay loader
- `src/remediation/remediationEngine.ts` - outage remediation logic
- `src/remediation/runRemediation.ts` - remediation script runner
- `public/` - lightweight dashboard frontend
- `ARCHITECTURE.md` - architecture explanation + assumptions

## Local Setup

### 1) Install dependencies

```bash
npm install
```

### 2) Run real-time dashboard backend

```bash
npm run dev
```

Endpoints:

- Health: `http://localhost:8080/health`
- Account snapshot: `http://localhost:8080/accounts`
- WebSocket stream: `ws://localhost:8080/ws`
- SSE stream: `http://localhost:8080/events`
- Dashboard UI: `http://localhost:8080/dashboard`

### 3) Run with replay mode (rebuild from persisted event log)

```bash
npm run dev:replay
```

This replays historical events from `data/events.jsonl` into state before continuing with live ingestion.

### 4) Run remediation engine

```bash
npm run remediate
```

This prints an outage remediation summary and executes deterministic adjustments.

## Problem 1 Notes

Implemented requirements:

- Concurrent event ingestion (simulated multi-broker + market feed)
- High throughput processing loop
- Live account state:
  - net position
  - average price
  - realized/unrealized/daily PnL
  - trade count
  - win rate
- Real-time risk rule detection:
  - max daily loss
  - max position size
  - max contracts per trade
  - trailing drawdown
- Immediate WebSocket dashboard updates
- SSE dashboard updates
- Live frontend dashboard page

Reliability handling:

- Duplicate executions: dedupe by `execution_id`
- Out-of-order events: stale event rejection
- Burst handling: non-blocking in-memory event loop
- Reconnection support: full account snapshot on WS connect
- Persisted event log in `data/events.jsonl`
- Replay mode to recover/rebuild state deterministically

## Problem 2 Notes

Implemented requirements:

- Outage-window trade impact detection
- Contract-multiplier PnL calculation (ES=50, NQ=20)
- Losing trade remediation (balance + pnl adjustments)
- Account statistics updates
- Reconciliation flow markers (authoritative pull, rebuild, verify)
- Idempotency controls and structured audit log

## Assumptions

- All times are UTC in code input.
- Symbol prefix determines multiplier.
- In-memory store is acceptable for this exercise (can be swapped with Redis/Postgres).
