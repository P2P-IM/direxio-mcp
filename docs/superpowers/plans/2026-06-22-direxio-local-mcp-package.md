# Direxio Local MCP Package Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a standalone TypeScript/Node stdio MCP server that exposes six concise Direxio tools backed by the backend `mcp.*` P2P actions.

**Architecture:** The package is a thin local adapter: validate tool inputs with Zod, call Direxio `/_p2p/query` or `/_p2p/command` using `DIREXIO_DOMAIN` and `DIREXIO_AGENT_TOKEN`, and return JSON text to MCP clients. It does not request or store Matrix tokens.

**Tech Stack:** Node.js 20+, TypeScript, official MCP TypeScript server package `@modelcontextprotocol/server`, Zod v4, Vitest, npm distribution.

---

## File Structure

- Create: `/home/adam/direxio/direxio-mcp/package.json` — npm metadata, bin entry, scripts.
- Create: `/home/adam/direxio/direxio-mcp/tsconfig.json` — ESM TypeScript build config.
- Create: `/home/adam/direxio/direxio-mcp/vitest.config.ts` — test config.
- Create: `/home/adam/direxio/direxio-mcp/src/config.ts` — environment config parsing.
- Create: `/home/adam/direxio/direxio-mcp/src/p2p-client.ts` — P2P body-action HTTP client.
- Create: `/home/adam/direxio/direxio-mcp/src/contracts.ts` — tool input schemas, route/action map, result types.
- Create: `/home/adam/direxio/direxio-mcp/src/tool-handlers.ts` — pure handler functions for six tools.
- Create: `/home/adam/direxio/direxio-mcp/src/server.ts` — MCP server registration.
- Create: `/home/adam/direxio/direxio-mcp/src/index.ts` — stdio entrypoint.
- Create: `/home/adam/direxio/direxio-mcp/test/*.test.ts` — unit tests.
- Create: `/home/adam/direxio/direxio-mcp/README.md` — install and MCP client usage.
- Create: `/home/adam/direxio/direxio-mcp/.gitignore` — local build artifacts.

## Task 1: Scaffold npm TypeScript Project

**Files:**
- Create: `/home/adam/direxio/direxio-mcp/package.json`
- Create: `/home/adam/direxio/direxio-mcp/tsconfig.json`
- Create: `/home/adam/direxio/direxio-mcp/vitest.config.ts`
- Create: `/home/adam/direxio/direxio-mcp/.gitignore`

- [ ] **Step 1: Initialize git for the new project**

Run:

```bash
cd /home/adam/direxio/direxio-mcp
git init
```

Expected: a new git repository in `/home/adam/direxio/direxio-mcp`, separate from `/home/adam/direxio/de-as`.

- [ ] **Step 2: Create package metadata**

Create `package.json`:

```json
{
  "name": "@direxio/local-mcp",
  "version": "0.1.0",
  "description": "Local MCP server for Direxio P2P chat workflows",
  "type": "module",
  "bin": {
    "direxio-mcp": "./dist/index.js"
  },
  "files": [
    "dist",
    "README.md"
  ],
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "dev": "tsx src/index.ts",
    "test": "vitest run --passWithNoTests",
    "typecheck": "tsc -p tsconfig.json --noEmit"
  },
  "engines": {
    "node": ">=20"
  },
  "license": "MIT",
  "dependencies": {},
  "devDependencies": {}
}
```

- [ ] **Step 3: Install dependencies**

Run:

```bash
npm install @modelcontextprotocol/server zod
npm install -D typescript tsx vitest @types/node
```

Expected: `package.json` and `package-lock.json` contain the installed packages. The official TypeScript MCP server docs show `McpServer`, `StdioServerTransport`, and `zod/v4` imports from `@modelcontextprotocol/server`.

- [ ] **Step 4: Add TypeScript config**

Create `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "lib": ["ES2022"],
    "types": ["node"],
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "skipLibCheck": true,
    "rootDir": "src",
    "outDir": "dist",
    "declaration": true,
    "sourceMap": true
  },
  "include": ["src/**/*.ts"],
  "exclude": ["dist", "node_modules", "test"]
}
```

- [ ] **Step 5: Add Vitest config**

Create `vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"]
  }
});
```

- [ ] **Step 6: Add gitignore**

Create `.gitignore`:

```gitignore
node_modules/
dist/
coverage/
.env
npm-debug.log*
```

- [ ] **Step 7: Verify scaffold**

Run:

```bash
npm run typecheck
npm test
```

Expected: typecheck succeeds with no input files or only project setup; tests report no tests found or pass after Vitest initializes.

- [ ] **Step 8: Commit scaffold**

