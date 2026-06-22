# Direxio MCP Backend Actions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add six concise `mcp.*` P2P actions to `de-as` for room discovery, ordinary text messaging, channel post reading, post comment reading, and post commenting.

**Architecture:** Keep the Product API body-action shape. Add a focused `p2p/mcp_api.go` module that maps existing conversation/channel/message data into concise MCP JSON. Ordinary message send/read must go through Matrix paths and must not create a P2P ordinary-message store.

**Tech Stack:** Go, existing `p2p.Service`, existing `p2p.Transport`, Matrix Client-Server `/messages` for ordinary message history, focused package tests.

---

## File Structure

- Create: `/home/adam/direxio/de-as/p2p/mcp_api.go` — concise MCP request/response types, room search, message handlers, channel content handlers.
- Create: `/home/adam/direxio/de-as/p2p/mcp_api_test.go` — focused contract tests for all six actions and output shape.
- Modify: `/home/adam/direxio/de-as/p2p/service.go` — dispatch six `mcp.*` actions, add Agent permission defaults, add optional MCP Matrix message facade field.
- Modify: `/home/adam/direxio/de-as/p2p/transport.go` — add the minimum ordinary message facade types if the implementation needs a typed message reader separate from `Transport`.
- Modify: `/home/adam/direxio/de-as/setup/monolith.go` — wire the real server-side Matrix message reader for local monolith.
- Modify: `/home/adam/direxio/de-as/docs/postman/dendrite-as.postman_collection.json` — add importable examples for six actions.
- Modify: `/home/adam/direxio/de-as/docs/api-interface-change-record.md` — record the public contract.
- Modify: `/home/adam/direxio/de-as/.codex/skills/direxio-cli/references/p2p-actions.md` — add six action inventory rows after implementation.

## Task 1: Add Failing MCP Contract Tests

**Files:**
- Create: `/home/adam/direxio/de-as/p2p/mcp_api_test.go`

- [ ] **Step 1: Add tests for room search and concise output**

```go
package p2p

import (
	"context"
	"testing"
	"time"
)

func TestMCPSearchRoomsReturnsConciseMixedRooms(t *testing.T) {
	service := NewService(Config{ServerName: "example.com"})
	ctx := context.Background()

	mustHandle[contactRecord](t, service, "contacts.request", map[string]any{
		"mxid":         "@alice:example.com",
		"display_name": "Alice",
	})
	mustHandle[groupRecord](t, service, "groups.create", map[string]any{
		"room_id": "!group:example.com",
		"name":    "Design Group",
	})
	mustHandle[channel](t, service, "channels.create", map[string]any{
		"channel_id":   "product",
		"room_id":      "!channel:example.com",
		"name":         "Product Channel",
		"channel_type": "post",
	})

	result := mustHandle[map[string]any](t, service, "mcp.rooms.search", map[string]any{
		"query": "product",
		"type":  "all",
		"limit": float64(10),
	})
	rooms := result["rooms"].([]mcpRoomSummary)
	if len(rooms) != 1 {
		t.Fatalf("expected one product room, got %#v", rooms)
	}
	if rooms[0].Type != "channel" || rooms[0].Name != "Product Channel" || rooms[0].RoomID != "!channel:example.com" {
		t.Fatalf("unexpected room summary: %#v", rooms[0])
	}
	if rooms[0].Subtitle == "" {
		t.Fatalf("expected concise subtitle for channel summary: %#v", rooms[0])
	}
}

func TestMCPSearchRoomsEmptyQueryListsByType(t *testing.T) {
	service := NewService(Config{ServerName: "example.com"})
	mustHandle[groupRecord](t, service, "groups.create", map[string]any{
		"room_id": "!group:example.com",
		"name":    "Design Group",
	})

	result := mustHandle[map[string]any](t, service, "mcp.rooms.search", map[string]any{
		"type": "group",
	})
	rooms := result["rooms"].([]mcpRoomSummary)
	if len(rooms) != 1 || rooms[0].Type != "group" || rooms[0].RoomID != "!group:example.com" {
		t.Fatalf("expected group list from empty query, got %#v", rooms)
	}
}
```

- [ ] **Step 2: Run tests and verify they fail**

Run:

```bash
go test ./p2p -run 'TestMCPSearchRooms' -count=1
```

Expected: FAIL with `unknown action` or `undefined: mcpRoomSummary`.

- [ ] **Step 3: Commit the failing tests**

