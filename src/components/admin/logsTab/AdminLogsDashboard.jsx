import React, { useEffect, useMemo, useState } from "react";
import { getAdminLogs } from "../../../api/adminApi";
import "../AdminDashboard.css";
import "./Logs.css";

const SOURCES = [
  { id: "timeline", label: "Timeline" },
  { id: "admin", label: "Admin" },
  { id: "auth", label: "Auth" },
];

const LIMITS = [100, 200, 500];

const AdminLogsDashboard = () => {
  const [source, setSource] = useState("timeline");
  const [limit, setLimit] = useState(200);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [logsData, setLogsData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [lastFetched, setLastFetched] = useState(null);

  const entries = useMemo(() => {
    if (!logsData) return [];
    if (Array.isArray(logsData.logs)) return logsData.logs;
    if (Array.isArray(logsData.entries)) return logsData.entries;
    if (Array.isArray(logsData)) return logsData;
    return [];
  }, [logsData]);

  const sortedEntries = useMemo(() => {
    return [...entries].sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));
  }, [entries]);

  useEffect(() => {
    loadLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, limit]);

  useEffect(() => {
    if (!autoRefresh) return undefined;
    const id = setInterval(() => {
      loadLogs({ silent: true });
    }, 5000);
    return () => clearInterval(id);
  }, [autoRefresh, source, limit]);

  const loadLogs = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const data = await getAdminLogs(source, limit);
      setLogsData(data);
      setLastFetched(new Date());
    } catch (err) {
      setError(err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  return (
    <div className="logs-dashboard">
      <div className="debug-controls">
        <div className="control-group">
          <label className="control-label">Source</label>
          <select value={source} onChange={(e) => setSource(e.target.value)} className="control-select">
            {SOURCES.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="control-group">
          <label className="control-label">Limit</label>
          <select value={limit} onChange={(e) => setLimit(Number(e.target.value))} className="control-select">
            {LIMITS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </div>

        <label className="auto-refresh-toggle">
          <input type="checkbox" checked={autoRefresh} onChange={(e) => setAutoRefresh(e.target.checked)} />
          <span>Auto-refresh</span>
        </label>

        <button className="refresh-btn" onClick={() => loadLogs()} disabled={loading}>
          {loading ? "Loading..." : "Refresh"}
        </button>

        {lastFetched && <span className="last-fetched">Updated {lastFetched.toLocaleTimeString()}</span>}
      </div>

      {error && (
        <div className="error-state">
          <div style={{ fontWeight: 600 }}>Failed to load logs</div>
          <div className="error-meta">
            Status: {error.status || "unknown"} {error.status === 500 ? "(Backend error - check server logs)" : ""}
          </div>
          <div style={{ marginTop: 4 }}>{error.message || "Unknown error"}</div>
          {error.body && <pre className="error-body">{JSON.stringify(error.body, null, 2)}</pre>}
          <button className="retry-btn" onClick={() => loadLogs()}>
            Retry
          </button>
        </div>
      )}

      {loading && !entries.length && <div className="loading-state">Loading logs...</div>}

      {!loading && !error && sortedEntries.length === 0 && <div className="empty-state">No logs found.</div>}

      {!loading && !error && sortedEntries.length > 0 && (
        <div className="logs-list">
          {sortedEntries.map((log, idx) => {
            const level = (log.level || "info").toLowerCase();
            const timestamp = log.timestamp ? new Date(log.timestamp).toLocaleString() : "";
            const context = log.context || log.meta || null;
            return (
              <div key={log.id || `${log.timestamp || "t"}-${idx}`} className="log-entry">
                <div className="log-entry-header">
                  <span className="log-timestamp">{timestamp}</span>
                  <span className={`log-level ${level}`}>{level}</span>
                </div>
                <div className="log-message">{log.message || log.text || "(no message)"}</div>
                {context && (
                  <details className="log-context">
                    <summary>Context</summary>
                    <pre>{JSON.stringify(context, null, 2)}</pre>
                  </details>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AdminLogsDashboard;
