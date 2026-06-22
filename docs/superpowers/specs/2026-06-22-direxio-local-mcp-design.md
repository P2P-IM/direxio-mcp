# Direxio Local MCP Design

## Goal

Build a standalone TypeScript/Node local MCP server for Direxio. Users install and run it from npm, configure a Direxio domain and Agent token, then use concise MCP tools to find rooms, send/read plain messages, read channel posts, read post comments, and comment on existing posts.

The MCP server must keep inputs simple and outputs concise. It must not expose verbose backend product views or Matrix credentials to agents.

## Project Boundary

Create the project under:

```text
/home/adam/direxio/direxio-mcp
```

Do not implement or commit this project inside the existing `/home/adam/direxio/de-as` repository. Backend support in `de-as` is still required later for the `mcp.*` action contract, but that work should be planned separately from the local MCP package.

## Runtime and Distribution

Use TypeScript on Node.js.

The first release supports npm installation and stdio MCP execution. Do not build a Python or uv implementation in the first release.

Configuration comes from environment variables:

```bash
DIREXIO_DOMAIN="https://example.com"
DIREXIO_AGENT_TOKEN="<agent token>"
```

`DIREXIO_DOMAIN` is the service origin only. It must not include `/_p2p` or `/_matrix`.

## Architecture

The local MCP server is thin:

1. Validate MCP tool inputs.
2. Call Direxio backend P2P actions through `POST /_p2p/query` or `POST /_p2p/command`.
3. Return concise JSON to the MCP client.

The local MCP server must not obtain, store, or expose a Matrix access token. Backend `mcp.*` actions are responsible for any server-side Matrix session or Matrix Client-Server work needed to send and read messages.

## MCP Tools

Expose exactly these first-version tools:

```text
search_rooms
send_message
list_messages
list_channel_posts
list_post_comments
comment_channel_post
```

Tool names are chat-oriented and do not repeat Direxio, P2P, or backend action names.

### search_rooms

Find contacts, groups, and channels, or return lists when `query` is omitted.

Input:

```ts
{
  query?: string
  type?: "contact" | "group" | "channel" | "all"
  limit?: number
}
```

Default behavior:

- Empty `query` returns a list.
- Empty `type` or `"all"` returns mixed contacts, groups, and channels.
- Results are sorted by recent activity by default.
- Default `limit` is 50.

Output:

```json
{
  "rooms": [
    {
      "type": "contact",
      "name": "Alice",
      "room_id": "!abc:example.com",
      "subtitle": "@alice:example.com",
      "last_msg": "hello",
      "last_ts": 1710000000000
    }
  ]
}
```

### send_message

Send a plain text ordinary room message to a private chat, group, or channel room.

Input:

```ts
{
  room_id: string
  msg: string
}
```

Output:

```json
{
  "ok": true,
  "room_id": "!abc:example.com",
  "event_id": "$event",
  "ts": 1710000000000
}
```

First version supports text only. It does not support files, images, rich Matrix event composition, or publishing new channel posts.

### list_messages

Read ordinary room messages only. Do not include channel posts or post comments in this timeline.

Input:

```ts
{
  room_id: string
  from_ts?: number
  to_ts?: number
  limit?: number
}
```

`from_ts` and `to_ts` are Unix millisecond timestamps. Natural-language time conversion is a local MCP/client responsibility.

Output:

```json
{
  "room_id": "!abc:example.com",
  "name": "Alice",
  "messages": [
    {
      "ts": 1710000000000,
      "sender": "Alice",
      "msg": "hello"
    }
  ]
}
```

### list_channel_posts

Read channel posts for a channel room. The caller passes `room_id`; the backend resolves the channel internally.

Input:

```ts
{
  room_id: string
  from_ts?: number
  to_ts?: number
  limit?: number
}
```

Output:

```json
{
  "room_id": "!channel:example.com",
  "name": "Product Channel",
  "posts": [
    {
      "post_id": "post_123",
      "ts": 1710000000000,
      "sender": "Alice",
      "msg": "post body",
      "comment_count": 3
    }
  ]
}
```

### list_post_comments

Read comments for a channel post.

Input:

```ts
{
  post_id: string
  from_ts?: number
  to_ts?: number
  limit?: number
}
```

Output:

```json
{
  "post_id": "post_123",
  "comments": [
    {
      "comment_id": "comment_456",
      "ts": 1710000000000,
      "sender": "Alice",
      "msg": "comment body"
    }
  ]
}
```

### comment_channel_post

Publish a plain text comment to an existing channel post.

Input:

```ts
{
  post_id: string
  msg: string
}
```

Output:

```json
{
  "ok": true,
  "post_id": "post_123",
  "comment_id": "comment_456",
  "ts": 1710000000000
}
```

## Backend Action Contract

Add exactly these backend P2P actions in `de-as`:

```text
mcp.rooms.search
mcp.messages.send
mcp.messages.list
mcp.channel_posts.list
mcp.channel_comments.list
mcp.channel_comments.create
```

These actions should be concise, MCP-oriented contracts. They must not return full `conversationView`, `channelPostRecord`, `channelCommentRecord`, Matrix event payloads, capability maps, hydration state, projection state, or internal Matrix tokens.

All six actions are protected and should be available through Agent token permission defaults.

Route hints:

- `mcp.rooms.search`: query
- `mcp.messages.list`: query
- `mcp.channel_posts.list`: query
- `mcp.channel_comments.list`: query
- `mcp.messages.send`: command
- `mcp.channel_comments.create`: command

## Message Semantics

Ordinary messages and channel content remain separate:

- `send_message` sends ordinary plain text room messages.
- `list_messages` reads ordinary room messages.
- `list_channel_posts` reads channel posts.
- `list_post_comments` reads comments for one post.
- `comment_channel_post` publishes a plain text post comment.

The first release does not publish new channel posts.

## Error Handling

MCP tools should return structured errors with concise messages. Do not leak access tokens or verbose backend payloads.

Recommended error categories:

- Missing configuration: `DIREXIO_DOMAIN` or `DIREXIO_AGENT_TOKEN` missing.
- Authentication failure: Agent token rejected.
- Permission disabled: relevant `mcp.*` action disabled for Agent access.
- Not found: room, channel, post, or comment target not found.
- Validation failure: missing `room_id`, missing `post_id`, empty `msg`, invalid timestamps, invalid `type`.
- Backend failure: network or server error.

## Testing

Local MCP package tests:

- Input schema validation for all six tools.
- Correct P2P envelope and route selection for all six backend actions.
- Output mapping from backend concise JSON into MCP content.
- Configuration validation for domain and Agent token.
- Error mapping for auth, permission, validation, and network failures.

Backend `de-as` tests later:

- `p2p.Service.Handle` dispatch tests for all six `mcp.*` actions.
- Focused response-shape tests proving verbose fields are omitted.
- Agent permission default tests.
- Message send/list tests using server-side Matrix path.
- Channel post/comment list and comment-create tests.
- Postman and API change record updates.

## Out of Scope

- Python or uv distribution.
- Publishing new channel posts.
- Media/file sending.
- Direct Matrix token handling in the local MCP server.
- Full P2P action mirroring.
- Markdown-only tool output.
