import { useEffect, useMemo, useState } from "react";
import { fetchBriefHistory } from "../../lib/tasksApi";
import "./Brief.css";

const TABS = [
  { key: "completed", label: "Completed" },
  { key: "deleted", label: "Deleted" },
];

export default function HistorySidebar({
  isOpen = false,
  onClose = () => {},
  defaultTab = "completed",
  items: itemsProp = null,
  loading: loadingProp = null,
  error: errorProp = null,
  inline = false,
  showClose = false,
}) {
  const [activeTab, setActiveTab] = useState(defaultTab);
  const [items, setItems] = useState(itemsProp || []);
  const [loading, setLoading] = useState(Boolean(loadingProp));
  const [error, setError] = useState(errorProp);

  // keep local state in sync when parent drives data
  useEffect(() => {
    if (itemsProp) setItems(itemsProp);
  }, [itemsProp]);

  useEffect(() => {
    if (loadingProp !== null) setLoading(Boolean(loadingProp));
  }, [loadingProp]);

  useEffect(() => {
    if (errorProp !== null) setError(errorProp);
  }, [errorProp]);

  // Load history whenever the sidebar opens
  useEffect(() => {
    // If parent is driving data, skip internal fetch
    if (!isOpen || itemsProp) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchBriefHistory({ action: "all", limit: 100 });
        if (cancelled) return;
        setItems(data?.items || data || []);
      } catch (err) {
        if (!cancelled) {
          console.error("[HistorySidebar] Failed to load history:", err);
          setError(err?.message || "Failed to load history");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  const filteredItems = useMemo(() => {
    if (!Array.isArray(items)) return [];
    if (activeTab === "all") return items;
    return items.filter((item) => item?.action === activeTab);
  }, [items, activeTab]);

  const counts = useMemo(() => {
    const base = { completed: 0, deleted: 0 };
    if (!Array.isArray(items)) return base;
    return items.reduce(
      (acc, item) => {
        if (item?.action === "completed") acc.completed += 1;
        if (item?.action === "deleted") acc.deleted += 1;
        return acc;
      },
      { ...base }
    );
  }, [items]);

  const showLoading = loadingProp !== null ? loadingProp : loading;
  const showError = errorProp !== null ? errorProp : error;

  return (
    <div
      className={`completed-sidebar history-sidebar ${inline ? "inline" : ""} ${
        isOpen || inline ? "open" : ""
      }`}
    >
      <div className="sidebar-header">
        <div className="history-header">
          <h3>History</h3>
          <div className="history-tabs">
            {TABS.map((tab) => (
              <button
                key={tab.key}
                className={`history-tab ${activeTab === tab.key ? "active" : ""}`}
                onClick={() => setActiveTab(tab.key)}
              >
                {tab.label}
                <span className="history-count">
                  {tab.key === "completed" ? counts.completed : counts.deleted}
                </span>
              </button>
            ))}
          </div>
        </div>

        {(showClose || !inline) && (
          <button className="sidebar-close-btn" onClick={onClose} title="Close history">
            ×
          </button>
        )}
      </div>

      {isOpen && (
        <div className="history-content">
          {showLoading && <div className="history-loading">Loading history…</div>}
          {showError && <div className="history-error">{showError}</div>}

          {!showLoading && !showError && filteredItems.length === 0 && (
            <div className="empty-state">
              {activeTab === "completed" ? "No completed items yet." : "No deleted items yet."}
            </div>
          )}

          {!showLoading && !showError && filteredItems.length > 0 && (
            <div className="history-list">
              {filteredItems.map((item) => (
                <div key={item.id || item.title} className="history-item">
                  <div className="history-item-main">
                    <div className="item-title">{item.title || "Untitled"}</div>
                    { (item.description || item.detail) && (
                      <div className="item-detail">{item.description || item.detail}</div>
                    )}
                    {item.timeframe && (
                      <div className="history-meta">Timeframe: {item.timeframe}</div>
                    )}
                  </div>

                  <span
                    className={`history-tag ${
                      item.action === "completed"
                        ? "history-tag--completed"
                        : "history-tag--deleted"
                    }`}
                  >
                    {item.action === "completed" ? "✓ Completed" : "✕ Deleted"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
