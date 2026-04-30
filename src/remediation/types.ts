export interface TradeRecord {
  trade_id: string;
  account_id: string;
  instrument: "ESM4" | "NQH4";
  entry_price: number;
  exit_price: number;
  qty: number;
  entry_time: string;
  exit_time: string;
}

export interface AccountLedger {
  account_id: string;
  balance: number;
  pnl_history: number;
  remediated_trades: string[];
}

export interface AuditLog {
  timestamp: string;
  event: string;
  details: string;
}

export interface RemediationReport {
  outageWindow: string;
  totalTradesDuringWindow: number;
  profitableTrades: number;
  losingTradesRemediated: number;
  totalBalanceAdjustments: number;
  accountsImpacted: number;
}
