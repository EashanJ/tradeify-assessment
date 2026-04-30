import express from "express";
import { WebSocketServer } from "ws";
import { createServer } from "node:http";
import { join } from "node:path";
import type { AccountState } from "./types.js";
import { AccountStateEngine } from "./stateEngine.js";

export function startServer(stateEngine: AccountStateEngine, port = 8080): void {
  const app = express();
  app.use(express.json());
  app.use("/public", express.static(join(process.cwd(), "public")));

  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/accounts", (_req, res) => {
    res.json(stateEngine.snapshot());
  });

  app.get("/dashboard", (_req, res) => {
    res.sendFile(join(process.cwd(), "public", "index.html"));
  });

  const sseClients = new Set<express.Response>();
  app.get("/events", (req, res) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    sseClients.add(res);
    for (const account of stateEngine.snapshot()) {
      res.write(`data: ${JSON.stringify(toDashboardPayload(account))}\n\n`);
    }

    req.on("close", () => {
      sseClients.delete(res);
      res.end();
    });
  });

  const server = createServer(app);
  const wss = new WebSocketServer({ server, path: "/ws" });

  wss.on("connection", (socket) => {
    for (const account of stateEngine.snapshot()) {
      socket.send(JSON.stringify(toDashboardPayload(account)));
    }
  });

  stateEngine.on("accountUpdated", (account: AccountState) => {
    const payloadObject = toDashboardPayload(account);
    const payload = JSON.stringify(payloadObject);

    for (const client of wss.clients) {
      if (client.readyState === client.OPEN) {
        client.send(payload);
      }
    }

    for (const client of sseClients) {
      client.write(`data: ${JSON.stringify(payloadObject)}\n\n`);
    }
  });

  server.listen(port, () => {
    console.log(`Dashboard API listening at http://localhost:${port}`);
    console.log(`WebSocket stream at ws://localhost:${port}/ws`);
    console.log(`SSE stream at http://localhost:${port}/events`);
    console.log(`Dashboard UI at http://localhost:${port}/dashboard`);
  });
}

function toDashboardPayload(account: AccountState): Record<string, unknown> {
  return {
    account_id: account.accountId,
    position: account.position,
    avg_price: Number(account.avgPrice.toFixed(2)),
    realized_pnl: Number(account.realizedPnl.toFixed(2)),
    unrealized_pnl: Number(account.unrealizedPnl.toFixed(2)),
    daily_pnl: Number(account.dailyPnl.toFixed(2)),
    trade_count: account.tradeCount,
    win_rate: Number(account.winRate.toFixed(2)),
    risk_status: account.riskStatus,
    violations: account.violations,
  };
}