```bash
git add p2p/mcp_api_test.go
git commit -m "test: define MCP room search contract"
```

## Task 2: Implement MCP Room Search

**Files:**
- Create: `/home/adam/direxio/de-as/p2p/mcp_api.go`
- Modify: `/home/adam/direxio/de-as/p2p/service.go`

- [ ] **Step 1: Add MCP room summary types and helpers**

Add to `p2p/mcp_api.go`:

```go
package p2p

import (
	"context"
	"sort"
	"strings"
)

const defaultMCPLimit = 50
const maxMCPLimit = 100

type mcpRoomSummary struct {
	Type     string `json:"type"`
	Name     string `json:"name"`
	RoomID   string `json:"room_id"`
	Subtitle string `json:"subtitle,omitempty"`
	LastMsg  string `json:"last_msg,omitempty"`
	LastTS   int64  `json:"last_ts,omitempty"`
}

func mcpLimit(params map[string]any) int {
	limit := int(int64Param(params["limit"]))
	if limit <= 0 {
		return defaultMCPLimit
	}
	if limit > maxMCPLimit {
		return maxMCPLimit
	}
	return limit
}

func (s *Service) mcpRoomsSearch(ctx context.Context, params map[string]any) (any, *apiError) {
	query := strings.ToLower(trimString(params["query"]))
	kind := strings.ToLower(trimString(params["type"]))
	if kind == "" {
		kind = "all"
	}
	if kind != "all" && kind != "contact" && kind != "group" && kind != "channel" {
		return nil, badRequest("type must be contact, group, channel, or all")
	}
	records, err := s.listConversations(ctx)
	if err != nil {
		return nil, internalError(err)
	}
	rooms := make([]mcpRoomSummary, 0, len(records))
	for _, record := range records {
		view, err := s.conversationView(ctx, record)
		if err != nil {
			return nil, internalError(err)
		}
		summary := mcpRoomSummaryFromConversation(view)
		if summary.RoomID == "" {
			continue
		}
		if kind != "all" && summary.Type != kind {
			continue
		}
		if query != "" && !mcpRoomMatches(summary, query) {
			continue
		}
		rooms = append(rooms, summary)
	}
	sort.SliceStable(rooms, func(i, j int) bool {
		if rooms[i].LastTS == rooms[j].LastTS {
			return rooms[i].Name < rooms[j].Name
		}
		return rooms[i].LastTS > rooms[j].LastTS
	})
	limit := mcpLimit(params)
	if len(rooms) > limit {
		rooms = rooms[:limit]
	}
	return map[string]any{"rooms": rooms}, nil
}

func mcpRoomSummaryFromConversation(view conversationView) mcpRoomSummary {
	roomType := string(view.Kind)
	if roomType == "direct" {
		roomType = "contact"
	}
	subtitle := view.PeerMXID
	if roomType == "group" && view.MemberCount > 0 {
		subtitle = strconvFormatMemberCount(view.MemberCount)
	}
	return mcpRoomSummary{
		Type:     roomType,
		Name:     fallbackString(view.Title, view.MatrixRoomID),
		RoomID:   view.MatrixRoomID,
		Subtitle: subtitle,
		LastMsg:  view.LastMessage,
		LastTS:   view.LastActivityAt,
	}
}

func mcpRoomMatches(room mcpRoomSummary, query string) bool {
	return strings.Contains(strings.ToLower(room.Name), query) ||
		strings.Contains(strings.ToLower(room.Subtitle), query) ||
		strings.Contains(strings.ToLower(room.RoomID), query)
}

func strconvFormatMemberCount(count int64) string {
	if count <= 0 {
		return ""
	}
	return strconv.FormatInt(count, 10) + " members"
}
```

Also add imports in `p2p/mcp_api.go`:

```go
import (
	"context"
	"sort"
	"strconv"
	"strings"
)
```

- [ ] **Step 2: Add dispatch cases**

In `p2p/service.go`, inside `Service.Handle`, add these cases near `conversations.list`:

```go
	case "mcp.rooms.search":
		return s.mcpRoomsSearch(ctx, params)
```

- [ ] **Step 3: Add Agent permission default**

In `defaultAPIPermissions()`, add:

```go
		{Action: "mcp.rooms.search", Description: "Search MCP room summaries", Enabled: true},
```

- [ ] **Step 4: Run focused tests**

