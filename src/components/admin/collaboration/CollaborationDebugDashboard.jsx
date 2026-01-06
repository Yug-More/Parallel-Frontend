import React, { useState, useEffect, useRef } from "react";
import { getCollaborationDebug, formatAdminError, getCollaborationMessages } from "../../../api/adminApi";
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
  const [contractError, setContractError] = useState(null);
  const [legacyInfo, setLegacyInfo] = useState(null);
  const [lastMeta, setLastMeta] = useState({ request_id: null, duration_ms: null });
  const [debugInfo, setDebugInfo] = useState(null);
  const [historyDepth, setHistoryDepth] = useState(20);
  const [liveOnly, setLiveOnly] = useState(true);
  const [messagesByUser, setMessagesByUser] = useState({});
  const [messagesError, setMessagesError] = useState(null);
  const controllerRef = useRef(null);
  const seqRef = useRef(0);

  useEffect(() => {
    if (selectedUsers.length > 0) {
      console.log("🤝 [ADMIN/CollabDebug] Users selected:", selectedUsers);
      fetchCollabData();
    }
  }, [selectedUsers, days]);

  useEffect(() => {
    if (!selectedUsers.length || liveOnly) return;
    fetchMessagesForUsers();
  }, [selectedUsers, historyDepth, liveOnly]);

  const fetchCollabData = async () => {
    console.log("🤝 [ADMIN/CollabDebug] Fetching collaboration data");
    console.log("🤝 [ADMIN/CollabDebug] Users:", selectedUsers);
    console.log("🤝 [ADMIN/CollabDebug] Days:", days);
    if (controllerRef.current) controllerRef.current.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    const seq = ++seqRef.current;
    setLoading(true);
    setError(null);
    setContractError(null);

    try {
      const resp = await getCollaborationDebug(selectedUsers, days, { signal: controller.signal });
      if (seq !== seqRef.current) return;
      setLegacyInfo(resp?.debug?.legacy ? { request_id: resp?.request_id, status: resp?.status, endpoint: resp?.debug?.url } : null);
      setLastMeta({ request_id: resp?.request_id, duration_ms: resp?.duration_ms });
      setDebugInfo(resp?.debug || null);
      if (!resp?.success) {
        setError({
          message: resp?.error?.message || "Failed to load collaboration data",
          details: resp?.error?.details || resp?.error,
          status: resp?.status,
          request_id: resp?.request_id,
        });
        setCollabData(null);
        return;
      }
      const payload = resp?.data ?? {};
      const requiredOk = Array.isArray(payload.users) && payload.date_range && payload.summary;
      if (!requiredOk) {
        console.error("[Admin/CollabDebug] Contract mismatch", { request_id: resp?.request_id, endpoint: resp?.debug?.url, payload });
        setContractError({
          message: "Contract mismatch",
          request_id: resp?.request_id,
          duration_ms: resp?.duration_ms,
        });
        setCollabData(null);
        return;
      }

      const summary = payload.summary ?? {};
      const chat_interactions = Array.isArray(payload.chat_interactions) ? payload.chat_interactions : [];
      const notifications = Array.isArray(payload.notifications) ? payload.notifications : [];
      const conflicts_detected = Array.isArray(payload.conflicts_detected) ? payload.conflicts_detected : [];
      const interaction_graph = {
        nodes: Array.isArray(payload?.interaction_graph?.nodes) ? payload.interaction_graph.nodes : [],
        edges: Array.isArray(payload?.interaction_graph?.edges) ? payload.interaction_graph.edges : [],
      };
      const collaboration_opportunities = Array.isArray(payload.collaboration_opportunities)
        ? payload.collaboration_opportunities
        : [];

      const normalized = {
        ...payload,
        summary,
        chat_interactions,
        notifications,
        conflicts_detected,
        interaction_graph,
        collaboration_opportunities,
      };

      console.log("🤝 [ADMIN/CollabDebug] Collaboration data received:", normalized);
      setCollabData(normalized);
    } catch (err) {
      console.error("❌ [ADMIN/CollabDebug] Failed to fetch collaboration data:", err);
      if (seq !== seqRef.current) return;
      setError({ message: err?.message || "Failed to load collaboration data", status: err?.status });
    } finally {
      if (seq === seqRef.current) {
        setLoading(false);
      }
    }
  };

  const fetchMessagesForUsers = async () => {
    setMessagesError(null);
    const results = {};
    for (const email of selectedUsers) {
      try {
        const data = await getCollaborationMessages(email, historyDepth);
        results[email] = Array.isArray(data?.messages) ? data.messages : Array.isArray(data) ? data : [];
      } catch (err) {
        setMessagesError(err);
        results[email] = [];
      }
    }
    setMessagesByUser(results);
  };

  return (
    <div className="collaboration-debug-dashboard">
      <div className="debug-controls" style={{ justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <div className="error-meta">last request_id: {lastMeta.request_id || "—"}</div>
          <div className="error-meta">duration_ms: {lastMeta.duration_ms ?? "—"}</div>
          <a href="/api/admin/_health" target="_blank" rel="noreferrer" className="error-meta">/api/admin/_health</a>
          <a href="/api/admin/_routes" target="_blank" rel="noreferrer" className="error-meta">/api/admin/_routes</a>
        </div>
      </div>

      {debugInfo && (
        <div className="info-box" style={{ margin: "8px 0", padding: "12px" }}>
          <div style={{ fontWeight: 600, marginBottom: 4 }}>Debug snapshot</div>
          <div className="error-meta">cutoff_timestamp: {String(debugInfo.cutoff_timestamp ?? "n/a")}</div>
          <div className="error-meta">messages_found_count: {String(debugInfo.messages_found_count ?? "n/a")}</div>
          <div className="error-meta">chats_found_count: {String(debugInfo.chats_found_count ?? "n/a")}</div>
        </div>
      )}

      {legacyInfo && (
        <div className="error-state" style={{ marginTop: 8 }}>
          <div style={{ fontWeight: 600 }}>Non-enveloped admin response</div>
          <div className="error-meta">endpoint: {legacyInfo.endpoint}</div>
          <div className="error-meta">request_id: {legacyInfo.request_id || "n/a"}</div>
          <div className="error-meta">status: {legacyInfo.status ?? "n/a"}</div>
        </div>
      )}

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

        {selectedUsers.length > 0 && (
          <>
            <div className="days-selector">
              <label>History depth</label>
              <select
                value={historyDepth}
                onChange={(e) => setHistoryDepth(parseInt(e.target.value, 10))}
                className="days-select"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>
            <label className="auto-refresh-toggle">
              <input type="checkbox" checked={liveOnly} onChange={(e) => setLiveOnly(e.target.checked)} />
              <span>Live only</span>
            </label>
          </>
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
      {contractError && (
        <div className="error-state">
          <div style={{ fontWeight: 600 }}>Contract mismatch</div>
          <div className="error-meta">request_id: {contractError.request_id || "n/a"}</div>
          <div className="error-meta">duration_ms: {contractError.duration_ms ?? "n/a"}</div>
          <button className="refresh-btn" style={{ marginTop: 12 }} onClick={fetchCollabData}>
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

          {!liveOnly && selectedUsers.length > 0 && (
            <div className="section">
              <h2>Recent Messages (last {historyDepth})</h2>
              {messagesError && (
                <div className="error-state">
                  {messagesError.status === 404 ? "Not available (backend not deployed)" : messagesError.message || "Failed to load messages"}
                </div>
              )}
              <div className="chats-grid">
                {selectedUsers.map((email) => (
                  <div key={email} className="chat-box" style={{ maxHeight: 260, overflowY: "auto" }}>
                    <div className="chat-header">
                      <span className="chat-participants">{email}</span>
                      <span className="chat-count">{messagesByUser[email]?.length || 0} msgs</span>
                    </div>
                    {(messagesByUser[email] || []).map((msg, idx) => (
                      <div key={idx} className="notification-message" style={{ marginBottom: 6 }}>
                        <div className="chat-time">{msg.timestamp ? new Date(msg.timestamp).toLocaleString() : ""}</div>
                        <div>{msg.text || msg.message || JSON.stringify(msg)}</div>
                      </div>
                    ))}
                    {(messagesByUser[email] || []).length === 0 && <div className="text-gray-500">No history</div>}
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
