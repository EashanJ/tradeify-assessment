import { RemediationEngine } from "./remediationEngine.js";
import type { AccountLedger, TradeRecord } from "./types.js";

const trades: TradeRecord[] = [
  {
    trade_id: "T-883721",
    account_id: "TRD-44821",
    instrument: "ESM4",
    entry_price: 5201.25,
    exit_price: 5198.0,
    qty: 2,
    entry_time: "2026-03-10T13:32:04.000Z",
    exit_time: "2026-03-10T13:34:02.000Z",
  },
  {
    trade_id: "T-883722",
    account_id: "TRD-44821",
    instrument: "NQH4",
    entry_price: 18210.25,
    exit_price: 18222.25,
    qty: 1,
    entry_time: "2026-03-10T13:36:04.000Z",
    exit_time: "2026-03-10T13:38:01.000Z",
  },
  {
    trade_id: "T-883800",
    account_id: "TRD-88312",
    instrument: "ESM4",
    entry_price: 5200.0,
    exit_price: 5196.5,
    qty: 1,
    entry_time: "2026-03-10T13:45:10.000Z",
    exit_time: "2026-03-10T13:46:00.000Z",
  },
];

const ledger = new Map<string, AccountLedger>([
  [
    "TRD-44821",
    {
      account_id: "TRD-44821",
      balance: 49500,
      pnl_history: -500,
      remediated_trades: [],
    },
  ],
  [
    "TRD-88312",
    {
      account_id: "TRD-88312",
      balance: 47000,
      pnl_history: -3000,
      remediated_trades: [],
    },
  ],
]);

const engine = new RemediationEngine();
const outageStart = new Date("2026-03-10T13:30:00.000Z"); // 09:30 EST
const outageEnd = new Date("2026-03-10T13:48:00.000Z"); // 09:48 EST

const result = engine.run(trades, ledger, outageStart, outageEnd);

console.log("Outage Window:", result.report.outageWindow);
console.log("Total Trades During Window:", result.report.totalTradesDuringWindow);
console.log("Profitable Trades:", result.report.profitableTrades);
console.log("Losing Trades Remediated:", result.report.losingTradesRemediated);
console.log("Total Balance Adjustments:", result.report.totalBalanceAdjustments);
console.log("Accounts Impacted:", result.report.accountsImpacted);
console.log("Audit events:", result.audit.length);