```bash
gofmt -w p2p/mcp_api.go p2p/mcp_api_test.go p2p/service.go
go test ./p2p -run 'TestMCPSearchRooms' -count=1
```

Expected: PASS.

- [ ] **Step 5: Commit room search**

```bash
git add p2p/mcp_api.go p2p/mcp_api_test.go p2p/service.go
git commit -m "feat: add MCP room search action"
```

## Task 3: Add MCP Message Send Contract

**Files:**
- Modify: `/home/adam/direxio/de-as/p2p/mcp_api_test.go`
- Modify: `/home/adam/direxio/de-as/p2p/mcp_api.go`
- Modify: `/home/adam/direxio/de-as/p2p/service.go`

- [ ] **Step 1: Add failing message send test**

Append to `p2p/mcp_api_test.go`:

```go
func TestMCPMessagesSendUsesTransportAndReturnsConciseResult(t *testing.T) {
	transport := &recordingTransport{eventID: "$mcp:event", ts: 1710000000000}
	service := NewServiceWithTransport(Config{ServerName: "example.com"}, transport)
	service.profile.DisplayName = "Owner"

	result := mustHandle[map[string]any](t, service, "mcp.messages.send", map[string]any{
		"room_id": "!room:example.com",
		"msg":     "hello",
	})
	if result["ok"] != true || result["room_id"] != "!room:example.com" || result["event_id"] != "$mcp:event" {
		t.Fatalf("unexpected send result: %#v", result)
	}
	if len(transport.messages) != 1 {
		t.Fatalf("expected one Matrix message, got %#v", transport.messages)
	}
	content := transport.messages[0].Content
	if content["body"] != "hello" || content["msgtype"] != "m.text" {
		t.Fatalf("expected text Matrix message content, got %#v", content)
	}
	if _, ok := content["p2p_kind"]; ok {
		t.Fatalf("ordinary MCP message must not create channel content: %#v", content)
	}
}
```

- [ ] **Step 2: Run test and verify it fails**

```bash
go test ./p2p -run TestMCPMessagesSendUsesTransportAndReturnsConciseResult -count=1
```

Expected: FAIL with `unknown action`.

- [ ] **Step 3: Implement `mcp.messages.send`**

Add to `p2p/mcp_api.go`:

```go
func (s *Service) mcpMessagesSend(ctx context.Context, params map[string]any) (any, *apiError) {
	roomID := trimString(params["room_id"])
	msg := fallbackString(trimString(params["msg"]), trimString(params["text"]))
	if roomID == "" {
		return nil, badRequest("room_id is required")
	}
	if msg == "" {
		return nil, badRequest("msg is required")
	}
	s.mu.Lock()
	senderMXID := s.ownerMXID
	s.mu.Unlock()
	if s.transport == nil {
		return nil, internalError(errors.New("Matrix transport is unavailable"))
	}
	res, err := s.transport.SendMessage(ctx, SendMessageRequest{
		SenderMXID:  senderMXID,
		RoomID:      roomID,
		MessageType: "text",
		Timestamp:   time.Now().UTC(),
		Content: map[string]any{
			"msgtype": "m.text",
			"body":    msg,
		},
	})
	if err != nil {
		return nil, transportWriteError(err)
	}
	return map[string]any{
		"ok":       true,
		"room_id":  roomID,
		"event_id": res.EventID,
		"ts":       res.OriginServerTS,
	}, nil
}
```

Add imports to `p2p/mcp_api.go`:

```go
	"errors"
	"net/http"
	"time"
```

- [ ] **Step 4: Wire dispatch and permission**

In `Service.Handle`, add:

```go
	case "mcp.messages.send":
		return s.mcpMessagesSend(ctx, params)
```

In `defaultAPIPermissions()`, add:

```go
		{Action: "mcp.messages.send", Description: "Send MCP plain text message", Enabled: true},
```

- [ ] **Step 5: Run focused tests**

```bash
gofmt -w p2p/mcp_api.go p2p/mcp_api_test.go p2p/service.go
go test ./p2p -run 'TestMCPMessagesSend|TestServiceUsesTransportForRoomsAndRemovesP2PMessageActions' -count=1
```

Expected: PASS.

- [ ] **Step 6: Commit message send**

```bash
git add p2p/mcp_api.go p2p/mcp_api_test.go p2p/service.go
git commit -m "feat: add MCP text message send action"
```

## Task 4: Add MCP Channel Post and Comment Actions

