import { useState, useEffect } from 'react';
import { API_BASE_URL } from '../../../config';
import UserSelector from '../UserSelector';
import StageFlowDiagram from './StageFlowDiagram';
import StageDetailsPanel from './StageDetailsPanel';
import AIProcessingPanel from './AIProcessingPanel';
import GuardrailsPanel from './GuardrailsPanel';
import MetricCard from '../shared/MetricCard';
import './Timeline.css';

const TimelineDebugDashboard = () => {
  const [selectedUser, setSelectedUser] = useState('');
  const [timelineData, setTimelineData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedStage, setSelectedStage] = useState(null);

  // Fetch timeline data when user selected
  useEffect(() => {
    if (selectedUser) {
      fetchTimelineData();
    }
  }, [selectedUser]);

  const fetchTimelineData = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/timeline-debug/${selectedUser}`, {
        credentials: 'include'
      });
      const data = await response.json();
      setTimelineData(data);
    } catch (error) {
      console.error('Failed to fetch timeline data:', error);
    } finally {
      setLoading(false);
    }
  };

  const triggerRefresh = async () => {
    setRefreshing(true);
    try {
      await fetch(`${API_BASE_URL}/api/admin/timeline-debug/${selectedUser}/refresh`, {
        method: 'POST',
        credentials: 'include'
      });
      // Wait a moment then refetch
      setTimeout(fetchTimelineData, 2000);
    } catch (error) {
      console.error('Failed to trigger refresh:', error);
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="timeline-debug-dashboard">
      {/* Top Controls */}
      <div className="debug-controls">
        <UserSelector
          value={selectedUser}
          onChange={setSelectedUser}
          placeholder="Select user to debug..."
        />

        {selectedUser && (
          <button
            onClick={triggerRefresh}
            disabled={refreshing}
            className="refresh-btn"
          >
            {refreshing ? '🔄 Refreshing...' : '🔄 Trigger Refresh & Watch Live'}
          </button>
        )}
      </div>

      {/* Loading State */}
      {loading && (
        <div className="loading-state">
          <p>Loading timeline debug data...</p>
        </div>
      )}

      {/* Empty State */}
      {!selectedUser && !loading && (
        <div className="empty-state">
          <p>Select a user to view their timeline debug information</p>
        </div>
      )}

      {/* Main Content */}
      {timelineData && !loading && (
        <>
          {/* Metrics Overview */}
          <div className="metrics-grid">
            <MetricCard
              title="Total Items"
              value={timelineData.current_timeline?.total_items || 0}
              subtitle="In current timeline"
              icon="📊"
            />
            <MetricCard
              title="AI Processing"
              value={`${timelineData.ai_processing?.items_returned || 0}/${timelineData.ai_processing?.items_sent || '?'}`}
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
              value={timelineData.last_refresh ? new Date(timelineData.last_refresh).toLocaleTimeString() : 'Never'}
              subtitle={timelineData.last_refresh ? new Date(timelineData.last_refresh).toLocaleDateString() : ''}
              icon="⏰"
            />
          </div>

          {/* Stage Flow Diagram */}
          <div className="section">
            <h2>Pipeline Flow</h2>
            <StageFlowDiagram
              stages={timelineData.stages}
              onStageClick={setSelectedStage}
              selectedStage={selectedStage}
            />
          </div>

          {/* Details Panels */}
          <div className="details-grid">
            {selectedStage && (
              <StageDetailsPanel
                stage={selectedStage}
                data={timelineData.stages?.[selectedStage]}
              />
            )}

            <AIProcessingPanel
              data={timelineData.ai_processing}
              timeline={timelineData.current_timeline}
            />

            <GuardrailsPanel
              data={timelineData.guardrails}
            />
          </div>

          {/* Current Timeline State */}
          <div className="section">
            <h2>Current Timeline (Saved in DB)</h2>
            <div className="timeline-buckets">
              <div className="bucket">
                <h3>Daily Goals (1d)</h3>
                <p>Urgent: {timelineData.current_timeline?.['1d']?.urgent?.length || 0}</p>
                <p>Normal: {timelineData.current_timeline?.['1d']?.normal?.length || 0}</p>
              </div>
              <div className="bucket">
                <h3>Weekly Focus (7d)</h3>
                <p>Urgent: {timelineData.current_timeline?.['7d']?.urgent?.length || 0}</p>
                <p>Normal: {timelineData.current_timeline?.['7d']?.normal?.length || 0}</p>
              </div>
              <div className="bucket">
                <h3>Monthly Objectives (28d)</h3>
                <p>Urgent: {timelineData.current_timeline?.['28d']?.urgent?.length || 0}</p>
                <p>Normal: {timelineData.current_timeline?.['28d']?.normal?.length || 0}</p>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default TimelineDebugDashboard;
