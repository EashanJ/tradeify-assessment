import type { AccountState, ExecutionEvent, RiskRuleConfig } from "./types.js";

export class RiskEngine {
  constructor(private readonly rules: RiskRuleConfig) {}

  evaluate(account: AccountState, execution?: ExecutionEvent): string[] {
    const violations: string[] = [];

    if (account.dailyPnl <= this.rules.maxDailyLoss) {
      violations.push("MAX_DAILY_LOSS");
    }

    if (Math.abs(account.position) > this.rules.maxPositionSize) {
      violations.push("MAX_POSITION_SIZE");
    }

    if (execution && execution.qty > this.rules.maxContractsPerTrade) {
      violations.push("MAX_CONTRACTS_PER_TRADE");
    }

    const trailingFloor = account.highWaterMark - this.rules.trailingDrawdown;
    if (account.dailyPnl < trailingFloor) {
      violations.push("TRAILING_DRAWDOWN");
    }

    return violations;
  }
}
