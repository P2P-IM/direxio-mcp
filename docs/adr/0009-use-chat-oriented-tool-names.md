# Use Chat-Oriented MCP Tool Names

Direxio Local MCP will use short workflow-oriented tool names such as `search_rooms`, `send_message`, and `list_messages`. Channel content tools will follow the same style rather than exposing backend action names, while the service-side contract can still use namespaced P2P actions such as `mcp.rooms.search`, `mcp.messages.send`, and `mcp.channel_comments.create`.
