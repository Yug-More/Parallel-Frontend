import React, { useState, useEffect } from "react";
import { getCollaborationDebug, formatAdminError } from "../../../api/adminApi";
import MultiUserSelector from "../MultiUserSelector";
import MetricCard from "../shared/MetricCard";
import InteractionGraph from "./InteractionGraph";
import "./Collaboration.css";

const CollaborationDebugDashboard = () => {
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [days, setDays] = useState(7);
  const [collabData, setCollabData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (selectedUsers.length > 0) {
      console.log("🤝 [ADMIN/CollabDebug] Users selected:", selectedUsers);
      fetchCollabData();
    }
  }, [selectedUsers, days]);

  const fetchCollabData = async () => {
    console.log("🤝 [ADMIN/CollabDebug] Fetching collaboration data");
    console.log("🤝 [ADMIN/CollabDebug] Users:", selectedUsers);
    console.log("🤝 [ADMIN/CollabDebug] Days:", days);
    setLoading(true);
    setError(null);

    try {
      const data = await getCollaborationDebug(selectedUsers, days);
      console.log("🤝 [ADMIN/CollabDebug] Collaboration data received:", data);
      console.log("🤝 [ADMIN/CollabDebug] Total chats:", data.summary?.total_chats);
      console.log("🤝 [ADMIN/CollabDebug] Total notifications:", data.summary?.total_notifications);

      setCollabData(data);
    } catch (err) {
      console.error("❌ [ADMIN/CollabDebug] Failed to fetch collaboration data:", err);
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="collaboration-debug-dashboard">
      {/* Controls */}
      <div className="debug-controls">
        <MultiUserSelector selected={selectedUsers} onChange={setSelectedUsers} max={4} placeholder="Select 1-4 users to analyze..." />

        {selectedUsers.length > 0 && (
          <div className="days-selector">
            <label>Last</label>
            <select
              value={days}
              onChange={(e) => {
                const newDays = parseInt(e.target.value);
                console.log("🤝 [ADMIN/CollabDebug] Days changed:", newDays);
                setDays(newDays);
              }}
              className="days-select"
            >
              <option value={1}>1 day</option>
              <option value={7}>7 days</option>
              <option value={14}>14 days</option>
              <option value={30}>30 days</option>
            </select>
          </div>
        )}
      </div>

      {/* Error State */}
      {error && (
        <div
          className="error-state"
          style={{
            padding: "16px",
            background: "#fee2e2",
            border: "1px solid #ef4444",
            borderRadius: "8px",
            color: "#991b1b",
            margin: "16px 0",
          }}
        >
          <div style={{ fontWeight: 600, marginBottom: "8px" }}>Failed to load collaboration data</div>
          <pre
            style={{
              whiteSpace: "pre-wrap",
              fontSize: "12px",
              fontFamily: "monospace",
              margin: 0,
            }}
          >
            {formatAdminError(error)}
          </pre>
          {error.status && (
            <details style={{ marginTop: "12px", fontSize: "12px" }}>
              <summary style={{ cursor: "pointer", fontWeight: 500 }}>
                Error Details (HTTP {error.status})
              </summary>
              <pre
                style={{
                  marginTop: "8px",
                  padding: "12px",
                  background: "rgba(0,0,0,0.05)",
                  borderRadius: "4px",
                  overflow: "auto",
                }}
              >
                {JSON.stringify(error, null, 2)}
              </pre>
            </details>
          )}
          <button
            onClick={fetchCollabData}
            style={{
              marginTop: "12px",
              padding: "8px 16px",
              background: "#dc2626",
              color: "white",
              border: "none",
              borderRadius: "4px",
              cursor: "pointer",
              fontSize: "13px",
            }}
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading State */}
      {loading && <div className="loading-state">Loading collaboration data...</div>}

      {/* Empty State */}
      {selectedUsers.length === 0 && !loading && (
        <div className="empty-state">
          <p>Select 1-4 users to analyze their collaboration patterns</p>
        </div>
      )}

      {/* Main Content */}
      {collabData && !loading && !error && (
        <>
          {/* Metrics */}
          <div className="metrics-grid">
            <MetricCard
              title="Chat Interactions"
              value={collabData.summary?.total_chats || 0}
              subtitle={`${collabData.summary?.total_messages || 0} messages`}
              icon="💬"
            />
            <MetricCard
              title="Notifications"
              value={collabData.summary?.total_notifications || 0}
              subtitle="Between selected users"
              icon="🔔"
            />
            <MetricCard title="Conflicts" value={collabData.summary?.total_conflicts || 0} subtitle="File + Semantic" icon="⚠️" />
            <MetricCard
              title="Opportunities"
              value={collabData.summary?.total_opportunities || 0}
              subtitle="Collaboration suggestions"
              icon="🤝"
            />
          </div>

          {/* Interaction Graph */}
          {collabData.interaction_graph && (
            <div className="section">
              <h2>Interaction Graph</h2>
              <InteractionGraph data={collabData.interaction_graph} />
            </div>
          )}

          {/* Chat Interactions */}
          {collabData.chat_interactions?.length > 0 && (
            <div className="section">
              <h2>Chat Interactions ({collabData.chat_interactions.length})</h2>
              <div className="chats-grid">
                {collabData.chat_interactions.map((chat, index) => (
                  <div key={index} className="chat-box">
                    <div className="chat-header">
                      <span className="chat-participants">{chat.participants.join(", ")}</span>
                      <span className="chat-count">{chat.message_count} msgs</span>
                    </div>
                    <div className="chat-time">Last active: {new Date(chat.last_activity).toLocaleString()}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Notifications Feed */}
          {collabData.notifications?.length > 0 && (
            <div className="section">
              <h2>Notification Feed ({collabData.notifications.length})</h2>
              <div className="notifications-feed">
                {collabData.notifications.slice(0, 20).map((notif, index) => (
                  <div key={index} className={`notification-item ${notif.severity}`}>
                    <div className="notification-header">
                      <span className={`notification-type ${notif.severity}`}>
                        {notif.severity === "urgent" ? "🔴" : "🔵"} {notif.type}
                      </span>
                      <span className="notification-time">{new Date(notif.timestamp).toLocaleString()}</span>
                    </div>
                    <div className="notification-flow">
                      {notif.from_user && (
                        <>
                          <span className="notification-user">{notif.from_user}</span>
                          <span className="notification-arrow">→</span>
                        </>
                      )}
                      <span className="notification-user">{notif.to_user}</span>
                    </div>
                    <div className="notification-title">{notif.title}</div>
                    <div className="notification-message">{notif.message}</div>
                    {notif.read ? (
                      <span className="notification-status read">✅ Read</span>
                    ) : (
                      <span className="notification-status unread">📬 Unread</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Conflicts */}
          {collabData.conflicts_detected?.length > 0 && (
            <div className="section">
              <h2>Conflicts Detected ({collabData.conflicts_detected.length})</h2>
              <div className="conflicts-grid">
                {collabData.conflicts_detected.map((conflict, index) => (
                  <div key={index} className="conflict-card">
                    <div className="conflict-type-badge">{conflict.type === "file" ? "📄 File Conflict" : "🔍 Semantic Conflict"}</div>
                    <div className="conflict-users">{conflict.users.join(" ↔ ")}</div>
                    <div className="conflict-title">{conflict.title}</div>
                    {conflict.file && <div className="conflict-file">File: {conflict.file}</div>}
                    {conflict.similarity && <div className="conflict-similarity">Similarity: {Math.round(conflict.similarity * 100)}%</div>}
                    <div className="conflict-time">{new Date(conflict.timestamp).toLocaleString()}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Collaboration Opportunities */}
          {collabData.collaboration_opportunities?.length > 0 && (
            <div className="section">
              <h2>Collaboration Opportunities ({collabData.collaboration_opportunities.length})</h2>
              <div className="opportunities-list">
                {collabData.collaboration_opportunities.map((opp, index) => (
                  <div key={index} className="opportunity-card">
                    <div className="opportunity-header">
                      <span className="opportunity-icon">🤝</span>
                      <span className="opportunity-score">{Math.round(opp.similarity_score * 100)}% match</span>
                    </div>
                    <div className="opportunity-users">
                      {opp.user1} ↔ {opp.user2}
                    </div>
                    <div className="opportunity-details">
                      <div>
                        {opp.user1}: {opp.user1_activity}
                      </div>
                      <div>
                        {opp.user2}: {opp.user2_activity}
                      </div>
                    </div>
                    <div className="opportunity-suggestion">💡 {opp.suggestion}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default CollaborationDebugDashboard;
