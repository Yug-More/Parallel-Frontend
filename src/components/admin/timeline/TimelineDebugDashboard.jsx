import React, { useEffect, useRef, useState } from "react";
import { getTimelineDebug, triggerTimelineRefresh, formatAdminError, getTimelineStageDetails } from "../../../api/adminApi";
import { API_BASE_URL } from "../../../config";
import UserSelector from "../UserSelector";
import StageFlowDiagram from "./StageFlowDiagram";
import StageDetailsPanel from "./StageDetailsPanel";
import AIProcessingPanel from "./AIProcessingPanel";
import GuardrailsPanel from "./GuardrailsPanel";
import EmailStage0Panel from "./EmailStage0Panel";
import BucketConsistencyBanner from "./BucketConsistencyBanner";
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
  const [error, setError] = useState(null);
  const [polling, setPolling] = useState(false);
  const [pollAttempts, setPollAttempts] = useState(0);
  const [stageDetail, setStageDetail] = useState(null);
  const [stageDetailPage, setStageDetailPage] = useState(1);
  const [stageDetailLoading, setStageDetailLoading] = useState(false);
  const [stageDetailError, setStageDetailError] = useState(null);
  const [stageDetailCached, setStageDetailCached] = useState(false);
  const stageCacheRef = useRef(new Map());

  useEffect(() => {
    if (selectedUser) {
      fetchTimelineData();
    }
    setSelectedStage(null);
    setStageDetail(null);
    setStageDetailPage(1);
    setStageDetailError(null);
  }, [selectedUser]);

  const fetchTimelineData = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getTimelineDebug(selectedUser);
      setTimelineData(data);
      setLogs(data.logs || []);
    } catch (err) {
      console.error("Failed to fetch timeline data:", err);
      setError(err);
      setTimelineData(null);
    } finally {
      setLoading(false);
    }
  };

  const triggerRefresh = async () => {
    if (!selectedUser) return;
    setRefreshing(true);
    setError(null);
    setPolling(true);
    setPollAttempts(0);
    try {
      await triggerTimelineRefresh(selectedUser);
      pollForUpdates();
    } catch (err) {
      console.error("Failed to trigger refresh:", err);
      setError(err);
    } finally {
      setRefreshing(false);
    }
  };

  const pollForUpdates = async () => {
    let attempts = 0;
    const startRefresh = timelineData?.last_refresh;
    while (attempts < 15) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      attempts += 1;
      setPollAttempts(attempts);
      try {
        const data = await getTimelineDebug(selectedUser);
        setTimelineData(data);
        setLogs(data.logs || []);
        const hasStages = data?.stages && Object.keys(data.stages).length > 0;
        if (hasStages || data?.last_refresh !== startRefresh) {
          break;
        }
      } catch (err) {
        console.error("Polling failed:", err);
      }
    }
    setPolling(false);
  };

  const loadStageDetails = async (stageKey, page = 1, force = false) => {
    if (!selectedUser || !stageKey) return;
    const key = `${selectedUser}::${stageKey}::${page}::50::${timelineData?.last_refresh || "none"}`;
    setStageDetailPage(page);
    setStageDetailError(null);
    // Use cache if available
    if (!force && stageCacheRef.current.has(key)) {
      setStageDetail(stageCacheRef.current.get(key));
      setStageDetailCached(true);
      return;
    }

    setStageDetailLoading(true);
    setStageDetailCached(false);
    try {
      const data = await getTimelineStageDetails(selectedUser, stageKey, 50, page);
      stageCacheRef.current.set(key, data);
      setStageDetail(data);
    } catch (err) {
      setStageDetailError(err);
      setStageDetail(null);
    } finally {
      setStageDetailLoading(false);
    }
  };

  useEffect(() => {
    if (selectedStage) {
      loadStageDetails(selectedStage, 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStage]);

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
        {polling && (
          <div className="error-meta">Waiting for refresh... ({pollAttempts}s)</div>
        )}
      </div>

      {loading && <div className="loading-state">Loading timeline debug data...</div>}
      {!selectedUser && !loading && <div className="empty-state">Select a user to view timeline debug info</div>}
      {error && (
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
          <div style={{ fontWeight: 600, marginBottom: "8px" }}>Failed to load timeline data</div>
          <pre
            style={{
              whiteSpace: "pre-wrap",
              fontSize: "12px",
              fontFamily: "monospace",
              margin: 0,
            }}
          >
            {error?.status === 404
              ? `Backend route missing: ${API_BASE_URL}/api/admin/timeline-debug/${selectedUser} (${error.message || ""})`
              : formatAdminError(error)}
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
            onClick={fetchTimelineData}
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

      {timelineData && !loading && (
        <>
          {/* Bucket Consistency Banner */}
          <BucketConsistencyBanner timelineData={timelineData} />

          {/* Raw Payload Viewer */}
          <details
            style={{
              marginBottom: "16px",
              padding: "12px",
              background: "#f9fafb",
              border: "1px solid #e5e7eb",
              borderRadius: "6px",
            }}
          >
            <summary
              style={{
                cursor: "pointer",
                fontWeight: 600,
                fontSize: "14px",
                color: "#374151",
                userSelect: "none",
              }}
            >
              🔍 Raw Payload Inspector (for debugging)
            </summary>
            <div style={{ marginTop: "12px" }}>
              <div style={{ fontSize: "12px", color: "#6b7280", marginBottom: "8px" }}>
                Full backend response (first 5000 chars):
              </div>
              <pre
                style={{
                  padding: "12px",
                  background: "#1f2937",
                  color: "#d1d5db",
                  borderRadius: "4px",
                  overflow: "auto",
                  maxHeight: "400px",
                  fontSize: "11px",
                  fontFamily: "monospace",
                }}
              >
                {JSON.stringify(timelineData, null, 2).slice(0, 5000)}
                {JSON.stringify(timelineData, null, 2).length > 5000 && "\n\n... (truncated)"}
              </pre>
            </div>
          </details>

          {/* Email Stage 0 Panel */}
          <EmailStage0Panel data={timelineData.email_stage_0} />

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
          <div className="error-meta">
            Last refresh: {timelineData.last_refresh || "n/a"} | Request ID: {timelineData.request_id || "n/a"}
          </div>

          <div className="section">
            <h2>Pipeline Flow</h2>
            {!timelineData.stages || Object.keys(timelineData.stages || {}).length === 0 ? (
              <div className="error-state" style={{ textAlign: "left" }}>
                Backend did not return stages[]. Waiting for refresh / backend update.
              </div>
            ) : null}
            <StageFlowDiagram
              stages={timelineData.stages}
              onStageClick={(key) => {
                setSelectedStage(key);
                setStageDetailPage(1);
                loadStageDetails(key, 1);
              }}
              selectedStage={selectedStage}
            />
            {polling && <div className="loading-state">Waiting for refresh... ({pollAttempts}s)</div>}
            {!polling && pollAttempts >= 15 && (
              <div className="error-state" style={{ textAlign: "left" }}>
                Timed out waiting for refresh.
                <button className="refresh-btn" onClick={triggerRefresh} style={{ marginLeft: 8 }}>
                  Refresh again
                </button>
              </div>
            )}
          </div>

          <div className="details-grid">
            <StageDetailsPanel
              stage={selectedStage}
              summaryData={selectedStage ? timelineData.stages?.[selectedStage] : null}
              detailData={stageDetail}
              loading={stageDetailLoading}
              error={stageDetailError}
              page={stageDetailPage}
              isCached={stageDetailCached}
              onRefresh={() => loadStageDetails(selectedStage, stageDetailPage, true)}
              onPageChange={(nextPage) => {
                if (nextPage < 1) return;
                loadStageDetails(selectedStage, nextPage);
              }}
            />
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
