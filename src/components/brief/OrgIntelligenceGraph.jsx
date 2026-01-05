import { useMemo, useRef, useState, useEffect, useCallback } from "react";
import { ReactFlow, Background, Controls, MiniMap, MarkerType } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import "./OrgIntelligenceGraph.css";
import { API_BASE_URL } from "../../config";
import { getOrgGraphData } from "../../lib/tasksApi";

const STATUS_ORDER = ["all", "healthy", "strained", "critical"];

function RoomNode({ data }) {
  const statusClass = data.status.toLowerCase();
  const chips = [];
  if (data.showFires && data.fires > 0) chips.push(`🔥 ${data.fires} fires`);
  if (data.showOverdue && data.overdue > 0) chips.push(`⏰ ${data.overdue} overdue`);
  if (data.showSentiment) chips.push(`${data.sentiment} sentiment`);
  if (data.showLastActive) chips.push(`Last active ${data.lastActive}`);

  return (
    <div className={`org-node ${statusClass}`}>
      <div className="org-node-header">
        <span className="org-node-title">{data.name}</span>
        <span className={`org-node-status ${statusClass}`}>{data.status}</span>
      </div>
      <div className="org-node-chips">
        {chips.map((chip, i) => (
          <span key={i} className="org-chip">
            {chip}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function OrgIntelligenceGraph() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [timeWindow, setTimeWindow] = useState("7d");
  const [showFires, setShowFires] = useState(true);
  const [showOverdue, setShowOverdue] = useState(true);
  const [showSentiment, setShowSentiment] = useState(true);
  const [showLastActive, setShowLastActive] = useState(true);
  const [selectedRoomId, setSelectedRoomId] = useState(null);
  const [hoveredRoom, setHoveredRoom] = useState(null);
  const [hoverPos, setHoverPos] = useState({ x: 0, y: 0 });
  const [rfInstance, setRfInstance] = useState(null);
  const canvasRef = useRef(null);
  const [workspaceId, setWorkspaceId] = useState(null);

  // API data state
  const [graphData, setGraphData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Component lifecycle logging
  useEffect(() => {
    console.log('[OrgGraph] 🚀 Component mounted');
    return () => console.log('[OrgGraph] 💀 Component unmounted');
  }, []);

  // State change logging
  useEffect(() => {
    console.log('[OrgGraph] 📊 State update:', {
      loading,
      error,
      hasGraphData: !!graphData,
      workspaceId,
      roomCount: graphData?.rooms?.length || 0
    });
  }, [loading, error, graphData, workspaceId]);

  // Fetch user's workspace list and select first available
  useEffect(() => {
    let cancelled = false;
    const loadWorkspace = async () => {
      try {
        console.log('[OrgGraph] 🔍 Fetching user workspaces from:', `${API_BASE_URL}/api/v1/workspaces`);
        const startTime = Date.now();

        const res = await fetch(`${API_BASE_URL}/api/v1/workspaces`, {
          credentials: "include",
        });

        const elapsed = Date.now() - startTime;
        console.log(`[OrgGraph] ⏱️ Workspaces response in ${elapsed}ms with status:`, res.status);

        if (!res.ok) {
          const text = await res.text().catch(() => "");
          console.error('[OrgGraph] ❌ Workspaces fetch failed:', res.status, text);
          throw new Error(`Workspace fetch failed (${res.status}): ${text}`);
        }
        const workspaces = await res.json();
        console.log('[OrgGraph] 📦 Received workspaces:', workspaces);
        console.log('[OrgGraph] Workspace count:', Array.isArray(workspaces) ? workspaces.length : 'not an array');

        if (!cancelled) {
          if (Array.isArray(workspaces) && workspaces.length > 0) {
            console.log('[OrgGraph] ✅ Using first workspace:', workspaces[0]);
            setWorkspaceId(workspaces[0].id);
          } else {
            console.warn('[OrgGraph] ⚠️ No workspaces available in response');
            setError("No workspaces available");
            setLoading(false);
          }
        }
      } catch (err) {
        if (!cancelled) {
          console.error("[OrgGraph] 💥 Failed to fetch workspace:", err);
          console.error("[OrgGraph] Error details:", {
            message: err.message,
            stack: err.stack
          });
          setError(err.message || "Failed to load workspace");
          setLoading(false);
        }
      }
    };
    loadWorkspace();
    return () => {
      cancelled = true;
    };
  }, []);

  // Fetch organization graph data
  const fetchOrgData = useCallback(async () => {
    console.log('[OrgGraph] 🎯 fetchOrgData called');
    console.log('[OrgGraph] Current workspaceId:', workspaceId);

    if (!workspaceId) {
      console.log("[OrgGraph] ⏸️ No workspace ID yet, waiting...");
      return;
    }
    try {
      setLoading(true);
      setError(null);
      console.log('[OrgGraph] 📡 Calling getOrgGraphData with workspace:', workspaceId);
      const startTime = Date.now();

      const data = await getOrgGraphData(workspaceId);

      const elapsed = Date.now() - startTime;
      console.log(`[OrgGraph] ⏱️ getOrgGraphData completed in ${elapsed}ms`);
      console.log('[OrgGraph] 📊 Received org graph data:', {
        rooms: data?.rooms?.length || 0,
        edges: data?.edges?.length || 0,
        members: Object.keys(data?.members || {}).length,
        rawData: data
      });

      setGraphData(data);
      setLoading(false);
      console.log('[OrgGraph] ✅ Org graph loaded successfully');
    } catch (err) {
      console.error("[OrgGraph] 💥 Failed to fetch org data:", err);
      console.error("[OrgGraph] Error details:", {
        message: err.message,
        stack: err.stack
      });
      setError(err.message);
      setLoading(false);
    }
  }, [workspaceId]);

  // Fetch when workspace available and auto-refresh (reduced frequency)
  useEffect(() => {
    console.log('[OrgGraph] 🔄 fetchOrgData effect triggered');
    console.log('[OrgGraph] workspaceId state:', workspaceId);

    if (!workspaceId) {
      console.log('[OrgGraph] Skipping fetchOrgData (no workspace ID)');
      return;
    }

    console.log('[OrgGraph] Calling fetchOrgData...');
    fetchOrgData();

    console.log('[OrgGraph] Setting up 60s refresh interval');
    const interval = setInterval(() => {
      console.log('[OrgGraph] 🔁 Auto-refresh triggered');
      fetchOrgData();
    }, 60000);

    return () => {
      console.log('[OrgGraph] Clearing refresh interval');
      clearInterval(interval);
    };
  }, [fetchOrgData, workspaceId]);

  // Process rooms with position calculation
  const processedRooms = useMemo(() => {
    if (!graphData?.rooms) return [];
    
    return graphData.rooms.map((room, index) => {
      // Calculate status from health metrics
      const status = room.health_metrics?.conflicts > 5 ? "critical" :
                     room.health_metrics?.conflicts > 2 ? "strained" : "healthy";
      
      // Format last active time
      const lastActive = room.activity_stats?.active_members_7d > 0 ? 
                        "recently" : "inactive";
      
      return {
        id: String(room.id),
        name: room.name,
        status: status,
        fires: room.health_metrics?.conflicts || 0,
        overdue: room.health_metrics?.overdue_tasks || 0,
        sentiment: room.health_metrics?.avg_sentiment?.toFixed(1) || "neutral",
        lastActive: lastActive,
        memberCount: room.member_count,
        memberIds: room.member_ids || [],
        position: { x: (index % 3) * 300 + 100, y: Math.floor(index / 3) * 200 + 100 }
      };
    });
  }, [graphData]);

  const roomById = useMemo(
    () => new Map(processedRooms.map((room) => [room.id, room])),
    [processedRooms]
  );

  // Filter rooms by search and status
  const filteredRooms = useMemo(() => {
    const query = search.trim().toLowerCase();
    return processedRooms.filter((room) => {
      const matchesSearch = query ? room.name.toLowerCase().includes(query) : true;
      const matchesStatus =
        statusFilter === "all" || room.status.toLowerCase() === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [search, statusFilter, processedRooms]);

  // Create ReactFlow nodes
  const nodes = useMemo(() => {
    return filteredRooms.map((room) => ({
      id: room.id,
      type: "roomNode",
      position: room.position,
      data: {
        ...room,
        showFires,
        showOverdue,
        showSentiment,
        showLastActive,
      },
    }));
  }, [filteredRooms, showFires, showOverdue, showSentiment, showLastActive]);

  // Create ReactFlow edges from backend data
  const edges = useMemo(() => {
    if (!graphData?.edges) return [];
    
    const visibleIds = new Set(nodes.map((node) => node.id));
    
    return graphData.edges
      .filter(edge => 
        visibleIds.has(String(edge.source_room_id)) && 
        visibleIds.has(String(edge.target_room_id))
      )
      .map((edge, index) => ({
        id: `edge-${index}`,
        source: String(edge.source_room_id),
        target: String(edge.target_room_id),
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: "#94a3b8",
        },
        style: {
          stroke: "#94a3b8",
          strokeWidth: Math.max(1, (edge.interaction_strength || 0) * 3),
        },
        label: `${edge.overlap_count} shared`,
      }));
  }, [graphData, nodes]);

  const nodeTypes = useMemo(() => ({ roomNode: RoomNode }), []);

  const selectedRoom = selectedRoomId ? roomById.get(selectedRoomId) : null;

  // Get related rooms for selected room
  const relatedRooms = useMemo(() => {
    if (!selectedRoom || !graphData?.edges) return [];
    
    return graphData.edges
      .filter(edge =>
        String(edge.source_room_id) === selectedRoom.id ||
        String(edge.target_room_id) === selectedRoom.id
      )
      .map(edge => {
        const otherId = String(edge.source_room_id) === selectedRoom.id ?
          String(edge.target_room_id) : String(edge.source_room_id);
        const other = roomById.get(otherId);
        return {
          id: otherId,
          name: other?.name || "Unknown",
          overlap: edge.overlap_count || 0,
        };
      });
  }, [selectedRoom, graphData, roomById]);

  const handleRecenter = () => {
    if (!rfInstance) return;
    rfInstance.fitView({ padding: 0.2, duration: 350 });
  };

  const handleNodeHover = (event, node) => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    setHoverPos({
      x: event.clientX - rect.left + 12,
      y: event.clientY - rect.top + 12,
    });
    setHoveredRoom(roomById.get(node.id));
  };

  // Loading state
  if (loading) {
    return (
      <div className="org-graph-shell">
        <div style={{ padding: "40px", textAlign: "center", color: "var(--text-secondary)" }}>
          <div style={{ fontSize: "24px", marginBottom: "8px" }}>🔄</div>
          <div>Loading organization data...</div>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="org-graph-shell">
        <div style={{ padding: "40px", textAlign: "center" }}>
          <div style={{ fontSize: "24px", marginBottom: "8px", color: "#ef4444" }}>⚠️</div>
          <div style={{ color: "var(--text)", marginBottom: "4px", fontWeight: 600 }}>
            Unable to load organization data
          </div>
          <div style={{ color: "var(--text-secondary)", fontSize: "13px" }}>
            {error}
          </div>
          <button 
            onClick={fetchOrgData}
            style={{ marginTop: "16px", padding: "8px 16px", cursor: "pointer" }}
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  // Empty state
  if (!graphData || processedRooms.length === 0) {
    return (
      <div className="org-graph-shell">
        <div style={{ padding: "40px", textAlign: "center", color: "var(--text-secondary)" }}>
          <div style={{ fontSize: "24px", marginBottom: "8px" }}>📊</div>
          <div>No organization data available</div>
        </div>
      </div>
    );
  }

  return (
    <div className="org-graph-shell">
      <div className="org-graph-toolbar">
        <div className="toolbar-left">
          <input
            className="org-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search rooms..."
          />
          <select
            className="org-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            {STATUS_ORDER.map((status) => (
              <option key={status} value={status}>
                {status === "all" ? "All statuses" : status}
              </option>
            ))}
          </select>
          <select
            className="org-select"
            value={timeWindow}
            onChange={(e) => setTimeWindow(e.target.value)}
          >
            <option value="24h">Last 24h</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
          </select>
        </div>
        <div className="toolbar-right">
          <label className="org-toggle">
            <input
              type="checkbox"
              checked={showSentiment}
              onChange={() => setShowSentiment((v) => !v)}
            />
            Sentiment
          </label>
          <label className="org-toggle">
            <input
              type="checkbox"
              checked={showFires}
              onChange={() => setShowFires((v) => !v)}
            />
            Fires
          </label>
          <label className="org-toggle">
            <input
              type="checkbox"
              checked={showOverdue}
              onChange={() => setShowOverdue((v) => !v)}
            />
            Overdue
          </label>
          <label className="org-toggle">
            <input
              type="checkbox"
              checked={showLastActive}
              onChange={() => setShowLastActive((v) => !v)}
            />
            Activity
          </label>
          <button className="toolbar-btn" onClick={handleRecenter}>
            Recenter
          </button>
        </div>
      </div>

      {/* Room Details */}
      {selectedRoom && (
        <div className="org-graph-description">
          <div className="description-header">
            <div>
              <div className="description-title">{selectedRoom.name}</div>
              <div className={`description-status ${selectedRoom.status.toLowerCase()}`}>
                {selectedRoom.status}
              </div>
            </div>
          </div>
          <div className="description-content">
            <div className="description-section">
              <div className="description-section-title">Overview</div>
              <p>{selectedRoom.memberCount} members • {selectedRoom.fires} conflicts • Last active {selectedRoom.lastActive}</p>
            </div>
            <div className="description-section">
              <div className="description-section-title">Related Rooms</div>
              <ul>
                {relatedRooms.length > 0 ? (
                  relatedRooms.map((room) => (
                    <li key={room.id}>
                      {room.name} • {room.overlap} shared members
                    </li>
                  ))
                ) : (
                  <li>No related rooms</li>
                )}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Graph Canvas */}
      <div className="org-graph-body">
        <div className="org-graph-canvas" ref={canvasRef}>
          {hoveredRoom && (
            <div
              className="org-node-tooltip"
              style={{ left: hoverPos.x, top: hoverPos.y }}
            >
              <div className="tooltip-title">{hoveredRoom.name}</div>
              <div className="tooltip-meta">
                {hoveredRoom.status} • {hoveredRoom.memberCount} members
              </div>
            </div>
          )}
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onInit={setRfInstance}
            onNodeClick={(_, node) => setSelectedRoomId(node.id)}
            onNodeMouseEnter={handleNodeHover}
            onNodeMouseLeave={() => setHoveredRoom(null)}
            onPaneClick={() => setSelectedRoomId(null)}
            fitView
            fitViewOptions={{ padding: 0.2 }}
          >
            <Background gap={24} color="rgba(148, 163, 184, 0.35)" />
            <MiniMap
              nodeColor={(node) => {
                const status = node?.data?.status?.toLowerCase?.() || "healthy";
                if (status === "critical") return "#ef4444";
                if (status === "strained") return "#f59e0b";
                return "#10b981";
              }}
              nodeStrokeWidth={2}
              zoomable
              pannable
            />
            <Controls />
          </ReactFlow>
        </div>
      </div>
    </div>
  );
}
