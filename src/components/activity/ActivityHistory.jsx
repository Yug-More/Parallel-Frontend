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

  const getSummaryText = (activity) => {
    const summary = typeof activity.summary === "string" ? activity.summary : "";
    const description =
      typeof activity.description === "string" ? activity.description : "";
    const message = typeof activity.message === "string" ? activity.message : "";
    const detail = typeof activity.detail === "string" ? activity.detail : "";
    const verb = typeof activity.verb === "string" ? activity.verb : "";
    const subject = typeof activity.subject === "string" ? activity.subject : "";
    const combined = [verb, subject].filter(Boolean).join(" ");
    const baseText = summary || description || message || detail || combined;
    const trimmed = baseText.trim();
    const actor = getActorName(activity);

    if (trimmed) {
      if (actor) {
        const lower = trimmed.toLowerCase();
        const actorLower = actor.toLowerCase();
        if (!lower.startsWith(actorLower)) {
          return `${actor}: ${trimmed}`;
        }
      }
      return trimmed;
    }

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
          activities.map((activity) => (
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
                <div className="activity-summary">{getSummaryText(activity)}</div>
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
          ))
        )}
      </div>
    </div>
  );
}
