import { useEffect, useMemo, useState } from "react";
import "./Auth.css";
import "./SettingsPage.css";
import { API_BASE_URL } from "../config";
import { getIntegrationsStatus, disconnectIntegration } from "../lib/tasksApi";

const providers = [
  {
    id: "gmail",
    title: "Gmail",
    description: "Connect Gmail to surface important emails in your Daily Brief.",
    connectPath: `${API_BASE_URL}/api/integrations/google/gmail/start`,
    disconnectKey: "gmail",
  },
  {
    id: "calendar",
    title: "Google Calendar",
    description: "Sync Calendar so upcoming meetings are summarized for you.",
    connectPath: `${API_BASE_URL}/api/integrations/google/calendar/start`,
    disconnectKey: "calendar",
  },
];

export default function SettingsPage() {
  const [me, setMe] = useState(null);
  const [loadingMe, setLoadingMe] = useState(true);
  const [status, setStatus] = useState(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState({});
  const [toast, setToast] = useState("");
  const [canonInterval, setCanonInterval] = useState(30);
  const [savingCanon, setSavingCanon] = useState(false);
  const [canonToast, setCanonToast] = useState("");
  const [canonError, setCanonError] = useState("");

  // Load current user to gate access
  useEffect(() => {
    const loadMe = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/me`, {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Not authenticated");
        const data = await res.json();
        console.log("[Settings] /api/me response", data);
        setMe(data);

        const intervalPref = data?.preferences?.canon_refresh_interval_minutes;
        console.log("[Settings] interval pref", intervalPref);
        setCanonInterval(
          typeof intervalPref === "number" && intervalPref > 0
            ? intervalPref
            : 30
        );
      } catch (err) {
        console.error("Failed to load user", err);
        window.location.href = "/login";
      } finally {
        setLoadingMe(false);
      }
    };
    loadMe();
  }, []);

  // Handle URL params (connected=xxx)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const connected = params.get("connected");
    if (connected) {
      setToast(`${connected} connected successfully.`);
      params.delete("connected");
      const newUrl =
        window.location.pathname +
        (params.toString() ? `?${params.toString()}` : "");
      window.history.replaceState({}, "", newUrl);
    }
  }, []);

  const loadStatus = async () => {
    setLoadingStatus(true);
    setError("");
    try {
      const data = await getIntegrationsStatus();
      setStatus(data);
    } catch (err) {
      console.error("Integration status failed", err);
      setError("Could not load integration status.");
    } finally {
      setLoadingStatus(false);
    }
  };

  useEffect(() => {
    if (me) loadStatus();
  }, [me]);

  const providerState = useMemo(() => {
    const base = status || {};
    return {
      gmail: base.gmail || base.google_gmail || {},
      calendar: base.calendar || base.google_calendar || {},
    };
  }, [status]);

  const handleConnect = (path) => {
    window.location.href = path;
  };

  const handleDisconnect = async (providerId) => {
    setBusy((prev) => ({ ...prev, [providerId]: true }));
    setToast("");
    try {
      await disconnectIntegration(providerId);
      setToast(`${providerId} disconnected.`);
      await loadStatus();
    } catch (err) {
      console.error("Disconnect failed", err);
      setToast("We couldn’t disconnect right now. Try again.");
    } finally {
      setBusy((prev) => {
        const next = { ...prev };
        delete next[providerId];
        return next;
      });
    }
  };

  const handleIntervalChange = (value) => {
    setCanonInterval(value);
    setCanonToast("");
    setCanonError("");
  };

  const saveCanonRefresh = async () => {
    setSavingCanon(true);
    setCanonToast("");
    setCanonError("");
    console.log("[Settings] Saving canon interval", canonInterval);
    try {
      const res = await fetch(`${API_BASE_URL}/api/settings/canon-refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ interval_minutes: Number(canonInterval) }),
      });

      if (!res.ok) {
        const detail = await res.json().catch(() => null);
        const message = detail?.detail || "Could not save settings.";
        throw new Error(message);
      }

      console.log("[Settings] Save success, updating local state");
      setCanonToast("Auto-refresh settings saved");
      setMe((prev) =>
        prev
          ? {
              ...prev,
              preferences: {
                ...(prev.preferences || {}),
                canon_refresh_interval_minutes: Number(canonInterval),
              },
            }
          : prev
      );
    } catch (err) {
      console.error("Failed to save canon refresh setting", err);
      setCanonError("Couldn't save settings. Try again.");
    } finally {
      setSavingCanon(false);
    }
  };

  if (loadingMe) {
    return (
      <div className="auth-container">
        <div className="auth-card glass">Loading settings…</div>
      </div>
    );
  }

  return (
    <div className="auth-container">
      <div className="auth-card glass" style={{ width: "100%", maxWidth: 800, textAlign: "left" }}>
        <h2 className="auth-title">Settings</h2>
        <p className="auth-subtitle">Connect your tools to power the Daily Brief.</p>

        {toast && <div className="auth-status">{toast}</div>}
        {canonToast && (
          <div className="settings-toast success" role="status">
            <span className="settings-toast-icon">✅</span>
            <span>{canonToast}</span>
          </div>
        )}
        {error && (
          <div className="auth-status" style={{ marginBottom: 8 }}>
            {error}{" "}
            <button
              className="auth-button"
              style={{ width: "auto", padding: "6px 10px", display: "inline-flex", marginLeft: 8 }}
              onClick={loadStatus}
            >
              Retry
            </button>
          </div>
        )}

        {loadingStatus && <div className="subhead">Loading integrations…</div>}

        <div className="settings-card">
          <div className="settings-card-header">
            <div>
              <div className="settings-card-title">Canon Auto-Refresh</div>
              <p className="settings-card-description">
                How often Parallel should check for new emails and calendar events to update your timeline
              </p>
            </div>
          </div>
          <div className="settings-control">
            <label htmlFor="canonInterval" className="settings-label">
              Refresh interval
            </label>
            <select
              id="canonInterval"
              className="settings-select"
              value={canonInterval}
              onChange={(e) => handleIntervalChange(Number(e.target.value))}
            >
              <option value={1}>Every 1 minute (dev only)</option>
              <option value={5}>Every 5 minutes</option>
              <option value={15}>Every 15 minutes</option>
              <option value={30}>Every 30 minutes</option>
              <option value={60}>Every hour</option>
            </select>
            <button
              className="auth-button"
              style={{ width: "auto", padding: "10px 14px" }}
              onClick={saveCanonRefresh}
              disabled={savingCanon}
            >
              {savingCanon ? "Saving…" : "Save"}
            </button>
          </div>
          {canonError && (
            <div className="settings-toast error" role="status">
              <span className="settings-toast-icon">⚠️</span>
              <span>{canonError}</span>
            </div>
          )}
        </div>

        <div className="settings-grid">
          {providers.map((p) => {
            const info = providerState[p.id] || {};
            const connected = !!info.connected;
            const updated =
              info.updated_at &&
              new Date(info.updated_at).toLocaleString(undefined, {
                month: "short",
                day: "numeric",
                hour: "numeric",
                minute: "2-digit",
              });
            return (
              <div key={p.id} className="settings-card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <div style={{ fontWeight: 700 }}>{p.title}</div>
                    <div className="subhead" style={{ marginTop: 4 }}>
                      {p.description}
                    </div>
                  </div>
                  <span
                    style={{
                      padding: "4px 8px",
                      borderRadius: "999px",
                      border: "1px solid var(--border)",
                      background: connected ? "rgba(0,200,0,0.1)" : "rgba(255,255,255,0.04)",
                      color: connected ? "#0a8" : "var(--text-secondary)",
                      fontSize: 12,
                    }}
                  >
                    {connected ? "Connected" : "Not connected"}
                  </span>
                </div>

                {updated && (
                  <div className="roles" style={{ marginTop: 6 }}>
                    Last updated: {updated}
                  </div>
                )}

                <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                  {connected ? (
                    <button
                      className="auth-button"
                      style={{ width: "auto", padding: "10px 14px" }}
                      disabled={busy[p.id]}
                      onClick={() => handleDisconnect(p.disconnectKey)}
                    >
                      {busy[p.id] ? "Disconnecting…" : "Disconnect"}
                    </button>
                  ) : (
                    <button
                      className="auth-button"
                      style={{ width: "auto", padding: "10px 14px" }}
                      onClick={() => handleConnect(p.connectPath)}
                    >
                      Connect
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