```bash
git add package.json package-lock.json tsconfig.json vitest.config.ts .gitignore
git commit -m "chore: scaffold Direxio local MCP package"
```

## Task 2: Implement Configuration and P2P Client

**Files:**
- Create: `/home/adam/direxio/direxio-mcp/src/config.ts`
- Create: `/home/adam/direxio/direxio-mcp/src/p2p-client.ts`
- Create: `/home/adam/direxio/direxio-mcp/test/config.test.ts`
- Create: `/home/adam/direxio/direxio-mcp/test/p2p-client.test.ts`

- [ ] **Step 1: Write config tests**

Create `test/config.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { loadConfigFromEnv, normalizeDomain } from "../src/config.js";

describe("normalizeDomain", () => {
  it("accepts an absolute origin and strips trailing slash", () => {
    expect(normalizeDomain("https://example.com/")).toBe("https://example.com");
  });

  it("rejects route prefixes", () => {
    expect(() => normalizeDomain("https://example.com/_p2p")).toThrow(
      "DIREXIO_DOMAIN must be the service origin without a route prefix"
    );
  });
});

describe("loadConfigFromEnv", () => {
  it("requires domain and agent token", () => {
    expect(() => loadConfigFromEnv({})).toThrow("DIREXIO_DOMAIN is required");
    expect(() => loadConfigFromEnv({ DIREXIO_DOMAIN: "https://example.com" })).toThrow(
      "DIREXIO_AGENT_TOKEN is required"
    );
  });
});
```

- [ ] **Step 2: Implement config**

Create `src/config.ts`:

```ts
export interface DirexioConfig {
  domain: string;
  agentToken: string;
}

export function normalizeDomain(value: string | undefined): string {
  const raw = value?.trim().replace(/\/+$/, "") ?? "";
  if (!raw) {
    throw new Error("DIREXIO_DOMAIN is required");
  }
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error("DIREXIO_DOMAIN must be an absolute service origin such as https://example.com");
  }
  if (!parsed.protocol || !parsed.host) {
    throw new Error("DIREXIO_DOMAIN must be an absolute service origin such as https://example.com");
  }
  if (parsed.pathname !== "/" && parsed.pathname !== "") {
    throw new Error("DIREXIO_DOMAIN must be the service origin without a route prefix");
  }
  parsed.pathname = "";
  parsed.search = "";
  parsed.hash = "";
  return parsed.toString().replace(/\/+$/, "");
}

export function loadConfigFromEnv(env: NodeJS.ProcessEnv = process.env): DirexioConfig {
  const domain = normalizeDomain(env.DIREXIO_DOMAIN);
  const agentToken = env.DIREXIO_AGENT_TOKEN?.trim() ?? "";
  if (!agentToken) {
    throw new Error("DIREXIO_AGENT_TOKEN is required");
  }
  return { domain, agentToken };
}
```

- [ ] **Step 3: Write P2P client tests**

Create `test/p2p-client.test.ts`:

```ts
import { describe, expect, it, vi } from "vitest";
import { DirexioP2PClient } from "../src/p2p-client.js";

describe("DirexioP2PClient", () => {
  it("posts query action envelopes with Agent token", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));
    const client = new DirexioP2PClient(
      { domain: "https://example.com", agentToken: "agent" },
      fetchMock as typeof fetch
    );

    const result = await client.call("query", "mcp.rooms.search", { query: "Alice" });

    expect(result).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://example.com/_p2p/query",
      expect.objectContaining({
        method: "POST",
        headers: {
          "Authorization": "Bearer agent",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ action: "mcp.rooms.search", params: { query: "Alice" } })
      })
    );
  });

  it("throws concise backend errors", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ error: "M_UNKNOWN_TOKEN" }), { status: 401 }));
    const client = new DirexioP2PClient(
      { domain: "https://example.com", agentToken: "bad" },
      fetchMock as typeof fetch
    );

    await expect(client.call("query", "mcp.rooms.search", {})).rejects.toThrow(
      "mcp.rooms.search failed with 401: M_UNKNOWN_TOKEN"
    );
  });
});
```

- [ ] **Step 4: Implement P2P client**

Create `src/p2p-client.ts`:

