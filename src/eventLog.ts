import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { appendFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { ExecutionEvent, MarketPriceEvent } from "./types.js";

export type LoggedEvent =
  | { type: "execution"; payload: ExecutionEvent }
  | { type: "market"; payload: MarketPriceEvent };

export class EventLogStore {
  constructor(private readonly filePath: string) {
    const parent = dirname(filePath);
    if (!existsSync(parent)) {
      mkdirSync(parent, { recursive: true });
    }
  }

  async append(event: LoggedEvent): Promise<void> {
    const line = JSON.stringify(event);
    await appendFile(this.filePath, `${line}\n`, "utf8");
  }

  loadAll(): LoggedEvent[] {
    if (!existsSync(this.filePath)) return [];
    const raw = readFileSync(this.filePath, "utf8").trim();
    if (!raw) return [];

    const parsed: LoggedEvent[] = [];
    for (const line of raw.split("\n")) {
      if (!line.trim()) continue;
      parsed.push(JSON.parse(line) as LoggedEvent);
    }
    return parsed;
  }
}