**Files:**
- Modify: `/home/adam/direxio/de-as/p2p/mcp_api_test.go`
- Modify: `/home/adam/direxio/de-as/p2p/mcp_api.go`
- Modify: `/home/adam/direxio/de-as/p2p/service.go`

- [ ] **Step 1: Add failing channel content tests**

Append to `p2p/mcp_api_test.go`:

```go
func TestMCPChannelPostsAndCommentsReturnConciseJSON(t *testing.T) {
	service := NewServiceWithTransport(Config{ServerName: "example.com"}, &recordingTransport{
		eventID: "$post:event",
		ts:      1710000000000,
	})
	ch := mustHandle[channel](t, service, "channels.create", map[string]any{
		"channel_id":       "product",
		"room_id":          "!channel:example.com",
		"name":             "Product Channel",
		"channel_type":     "post",
		"comments_enabled": true,
	})
	post := mustHandle[channelPostRecord](t, service, "channels.posts.create", map[string]any{
		"channel_id": ch.ChannelID,
		"room_id":    ch.RoomID,
		"body":       "post body",
	})
	commentResult := mustHandle[map[string]any](t, service, "mcp.channel_comments.create", map[string]any{
		"post_id": post.PostID,
		"msg":     "comment body",
	})
	if commentResult["ok"] != true || commentResult["post_id"] != post.PostID {
		t.Fatalf("unexpected comment create result: %#v", commentResult)
	}

	posts := mustHandle[map[string]any](t, service, "mcp.channel_posts.list", map[string]any{
		"room_id": ch.RoomID,
	})
	gotPosts := posts["posts"].([]mcpPostSummary)
	if len(gotPosts) != 1 || gotPosts[0].PostID != post.PostID || gotPosts[0].Msg != "post body" {
		t.Fatalf("unexpected post summaries: %#v", gotPosts)
	}

	comments := mustHandle[map[string]any](t, service, "mcp.channel_comments.list", map[string]any{
		"post_id": post.PostID,
	})
	gotComments := comments["comments"].([]mcpCommentSummary)
	if len(gotComments) != 1 || gotComments[0].Msg != "comment body" {
		t.Fatalf("unexpected comment summaries: %#v", gotComments)
	}
}
```

- [ ] **Step 2: Run test and verify it fails**

```bash
go test ./p2p -run TestMCPChannelPostsAndCommentsReturnConciseJSON -count=1
```

Expected: FAIL with `unknown action` or undefined `mcpPostSummary`.

- [ ] **Step 3: Add channel content summary types and filters**

Add to `p2p/mcp_api.go`:

