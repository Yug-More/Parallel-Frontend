import { useEffect, useRef, useState, useCallback } from "react";
import "./RoomDrawer.css";
import {
  getRoomDetails,
  getRoomMembers,
  listRoomChats,
  createRoomChat,
} from "../lib/tasksApi";
import { API_BASE_URL } from "../config";

export default function RoomDrawer({
  roomId,
  isOpen,
  onClose = () => {},
  onChatSelect = () => {},
  selectedChatId = null,
}) {
  const [room, setRoom] = useState(null);
  const [members, setMembers] = useState([]);
  const [chats, setChats] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [newChatName, setNewChatName] = useState("");
  const [contextCollapsed, setContextCollapsed] = useState(false);
  const backdropRef = useRef(null);

  const loadAll = useCallback(async () => {
    if (!roomId) return;
    setLoading(true);
    setError("");
    try {
      const [roomData, memberList, chatList] = await Promise.all([
        getRoomDetails(roomId),
        getRoomMembers(roomId),
        listRoomChats(roomId),
      ]);
      setRoom(roomData || null);
      setMembers(memberList || []);
      setChats(chatList || []);
    } catch (err) {
      console.error("Failed to load room drawer data", err);
      setError("Could not load room details");
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    if (!isOpen || !roomId) return;
    loadAll();
  }, [isOpen, roomId, loadAll]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [isOpen, onClose]);

  const handleBackdropClick = (e) => {
    if (e.target === backdropRef.current) {
      onClose();
    }
  };

  const handleCreateChat = async () => {
    try {
      console.log("🔵 [handleCreateChat] ENTERED FUNCTION");
      const trimmedName = newChatName.trim();
      console.log("🔵 [handleCreateChat] trimmedName:", `"${trimmedName}"`);
      
      // Log initial state
      console.group("🔵 [CREATE CHAT] Starting");
      console.log("Room ID:", roomId);
      console.log('Chat name (raw):', `"${newChatName}"`);
      console.log('Chat name (trimmed):', `"${trimmedName}"`);
      console.log("Current chats count:", chats.length);
      console.groupEnd();
      
      // Validation
      if (!trimmedName) {
        console.error("❌ [CREATE CHAT] Empty chat name, aborting");
        setError("Chat name cannot be empty");
        return;
      }
      
      if (!roomId) {
        console.error("❌ [CREATE CHAT] No room ID, aborting");
        setError("No room selected");
        return;
      }
      
      try {
        setCreating(true);
        setError("");
        
        console.group("🟡 [CREATE CHAT] Calling API");
        console.log("API URL:", `${API_BASE_URL}/api/rooms/${roomId}/chats`);
        console.log("Payload:", { name: trimmedName });
        
        const chat = await createRoomChat(roomId, trimmedName);
        
        console.log("✅ API Response:", chat);
        console.log("Response type:", typeof chat);
        console.log("Response keys:", Object.keys(chat || {}));
        console.groupEnd();
        
        // Validate response
        if (!chat) {
          console.error("❌ [CREATE CHAT] API returned null/undefined");
          throw new Error("API returned empty response");
        }
        
        // Extract chat ID with all possible field names
        const chatId = chat.id || chat.chat_id || chat.uuid || chat.chatId;
        
        console.group("🟢 [CREATE CHAT] Processing response");
        console.log("Chat object:", chat);
        console.log("Extracted chat ID:", chatId);
        console.log("Chat name:", chat.name);
        console.log("Has id field?", "id" in chat);
        console.log("Has chat_id field?", "chat_id" in chat);
        console.log("Has uuid field?", "uuid" in chat);
        console.groupEnd();
        
        if (!chatId) {
          console.error("❌ [CREATE CHAT] No chat ID found in response");
          console.error("Full response object:", JSON.stringify(chat, null, 2));
          throw new Error("Created chat but missing ID in response");
        }
        
        // Update local state
        console.log("📝 [CREATE CHAT] Updating local state");
        console.log("Adding chat to list (current count:", chats.length, ")");
        setChats((prev) => {
          const updated = [chat, ...prev];
          console.log("New chats count:", updated.length);
          return updated;
        });
        
        setNewChatName("");
        console.log("✅ [CREATE CHAT] Cleared input field");
        
        // Select the new chat
        console.log("📌 [CREATE CHAT] Selecting new chat:", chatId);
        onChatSelect(chatId);
        
        // Close drawer
        console.log("🚪 [CREATE CHAT] Closing drawer");
        onClose();
        
        setCreating(false);
        console.log("✅ [CREATE CHAT] Complete!");
        
      } catch (err) {
        console.group("❌ [CREATE CHAT] ERROR");
        console.error("Error object:", err);
        console.error("Error message:", err.message);
        console.error("Error name:", err.name);
        
        if (err.response) {
          console.error("Response status:", err.response.status);
          console.error("Response data:", err.response.data);
        }
        
        console.error("Stack trace:", err.stack);
        console.groupEnd();
        
        setError(`Failed to create chat: ${err.message}`);
        setCreating(false);
      }
    } catch (err) {
      console.error("❌ [handleCreateChat] UNEXPECTED ERROR:", err);
      console.error("Stack:", err.stack);
      setError(`Unexpected error: ${err.message}`);
      setCreating(false);
    }
  };

  // Debug state after handlers are defined
  console.log("[RoomDrawer] Component state:", {
    roomId,
    creating,
    newChatName,
    chatsCount: chats.length,
    handleCreateChatDefined: typeof handleCreateChat === "function",
  });

  return (
    <div
      ref={backdropRef}
      className={`room-drawer-backdrop ${isOpen ? "open" : ""}`}
      onMouseDown={handleBackdropClick}
    >
      <aside className={`room-drawer ${isOpen ? "open" : ""}`}>
        <div className="room-drawer-header">
          <div>
            <p className="eyebrow">Room Context</p>
            <h3>{room?.name || "Room"}</h3>
          </div>
          <button className="close-btn" onClick={onClose} aria-label="Close room drawer">
            ×
          </button>
        </div>

        {loading && <div className="drawer-hint">Loading room…</div>}
        {error && (
          <div
            className="drawer-error"
            style={{
              padding: "8px",
              background: "#fee",
              border: "1px solid #c00",
              borderRadius: "4px",
              color: "#c00",
              marginTop: "8px",
            }}
          >
            ⚠️ {error}
          </div>
        )}

        {!loading && room && (
          <div className="room-context">
            <div className="room-context-head">
              <div>
                <p className="eyebrow">Room Context</p>
                <h4>{room?.name || "Room"}</h4>
              </div>
              <div className="context-actions">
                <button
                  className="chip ghost"
                  onClick={() => setContextCollapsed((v) => !v)}
                >
                  {contextCollapsed ? "Show" : "Hide"}
                </button>
                <button className="chip ghost" onClick={loadAll}>
                  Refresh
                </button>
              </div>
            </div>

            {!contextCollapsed && (
              <div className="context-body">
                <div className="context-block">
                  <p className="label">Project summary</p>
                  <p className="context-text">{room.project_summary || "No summary yet."}</p>
                </div>
                <div className="context-block">
                  <p className="label">Memory</p>
                  <p className="context-text">{room.memory_summary || "No memory yet."}</p>
                </div>
                <div className="context-block">
                  <p className="label">Members</p>
                  <div className="member-chips">
                    {members.map((m) => (
                      <span key={m.id || m.user_id} className="chip">
                        {m.name || m.email || m.user_id}
                        {m.role_in_room || m.role ? (
                          <span className="chip-role">
                            {m.role_in_room || m.role}
                          </span>
                        ) : null}
                      </span>
                    ))}
                    {members.length === 0 && (
                      <span className="context-text">No members listed.</span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="drawer-section">
          <div className="drawer-section-head">
            <h4>Chat instances</h4>
            <button className="chip ghost" onClick={() => setCreating((v) => !v)}>
              + New
            </button>
          </div>

          {creating && (
            <div className="new-chat" onClick={() => console.log("Form div clicked")}>
              {console.log("Rendering new chat form, newChatName:", newChatName)}
              <input
                type="text"
                value={newChatName}
                onChange={(e) => {
                  console.log("Input onChange:", e.target.value);
                  setNewChatName(e.target.value);
                }}
                placeholder="New chat name"
                onClick={() => console.log("Input clicked")}
              />
              <button
                className="btn primary"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  console.log("🖱️ CREATE BUTTON CLICKED");
                  console.log("Button disabled?", creating || !newChatName.trim());
                  console.log('newChatName:', `"${newChatName}"`);
                  console.log("roomId:", roomId);
                  console.log("creating state:", creating);
                  handleCreateChat();
                }}
                disabled={creating || !newChatName.trim()}
                type="button"
              >
                {creating ? "Creating..." : "Create"}
              </button>
            </div>
          )}

          {loading && <div className="drawer-hint">Loading chats…</div>}
          {!loading && chats.length === 0 && (
            <div className="drawer-hint">Create your first chat</div>
          )}

          <div className="chat-instance-list">
            {chats.map((chat) => {
              const chatId = chat.id || chat.chat_id || chat.uuid;
              return (
                <button
                  key={chatId}
                  className={`chat-instance ${selectedChatId === chatId ? "active" : ""}`}
                  onClick={() => {
                    onChatSelect(chatId);
                    onClose();
                  }}
                >
                  <div className="chat-instance-main">
                    <div className="chat-name">{chat.name || "Chat"}</div>
                    <div className="chat-meta">
                      <span>{chat.message_count ?? 0} msgs</span>
                      {chat.last_message_at && (
                        <span className="dot">•</span>
                      )}
                      {chat.last_message_at && (
                        <span>{new Date(chat.last_message_at).toLocaleString()}</span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </aside>
    </div>
  );
}
