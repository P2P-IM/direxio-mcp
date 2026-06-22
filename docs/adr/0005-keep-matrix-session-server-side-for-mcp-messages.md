# Keep Matrix Session Server-Side for MCP Messages

Direxio Local MCP will not maintain or expose a Matrix access token for message tools. The backend will provide MCP-specific P2P actions for sending and reading messages, authorized by the Agent token, and those actions will use an internal Matrix session or equivalent Matrix Client-Server path behind the service boundary; this keeps MCP inputs simple and prevents Matrix credentials from becoming part of the local tool contract.
