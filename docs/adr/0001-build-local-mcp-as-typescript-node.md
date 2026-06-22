# Build Local MCP as a TypeScript Node Package

The Direxio Local MCP will be a standalone TypeScript/Node project under `/home/adam/direxio/direxio-mcp`, not a committed change in the `de-as` repository. The first release will use npm as the supported install path and will not include a separate Python or uv implementation, keeping the MCP tool behavior, credential handling, and Matrix-session flow in one runtime.