```go
type mcpPostSummary struct {
	PostID       string `json:"post_id"`
	TS           int64  `json:"ts"`
	Sender       string `json:"sender"`
	Msg          string `json:"msg"`
	CommentCount int64  `json:"comment_count"`
}

type mcpCommentSummary struct {
	CommentID string `json:"comment_id"`
	TS        int64  `json:"ts"`
	Sender    string `json:"sender"`
	Msg       string `json:"msg"`
}

func inMCPTimeRange(ts, fromTS, toTS int64) bool {
	if fromTS > 0 && ts < fromTS {
		return false
	}
	if toTS > 0 && ts > toTS {
		return false
	}
	return true
}

func (s *Service) mcpChannelPostsList(ctx context.Context, params map[string]any) (any, *apiError) {
	roomID := trimString(params["room_id"])
	if roomID == "" {
		return nil, badRequest("room_id is required")
	}
	ch, ok, err := s.channelByIDOrRoom(ctx, "", roomID)
	if err != nil {
		return nil, internalError(err)
	}
	if !ok {
		return nil, statusError(http.StatusNotFound, "channel not found")
	}
	postsAny := s.channelPosts(ctx, map[string]any{"channel_id": ch.ChannelID})
	rawPosts := postsAny.(map[string]any)["posts"].([]channelPostRecord)
	fromTS := int64Param(params["from_ts"])
	toTS := int64Param(params["to_ts"])
	limit := mcpLimit(params)
	posts := make([]mcpPostSummary, 0, len(rawPosts))
	for _, post := range rawPosts {
		if !inMCPTimeRange(post.OriginServerTS, fromTS, toTS) {
			continue
		}
		posts = append(posts, mcpPostSummary{
			PostID:       post.PostID,
			TS:           post.OriginServerTS,
			Sender:       fallbackString(post.AuthorName, post.AuthorMXID),
			Msg:          post.Body,
			CommentCount: post.CommentCount,
		})
		if len(posts) >= limit {
			break
		}
	}
	return map[string]any{"room_id": ch.RoomID, "name": ch.Name, "posts": posts}, nil
}

func (s *Service) mcpChannelCommentsList(ctx context.Context, params map[string]any) (any, *apiError) {
	postID := trimString(params["post_id"])
	if postID == "" {
		return nil, badRequest("post_id is required")
	}
	commentsAny := s.channelComments(ctx, map[string]any{"post_id": postID})
	rawComments := commentsAny.(map[string]any)["comments"].([]channelCommentRecord)
	fromTS := int64Param(params["from_ts"])
	toTS := int64Param(params["to_ts"])
	limit := mcpLimit(params)
	comments := make([]mcpCommentSummary, 0, len(rawComments))
	for _, comment := range rawComments {
		if !inMCPTimeRange(comment.OriginServerTS, fromTS, toTS) {
			continue
		}
		comments = append(comments, mcpCommentSummary{
			CommentID: comment.CommentID,
			TS:        comment.OriginServerTS,
			Sender:    fallbackString(comment.AuthorName, comment.AuthorMXID),
			Msg:       comment.Body,
		})
		if len(comments) >= limit {
			break
		}
	}
	return map[string]any{"post_id": postID, "comments": comments}, nil
}

func (s *Service) mcpChannelCommentCreate(ctx context.Context, params map[string]any) (any, *apiError) {
	postID := trimString(params["post_id"])
	msg := fallbackString(trimString(params["msg"]), trimString(params["body"]))
	if postID == "" {
		return nil, badRequest("post_id is required")
	}
	if msg == "" {
		return nil, badRequest("msg is required")
	}
	post, ok, err := s.channelPostByID(ctx, postID, "")
	if err != nil {
		return nil, internalError(err)
	}
	if !ok {
		return nil, statusError(http.StatusNotFound, "post not found")
	}
	commentAny, apiErr := s.channelComment(ctx, map[string]any{
		"channel_id":   post.ChannelID,
		"room_id":      post.RoomID,
		"post_id":      postID,
		"body":         msg,
		"message_type": "text",
	})
	if apiErr != nil {
		return nil, apiErr
	}
	comment := commentAny.(channelCommentRecord)
	return map[string]any{
		"ok":         true,
		"post_id":    comment.PostID,
		"comment_id": comment.CommentID,
		"ts":         comment.OriginServerTS,
	}, nil
}
```

- [ ] **Step 4: Wire channel content dispatch and permissions**

Add cases in `Service.Handle`:

```go
	case "mcp.channel_posts.list":
		return s.mcpChannelPostsList(ctx, params)
	case "mcp.channel_comments.list":
		return s.mcpChannelCommentsList(ctx, params)
	case "mcp.channel_comments.create":
		return s.mcpChannelCommentCreate(ctx, params)
```

Add permission defaults:

```go
		{Action: "mcp.channel_posts.list", Description: "List MCP channel post summaries", Enabled: true},
		{Action: "mcp.channel_comments.list", Description: "List MCP channel comment summaries", Enabled: true},
		{Action: "mcp.channel_comments.create", Description: "Create MCP channel post comment", Enabled: true},
```

- [ ] **Step 5: Run focused tests**

```bash
gofmt -w p2p/mcp_api.go p2p/mcp_api_test.go p2p/service.go
go test ./p2p -run 'TestMCPChannelPostsAndComments|TestChannelPost|TestChannelComment' -count=1
```

Expected: PASS.

- [ ] **Step 6: Commit channel content**

```bash
git add p2p/mcp_api.go p2p/mcp_api_test.go p2p/service.go
git commit -m "feat: add MCP channel content actions"
```

## Task 5: Add MCP Ordinary Message List Facade

**Files:**
- Modify: `/home/adam/direxio/de-as/p2p/mcp_api_test.go`
- Modify: `/home/adam/direxio/de-as/p2p/mcp_api.go`
- Modify: `/home/adam/direxio/de-as/p2p/service.go`

- [ ] **Step 1: Add typed message facade and test fake**

Add to `p2p/mcp_api.go`:

