import React, { useEffect, useState } from "react";
import { API_BASE_URL } from "../../../config";
import UserSelector from "../UserSelector";
import StageFlowDiagram from "./StageFlowDiagram";
import StageDetailsPanel from "./StageDetailsPanel";
import AIProcessingPanel from "./AIProcessingPanel";
import GuardrailsPanel from "./GuardrailsPanel";
import LogViewer from "../shared/LogViewer";
import MetricCard from "../shared/MetricCard";
import "./Timeline.css";

const TimelineDebugDashboard = () => {
  const [selectedUser, setSelectedUser] = useState("");
  const [timelineData, setTimelineData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedStage, setSelectedStage] = useState(null);
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (selectedUser) {
      fetchTimelineData();
    }
  }, [selectedUser]);

  const fetchTimelineData = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/timeline-debug/${selectedUser}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch timeline data");
      const data = await res.json();
      setTimelineData(data);
      setLogs(data.logs || []);
    } catch (err) {
      console.error("Failed to fetch timeline data:", err);
      setError("Unable to load timeline data.");
      setTimelineData(null);
    } finally {
      setLoading(false);
    }
  };

  const triggerRefresh = async () => {
    if (!selectedUser) return;
    setRefreshing(true);
    try {
      await fetch(`${API_BASE_URL}/api/admin/timeline-debug/${selectedUser}/refresh`, {
        method: "POST",
        credentials: "include",
      });
      setTimeout(fetchTimelineData, 1500);
    } catch (err) {
      console.error("Failed to trigger refresh:", err);
      setError("Refresh failed to start.");
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="timeline-debug-dashboard">
      <div className="debug-controls">
        <UserSelector
          value={selectedUser}
          onChange={setSelectedUser}
          placeholder="Select user to debug..."
        />

        {selectedUser && (
          <button onClick={triggerRefresh} disabled={refreshing} className="refresh-btn">
            {refreshing ? "🔄 Refreshing..." : "🔄 Trigger Refresh & Watch Live"}
          </button>
        )}
      </div>

      {loading && <div className="loading-state">Loading timeline debug data...</div>}
      {!selectedUser && !loading && <div className="empty-state">Select a user to view timeline debug info</div>}
      {error && <div className="error-state">{error}</div>}

      {timelineData && !loading && (
        <>
          <div className="metrics-grid">
            <MetricCard
              title="Total Items"
              value={timelineData.current_timeline?.total_items || 0}
              subtitle="In current timeline"
              icon="📊"
            />
            <MetricCard
              title="AI Processing"
              value={`${timelineData.ai_processing?.items_returned || 0}/${timelineData.ai_processing?.items_sent || "?"}`}
              subtitle="Returned / Sent"
              icon="🤖"
            />
            <MetricCard
              title="Recurring Patterns"
              value={timelineData.recurring_consolidation?.patterns_detected?.length || 0}
              subtitle="Detected"
              icon="🔄"
            />
            <MetricCard
              title="Last Refresh"
              value={
                timelineData.last_refresh ? new Date(timelineData.last_refresh).toLocaleTimeString() : "Never"
              }
              subtitle={timelineData.last_refresh ? new Date(timelineData.last_refresh).toLocaleDateString() : ""}
              icon="⏰"
            />
          </div>

          <div className="section">
            <h2>Pipeline Flow</h2>
            <StageFlowDiagram stages={timelineData.stages} onStageClick={setSelectedStage} selectedStage={selectedStage} />
          </div>

          <div className="details-grid">
            <StageDetailsPanel stage={selectedStage} data={selectedStage ? timelineData.stages?.[selectedStage] : null} />
            <AIProcessingPanel data={timelineData.ai_processing} timeline={timelineData.current_timeline} />
            <GuardrailsPanel data={timelineData.guardrails} />
          </div>

          <div className="section">
            <h2>Current Timeline (Saved in DB)</h2>
            <div className="timeline-buckets">
              <div className="bucket">
                <h3>Daily Goals (1d)</h3>
                <p>Urgent: {timelineData.current_timeline?.["1d"]?.urgent?.length || 0}</p>
                <p>Normal: {timelineData.current_timeline?.["1d"]?.normal?.length || 0}</p>
              </div>
              <div className="bucket">
                <h3>Weekly Focus (7d)</h3>
                <p>Urgent: {timelineData.current_timeline?.["7d"]?.urgent?.length || 0}</p>
                <p>Normal: {timelineData.current_timeline?.["7d"]?.normal?.length || 0}</p>
              </div>
              <div className="bucket">
                <h3>Monthly Objectives (28d)</h3>
                <p>Urgent: {timelineData.current_timeline?.["28d"]?.urgent?.length || 0}</p>
                <p>Normal: {timelineData.current_timeline?.["28d"]?.normal?.length || 0}</p>
              </div>
            </div>
          </div>

          {logs?.length > 0 && (
            <div className="section">
              <h2>Logs</h2>
              <LogViewer logs={logs} />
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default TimelineDebugDashboard;
