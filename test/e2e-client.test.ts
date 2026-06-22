import { describe, expect, it, vi } from "vitest";
import { DirexioP2PClient } from "../src/p2p-client.js";
import { createToolHandlers } from "../src/tool-handlers.js";

describe("Direxio MCP action mapping", () => {
  it("calls the six mcp actions with the expected routes", async () => {
    const calls: Array<{ url: string; body: unknown }> = [];
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), body: JSON.parse(String(init?.body)) as unknown });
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
