import type { DirexioConfig } from "./config.js";

export type P2PRoute = "query" | "command";
export type JsonObject = Record<string, unknown>;

export class DirexioP2PClient {
  constructor(
    private readonly config: DirexioConfig,
    private readonly fetchImpl: typeof fetch = fetch
  ) {}

  async call(route: P2PRoute, action: string, params: JsonObject): Promise<JsonObject> {
    const response = await this.fetchImpl(`${this.config.domain}/_p2p/${route}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.config.agentToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ action, params })
    });

    const text = await response.text();
    const payload = parseJsonObject(text);
    if (!response.ok) {
      const message = typeof payload.error === "string" ? payload.error : text;
      throw new Error(`${action} failed with ${response.status}: ${message}`);
    }
    return payload;
  }
}

function parseJsonObject(text: string): JsonObject {
  if (!text.trim()) {
    return {};
  }
  const parsed = JSON.parse(text) as unknown;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Direxio backend returned a non-object JSON response");
  }
  return parsed as JsonObject;
}
