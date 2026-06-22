import { describe, expect, it } from "vitest";
import { createDirexioMCPServer, jsonToolResult } from "../src/server.js";

describe("jsonToolResult", () => {
  it("returns JSON text content", () => {
    expect(jsonToolResult({ ok: true })).toEqual({
      content: [{ type: "text", text: JSON.stringify({ ok: true }) }]
    });
  });
});

describe("createDirexioMCPServer", () => {
  it("registers exactly the first-version Direxio tools", () => {
    const server = createDirexioMCPServer({ call: async () => ({ ok: true }) });
    const registeredTools = (server as unknown as { _registeredTools: Record<string, unknown> })._registeredTools;

    expect(Object.keys(registeredTools)).toEqual([
      "search_rooms",
      "send_message",
      "list_messages",
      "list_channel_posts",
      "list_post_comments",
      "comment_channel_post"
    ]);
  });
});
