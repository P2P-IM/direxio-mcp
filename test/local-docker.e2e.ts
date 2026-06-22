import { describe, expect, it } from "vitest";
import { loadConfigFromEnv } from "../src/config.js";
import type { JsonObject } from "../src/p2p-client.js";
import { DirexioP2PClient } from "../src/p2p-client.js";
import { createToolHandlers } from "../src/tool-handlers.js";

const e2eEnabled = process.env.DIREXIO_E2E === "1";
const roomId = optionalEnv("DIREXIO_E2E_ROOM_ID");
const channelRoomId = optionalEnv("DIREXIO_E2E_CHANNEL_ROOM_ID");
const postId = optionalEnv("DIREXIO_E2E_POST_ID");

const describeLocalDocker = e2eEnabled ? describe : describe.skip;

describeLocalDocker("local Docker Direxio backend", () => {
  it("searches rooms through mcp.rooms.search", async () => {
    const handlers = createE2EHandlers();

    const result = await handlers.search_rooms({ limit: 10 });

    expectArrayField(result, "rooms");
  });

  (roomId ? it : it.skip)("sends and lists ordinary messages by room_id", async () => {
    const handlers = createE2EHandlers();
    const now = Date.now();
    const msg = `direxio-mcp e2e message ${now}`;

    const sendResult = await handlers.send_message({ room_id: roomId, msg });
    expect(sendResult.ok).toBe(true);

    const listResult = await handlers.list_messages({ room_id: roomId, from_ts: now - 60_000, limit: 20 });
    expectArrayField(listResult, "messages");
  });

  (channelRoomId ? it : it.skip)("lists channel posts by channel room_id", async () => {
    const handlers = createE2EHandlers();

    const result = await handlers.list_channel_posts({ room_id: channelRoomId, limit: 20 });

    expectArrayField(result, "posts");
  });

  (postId ? it : it.skip)("lists channel post comments by post_id", async () => {
    const handlers = createE2EHandlers();

    const result = await handlers.list_post_comments({ post_id: postId, limit: 20 });

    expectArrayField(result, "comments");
  });

  (postId ? it : it.skip)("creates a text comment on a channel post", async () => {
    const handlers = createE2EHandlers();
    const msg = `direxio-mcp e2e comment ${Date.now()}`;

    const result = await handlers.comment_channel_post({ post_id: postId, msg });

    expect(result.ok).toBe(true);
  });
});

function createE2EHandlers() {
  const config = loadConfigFromEnv(process.env);
  return createToolHandlers(new DirexioP2PClient(config));
}

function optionalEnv(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

function expectArrayField(result: JsonObject, field: string): void {
  expect(result).toHaveProperty(field);
  expect(Array.isArray(result[field])).toBe(true);
}
