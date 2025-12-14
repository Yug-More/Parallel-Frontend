import { useEffect, useState } from "react";
import { API_BASE_URL } from "../config";

export default function NotificationsPanel() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchNotifications = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/notifications?limit=50`, {
        credentials: "include",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
        },
      });
      const data = await res.json();
      const list = Array.isArray(data?.notifications) ? data.notifications : [];
      setNotifications(list);
    } catch (err) {
      console.error("Error fetching notifications:", err);
    } finally {
      setLoading(false);
    }
  };

  const markAsRead = async (id) => {
    try {
      await fetch(`${API_BASE_URL}/api/notifications/${id}/mark-read`, {
        method: "POST",
        credentials: "include",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
        },
      });
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      );
    } catch (err) {
      console.error("Error marking notification read:", err);
    }
  };

  const iconFor = (type) => {
    const map = {
      recommendation: "📝",
      mention: "📣",
      agent_message: "🤖",
      meeting_reminder: "📅",
      urgent_email: "📧",
    };
    return map[type] || "🔔";
  };

  const formatTime = (ts) => {
    if (!ts) return "";
    const date = new Date(ts);
    const diffMs = Date.now() - date.getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins}m ago`;
    if (mins < 1440) return `${Math.floor(mins / 60)}h ago`;
    return date.toLocaleDateString();
  };

  if (loading && notifications.length === 0) {
    return (
      <div className="notifications-panel">
        <div className="notifications-loading">Loading notifications…</div>
      </div>
    );
  }

  return (
    <div className="notifications-panel">
      <div className="notifications-header">
        <h2>Notifications</h2>
      </div>
      <div className="notifications-body">
        {(Array.isArray(notifications) ? notifications : []).length === 0 ? (
          <div className="notifications-empty">No notifications</div>
        ) : (
          (Array.isArray(notifications) ? notifications : []).map((n) => {
            const nType = n.notification_type || n.type;
            const title =
              nType === "recommendation"
                ? "New recommendation"
                : nType === "mention"
                ? "Mentioned in task"
                : n.title;
            const message = n.message || n.data?.task_title || "";
            return (
              <div
                key={n.id}
                className={`notification-row ${n.read ? "read" : "unread"}`}
              >
                <span className="notification-icon">{iconFor(nType)}</span>
                <div className="notification-main">
                  <div className="notification-title">{title}</div>
                  <div className="notification-message">{message}</div>
                  <div className="notification-meta">
                    <span>{formatTime(n.created_at)}</span>
                    {!n.read && (
                      <button onClick={() => markAsRead(n.id)}>Mark read</button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
