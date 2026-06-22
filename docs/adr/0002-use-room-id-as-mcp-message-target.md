# Use Room ID as the MCP Message Target

Direxio Local MCP will use Matrix `room_id` as the unified message target for private chats, groups, and channels. List and search tools will return concise records that include `room_id`, and message tools such as send and list will accept `room_id` directly instead of introducing a synthetic `conversation_id`; this keeps inputs simple while matching the existing Matrix message APIs and the product model where every private chat, group, and channel has a unique room.