```go
type mcpMessageSummary struct {
	TS     int64  `json:"ts"`
	Sender string `json:"sender"`
	Msg    string `json:"msg"`
}

type mcpMessageReader interface {
	ListOrdinaryMessages(ctx context.Context, roomID string, fromTS, toTS int64, limit int) ([]mcpMessageSummary, error)
}
```

Add to `Service` in `p2p/service.go`:

```go
	mcpMessages mcpMessageReader
```

Add a setter near `SetMatrixSessionIssuer`:

```go
func (s *Service) SetMCPMessageReader(reader mcpMessageReader) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.mcpMessages = reader
}
```

- [ ] **Step 2: Add failing list messages test**

Append to `p2p/mcp_api_test.go`:

```go
type fakeMCPMessageReader struct {
	messages []mcpMessageSummary
}

func (r *fakeMCPMessageReader) ListOrdinaryMessages(ctx context.Context, roomID string, fromTS, toTS int64, limit int) ([]mcpMessageSummary, error) {
	out := make([]mcpMessageSummary, 0, len(r.messages))
	for _, msg := range r.messages {
		if inMCPTimeRange(msg.TS, fromTS, toTS) {
			out = append(out, msg)
		}
	}
	if len(out) > limit {
		out = out[:limit]
	}
	return out, nil
}

func TestMCPMessagesListUsesReaderAndReturnsConciseMessages(t *testing.T) {
	service := NewService(Config{ServerName: "example.com"})
	service.SetMCPMessageReader(&fakeMCPMessageReader{messages: []mcpMessageSummary{
		{TS: 1710000000000, Sender: "Alice", Msg: "old"},
		{TS: 1710000100000, Sender: "Alice", Msg: "inside"},
	}})
	if err := service.saveConversation(context.Background(), conversationRecord{
		MatrixRoomID: "!room:example.com",
		Kind:         conversationKindDirect,
		Lifecycle:    conversationLifecycleActive,
		Title:        "Alice",
	}); err != nil {
		t.Fatal(err)
	}

	result := mustHandle[map[string]any](t, service, "mcp.messages.list", map[string]any{
		"room_id": "!room:example.com",
		"from_ts": float64(1710000050000),
		"limit":   float64(20),
	})
	if result["room_id"] != "!room:example.com" || result["name"] != "Alice" {
		t.Fatalf("unexpected message list envelope: %#v", result)
	}
	messages := result["messages"].([]mcpMessageSummary)
	if len(messages) != 1 || messages[0].Msg != "inside" {
		t.Fatalf("unexpected message summaries: %#v", messages)
	}
}
```

- [ ] **Step 3: Run test and verify it fails**

```bash
go test ./p2p -run TestMCPMessagesListUsesReaderAndReturnsConciseMessages -count=1
```

Expected: FAIL with `unknown action` until dispatch is added.

- [ ] **Step 4: Implement `mcp.messages.list`**

Add to `p2p/mcp_api.go`:

```go
func (s *Service) mcpMessagesList(ctx context.Context, params map[string]any) (any, *apiError) {
	roomID := trimString(params["room_id"])
	if roomID == "" {
		return nil, badRequest("room_id is required")
	}
	fromTS := int64Param(params["from_ts"])
	toTS := int64Param(params["to_ts"])
	if fromTS > 0 && toTS > 0 && fromTS > toTS {
		return nil, badRequest("from_ts must be less than or equal to to_ts")
	}
	limit := mcpLimit(params)
	s.mu.Lock()
	reader := s.mcpMessages
	s.mu.Unlock()
	if reader == nil {
		return nil, internalError(errors.New("MCP message reader is unavailable"))
	}
	messages, err := reader.ListOrdinaryMessages(ctx, roomID, fromTS, toTS, limit)
	if err != nil {
		return nil, internalError(err)
	}
	name := roomID
	if record, ok, err := s.getConversation(ctx, "", roomID); err != nil {
		return nil, internalError(err)
	} else if ok {
		view, err := s.conversationView(ctx, record)
		if err != nil {
			return nil, internalError(err)
		}
		name = fallbackString(view.Title, roomID)
	}
	return map[string]any{"room_id": roomID, "name": name, "messages": messages}, nil
}
```

Add dispatch and permission:

```go
	case "mcp.messages.list":
		return s.mcpMessagesList(ctx, params)
```

```go
		{Action: "mcp.messages.list", Description: "List MCP ordinary message summaries", Enabled: true},
```

- [ ] **Step 5: Run focused tests**

