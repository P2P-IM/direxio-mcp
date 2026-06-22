# Provide Unified Room Search

Direxio Local MCP will expose `search_rooms` as the single room discovery tool over contacts, groups, and channels. `query` and `type` are optional: an empty query returns a list, `type` narrows to contacts, groups, or channels, and an empty or `all` type returns a mixed list sorted by recent activity by default; this avoids separate list tools while keeping room discovery simple.
