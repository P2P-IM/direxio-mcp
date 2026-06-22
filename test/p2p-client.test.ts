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
          Authorization: "Bearer agent",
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
