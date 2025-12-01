import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Auth.css";
import { API_BASE_URL } from "../config";
import { getIntegrationsStatus, fetchDailyBrief } from "../lib/tasksApi";

export default function DailyBrief() {
  const navigate = useNavigate();
  const [me, setMe] = useState(null);
  const [loadingMe, setLoadingMe] = useState(true);
  const [status, setStatus] = useState(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [brief, setBrief] = useState(null);
  const [loadingBrief, setLoadingBrief] = useState(false);
  const [error, setError] = useState("");
  const [missing, setMissing] = useState([]);
  const [toast, setToast] = useState("");

  // gate on auth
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
        navigate("/login");
      } finally {
        setLoadingMe(false);
      }
    };
    loadMe();
  }, [navigate]);

  const loadStatus = async () => {
    setLoadingStatus(true);
    setError("");
    setMissing([]);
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

  const loadBrief = async (forceRefresh = false) => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchDailyBrief(forceRefresh);
      
      // ✅ Check for integration errors
      if (data.error === "no_integrations" || data.error === "partial_integrations") {
        setError(data.message);
        setBrief(null);
        return;
      }
      
      setBrief(data);
    } catch (err) {
      console.error("Brief fetch failed", err);
      setError("Could not load your daily brief. Make sure Gmail and Calendar are connected in Settings.");
    } finally {
      setLoading(false);
    }
  };

  // initial load
  useEffect(() => {
    if (me) {
      loadStatus();
    }
  }, [me]);

  // when status says both are connected, fetch brief
  useEffect(() => {
    if (!status) return;
    const gmailConnected = status.gmail?.connected || status.google_gmail?.connected;
    const calConnected =
      status.calendar?.connected || status.google_calendar?.connected;
    if (gmailConnected && calConnected) {
      loadBrief();
    }
  }, [status]);

  const missingIntegrations = useMemo(() => {
    if (missing.length) return missing;
    if (!status) return [];
    const missingList = [];
    if (!(status.gmail?.connected || status.google_gmail?.connected)) {
      missingList.push("Gmail");
    }
    if (!(status.calendar?.connected || status.google_calendar?.connected)) {
      missingList.push("Calendar");
    }
    return missingList;
  }, [status, missing]);

  const formatDate = (str) => {
    if (!str) return "";
    return new Date(str).toLocaleString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  };

  const renderSection = (title, items = []) => {
    const list = Array.isArray(items) ? items : [];
    return (
      <div
        style={{
          border: "1px solid var(--border)",
          borderRadius: "12px",
          padding: "12px",
          background: "var(--code-bg)",
          display: "flex",
          flexDirection: "column",
          gap: 8,
        }}
      >
        <div style={{ fontWeight: 700 }}>{title}</div>
        {list.length === 0 && (
          <div className="roles">No items right now.</div>
        )}
        {list.map((item, idx) => (
          <div
            key={idx}
            style={{
              border: "1px solid var(--border)",
              borderRadius: "8px",
              padding: "8px",
              background: "var(--panel-glass)",
            }}
          >
            <div style={{ fontWeight: 600 }}>{item.title || item.subject || "Item"}</div>
            {item.snippet && (
              <div className="roles" style={{ marginTop: 4 }}>
                {item.snippet}
              </div>
            )}
            {item.type && (
              <div className="roles" style={{ marginTop: 4 }}>
                {item.type}
              </div>
            )}
            {item.url && (
              <a
                href={item.url}
                target="_blank"
                rel="noreferrer"
                className="auth-link"
                style={{ display: "inline-block", marginTop: 6 }}
              >
                Open
              </a>
            )}
          </div>
        ))}
      </div>
    );
  };

  if (loadingMe) {
    return (
      <div className="auth-container">
        <div className="auth-card glass">Loading brief…</div>
      </div>
    );
  }

  return (
    <div className="auth-container">
      <div className="auth-card glass" style={{ width: "100%", maxWidth: 960, textAlign: "left" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <h2 className="auth-title">Today’s Brief</h2>
            <p className="auth-subtitle">
              {brief?.date ? brief.date : ""}
              {brief?.generated_at ? ` • Generated ${formatDate(brief.generated_at)}` : ""}
            </p>
          </div>
          <button
            className="auth-button"
            style={{ width: "auto", padding: "10px 14px" }}
            onClick={() => loadBrief({ force: true })}
            disabled={loadingBrief}
          >
            {loadingBrief ? "Refreshing…" : "Refresh"}
          </button>
        </div>

        {toast && <div className="auth-status">{toast}</div>}
        {error && <div className="auth-status">{error}</div>}

        {loadingStatus && <div className="subhead">Loading integrations…</div>}

        {missingIntegrations.length > 0 && (
          <div
            style={{
              border: "1px solid var(--border)",
              borderRadius: "12px",
              padding: "12px",
              background: "var(--code-bg)",
              marginTop: 12,
            }}
          >
            <div style={{ fontWeight: 700 }}>Connect your accounts</div>
            <div className="roles" style={{ marginTop: 6 }}>
              To see your Daily Brief, connect: {missingIntegrations.join(", ")}.
            </div>
            <div style={{ marginTop: 8 }}>
              <button
                className="auth-button"
                style={{ width: "auto", padding: "10px 14px" }}
                onClick={() => navigate("/settings")}
              >
                Go to Settings
              </button>
              <button
                className="auth-button"
                style={{ width: "auto", padding: "10px 14px", marginLeft: 8 }}
                onClick={() => {
                  loadStatus();
                  loadBrief();
                }}
              >
                Try again
              </button>
            </div>
          </div>
        )}

        {brief && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginTop: 12 }}>
            {renderSection("Urgent", brief.summary?.urgent)}
            {renderSection("Follow-ups", brief.summary?.follow_ups)}
            {renderSection("FYI", brief.summary?.fyi)}
          </div>
        )}
      </div>
    </div>
  );
}
