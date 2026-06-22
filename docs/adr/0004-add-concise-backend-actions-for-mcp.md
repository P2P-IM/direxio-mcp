# Add Concise Backend Actions for MCP

Direxio Local MCP will rely on new backend P2P actions that return concise MCP-oriented records instead of directly exposing the existing verbose product responses. This adds a small server-side contract cost in `de-as`, but it keeps agent-facing outputs focused on names, room IDs, room types, timestamps, and message text while hiding product hydration, projection, and capability internals that make tool results harder for agents to use.
