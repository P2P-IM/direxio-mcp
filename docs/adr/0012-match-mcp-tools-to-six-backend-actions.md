# Match MCP Tools to Six Backend Actions

Direxio Local MCP will keep the local tool list and backend action list aligned one-to-one: `search_rooms`, `send_message`, `list_messages`, `list_channel_posts`, `list_post_comments`, and `comment_channel_post` map to six `mcp.*` P2P actions. Separate contact, group, and channel list tools/actions are intentionally omitted because `search_rooms` covers both listing and filtering through optional `query` and `type`.