```bash
gofmt -w p2p/mcp_api.go p2p/mcp_api_test.go p2p/service.go
go test ./p2p -run 'TestMCPMessagesList|TestMCPSearchRooms|TestMCPMessagesSend|TestMCPChannelPostsAndComments' -count=1
```

Expected: PASS.

- [ ] **Step 6: Commit message list contract**

```bash
git add p2p/mcp_api.go p2p/mcp_api_test.go p2p/service.go
git commit -m "feat: add MCP ordinary message list contract"
```

## Task 6: Wire Real Matrix Message Reader

**Files:**
- Create: `/home/adam/direxio/de-as/p2p/mcp_matrix_reader.go`
- Modify: `/home/adam/direxio/de-as/setup/monolith.go`

- [ ] **Step 1: Implement HTTP Matrix message reader**

Create `p2p/mcp_matrix_reader.go`:

```go
package p2p

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"
)

type MatrixSessionProvider interface {
	AgentMatrixSessionForMCP(ctx context.Context) (accessToken string, err error)
}

type HTTPMCPMessageReader struct {
	BaseURL string
	Token  func(context.Context) (string, error)
	Client *http.Client
}

func NewHTTPMCPMessageReader(baseURL string, token func(context.Context) (string, error), client *http.Client) *HTTPMCPMessageReader {
	if client == nil {
		client = &http.Client{Timeout: 30 * time.Second}
	}
	return &HTTPMCPMessageReader{BaseURL: strings.TrimRight(baseURL, "/"), Token: token, Client: client}
}

func (r *HTTPMCPMessageReader) ListOrdinaryMessages(ctx context.Context, roomID string, fromTS, toTS int64, limit int) ([]mcpMessageSummary, error) {
	if r.Token == nil {
		return nil, fmt.Errorf("matrix token provider is required")
	}
	token, err := r.Token(ctx)
	if err != nil {
		return nil, err
	}
	values := url.Values{}
	values.Set("dir", "b")
	values.Set("limit", strconv.Itoa(limit))
	path := r.BaseURL + "/_matrix/client/v3/rooms/" + url.PathEscape(roomID) + "/messages?" + values.Encode()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, path, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+token)
	res, err := r.Client.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	if res.StatusCode < 200 || res.StatusCode >= 300 {
		return nil, fmt.Errorf("matrix messages failed with status %d", res.StatusCode)
	}
	var payload struct {
		Chunk []struct {
			Type           string         `json:"type"`
			Sender         string         `json:"sender"`
			OriginServerTS int64          `json:"origin_server_ts"`
			Content        map[string]any `json:"content"`
		} `json:"chunk"`
	}
	if err := json.NewDecoder(res.Body).Decode(&payload); err != nil {
		return nil, err
	}
	messages := make([]mcpMessageSummary, 0, len(payload.Chunk))
	for _, event := range payload.Chunk {
		if event.Type != "m.room.message" || !inMCPTimeRange(event.OriginServerTS, fromTS, toTS) {
			continue
		}
		if trimString(event.Content["p2p_kind"]) != "" {
			continue
		}
		body := trimString(event.Content["body"])
		if body == "" {
			continue
		}
		messages = append(messages, mcpMessageSummary{
			TS:     event.OriginServerTS,
			Sender: displayNameFromMXID(event.Sender),
			Msg:    body,
		})
	}
	return messages, nil
}
```

- [ ] **Step 2: Add service token provider method**

Add to `p2p/mcp_api.go`:

```go
func (s *Service) mcpMatrixAccessToken(ctx context.Context) (string, error) {
	session, apiErr := s.agentMatrixSession(ctx, map[string]any{"device_id": "DIREXIO_MCP"})
	if apiErr != nil {
		return "", errors.New(apiErr.Error)
	}
	payload := session.(map[string]any)
	token := trimString(payload["access_token"])
	if token == "" {
		return "", errors.New("matrix access token is unavailable")
	}
	return token, nil
}
```

- [ ] **Step 3: Wire reader in monolith**

In `setup/monolith.go`, after each `SetMatrixSessionIssuer(...)`, add:

```go
	p2pService.SetMCPMessageReader(p2p.NewHTTPMCPMessageReader(p2pConfig.Homeserver, p2pService.MCPMatrixAccessToken, nil))
```

Expose this wrapper method in `p2p/mcp_api.go`:

```go
func (s *Service) MCPMatrixAccessToken(ctx context.Context) (string, error) {
	return s.mcpMatrixAccessToken(ctx)
}
```

