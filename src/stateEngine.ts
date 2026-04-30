import { EventEmitter } from "node:events";
import type {
  AccountState,
  ClosedTrade,
  ExecutionEvent,
  MarketPriceEvent,
} from "./types.js";
import { RiskEngine } from "./riskEngine.js";

type PositionLedger = {
  qty: number;
  avgPrice: number;
};

function emptyState(accountId: string): AccountState {
  return {
    accountId,
    position: 0,
    avgPrice: 0,
    realizedPnl: 0,
    unrealizedPnl: 0,
    dailyPnl: 0,
    tradeCount: 0,
    winRate: 0,
    highWaterMark: 0,
    riskStatus: "OK",
    violations: [],
  };
}

export class AccountStateEngine extends EventEmitter {
  private readonly accounts = new Map<string, AccountState>();
  private readonly ledgers = new Map<string, PositionLedger>();
  private readonly lastMarketPrice = new Map<string, number>();
  private readonly processedExecutionIds = new Set<string>();
  private readonly closedTrades = new Map<string, ClosedTrade[]>();

  constructor(private readonly riskEngine: RiskEngine) {
    super();
  }

  ingestExecution(event: ExecutionEvent): void {
    if (this.processedExecutionIds.has(event.execution_id)) {
      return;
    }

    const account = this.ensureAccount(event.account_id);
    if (account.lastEventTs && new Date(event.timestamp) < new Date(account.lastEventTs)) {
      // out-of-order: ignore old events for deterministic state
      return;
    }

    this.processedExecutionIds.add(event.execution_id);
    account.lastEventTs = event.timestamp;

    const key = `${event.account_id}:${event.instrument}`;
    const ledger = this.ledgers.get(key) ?? { qty: 0, avgPrice: 0 };
    const signedQty = event.side === "BUY" ? event.qty : -event.qty;
    const prevQty = ledger.qty;
    const nextQty = prevQty + signedQty;

    let realizedDelta = 0;
    if (prevQty !== 0 && Math.sign(prevQty) !== Math.sign(signedQty)) {
      const closingQty = Math.min(Math.abs(prevQty), Math.abs(signedQty));
      const direction = prevQty > 0 ? 1 : -1;
      realizedDelta = (event.price - ledger.avgPrice) * closingQty * direction * 20;
      this.recordClosedTrade(event.account_id, {
        pnl: realizedDelta,
        instrument: event.instrument,
        qty: closingQty,
        closedAt: event.timestamp,
      });
    }

    if (nextQty === 0) {
      ledger.avgPrice = 0;
    } else if (Math.sign(prevQty) === Math.sign(signedQty) || prevQty === 0) {
      ledger.avgPrice =
        (Math.abs(prevQty) * ledger.avgPrice + Math.abs(signedQty) * event.price) /
        Math.abs(nextQty);
    } else if (Math.abs(signedQty) > Math.abs(prevQty)) {
      ledger.avgPrice = event.price;
    }

    ledger.qty = nextQty;
    this.ledgers.set(key, ledger);

    account.position = this.computeAccountPosition(event.account_id);
    account.avgPrice = ledger.avgPrice;
    account.realizedPnl += realizedDelta;
    account.dailyPnl = account.realizedPnl + account.unrealizedPnl;
    account.tradeCount += 1;
    account.highWaterMark = Math.max(account.highWaterMark, account.dailyPnl);
    account.winRate = this.computeWinRate(event.account_id);

    this.repriceAccount(event.account_id);
    this.applyRisk(account, event);
    this.emit("accountUpdated", account);
  }

  ingestMarketPrice(event: MarketPriceEvent): void {
    this.lastMarketPrice.set(event.instrument, event.price);
    for (const accountId of this.accounts.keys()) {
      this.repriceAccount(accountId);
      const account = this.accounts.get(accountId)!;
      this.applyRisk(account);
      this.emit("accountUpdated", account);
    }
  }

  snapshot(): AccountState[] {
    return [...this.accounts.values()];
  }

  private ensureAccount(accountId: string): AccountState {
    const existing = this.accounts.get(accountId);
    if (existing) return existing;
    const created = emptyState(accountId);
    this.accounts.set(accountId, created);
    return created;
  }

  private computeAccountPosition(accountId: string): number {
    let position = 0;
    for (const [key, ledger] of this.ledgers.entries()) {
      if (key.startsWith(`${accountId}:`)) {
        position += ledger.qty;
      }
    }
    return position;
  }

  private repriceAccount(accountId: string): void {
    const account = this.accounts.get(accountId);
    if (!account) return;

    let unrealized = 0;
    for (const [key, ledger] of this.ledgers.entries()) {
      if (!key.startsWith(`${accountId}:`)) continue;
      const instrument = key.split(":")[1];
      const mark = this.lastMarketPrice.get(instrument);
      if (mark === undefined || ledger.qty === 0) continue;
      const instrumentMultiplier = instrument.startsWith("ES") ? 50 : 20;
      unrealized += (mark - ledger.avgPrice) * ledger.qty * instrumentMultiplier;
    }
    account.unrealizedPnl = unrealized;
    account.dailyPnl = account.realizedPnl + account.unrealizedPnl;
    account.highWaterMark = Math.max(account.highWaterMark, account.dailyPnl);
  }

  private applyRisk(account: AccountState, execution?: ExecutionEvent): void {
    const violations = this.riskEngine.evaluate(account, execution);
    account.violations = violations;
    account.riskStatus = violations.length > 0 ? "VIOLATED" : "OK";
  }

  private recordClosedTrade(accountId: string, trade: ClosedTrade): void {
    const list = this.closedTrades.get(accountId) ?? [];
    list.push(trade);
    this.closedTrades.set(accountId, list);
  }

  private computeWinRate(accountId: string): number {
    const trades = this.closedTrades.get(accountId) ?? [];
    if (trades.length === 0) return 0;
    const wins = trades.filter((t) => t.pnl > 0).length;
    return (wins / trades.length) * 100;
  }
}