```ts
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
        "Authorization": `Bearer ${this.config.agentToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ action, params })
    });
    const text = await response.text();
    const payload = text.trim() ? (JSON.parse(text) as JsonObject) : {};
    if (!response.ok) {
      const message = typeof payload.error === "string" ? payload.error : text;
      throw new Error(`${action} failed with ${response.status}: ${message}`);
    }
    return payload;
  }
}
```

- [ ] **Step 5: Run tests**

```bash
npm test -- config p2p-client
npm run typecheck
```

Expected: PASS.

- [ ] **Step 6: Commit config and client**

```bash
git add src/config.ts src/p2p-client.ts test/config.test.ts test/p2p-client.test.ts
git commit -m "feat: add Direxio P2P client"
```

## Task 3: Define Tool Contracts and Pure Handlers

**Files:**
- Create: `/home/adam/direxio/direxio-mcp/src/contracts.ts`
- Create: `/home/adam/direxio/direxio-mcp/src/tool-handlers.ts`
- Create: `/home/adam/direxio/direxio-mcp/test/tool-handlers.test.ts`

- [ ] **Step 1: Write handler tests**

Create `test/tool-handlers.test.ts`:

```ts
import { describe, expect, it, vi } from "vitest";
import { createToolHandlers } from "../src/tool-handlers.js";

describe("tool handlers", () => {
  it("maps search_rooms to mcp.rooms.search query action", async () => {
    const call = vi.fn(async () => ({ rooms: [] }));
    const handlers = createToolHandlers({ call });

    const result = await handlers.search_rooms({ query: "Alice", type: "contact" });

    expect(result).toEqual({ rooms: [] });
    expect(call).toHaveBeenCalledWith("query", "mcp.rooms.search", { query: "Alice", type: "contact" });
  });

  it("maps send_message to mcp.messages.send command action", async () => {
    const call = vi.fn(async () => ({ ok: true, event_id: "$event" }));
    const handlers = createToolHandlers({ call });

    const result = await handlers.send_message({ room_id: "!room:example.com", msg: "hello" });

    expect(result).toEqual({ ok: true, event_id: "$event" });
    expect(call).toHaveBeenCalledWith("command", "mcp.messages.send", {
      room_id: "!room:example.com",
      msg: "hello"
    });
  });

  it("maps channel comment tool to command action", async () => {
    const call = vi.fn(async () => ({ ok: true, comment_id: "comment_1" }));
    const handlers = createToolHandlers({ call });

    await handlers.comment_channel_post({ post_id: "post_1", msg: "agree" });

    expect(call).toHaveBeenCalledWith("command", "mcp.channel_comments.create", {
      post_id: "post_1",
      msg: "agree"
    });
  });
});
```

- [ ] **Step 2: Define contracts**

Create `src/contracts.ts`:

```ts
import * as z from "zod/v4";
import type { P2PRoute } from "./p2p-client.js";

const limitSchema = z.number().int().positive().max(100).optional();
const timeRangeSchema = {
  from_ts: z.number().int().nonnegative().optional(),
  to_ts: z.number().int().nonnegative().optional(),
  limit: limitSchema
};

export const toolSchemas = {
  search_rooms: z.object({
    query: z.string().trim().optional(),
    type: z.enum(["contact", "group", "channel", "all"]).optional(),
    limit: limitSchema
  }),
  send_message: z.object({
    room_id: z.string().trim().min(1),
    msg: z.string().trim().min(1)
  }),
  list_messages: z.object({
    room_id: z.string().trim().min(1),
    ...timeRangeSchema
  }),
  list_channel_posts: z.object({
    room_id: z.string().trim().min(1),
    ...timeRangeSchema
  }),
  list_post_comments: z.object({
    post_id: z.string().trim().min(1),
    ...timeRangeSchema
  }),
  comment_channel_post: z.object({
    post_id: z.string().trim().min(1),
    msg: z.string().trim().min(1)
  })
} as const;

export type ToolName = keyof typeof toolSchemas;

export const toolActions: Record<ToolName, { route: P2PRoute; action: string }> = {
  search_rooms: { route: "query", action: "mcp.rooms.search" },
  send_message: { route: "command", action: "mcp.messages.send" },
  list_messages: { route: "query", action: "mcp.messages.list" },
  list_channel_posts: { route: "query", action: "mcp.channel_posts.list" },
  list_post_comments: { route: "query", action: "mcp.channel_comments.list" },
  comment_channel_post: { route: "command", action: "mcp.channel_comments.create" }
};
```

- [ ] **Step 3: Implement pure handlers**

Create `src/tool-handlers.ts`:

```ts
import { toolActions, toolSchemas, type ToolName } from "./contracts.js";
import type { JsonObject, P2PRoute } from "./p2p-client.js";

export interface P2PCaller {
  call(route: P2PRoute, action: string, params: JsonObject): Promise<JsonObject>;
}

type HandlerMap = {
  [K in ToolName]: (input: unknown) => Promise<JsonObject>;
};

