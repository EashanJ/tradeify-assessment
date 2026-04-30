import { EventEmitter } from "node:events";
import type { ExecutionEvent, MarketPriceEvent } from "./types.js";

function rand<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export class FeedSimulator extends EventEmitter {
  private timer?: NodeJS.Timeout;
  private executionSeq = 0;
  private readonly instruments = ["NQH4", "ESM4"];
  private readonly accounts = ["TRD-44821", "TRD-88312", "TRD-11911"];
  private readonly brokers = ["Broker_A", "Broker_B", "Broker_C"] as const;
  private readonly basePrices = new Map<string, number>([
    ["NQH4", 18230],
    ["ESM4", 5200],
  ]);

  start(intervalMs = 120): void {
    this.timer = setInterval(() => {
      const instrument = rand(this.instruments);
      const base = this.basePrices.get(instrument) ?? 100;
      const next = base + (Math.random() - 0.5) * 4;
      this.basePrices.set(instrument, next);

      const marketEvent: MarketPriceEvent = {
        instrument,
        price: Number(next.toFixed(2)),
        timestamp: new Date().toISOString(),
      };
      this.emit("market", marketEvent);

      const execution: ExecutionEvent = {
        broker: rand([...this.brokers]),
        account_id: rand(this.accounts),
        instrument,
        side: Math.random() > 0.48 ? "BUY" : "SELL",
        qty: Math.ceil(Math.random() * 5),
        price: Number((next + (Math.random() - 0.5) * 1.3).toFixed(2)),
        timestamp: new Date().toISOString(),
        execution_id: `exec-${this.executionSeq++}`,
      };

      this.emit("execution", execution);

      if (Math.random() < 0.02) {
        this.emit("execution", execution); // duplicate
      }
    }, intervalMs);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
  }
}
