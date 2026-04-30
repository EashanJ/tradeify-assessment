import { FeedSimulator } from "./feedSimulator.js";
import { EventLogStore } from "./eventLog.js";
import { RiskEngine } from "./riskEngine.js";
import { startServer } from "./server.js";
import { AccountStateEngine } from "./stateEngine.js";
import type { RiskRuleConfig } from "./types.js";

const rules: RiskRuleConfig = {
  maxDailyLoss: -2500,
  maxPositionSize: 10,
  maxContractsPerTrade: 5,
  trailingDrawdown: 3000,
};

const riskEngine = new RiskEngine(rules);
const stateEngine = new AccountStateEngine(riskEngine);
const simulator = new FeedSimulator();
const logStore = new EventLogStore("data/events.jsonl");

const replayMode = process.env.REPLAY_MODE === "true";

async function wireLiveIngestion(): Promise<void> {
  simulator.on("execution", async (event) => {
    stateEngine.ingestExecution(event);
    await logStore.append({ type: "execution", payload: event });
  });

  simulator.on("market", async (event) => {
    stateEngine.ingestMarketPrice(event);
    await logStore.append({ type: "market", payload: event });
  });
}

function replayFromLog(): void {
  const history = logStore.loadAll();
  for (const event of history) {
    if (event.type === "execution") {
      stateEngine.ingestExecution(event.payload);
    } else {
      stateEngine.ingestMarketPrice(event.payload);
    }
  }
  console.log(`Replayed ${history.length} events from data/events.jsonl`);
}

void wireLiveIngestion();
if (replayMode) {
  replayFromLog();
}

startServer(stateEngine, 8080);
simulator.start(80);

console.log(`Feed simulator started. replayMode=${replayMode}`);