export function createToolHandlers(client: P2PCaller): HandlerMap {
  return Object.fromEntries(
    Object.keys(toolSchemas).map((name) => {
      const toolName = name as ToolName;
      return [
        toolName,
        async (input: unknown) => {
          const params = toolSchemas[toolName].parse(input) as JsonObject;
          const { route, action } = toolActions[toolName];
          return client.call(route, action, params);
        }
      ];
    })
  ) as HandlerMap;
}
```

- [ ] **Step 4: Run handler tests**

```bash
npm test -- tool-handlers
npm run typecheck
```

Expected: PASS.

- [ ] **Step 5: Commit contracts and handlers**

```bash
git add src/contracts.ts src/tool-handlers.ts test/tool-handlers.test.ts
git commit -m "feat: add Direxio MCP tool handlers"
```

## Task 4: Register MCP Server Tools

**Files:**
- Create: `/home/adam/direxio/direxio-mcp/src/server.ts`
- Create: `/home/adam/direxio/direxio-mcp/src/index.ts`
- Create: `/home/adam/direxio/direxio-mcp/test/server.test.ts`

- [ ] **Step 1: Write JSON result helper test**

Create `test/server.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { jsonToolResult } from "../src/server.js";

describe("jsonToolResult", () => {
  it("returns JSON text content", () => {
    expect(jsonToolResult({ ok: true })).toEqual({
      content: [{ type: "text", text: JSON.stringify({ ok: true }) }]
    });
  });
});
```

- [ ] **Step 2: Implement server registration**

Create `src/server.ts`:

```ts
import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { toolSchemas } from "./contracts.js";
import type { JsonObject } from "./p2p-client.js";
import type { P2PCaller } from "./tool-handlers.js";
import { createToolHandlers } from "./tool-handlers.js";

export function jsonToolResult(value: JsonObject) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(value) }]
  };
}

export function createDirexioMCPServer(client: P2PCaller): McpServer {
  const server = new McpServer({ name: "direxio-mcp-server", version: "0.1.0" });
  const handlers = createToolHandlers(client);

  server.registerTool(
    "search_rooms",
    {
      description: "Search or list Direxio contacts, groups, and channels. Use returned room_id with message tools.",
      inputSchema: toolSchemas.search_rooms
    },
    async (input: z.infer<typeof toolSchemas.search_rooms>) => jsonToolResult(await handlers.search_rooms(input))
  );

  server.registerTool(
    "send_message",
    {
      description: "Send a plain text message to a Direxio private chat, group, or channel room.",
      inputSchema: toolSchemas.send_message
    },
    async (input: z.infer<typeof toolSchemas.send_message>) => jsonToolResult(await handlers.send_message(input))
  );

  server.registerTool(
    "list_messages",
    {
      description: "List ordinary room messages by room_id and optional Unix millisecond time range.",
      inputSchema: toolSchemas.list_messages
    },
    async (input: z.infer<typeof toolSchemas.list_messages>) => jsonToolResult(await handlers.list_messages(input))
  );

  server.registerTool(
    "list_channel_posts",
    {
      description: "List channel posts by channel room_id and optional Unix millisecond time range.",
      inputSchema: toolSchemas.list_channel_posts
    },
    async (input: z.infer<typeof toolSchemas.list_channel_posts>) => jsonToolResult(await handlers.list_channel_posts(input))
  );

  server.registerTool(
    "list_post_comments",
    {
      description: "List comments for a channel post by post_id and optional Unix millisecond time range.",
      inputSchema: toolSchemas.list_post_comments
    },
    async (input: z.infer<typeof toolSchemas.list_post_comments>) => jsonToolResult(await handlers.list_post_comments(input))
  );

  server.registerTool(
    "comment_channel_post",
    {
      description: "Publish a plain text comment to an existing Direxio channel post.",
      inputSchema: toolSchemas.comment_channel_post
    },
    async (input: z.infer<typeof toolSchemas.comment_channel_post>) => jsonToolResult(await handlers.comment_channel_post(input))
  );

  return server;
}
```

- [ ] **Step 3: Implement stdio entrypoint**

Create `src/index.ts`:

```ts
#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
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
```

- [ ] **Step 4: Run server tests and build**

```bash
npm test -- server
npm run build
```

Expected: PASS and `dist/index.js` exists.

- [ ] **Step 5: Make built binary executable**

Run:

```bash
chmod +x dist/index.js
node dist/index.js --help
```

Expected: without env vars, process exits non-zero and stderr contains `DIREXIO_DOMAIN is required`.

- [ ] **Step 6: Commit MCP server**

```bash
git add src/server.ts src/index.ts test/server.test.ts
git commit -m "feat: register Direxio MCP stdio server"
```

## Task 5: Add End-to-End Tool Call Tests With Mock HTTP

**Files:**
- Create: `/home/adam/direxio/direxio-mcp/test/e2e-client.test.ts`

- [ ] **Step 1: Add test covering all six backend action mappings**

Create `test/e2e-client.test.ts`:

```ts
import { describe, expect, it, vi } from "vitest";
import { DirexioP2PClient } from "../src/p2p-client.js";
import { createToolHandlers } from "../src/tool-handlers.js";

