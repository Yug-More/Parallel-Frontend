import { useEffect, useMemo, useState } from "react";
import "./Auth.css";
import { API_BASE_URL } from "../config";
import {
  getIntegrationsStatus,
  disconnectIntegration,
} from "../lib/tasksApi";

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

  // Load current user to gate access
  useEffect(() => {
    const loadMe = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/me`, {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Not authenticated");
        const data = await res.json();
        setMe(data);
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

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 12 }}>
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
              <div
                key={p.id}
                style={{
                  border: "1px solid var(--border)",
                  borderRadius: "12px",
                  padding: "12px",
                  background: "var(--code-bg)",
                }}
              >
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
