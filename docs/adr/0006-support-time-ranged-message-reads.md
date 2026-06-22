# Support Time-Ranged Message Reads

Direxio Local MCP message reads will support explicit Unix millisecond time ranges with `from_ts` and `to_ts` instead of only fetching the most recent messages. This makes agent requests such as "summarize yesterday's channel discussion" or "show messages from this morning" possible without exposing Matrix sync tokens or requiring the local MCP server to manage Matrix state; natural-language time conversion remains a local MCP/client responsibility rather than a server-side timezone guess.