When the stored service replaces the in-memory service in `setup/monolith.go`, call the same setter on `service` before assigning `p2pService = service`.

- [ ] **Step 4: Run compile-focused tests**

```bash
gofmt -w p2p/mcp_api.go p2p/mcp_matrix_reader.go setup/monolith.go
go test ./p2p ./setup -run 'TestMCP|TestP2PDatabaseOptions' -count=1
```

Expected: PASS.

- [ ] **Step 5: Commit Matrix reader wiring**

```bash
git add p2p/mcp_api.go p2p/mcp_matrix_reader.go setup/monolith.go
git commit -m "feat: wire MCP Matrix message reader"
```

## Task 7: Update Public Contract Docs

**Files:**
- Modify: `/home/adam/direxio/de-as/docs/api-interface-change-record.md`
- Modify: `/home/adam/direxio/de-as/docs/postman/dendrite-as.postman_collection.json`
- Modify: `/home/adam/direxio/de-as/.codex/skills/direxio-cli/references/p2p-actions.md`

- [ ] **Step 1: Add change record entry**

Add near the top of `docs/api-interface-change-record.md`:

```markdown
## 2026-06-22

- Added protected MCP-oriented P2P actions: `mcp.rooms.search`, `mcp.messages.send`, `mcp.messages.list`, `mcp.channel_posts.list`, `mcp.channel_comments.list`, and `mcp.channel_comments.create`. These actions require a bearer access token or enabled Agent token and return concise JSON for local MCP tooling instead of verbose product or Matrix payloads.
```

- [ ] **Step 2: Add action inventory rows**

In `.codex/skills/direxio-cli/references/p2p-actions.md`, add rows:

```markdown
| `mcp.channel_comments.create` | `command` | mcp |
| `mcp.channel_comments.list` | `query` | mcp |
| `mcp.channel_posts.list` | `query` | mcp |
| `mcp.messages.list` | `query` | mcp |
| `mcp.messages.send` | `command` | mcp |
| `mcp.rooms.search` | `query` | mcp |
```

- [ ] **Step 3: Update Postman collection**

Add a `MCP` folder with six request examples. Each request body must use the body-action envelope. Example bodies:

```json
{"action":"mcp.rooms.search","params":{"query":"Alice","type":"all","limit":50}}
```

```json
{"action":"mcp.messages.send","params":{"room_id":"!room:example.com","msg":"hello"}}
```

```json
{"action":"mcp.messages.list","params":{"room_id":"!room:example.com","from_ts":1710000000000,"to_ts":1710086400000,"limit":50}}
```

```json
{"action":"mcp.channel_posts.list","params":{"room_id":"!channel:example.com","limit":50}}
```

```json
{"action":"mcp.channel_comments.list","params":{"post_id":"post_123","limit":50}}
```

```json
{"action":"mcp.channel_comments.create","params":{"post_id":"post_123","msg":"I agree"}}
```

- [ ] **Step 4: Validate docs**

```bash
python3 -m json.tool docs/postman/dendrite-as.postman_collection.json >/dev/null
git diff --check -- docs/api-interface-change-record.md docs/postman/dendrite-as.postman_collection.json .codex/skills/direxio-cli/references/p2p-actions.md
```

Expected: both commands succeed.

- [ ] **Step 5: Commit docs**

```bash
git add docs/api-interface-change-record.md docs/postman/dendrite-as.postman_collection.json .codex/skills/direxio-cli/references/p2p-actions.md
git commit -m "docs: document MCP P2P actions"
```

## Task 8: Final Backend Verification

**Files:**
- Verify all touched backend files.

- [ ] **Step 1: Run targeted Go tests**

```bash
go test ./p2p ./internal/httputil ./setup -count=1
```

Expected: PASS.

- [ ] **Step 2: Build monolith**

```bash
go build ./cmd/dendrite
```

Expected: PASS.

- [ ] **Step 3: Validate compose config**

```bash
docker compose -f docker-compose.p2p.yml config >/dev/null
docker compose -f docker-compose.p2p-dual.yml config >/dev/null
```

Expected: both commands succeed.

- [ ] **Step 4: Commit final verification notes if docs changed**

If verification requires notes in `docs/api-interface-change-record.md`, commit them:

```bash
git add docs/api-interface-change-record.md
git commit -m "docs: record MCP backend verification"
```
