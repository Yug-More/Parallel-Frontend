import { useEffect, useMemo, useRef, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { useNavigate } from "react-router-dom";
import "./Auth.css";
import { API_BASE_URL } from "../config";
import { getIntegrationsStatus } from "../lib/tasksApi";
import PersonalBrief from "../components/brief/PersonalBrief";
import OrgBrief from "../components/brief/OrgBrief";
import OutboundBrief from "../components/brief/OutboundBrief";
import Timeline from "../components/brief/Timeline";
import DebugContextModal from "../components/brief/DebugContextModal";
import Recommendations from "../components/brief/Recommendations";
import HistoryPanel from "../components/history/HistoryPanel";

const tabs = [
  { id: "personal", label: "Personal" },
  { id: "org", label: "Org" },
  { id: "outbound", label: "Outbound" },
];

export default function DailyBrief({ onHistoryChange = () => {} }) {
  const navigate = useNavigate();
  const [brief, setBrief] = useState(null);
  const [missing, setMissing] = useState([]);
  const [error, setError] = useState("");
  const [loadingBrief, setLoadingBrief] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [activeTab, setActiveTab] = useState("personal");
  const [showDebug, setShowDebug] = useState(false);
  const [debugContext, setDebugContext] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const userIsActive = useRef(false);
  const lastInteraction = useRef(Date.now());
  const [completedItems, setCompletedItems] = useState([]);
  const [completingItem, setCompletingItem] = useState(null);
  const [dismissedItems, setDismissedItems] = useState([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarTab, setSidebarTab] = useState("completed");
  const [canonicalPlan, setCanonicalPlan] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [lastAiSync, setLastAiSync] = useState(null);
  const [processingRec, setProcessingRec] = useState(null);

  const isSameItem = (a, b) => {
    if (!a || !b) return false;
    if (a.source_id && b.source_id && a.source_id === b.source_id) return true;
    return a.title === b.title && a.source_type === b.source_type;
  };

  // auth gate
  useEffect(() => {
    const loadMe = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/me`, {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Not authenticated");
      } catch (err) {
        console.error("Failed to load user", err);
        navigate("/login");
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
      const missingList = [];
      if (!(data.gmail?.connected || data.google_gmail?.connected)) {
        missingList.push("Gmail");
      }
      if (!(data.calendar?.connected || data.google_calendar?.connected)) {
        missingList.push("Calendar");
      }
      setMissing(missingList);
      if (missingList.length === 0) {
        await loadBrief();
      } else {
        setBrief(null);
      }
    } catch (err) {
      console.error("Integration status failed", err);
      setError("Could not load integration status.");
    } finally {
      setLoadingStatus(false);
    }
  };

  const loadBrief = async (force = false) => {
    setLoadingBrief(true);
    setError("");
    setMissing([]);
    try {
      const response = await fetch(
        `https://api.parallelos.ai/api/brief/daily?force=${force}`,
        { credentials: "include" }
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();

      if (data?.error === "missing_integrations") {
        setMissing(data.missing || ["Gmail", "Calendar"]);
        setBrief(null);
        setSyncing(false);
        setLoadingBrief(false);
        return;
      }

      setCanonicalPlan(data.canonical || null);
      setRecommendations(data.recommendations || []);
      setLastAiSync(data.last_ai_sync || null);

      setBrief((prev) => {
        if (data.syncing && prev) {
          return {
            ...prev,
            ...(data.brief || data),
            _timestamp: Date.now(),
          };
        }
        return data.brief || data;
      });
      setSyncing(Boolean(data.syncing));
      setLoadingBrief(false);

      if (data.syncing && !userIsActive.current) {
        setTimeout(() => loadBrief(false), 5000);
      }
    } catch (err) {
      console.error("Failed to fetch brief:", err);
      setError(
        "Could not load your daily brief. Ensure Gmail and Calendar are connected in Settings."
      );
      setLoadingBrief(false);
      setSyncing(false);
    }
  };

  const handleComplete = async (item) => {
    if (!item) return;
    setCompletingItem(item);
    await new Promise((resolve) => setTimeout(resolve, 600));
    try {
      await fetch("https://api.parallelos.ai/api/brief/items/complete", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: item.title,
          source_id: item.source_id,
          source_type: item.source_type,
        }),
      });
      setCompletedItems((prev) => [item, ...prev]);
      setDismissedItems((prev) => [...prev, item]);
      setTimeout(() => loadBrief(false), 300);
      onHistoryChange();
    } catch (err) {
      console.error("Failed to mark complete:", err);
    } finally {
      setCompletingItem(null);
    }
  };

  const handleDelete = (item) => {
    if (!item) return;
    setDismissedItems((prev) => [...prev, item]);
    onHistoryChange();
  };

  const handleUndo = (item) => {
    setCompletedItems((prev) => prev.filter((c) => !isSameItem(c, item)));
    setDismissedItems((prev) => prev.filter((c) => !isSameItem(c, item)));
  };

  const fetchDebugContext = async () => {
    try {
      const response = await fetch("https://api.parallelos.ai/api/brief/debug-context", {
        method: "GET",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      console.log("🔍 DEBUG CONTEXT:", data);

      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `debug-context-${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      alert("Debug context downloaded! Check your Downloads folder.");
    } catch (err) {
      console.error("Failed to fetch debug context:", err);
      alert("Failed to load debug context. Check console for details.");
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const isDismissed = (item) => dismissedItems.some((d) => isSameItem(d, item));

  const filterList = (list) => (Array.isArray(list) ? list.filter((i) => !isDismissed(i)) : []);

  const activeBrief = canonicalPlan || brief;
  const personalData = useMemo(
    () => canonicalPlan?.personal || canonicalPlan || brief?.personal || {},
    [canonicalPlan, brief]
  );

  const filteredTimeline = useMemo(() => {
    const tl = personalData?.timeline || {};
    const keys = ["1d", "7d", "28d"];
    const out = {};
    keys.forEach((k) => {
      const section = tl[k];
      if (!section) return;
      const filtered = {};
      Object.entries(section).forEach(([key, val]) => {
        filtered[key] = Array.isArray(val) ? filterList(val) : val;
      });
      out[k] = filtered;
    });
    return out;
  }, [personalData, dismissedItems]);

  const filteredPersonal = useMemo(() => {
    const p = personalData || {};
    return {
      ...p,
      priorities: filterList(p.priorities),
      unread_emails: filterList(p.unread_emails),
      upcoming_meetings: filterList(p.upcoming_meetings),
      calendar: filterList(p.calendar),
      mentions: filterList(p.mentions),
      actions: filterList(p.actions),
      timeline: filteredTimeline,
    };
  }, [personalData, filteredTimeline, dismissedItems]);

  // Track user interactions to pause polling while user is active/reading
  useEffect(() => {
    const handleInteraction = () => {
      lastInteraction.current = Date.now();
      userIsActive.current = true;
      setTimeout(() => {
        if (Date.now() - lastInteraction.current > 5000) {
          userIsActive.current = false;
        }
      }, 5000);
    };

    window.addEventListener("click", handleInteraction);
    window.addEventListener("keydown", handleInteraction);
    window.addEventListener("mousemove", handleInteraction);
    window.addEventListener("touchstart", handleInteraction);

    return () => {
      window.removeEventListener("click", handleInteraction);
      window.removeEventListener("keydown", handleInteraction);
      window.removeEventListener("mousemove", handleInteraction);
      window.removeEventListener("touchstart", handleInteraction);
    };
  }, []);

  if (loadingBrief && !activeBrief) {
    return <div className="brief-loading">Loading your brief...</div>;
  }

  if (!activeBrief && !loadingBrief) {
    return <div className="brief-loading">Setting up your plan...</div>;
  }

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

  return (
    <div className="auth-container" style={{ padding: 0 }}>
      <div
        className="auth-card glass"
        style={{ width: "100%", maxWidth: 960, textAlign: "left", padding: 24 }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div>
            <h2 className="auth-title">Daily Brief</h2>
            <p className="auth-subtitle">
              {brief?.date ? brief.date : ""}
              {brief?.generated_at
                ? ` • Generated ${formatDate(brief.generated_at)}`
                : ""}
            </p>
            {lastAiSync && (
              <p className="sync-status">
                Last synced: {formatDistanceToNow(new Date(lastAiSync), { addSuffix: true })}
              </p>
            )}
          </div>
          <div className="brief-actions">
            {syncing && (
              <span className="syncing-badge">
                <span className="spinner" /> Syncing...
              </span>
            )}
            <button
              className="auth-button"
              style={{ width: "auto", padding: "10px 14px" }}
              onClick={() => loadBrief(true)}
              disabled={loadingBrief}
            >
              {loadingBrief ? "Refreshing…" : "Refresh"}
            </button>
            <button
              className="auth-button"
              style={{ width: "auto", padding: "10px 14px", marginLeft: 8 }}
              onClick={fetchDebugContext}
              title="Download raw AI context"
            >
              📥 Download Debug
            </button>
          </div>
        </div>

        {error && <div className="auth-status">{error}</div>}
        {loadingStatus && (
          <div className="brief-skeleton">
            <div className="skeleton-bar" />
            <div className="skeleton-grid">
              <div className="skeleton-card" />
              <div className="skeleton-card" />
              <div className="skeleton-card" />
            </div>
          </div>
        )}

        {missing.length > 0 && (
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
              You need to connect Gmail and Calendar to enable the Daily Brief.
            </div>
            <div className="roles" style={{ marginTop: 4 }}>
              Missing: {missing.join(", ")}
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
                style={{
                  width: "auto",
                  padding: "10px 14px",
                  marginLeft: 8,
                }}
                onClick={loadStatus}
              >
                Try again
              </button>
            </div>
          </div>
        )}

        {activeBrief && (
          <>
            <div className="brief-tabs" style={{ marginTop: 12 }}>
              {tabs.map((t) => (
                <button
                  key={t.id}
                  className={`brief-tab ${activeTab === t.id ? "active" : ""}`}
                  onClick={() => setActiveTab(t.id)}
                >
                  <span className="brief-tab-label">{t.label}</span>
                </button>
              ))}
              <span
                className="brief-tab-indicator"
                style={{
                  transform: `translateX(${tabs.findIndex((x) => x.id === activeTab) * 100}%)`,
                  width: `${100 / tabs.length}%`,
                }}
              />
            </div>

            <div style={{ marginTop: 12 }}>
              {activeTab === "personal" && (
                <>
                    <Recommendations
                      recommendations={recommendations}
                      processingIndex={processingRec}
                      onAccept={async (idx) => {
                        setProcessingRec(idx);
                        try {
                          await fetch("https://api.parallelos.ai/api/brief/recommendations/accept", {
                            method: "POST",
                            credentials: "include",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ recommendation_index: idx }),
                          });
                          setRecommendations((prev) => prev.filter((_, i) => i !== idx));
                          loadBrief(false);
                        } catch (err) {
                          console.error("Failed to accept recommendation:", err);
                        } finally {
                          setProcessingRec(null);
                      }
                    }}
                      onDismiss={async (idx) => {
                        setProcessingRec(idx);
                        try {
                          await fetch("https://api.parallelos.ai/api/brief/recommendations/dismiss", {
                            method: "POST",
                            credentials: "include",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ recommendation_index: idx }),
                          });
                          setRecommendations((prev) => prev.filter((_, i) => i !== idx));
                          loadBrief(false);
                        } catch (err) {
                          console.error("Failed to dismiss recommendation:", err);
                        } finally {
                          setProcessingRec(null);
                        }
                      }}
                      showEmptyState
                    />
                    <PersonalBrief
                      data={filteredPersonal}
                      onComplete={handleComplete}
                      onDelete={handleDelete}
                      completingItem={completingItem}
                      showApprovedBadge
                    />
                    {filteredPersonal.timeline && (
                      <Timeline
                        data={filteredPersonal.timeline}
                        onComplete={handleComplete}
                        onDelete={handleDelete}
                        completingItem={completingItem}
                        showApprovedBadge
                      />
                    )}
                  </>
                )}
              {activeTab === "org" && <OrgBrief data={activeBrief.org} />}
              {activeTab === "outbound" && (
                <OutboundBrief data={activeBrief.outbound} />
              )}
            </div>
          </>
        )}
      </div>
      {showDebug && (
        <DebugContextModal
          context={debugContext}
          onClose={() => setShowDebug(false)}
        />
      )}
      <div
        className={`completed-sidebar ${sidebarOpen ? "open" : ""}`}
        onWheel={(e) => {
          const tabs = ["completed", "history"];
          const currentIdx = tabs.indexOf(sidebarTab);
          if (currentIdx === -1) return;
          const dir = e.deltaY > 0 ? 1 : -1;
          const nextIdx = Math.min(tabs.length - 1, Math.max(0, currentIdx + dir));
          if (nextIdx !== currentIdx) {
            setSidebarTab(tabs[nextIdx]);
          }
        }}
      >
        <div className="sidebar-header" style={{ alignItems: "center" }}>
          <div className="history-tabs">
            <button
              className={`history-tab ${sidebarTab === "completed" ? "active" : ""}`}
              onClick={() => setSidebarTab("completed")}
            >
              Completed
              <span className="history-count">{completedItems.length}</span>
            </button>
            <button
              className={`history-tab ${sidebarTab === "history" ? "active" : ""}`}
              onClick={() => setSidebarTab("history")}
            >
              History
            </button>
          </div>
          <button className="sidebar-close-btn" onClick={() => setSidebarOpen(false)}>
            ×
          </button>
        </div>

        {sidebarTab === "completed" ? (
          <div className="completed-list">
            {completedItems.length === 0 ? (
              <p className="empty-state">No completed items yet</p>
            ) : (
              completedItems.map((item, i) => (
                <div key={i} className="completed-item">
                  <div className="item-title completed">{item.title || "Item"}</div>
                  <button className="undo-btn" onClick={() => handleUndo(item)}>
                    ↶ Undo
                  </button>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="history-panel-wrapper">
            <HistoryPanel />
          </div>
        )}
      </div>

      {!sidebarOpen && (
        <div style={{ position: "fixed", right: 20, top: 90, display: "flex", flexDirection: "column", gap: 8, zIndex: 120 }}>
          {completedItems.length > 0 && (
            <button
              className="completed-toggle"
              onClick={() => {
                setSidebarTab("completed");
                setSidebarOpen(true);
              }}
            >
              ✓ {completedItems.length} Completed
            </button>
          )}
          <button
            className="history-toggle"
            onClick={() => {
              setSidebarTab("history");
              setSidebarOpen(true);
            }}
          >
            📜 History
          </button>
        </div>
      )}
    </div>
  );
}
