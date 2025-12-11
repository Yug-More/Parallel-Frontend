import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import ThemeToggle from "./ThemeToggle";
import logo from "../assets/parallel-logo.png";
import "./Sidebar.css";
import { listRooms, createRoom } from "../lib/tasksApi";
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
    { label: "Team" },
    { label: "Notifications" },
    { label: "IDE" },
    { label: "History" },
    { label: "Intelligence" },
    { label: "Settings", route: "/app/settings" },
  ];

  const navLinkClass = ({ isActive }) =>
    `sidebar-btn ghost${isActive ? " active" : ""}`;

  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(false);
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [newRoomName, setNewRoomName] = useState("");
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  // Load rooms on mount
  useEffect(() => {
    loadRooms();
  }, []);

  const loadRooms = async () => {
    setLoading(true);
    try {
      const data = await listRooms();
      setRooms(data || []);
    } catch (err) {
      console.error("Failed to load rooms:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateRoom = async (e) => {
    e.preventDefault();
    if (!newRoomName.trim()) return;

    try {
      const newRoom = await createRoom(newRoomName);
      setRooms(prev => [newRoom, ...prev]);
      setNewRoomName("");
      setCreatingRoom(false);
      
      // Auto-open drawer for new room
      onRoomClick({ id: newRoom.room_id || newRoom.id, name: newRoom.room_name || newRoom.name });
    } catch (err) {
      console.error("Failed to create room:", err);
      alert("Failed to create room. Please try again.");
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
            onClick={() => onSelect("Chat")}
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
                {item.label === "Notifications" && unreadNotifications > 0 && (
                  <span className="nav-badge">
                    {unreadNotifications > 9 ? "9+" : unreadNotifications}
                  </span>
                )}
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
            <span>Rooms</span>
            <button
              className="sidebar-btn-small"
              onClick={() => setCreatingRoom(!creatingRoom)}
              title="Create new room"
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
                placeholder="Room name..."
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

          <div className="chat-items">
            {loading && <div style={{ padding: "8px", fontSize: "13px", opacity: 0.6 }}>Loading rooms...</div>}
            
            {!loading && rooms.length === 0 && (
              <div style={{ padding: "8px", fontSize: "13px", opacity: 0.6 }}>
                No rooms yet. Create one!
              </div>
            )}

            {rooms.map((room) => (
              <button
                key={room.id}
                className={`chat-item ${openRoomId === room.id ? "active" : ""}`}
                type="button"
                onClick={() => {
                  onRoomClick(room);
                }}
              >
                <span className="chat-title">{room.name}</span>
                {room.message_count > 0 && (
                  <span style={{ fontSize: "11px", opacity: 0.6, marginLeft: "auto" }}>
                    {room.message_count}
                  </span>
                )}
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
