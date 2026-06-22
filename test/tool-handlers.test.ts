import { describe, expect, it, vi } from "vitest";
import { createToolHandlers } from "../src/tool-handlers.js";

describe("tool handlers", () => {
  it("maps search_rooms to mcp.rooms.search query action", async () => {
    const call = vi.fn(async () => ({ rooms: [] }));
    const handlers = createToolHandlers({ call });

    const result = await handlers.search_rooms({ query: "Alice", type: "contact" });

    expect(result).toEqual({ rooms: [] });
    expect(call).toHaveBeenCalledWith("query", "mcp.rooms.search", { query: "Alice", type: "contact", limit: 50 });
  });

  it("uses a default search_rooms limit of 50", async () => {
    const call = vi.fn(async () => ({ rooms: [] }));
    const handlers = createToolHandlers({ call });

    await handlers.search_rooms({});

    expect(call).toHaveBeenCalledWith("query", "mcp.rooms.search", { limit: 50 });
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
