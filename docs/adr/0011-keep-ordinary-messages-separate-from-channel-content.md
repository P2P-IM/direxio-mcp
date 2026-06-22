# Keep Ordinary Messages Separate From Channel Content

Direxio Local MCP will keep ordinary room messages separate from channel posts and post comments. `list_messages` will return plain chat messages for a room, while channel discussions use `list_channel_posts`, `list_post_comments`, and `comment_channel_post`; this avoids mixing different reply semantics in one timeline.
