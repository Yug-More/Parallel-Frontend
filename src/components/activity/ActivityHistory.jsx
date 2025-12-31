import { useEffect, useState } from "react";
import { getActivityHistory } from "../../api/activityApi";
import "./ActivityHistory.css";

export default function ActivityHistory({ userId = null, days = 7, isAdmin = false }) {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [timeRange, setTimeRange] = useState(days);
  const [retryCount, setRetryCount] = useState(0);

  const loadActivities = async (isRetry = false) => {
    try {
      setLoading(true);
      if (!isRetry) {
        setError(null);
      }

      const data = await getActivityHistory(userId, timeRange, 50);

      // === DEBUG LOGGING ===
      if (data.activities && data.activities.length > 0) {
        const firstActivity = data.activities[0];

        console.group("[Activity Debug] First Activity Analysis");
        console.log("Raw summary:", firstActivity.summary);
        console.log("Summary type:", typeof firstActivity.summary);
        console.log("Summary length:", firstActivity.summary?.length);

        if (firstActivity.summary) {
          // Show character codes
          const charCodes = firstActivity.summary.split("").map((c, i) => ({
            char: c,
            code: c.charCodeAt(0),
            index: i,
          }));

          console.log("First 20 characters with codes:", charCodes.slice(0, 20));

          // Check for suspicious patterns
          const hasNewlines = /[\n\r]/.test(firstActivity.summary);
          const hasControlChars = /[\x00-\x1F]/.test(firstActivity.summary);
          const hasUnicodeSeparators = /[\u2028\u2029]/.test(firstActivity.summary);

          console.log("Pattern detection:");
          console.log("  - Has newlines (\\n or \\r):", hasNewlines);
          console.log("  - Has control characters:", hasControlChars);
          console.log("  - Has Unicode separators:", hasUnicodeSeparators);

          // Test normalization
          const normalized = normalizeSummary(firstActivity.summary);
          console.log("After normalization:", normalized);
          console.log("Normalized length:", normalized.length);
        }

        console.groupEnd();
      }
      // === END DEBUG ===

      setActivities(data.activities || []);
      setError(null);
      setRetryCount(0); // Reset retry count on success

    } catch (err) {
      console.error("[Activity History] Failed to load:", err);
      setError("Failed to load activity history");

      // Auto-retry up to 2 times
      if (retryCount < 2 && !isRetry) {
        setTimeout(() => {
          setRetryCount(prev => prev + 1);
          loadActivities(true);
        }, 2000); // Retry after 2 seconds
      }

    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadActivities();

    // Refresh every minute
    const interval = setInterval(() => loadActivities(), 60000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, timeRange]);

  // Manual retry handler
  const handleRetry = () => {
    setRetryCount(0);
    loadActivities();
  };

  const formatTimestamp = (isoString) => {
    if (!isoString) return "";
    const date = new Date(isoString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;

    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;

    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d ago`;
  };

  const getActorName = (activity) => {
    const actor =
      activity.user_name ||
      activity.actor_name ||
      activity.name ||
      activity.user;
    return typeof actor === "string" ? actor.trim() : "";
  };

  const normalizeSummary = (value) => {
    if (!value) return "";

    // Convert to string
    let text = typeof value === "string" ? value : String(value);

    // NUCLEAR OPTION: Strip ALL control characters
    let cleaned = "";
    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i);

      // Keep: printable ASCII (32-126), extended chars (160+), and convert whitespace
      if (code >= 32 && code <= 126) {
        cleaned += text[i];
      } else if (code >= 160) {
        cleaned += text[i];
      } else if (code === 9 || code === 10 || code === 13 || code === 32) {
        // Convert tabs, newlines, carriage returns to single space
        cleaned += " ";
      }
      // Everything else (control chars) is DROPPED
    }

    // Collapse multiple spaces into one
    cleaned = cleaned.replace(/\s+/g, " ").trim();

    return cleaned;
  };

  const getSummaryText = (activity) => {
    // Backend now returns AI summaries, so we don't need complex fallback logic
    const summary = activity.summary || activity.message || activity.description || "";
    const trimmed = normalizeSummary(summary);

    if (trimmed) {
      return trimmed;
    }

    const actor = getActorName(activity);
    if (actor) return `${actor}: [No recent activity]`;
    return "[No recent activity]";
  };

  if (loading && activities.length === 0) {
    return <div className="activity-history-loading">Loading activity...</div>;
  }

  if (error && activities.length === 0) {
    return (
      <div className="activity-history-error">
        <p>{error}</p>
        {retryCount < 2 && <p className="retry-info">Retrying... ({retryCount + 1}/2)</p>}
        <button onClick={handleRetry} className="retry-btn">
          🔄 Retry
        </button>
      </div>
    );
  }

  return (
    <div className="activity-history">
      <div className="activity-history-header">
        <h3>Activity History</h3>
        <select
          value={timeRange}
          onChange={(e) => setTimeRange(Number(e.target.value))}
          className="time-range-select"
        >
          <option value={1}>Today</option>
          <option value={7}>This Week</option>
          <option value={30}>This Month</option>
        </select>
      </div>

      <div className="activity-timeline">
        {activities.length === 0 ? (
          <div className="no-activities">No activity yet</div>
        ) : (
          activities.map((activity, index) => {
            const summaryText = getSummaryText(activity);

            // DEBUG: Log first item's render
            if (index === 0) {
              console.log("[Activity Render] Rendering first item:", {
                summaryText,
                length: summaryText.length,
                type: typeof summaryText,
              });
            }

            return (
              <div
                key={activity.id}
                className={`activity-item ${
                  activity.is_status_change ? "status-change" : ""
                }`}
              >
                <div className="activity-time">
                  {formatTimestamp(activity.timestamp)}
                </div>
                <div className="activity-content">
                  <div className="activity-summary">{summaryText}</div>
                  {activity.is_status_change && (
                    <span className="status-badge">Status Change</span>
                  )}
                </div>
                {isAdmin &&
                  activity.similarity_to_status != null && (
                    <div className="activity-debug">
                      Similarity to status:{" "}
                      {(activity.similarity_to_status * 100).toFixed(0)}%
                      {activity.similarity_to_previous != null && (
                        <>
                          , to previous:{" "}
                          {(activity.similarity_to_previous * 100).toFixed(0)}%
                        </>
                      )}
                    </div>
                  )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
