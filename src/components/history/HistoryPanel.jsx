import { useEffect, useState } from "react";
import "./HistoryPanel.css";

export default function HistoryPanel() {
  const [executions, setExecutions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchHistory = async () => {
    try {
      const response = await fetch("https://api.parallelos.ai/api/automation/history", {
        credentials: "include",
      });
      const data = await response.json();
      setExecutions(data?.executions || []);
      setLoading(false);
    } catch (err) {
      console.error("Failed to fetch history:", err);
      setLoading(false);
    }
  };

  return (
    <div className="history-panel">
      <div className="panel-header">
        <h3>Activity History</h3>
        <p className="panel-subtitle">Completed tasks & automations</p>
      </div>

      {loading ? (
        <div className="panel-loading">Loading history...</div>
      ) : (
        <div className="history-list">
          {executions.length === 0 ? (
            <div className="empty-state">
              <p>No activity yet</p>
              <p className="empty-subtitle">Completed tasks will appear here</p>
            </div>
          ) : (
            executions.map((exec) => (
              <div key={exec.id} className="history-item">
                <div className="item-icon">
                  {exec.status === "success" ? "✓" : "✗"}
                </div>
                <div className="item-content">
                  <div className="item-title">{exec.workflow_name}</div>
                  <div className="item-meta">
                    {exec.triggered_at ? new Date(exec.triggered_at).toLocaleString() : "—"}
                  </div>
                  {exec.time_saved_seconds && (
                    <div className="time-saved">
                      ⏱️ Saved {Math.round(exec.time_saved_seconds / 60)} min
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
