#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { loadConfigFromEnv } from "./config.js";
import { DirexioP2PClient } from "./p2p-client.js";
import { createDirexioMCPServer } from "./server.js";

async function main(): Promise<void> {
  const config = loadConfigFromEnv();
  const client = new DirexioP2PClient(config);
  const server = createDirexioMCPServer(client);
  await server.connect(new StdioServerTransport());
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`direxio-mcp: ${message}`);
  process.exit(1);
});
