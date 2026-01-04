import React, { useEffect, useState } from "react";
import MetricCard from "../shared/MetricCard";
import {
  getSystemOverview,
  formatAdminError,
  getAdminSettings,
  updateAdminSettings,
} from "../../../api/adminApi";
import "./System.css";

const SystemOverviewDashboard = () => {
  const [days, setDays] = useState(7);
  const [systemData, setSystemData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [settings, setSettings] = useState(null);
  const [settingsError, setSettingsError] = useState(null);
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsAvailable, setSettingsAvailable] = useState(true);
  const [settingsMessage, setSettingsMessage] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    fetchSystemData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days]);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSystemData = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getSystemOverview(days);
      setSystemData(data);
    } catch (err) {
      console.error("Failed to fetch system data:", err);
      setError(err);
      setSystemData(null);
    } finally {
      setLoading(false);
    }
  };

  const fetchSettings = async () => {
    setSettingsLoading(true);
    setSettingsError(null);
    setSettingsMessage("");
    try {
      const data = await getAdminSettings();
      setSettings(data || {});
      setSettingsAvailable(true);
    } catch (err) {
      setSettingsError(err);
      if (err.status === 404) {
        setSettingsAvailable(false);
      }
    } finally {
      setSettingsLoading(false);
    }
  };

  const toggleVerboseLogging = async () => {
    if (!settingsAvailable) return;
    const nextValue = !settings?.timeline_verbose_logging;
    setSavingSettings(true);
    setSettingsMessage("");
    setSettingsError(null);
    try {
      const payload = { ...(settings || {}), timeline_verbose_logging: nextValue };
      const updated = await updateAdminSettings(payload);
      setSettings(updated);
      setSettingsMessage("Saved");
    } catch (err) {
      setSettingsError(err);
    } finally {
      setSavingSettings(false);
    }
  };

  const dailyActivity = systemData?.daily_activity || [];
  const maxActivity = dailyActivity.reduce((max, day) => Math.max(max, day.total || 0), 0) || 1;

  return (
    <div className="system-overview-dashboard">
      <div className="debug-controls">
        <div className="days-selector">
          <label>Time Range:</label>
          <select value={days} onChange={(e) => setDays(parseInt(e.target.value, 10))} className="days-select">
            <option value={1}>Last 24 hours</option>
            <option value={7}>Last 7 days</option>
            <option value={14}>Last 14 days</option>
            <option value={30}>Last 30 days</option>
          </select>
        </div>

        <button onClick={fetchSystemData} className="refresh-btn">
          🔄 Refresh
        </button>
      </div>

      <div className="settings-card">
        <div className="settings-card-header">
          <h3>Admin Settings</h3>
          {settingsMessage && <span className="settings-success">{settingsMessage}</span>}
        </div>

        {settingsLoading && <div className="loading-state">Loading settings...</div>}

        {!settingsLoading && !settingsAvailable && (
          <div className="text-gray-500">Not available (endpoint missing)</div>
        )}

        {!settingsLoading && settingsAvailable && (
          <div className="toggle-row">
            <div>
              <div className="toggle-label-text">Timeline verbose logging</div>
              <div className="toggle-subtext">Enable detailed timeline processing logs</div>
            </div>
            <label className="toggle-switch">
              <input
                type="checkbox"
                checked={!!settings?.timeline_verbose_logging}
                onChange={toggleVerboseLogging}
                disabled={savingSettings}
              />
              <span className="toggle-slider" />
              <span className="toggle-switch-label">
                {settings?.timeline_verbose_logging ? "On" : "Off"}
              </span>
            </label>
          </div>
        )}

        {settingsError && (
          <div className="error-state" style={{ marginTop: 12 }}>
            <div style={{ fontWeight: 600 }}>Failed to load/save settings</div>
            <div className="error-meta">
              Status: {settingsError.status || "unknown"}{" "}
              {settingsError.status === 500 ? "(Backend error - check Admin Logs tab)" : ""}
            </div>
            <div style={{ marginTop: 4 }}>{formatAdminError(settingsError)}</div>
            {settingsError.body && (
              <pre className="error-body">{JSON.stringify(settingsError.body, null, 2)}</pre>
            )}
          </div>
        )}
      </div>

      {loading && <div className="loading-state">Loading system metrics...</div>}
      {error && !loading && (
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
          <div style={{ fontWeight: 600, marginBottom: "8px" }}>Failed to load system data</div>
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
            onClick={fetchSystemData}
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

      {systemData && !loading && !error && (
        <>
          <div className="metrics-grid-large">
            <MetricCard
              title="Total Users"
              value={systemData.users?.total || 0}
              subtitle={`${systemData.users?.active || 0} active (${systemData.users?.active_percentage || 0}%)`}
              icon="👥"
            />
            <MetricCard
              title="Timeline Refreshes"
              value={systemData.timeline?.refreshes || 0}
              subtitle={`${systemData.timeline?.avg_per_user || 0} per active user`}
              icon="📊"
            />
            <MetricCard title="VSCode Actions" value={systemData.vscode?.total_actions || 0} subtitle="Code edits, commits, etc" icon="💻" />
            <MetricCard
              title="Messages Sent"
              value={systemData.communication?.total_messages || 0}
              subtitle={`${systemData.communication?.total_chats || 0} chats`}
              icon="💬"
            />
            <MetricCard
              title="Notifications"
              value={systemData.notifications?.total || 0}
              subtitle={`${systemData.notifications?.urgent || 0} urgent, ${systemData.notifications?.conflicts || 0} conflicts`}
              icon="🔔"
            />
          </div>

          <div className="section">
            <h2>Daily Activity Trend</h2>
            <div className="activity-chart">
              {dailyActivity.map((day, index) => {
                const total = day.total || 0;
                const actions = day.actions || 0;
                const messages = day.messages || 0;
                const heightPercentage = maxActivity ? (total / maxActivity) * 100 : 0;
                const actionHeight = total ? (actions / total) * 100 : 0;
                const messageHeight = total ? (messages / total) * 100 : 0;

                return (
                  <div key={index} className="chart-bar-container">
                    <div
                      className="chart-bar"
                      style={{ height: `${heightPercentage}%` }}
                      title={`${day.date}: ${total} total (${actions} actions, ${messages} messages)`}
                    >
                      <div className="chart-bar-actions" style={{ height: `${actionHeight}%` }} />
                      <div className="chart-bar-messages" style={{ height: `${messageHeight}%` }} />
                    </div>
                    <div className="chart-label">
                      {day.date
                        ? new Date(day.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })
                        : ""}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="chart-legend">
              <span>
                <span className="legend-box actions"></span> Actions
              </span>
              <span>
                <span className="legend-box messages"></span> Messages
              </span>
            </div>
          </div>

          <div className="section-grid">
            <div className="info-box">
              <h3>Action Types</h3>
              <div className="usage-list">
                {Object.entries(systemData.feature_usage?.action_types || {})
                  .sort((a, b) => b[1] - a[1])
                  .map(([type, count]) => (
                    <div key={type || "unknown"} className="usage-item">
                      <span className="usage-name">{type || "unknown"}</span>
                      <span className="usage-count">{count}</span>
                    </div>
                  ))}
                {Object.keys(systemData.feature_usage?.action_types || {}).length === 0 && (
                  <p className="text-gray-500">No action data</p>
                )}
              </div>
            </div>

            <div className="info-box">
              <h3>Notification Types</h3>
              <div className="usage-list">
                {Object.entries(systemData.notifications?.by_type || {})
                  .sort((a, b) => b[1] - a[1])
                  .map(([type, count]) => (
                    <div key={type} className="usage-item">
                      <span className="usage-name">{type}</span>
                      <span className="usage-count">{count}</span>
                    </div>
                  ))}
                {Object.keys(systemData.notifications?.by_type || {}).length === 0 && (
                  <p className="text-gray-500">No notification data</p>
                )}
              </div>
            </div>
          </div>

          {systemData.vscode?.top_users?.length > 0 && (
            <div className="section">
              <h2>Top VSCode Users</h2>
              <div className="top-users-list">
                {systemData.vscode.top_users.map((user, index) => (
                  <div key={user.email || index} className="top-user-item">
                    <span className="user-rank">#{index + 1}</span>
                    <span className="user-email">{user.email}</span>
                    <span className="user-count">{user.action_count} actions</span>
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

export default SystemOverviewDashboard;
