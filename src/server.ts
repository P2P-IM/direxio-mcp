import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { toolInputShapes, type ToolInput } from "./contracts.js";
import type { JsonObject } from "./p2p-client.js";
import { createToolHandlers, type P2PCaller } from "./tool-handlers.js";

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
      inputSchema: toolInputShapes.search_rooms
    },
    async (input: ToolInput<"search_rooms">) => jsonToolResult(await handlers.search_rooms(input))
  );

  server.registerTool(
    "send_message",
    {
      description: "Send a plain text message to a Direxio private chat, group, or channel room.",
      inputSchema: toolInputShapes.send_message
    },
    async (input: ToolInput<"send_message">) => jsonToolResult(await handlers.send_message(input))
  );

  server.registerTool(
    "list_messages",
    {
      description: "List ordinary room messages by room_id and optional Unix millisecond time range.",
      inputSchema: toolInputShapes.list_messages
    },
    async (input: ToolInput<"list_messages">) => jsonToolResult(await handlers.list_messages(input))
  );

  server.registerTool(
    "list_channel_posts",
    {
      description: "List channel posts by channel room_id and optional Unix millisecond time range.",
      inputSchema: toolInputShapes.list_channel_posts
    },
    async (input: ToolInput<"list_channel_posts">) => jsonToolResult(await handlers.list_channel_posts(input))
  );

  server.registerTool(
    "list_post_comments",
    {
      description: "List comments for a channel post by post_id and optional Unix millisecond time range.",
      inputSchema: toolInputShapes.list_post_comments
    },
    async (input: ToolInput<"list_post_comments">) => jsonToolResult(await handlers.list_post_comments(input))
  );

  server.registerTool(
    "comment_channel_post",
    {
      description: "Publish a plain text comment to an existing Direxio channel post.",
      inputSchema: toolInputShapes.comment_channel_post
    },
    async (input: ToolInput<"comment_channel_post">) => jsonToolResult(await handlers.comment_channel_post(input))
  );

  return server;
}
