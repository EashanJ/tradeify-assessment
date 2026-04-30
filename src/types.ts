export type Broker = "Broker_A" | "Broker_B" | "Broker_C" | "RITHMIC";
export type Side = "BUY" | "SELL";

export interface ExecutionEvent {
  broker: Broker;
  account_id: string;
  instrument: string;
  side: Side;
  qty: number;
  price: number;
  timestamp: string;
  execution_id: string;
}

export interface PositionUpdateEvent {
  broker: Broker;
  account_id: string;
  instrument: string;
  position_qty: number;
  avg_price: number;
  timestamp: string;
}

export interface MarketPriceEvent {
  instrument: string;
  price: number;
  timestamp: string;
}

export interface ClosedTrade {
  pnl: number;
  instrument: string;
  qty: number;
  closedAt: string;
}

export interface AccountState {
  accountId: string;
  position: number;
  avgPrice: number;
  realizedPnl: number;
  unrealizedPnl: number;
  dailyPnl: number;
  tradeCount: number;
  winRate: number;
  highWaterMark: number;
  riskStatus: "OK" | "VIOLATED";
  violations: string[];
  lastEventTs?: string;
}

export interface RiskRuleConfig {
  maxDailyLoss: number;
  maxPositionSize: number;
  maxContractsPerTrade: number;
  trailingDrawdown: number;
}
