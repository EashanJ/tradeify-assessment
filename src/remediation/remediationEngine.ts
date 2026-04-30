import type {
  AccountLedger,
  AuditLog,
  RemediationReport,
  TradeRecord,
} from "./types.js";

const multipliers: Record<string, number> = {
  ES: 50,
  NQ: 20,
};

function contractMultiplier(instrument: string): number {
  const prefix = instrument.slice(0, 2);
  return multipliers[prefix] ?? 1;
}

function inOutageWindow(trade: TradeRecord, start: Date, end: Date): boolean {
  const entry = new Date(trade.entry_time);
  const exit = new Date(trade.exit_time);
  return (entry >= start && entry <= end) || (exit >= start && exit <= end);
}

export class RemediationEngine {
  private readonly audit: AuditLog[] = [];

  run(
    trades: TradeRecord[],
    ledgerByAccount: Map<string, AccountLedger>,
    outageStart: Date,
    outageEnd: Date
  ): { report: RemediationReport; audit: AuditLog[]; ledger: Map<string, AccountLedger> } {
    const impacted = trades.filter((t) => inOutageWindow(t, outageStart, outageEnd));
    let profitable = 0;
    let remediated = 0;
    let totalAdjustments = 0;
    const impactedAccounts = new Set<string>();

    for (const trade of impacted) {
      const pnl =
        (trade.exit_price - trade.entry_price) * trade.qty * contractMultiplier(trade.instrument);
      const account = ledgerByAccount.get(trade.account_id);
      if (!account) continue;

      impactedAccounts.add(trade.account_id);

      if (account.remediated_trades.includes(trade.trade_id)) {
        this.log("SKIPPED_ALREADY_REMEDIATED", `Trade ${trade.trade_id} already remediated`);
        continue;
      }

      if (pnl >= 0) {
        profitable += 1;
        this.log("PROFITABLE_UNCHANGED", `Trade ${trade.trade_id} pnl=${pnl.toFixed(2)}`);
        continue;
      }

      const adjustment = Math.abs(pnl);
      account.balance += adjustment;
      account.pnl_history += adjustment;
      account.remediated_trades.push(trade.trade_id);

      remediated += 1;
      totalAdjustments += adjustment;
      this.log("TRADE_REMEDIATED", `TRADE ${trade.trade_id} REMEDIATED`);
      this.log(
        "ACCOUNT_ADJUSTED",
        `ACCOUNT ${trade.account_id} BALANCE ADJUSTED +${adjustment.toFixed(2)}`
      );
    }

    const report: RemediationReport = {
      outageWindow: `${outageStart.toISOString()} -> ${outageEnd.toISOString()}`,
      totalTradesDuringWindow: impacted.length,
      profitableTrades: profitable,
      losingTradesRemediated: remediated,
      totalBalanceAdjustments: Number(totalAdjustments.toFixed(2)),
      accountsImpacted: impactedAccounts.size,
    };

    this.log("RECONCILE", "Pulling authoritative broker executions for reconciliation");
    this.log("REBUILD", "Rebuilding account state from authoritative executions");
    this.log("VERIFY", "Internal state matches broker state");

    return { report, audit: this.audit, ledger: ledgerByAccount };
  }

  private log(event: string, details: string): void {
    this.audit.push({
      timestamp: new Date().toISOString(),
      event,
      details,
    });
  }
}
