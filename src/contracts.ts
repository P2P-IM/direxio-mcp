import * as z from "zod/v4";
import type { P2PRoute } from "./p2p-client.js";

const limitSchema = z.number().int().positive().max(100).optional();
const searchRoomsLimitSchema = z.number().int().positive().max(100).default(50);
const timeRangeShape = {
  from_ts: z.number().int().nonnegative().optional(),
  to_ts: z.number().int().nonnegative().optional(),
  limit: limitSchema
};

export const toolInputShapes = {
  search_rooms: {
    query: z.string().trim().optional(),
    type: z.enum(["contact", "group", "channel", "all"]).optional(),
    limit: searchRoomsLimitSchema
  },
  send_message: {
    room_id: z.string().trim().min(1),
    msg: z.string().trim().min(1)
  },
  list_messages: {
    room_id: z.string().trim().min(1),
    ...timeRangeShape
  },
  list_channel_posts: {
    room_id: z.string().trim().min(1),
    ...timeRangeShape
  },
  list_post_comments: {
    post_id: z.string().trim().min(1),
    ...timeRangeShape
  },
  comment_channel_post: {
    post_id: z.string().trim().min(1),
    msg: z.string().trim().min(1)
  }
} as const;

export const toolSchemas = {
  search_rooms: z.object(toolInputShapes.search_rooms),
  send_message: z.object(toolInputShapes.send_message),
  list_messages: z.object(toolInputShapes.list_messages),
  list_channel_posts: z.object(toolInputShapes.list_channel_posts),
  list_post_comments: z.object(toolInputShapes.list_post_comments),
  comment_channel_post: z.object(toolInputShapes.comment_channel_post)
} as const;

export type ToolName = keyof typeof toolSchemas;
export type ToolInput<T extends ToolName> = z.infer<(typeof toolSchemas)[T]>;

export const toolActions: Record<ToolName, { route: P2PRoute; action: string }> = {
  search_rooms: { route: "query", action: "mcp.rooms.search" },
  send_message: { route: "command", action: "mcp.messages.send" },
  list_messages: { route: "query", action: "mcp.messages.list" },
  list_channel_posts: { route: "query", action: "mcp.channel_posts.list" },
  list_post_comments: { route: "query", action: "mcp.channel_comments.list" },
  comment_channel_post: { route: "command", action: "mcp.channel_comments.create" }
};
