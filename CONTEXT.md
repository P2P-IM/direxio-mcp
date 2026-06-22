# Direxio Local MCP Context

This context defines product language for the standalone Direxio local MCP package.

## Language

**Direxio Local MCP**:
A local Model Context Protocol server that exposes a curated Direxio operation surface to MCP clients.
_Avoid_: Backend plugin, embedded Dendrite service, full API mirror

**MCP User**:
A technical user who configures the local MCP server with a Direxio domain and Agent token for use from an MCP-capable client.
_Avoid_: App end user, Matrix user, portal owner

**MCP Tool Credentials**:
The Direxio domain and Agent token used by the local MCP server to call an existing Direxio service.
_Avoid_: Matrix token, portal password, stored login session

**Curated MCP Tool**:
A small MCP tool with simple inputs and concise outputs for common Direxio contact, chat, group, channel, and message workflows.
_Avoid_: One-to-one P2P action wrapper, generic HTTP proxy

**Room ID Message Target**:
The Matrix room ID returned by contact, group, and channel list/search tools and accepted by MCP message tools as the unified send/read target.
_Avoid_: Conversation alias, synthetic conversation ID, separate channel ID for message operations

**Room Search**:
The MCP workflow that searches contacts, groups, and channels by display name and returns concise room candidates with their `room_id` and room type.
_Avoid_: Matrix room directory search, public-only channel discovery, raw database search

**MCP Concise API**:
A backend P2P action family designed for MCP clients that returns small, stable records rather than full product or Matrix views.
_Avoid_: Reusing verbose product list responses as agent-facing output, generic action passthrough

**Server-Side MCP Message Facade**:
A backend MCP action surface that sends and reads ordinary Matrix messages on behalf of the local MCP server using Agent token authorization and an internal Matrix session.
_Avoid_: Local MCP-owned Matrix token, user-supplied Matrix token, direct product-message persistence

**Time-Ranged Message Read**:
The MCP message-read workflow that returns concise messages for a room within an explicit time range.
_Avoid_: Unbounded room history dump, sync-token pagination as the primary user input

**MCP JSON Result**:
The default MCP output contract where tools return concise structured JSON objects instead of Markdown-only text.
_Avoid_: Markdown as the primary machine contract, verbose backend payload passthrough

**MCP Text Message**:
The first-version MCP message-send payload containing only a room ID and plain text message body.
_Avoid_: Media upload, file attachment, rich Matrix event composition

**Chat-Oriented MCP Tool Name**:
A short MCP tool name that describes the user workflow, such as `search_rooms` or `send_message`, without repeating Direxio or P2P in every tool name.
_Avoid_: Backend action names as local tool names, vendor-prefixed tool names

**Channel Content Tool**:
An MCP tool for reading channel posts, reading post comments, or publishing a text comment to an existing channel post.
_Avoid_: Publishing new posts in the first version, exposing verbose channel post records

**Ordinary Message Tool**:
An MCP tool for plain chat messages in a room, separate from channel posts and post comments.
_Avoid_: Mixed chat/post/comment timeline

**Internal Matrix Session**:
A Matrix Client-Server session obtained by the local MCP server through Agent token authorization.
_Avoid_: User-provided Matrix token, printed access token, separate Matrix login
