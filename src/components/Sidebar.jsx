import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import ThemeToggle from "./ThemeToggle";
import logo from "../assets/parallel-logo.png";
import "./Sidebar.css";
import { listAllChats, createChat, renameChat, deleteChat } from "../lib/tasksApi";
import MentionInput from "./common/MentionInput";

export default function Sidebar({
  active = "Team",
  onSelect = () => {},
  onToggle = () => {},
  onLogout = () => {},
  currentRoomId = null,
  onRoomClick = () => {},
  currentUser = null,
  collapsed = false,
  onCollapseToggle = () => {},
  openRoomId = null,
}) {
  const isPlatformAdmin = currentUser?.is_platform_admin === true;
  const navItems = [
    { label: "Manager" },
    { label: "Intelligence" },
    { label: "Settings", route: "/app/settings" },
  ];

  const navLinkClass = ({ isActive }) =>
    `sidebar-btn ghost${isActive ? " active" : ""}`;

  const [chats, setChats] = useState([]);
  const [loading, setLoading] = useState(false);
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [newRoomName, setNewRoomName] = useState("");
  // Load rooms on mount
  useEffect(() => {
    loadChats();
  }, []);

  const loadChats = async () => {
    setLoading(true);
    try {
      const data = await listAllChats();
      setChats(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to load chats:", err);
      setChats([]);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateRoom = async (e) => {
    e.preventDefault();
    if (!newRoomName.trim()) return;

    try {
      const newChat = await createChat(newRoomName);
      setChats((prev) => [newChat, ...prev]);
      setNewRoomName("");
      setCreatingRoom(false);
      onRoomClick({
        id: newChat.id || newChat.chat_id,
        name: newChat.name || "New Chat",
        room_id: newChat.room_id,
      });
    } catch (err) {
      console.error("Failed to create chat:", err);
      alert("Failed to create chat. Please try again.");
    }
  };

  useEffect(() => {
    const fetchUnread = async () => {
      try {
        const res = await fetch("/api/notifications/unread-count", {
          credentials: "include",
          headers: { Authorization: `Bearer ${localStorage.getItem("token") || ""}` },
        });
        const data = await res.json();
        setUnreadNotifications(data?.count || 0);
      } catch (err) {
        console.error("Failed to fetch unread notifications", err);
      }
    };
    fetchUnread();
    const interval = setInterval(fetchUnread, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div
      className={`sidebar glass ${collapsed ? "collapsed" : ""}`}
      onMouseEnter={() => onCollapseToggle(false)}
      onMouseLeave={() => onCollapseToggle(true)}
    >
      <div className="sidebar-top">
        <div className="sidebar-header">
          <button
            className="logo-button"
            aria-label="New chat"
            onClick={() => onSelect("Intelligence")}
          >
            <img src={logo} alt="Parallel Logo" className="sidebar-logo" />
          </button>
        </div>

        <div className="sidebar-scroll">
        <div className="nav-list">
          {navItems.map((item) =>
            item.route ? (
              <NavLink
                key={item.label}
                to={item.route}
                className={navLinkClass}
                title={item.label}
              >
                <span className="nav-text">{item.label}</span>
              </NavLink>
            ) : (
              <button
                key={item.label}
                className={`sidebar-btn ghost ${
                  active && active === item.label ? "active" : ""
                }`}
                onClick={() => onSelect(item.label)}
                title={item.label}
              >
                <span className="nav-text">{item.label}</span>
              </button>
            )
          )}
          {isPlatformAdmin && (
            <NavLink
              to="/admin"
              className={navLinkClass}
              title="Admin"
            >
              <span className="nav-text">Admin</span>
            </NavLink>
          )}
        </div>

        <div className="chat-list">
          <div className="section-label" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span>Chats</span>
            <button
              className="sidebar-btn-small"
              onClick={() => setCreatingRoom(!creatingRoom)}
              title="Create new chat"
              style={{
                padding: "2px 8px",
                fontSize: "12px",
                background: "var(--color-primary)",
                color: "white",
                border: "none",
                borderRadius: "4px",
                cursor: "pointer"
              }}
            >
              +
            </button>
          </div>

          {creatingRoom && (
            <form onSubmit={handleCreateRoom} style={{ padding: "8px 0" }}>
              <MentionInput
                value={newRoomName}
                onChange={setNewRoomName}
                placeholder="Chat name..."
                className="room-input"
              />
              <div style={{ display: "flex", gap: "4px" }}>
                <button
                  type="submit"
                  style={{
                    flex: 1,
                    padding: "4px",
                    fontSize: "12px",
                    background: "var(--color-primary)",
                    color: "white",
                    border: "none",
                    borderRadius: "4px",
                    cursor: "pointer"
                  }}
                >
                  Create
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCreatingRoom(false);
                    setNewRoomName("");
                  }}
                  style={{
                    flex: 1,
                    padding: "4px",
                    fontSize: "12px",
                    background: "var(--color-surface)",
                    border: "1px solid var(--color-border)",
                    borderRadius: "4px",
                    cursor: "pointer"
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
          {!creatingRoom && (
            <div style={{ padding: "4px 0 8px 0" }}>
              <button
                className="sidebar-btn"
                style={{ width: "100%", justifyContent: "center" }}
                onClick={() => setCreatingRoom(true)}
              >
                + New Chat
              </button>
            </div>
          )}

          <div className="chat-items">
            {loading && <div style={{ padding: "8px", fontSize: "13px", opacity: 0.6 }}>Loading chats...</div>}
          
          {!loading && chats.length === 0 && (
            <div style={{ padding: "8px", fontSize: "13px", opacity: 0.6 }}>
              No chats yet. Create one!
            </div>
          )}

          {chats.map((chat) => (
            <button
              key={chat.id || chat.chat_id}
              className={`chat-item ${openRoomId === (chat.id || chat.chat_id) ? "active" : ""}`}
              type="button"
              onClick={() => {
                onRoomClick({
                  id: chat.id || chat.chat_id,
                  name: chat.name || "Chat",
                  room_id: chat.room_id,
                  last_message_at: chat.last_message_at,
                  unread_count: chat.unread_count,
                });
              }}
            >
              <div style={{ display: "flex", alignItems: "center", width: "100%", gap: 6 }}>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
                  <span className="chat-title">{chat.name || "Chat"}</span>
                  {chat.last_message_at && (
                    <span style={{ fontSize: "11px", opacity: 0.6 }}>
                      {new Date(chat.last_message_at).toLocaleString()}
                    </span>
                  )}
                </div>
                <div style={{ marginLeft: "auto", display: "flex", gap: 6, alignItems: "center" }}>
                  {chat.unread_count > 0 && (
                    <span style={{ fontSize: "11px", opacity: 0.8 }}>{chat.unread_count}</span>
                  )}
                  <button
                    type="button"
                    title="Rename chat"
                    className="sidebar-btn-small"
                    onClick={(e) => {
                      e.stopPropagation();
                      const name = prompt("Rename chat", chat.name || "Chat");
                      if (name && name.trim()) {
                        renameChat(chat.id || chat.chat_id, name.trim())
                          .then((updated) => {
                            setChats((prev) =>
                              prev.map((c) =>
                                (c.id || c.chat_id) === (chat.id || chat.chat_id)
                                  ? { ...c, ...updated, name: updated?.name || name.trim() }
                                  : c
                              )
                            );
                          })
                          .catch(() => alert("Rename failed"));
                      }
                    }}
                  >
                    ✏️
                  </button>
                  <button
                    type="button"
                    title="Delete chat"
                    className="sidebar-btn-small"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!window.confirm("Delete this chat?")) return;
                      deleteChat(chat.id || chat.chat_id)
                        .then(() => {
                          setChats((prev) =>
                            prev.filter((c) => (c.id || c.chat_id) !== (chat.id || chat.chat_id))
                          );
                        })
                        .catch(() => alert("Delete failed"));
                    }}
                  >
                    🗑️
                  </button>
                </div>
              </div>
            </button>
          ))}
        </div>
        </div>
      </div>
      </div>

      <div className="sidebar-bottom">
        <ThemeToggle collapsed={collapsed} />
        <button className="sidebar-btn ghost" onClick={onLogout} title="Logout">
          <span role="img" aria-label="logout">🚪</span>
          <span className="nav-text">Logout</span>
        </button>
      </div>

    </div>
  );
}