describe("Direxio MCP action mapping", () => {
  it("calls the six mcp actions with the expected routes", async () => {
    const calls: Array<{ url: string; body: unknown }> = [];
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), body: JSON.parse(String(init?.body)) });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    });
    const client = new DirexioP2PClient(
      { domain: "https://example.com", agentToken: "agent" },
      fetchMock as typeof fetch
    );
    const handlers = createToolHandlers(client);

    await handlers.search_rooms({});
    await handlers.send_message({ room_id: "!room:example.com", msg: "hello" });
    await handlers.list_messages({ room_id: "!room:example.com", limit: 20 });
    await handlers.list_channel_posts({ room_id: "!channel:example.com" });
    await handlers.list_post_comments({ post_id: "post_1" });
    await handlers.comment_channel_post({ post_id: "post_1", msg: "agree" });

    expect(calls.map((call) => call.url)).toEqual([
      "https://example.com/_p2p/query",
      "https://example.com/_p2p/command",
      "https://example.com/_p2p/query",
      "https://example.com/_p2p/query",
      "https://example.com/_p2p/query",
      "https://example.com/_p2p/command"
    ]);
    expect(calls.map((call) => (call.body as { action: string }).action)).toEqual([
      "mcp.rooms.search",
      "mcp.messages.send",
      "mcp.messages.list",
      "mcp.channel_posts.list",
      "mcp.channel_comments.list",
      "mcp.channel_comments.create"
    ]);
  });
});
```

- [ ] **Step 2: Run all tests**

```bash
npm test
npm run typecheck
npm run build
```

Expected: PASS.

- [ ] **Step 3: Commit E2E mapping tests**

```bash
git add test/e2e-client.test.ts
git commit -m "test: cover MCP backend action mapping"
```

## Task 6: Add README and MCP Client Usage

**Files:**
- Create: `/home/adam/direxio/direxio-mcp/README.md`

- [ ] **Step 1: Write README**

Create `README.md`:

```markdown
# Direxio Local MCP

Local MCP server for Direxio chat workflows.

## Install

```bash
npm install -g @direxio/local-mcp
```

## Configuration

Set:

```bash
export DIREXIO_DOMAIN="https://example.com"
export DIREXIO_AGENT_TOKEN="<agent token>"
```

`DIREXIO_DOMAIN` must be the service origin. Do not include `/_p2p` or `/_matrix`.

## MCP Server Command

```bash
direxio-mcp
```

## Tools

- `search_rooms` — search or list contacts, groups, and channels.
- `send_message` — send a plain text ordinary message by `room_id`.
- `list_messages` — read ordinary messages by `room_id` and optional `from_ts` / `to_ts`.
- `list_channel_posts` — read channel posts by channel `room_id`.
- `list_post_comments` — read comments for a channel `post_id`.
- `comment_channel_post` — publish a plain text comment to an existing channel post.

All tool results are concise JSON. The local MCP server does not request, store, or expose Matrix access tokens.
```

- [ ] **Step 2: Verify markdown and package files**

Run:

```bash
npm pack --dry-run
git diff --check -- README.md package.json tsconfig.json src test
```

Expected: package contains `dist`, `README.md`, `package.json`, and no source-only build artifacts outside the intended npm package.

- [ ] **Step 3: Commit README**

```bash
git add README.md
git commit -m "docs: document Direxio local MCP usage"
```

## Task 7: Final Local MCP Verification

**Files:**
- Verify all local MCP files.

- [ ] **Step 1: Run full local verification**

```bash
cd /home/adam/direxio/direxio-mcp
npm test
npm run typecheck
npm run build
npm pack --dry-run
```

Expected: all commands succeed.

- [ ] **Step 2: Smoke test missing configuration**

```bash
env -u DIREXIO_DOMAIN -u DIREXIO_AGENT_TOKEN node dist/index.js
```

Expected: process exits non-zero and stderr contains:

```text
direxio-mcp: DIREXIO_DOMAIN is required
```

- [ ] **Step 3: Commit final package metadata if changed**

```bash
git add package.json package-lock.json README.md src test tsconfig.json vitest.config.ts
git commit -m "chore: verify Direxio local MCP package"
```
