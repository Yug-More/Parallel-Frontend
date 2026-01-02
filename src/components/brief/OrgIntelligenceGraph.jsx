import { useMemo, useRef, useState, useEffect, useCallback } from "react";
import { ReactFlow, Background, Controls, MiniMap, MarkerType } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import "./OrgIntelligenceGraph.css";
import { getRooms, getRoomMembers, getActivityHistory, getNotifications, getOrgGraphData } from "../../api/orgApi";
import {
  calculateRoomStatus,
  calculateFires,
  calculateOverdue,
  calculateSentiment,
  calculateLastActive,
  getRoomSummary,
  getRoomRisks,
  getRoomActivity,
  calculateEdges,
  calculatePositions,
} from "../../utils/orgCalculations";

const MOCK_ROOMS = [
  {
    id: "room-backend",
    name: "Backend",
    status: "Healthy",
    fires: 1,
    overdue: 2,
    sentiment: "🙂",
    lastActive: "5m",
    summary: "Stabilizing APIs and addressing refresh failures.",
    risks: ["OAuth refresh failures", "Queue latency spikes"],
    activity: ["Reviewed canon refresh", "Merged hotfix for chat reload"],
    members: ["Severin", "Sean", "Yug"],
    position: { x: 40, y: 140 },
  },
  {
    id: "room-frontend",
    name: "Frontend",
    status: "Strained",
    fires: 3,
    overdue: 4,
    sentiment: "😬",
    lastActive: "2m",
    summary: "Input rendering fixes in progress.",
    risks: ["Chat input collapse", "Theme variable drift"],
    activity: ["Refined notifications", "Debugged chat loading"],
    members: ["Severin", "Yug"],
    position: { x: 420, y: 80 },
  },
  {
    id: "room-product",
    name: "Product",
    status: "Healthy",
    fires: 0,
    overdue: 1,
    sentiment: "🙂",
    lastActive: "18m",
    summary: "Roadmap review and canon planning.",
    risks: ["Scope creep on intel features"],
    activity: ["Drafted brief revamp", "Reviewed feedback"],
    members: ["Nayab", "Sean"],
    position: { x: 440, y: 320 },
  },
  {
    id: "room-ops",
    name: "Operations",
    status: "Critical",
    fires: 5,
    overdue: 6,
    sentiment: "😬",
    lastActive: "1h",
    summary: "Inbox load spiking, onboarding backlog.",
    risks: ["SLA breaches", "Onboarding queue"],
    activity: ["Escalated outages", "Coordinated fixes"],
    members: ["Nayab", "Sean", "Yug"],
    position: { x: 120, y: 360 },
  },
  {
    id: "room-sales",
    name: "Sales",
    status: "Healthy",
    fires: 0,
    overdue: 1,
    sentiment: "🙂",
    lastActive: "45m",
    summary: "Outbound follow-ups and pipeline refresh.",
    risks: ["Slow follow-up cadence"],
    activity: ["Updated CRM notes", "Prepared demo deck"],
    members: ["Nayab"],
    position: { x: 700, y: 220 },
  },
  {
    id: "room-people",
    name: "People Ops",
    status: "Strained",
    fires: 2,
    overdue: 1,
    sentiment: "🙂",
    lastActive: "3h",
    summary: "Hiring loop coordination and onboarding.",
    risks: ["Interview scheduling delays"],
    activity: ["Queued offers", "Updated onboarding plan"],
    members: ["Sean", "Nayab"],
    position: { x: 720, y: 420 },
  },
];

const MOCK_EDGES = [
  { id: "e-backend-frontend", source: "room-backend", target: "room-frontend", strength: 0.7, overlap: 3 },
  { id: "e-backend-product", source: "room-backend", target: "room-product", strength: 0.4, overlap: 2 },
  { id: "e-backend-ops", source: "room-backend", target: "room-ops", strength: 0.6, overlap: 2 },
  { id: "e-frontend-product", source: "room-frontend", target: "room-product", strength: 0.5, overlap: 2 },
  { id: "e-product-sales", source: "room-product", target: "room-sales", strength: 0.3, overlap: 1 },
  { id: "e-ops-people", source: "room-ops", target: "room-people", strength: 0.5, overlap: 2 },
  { id: "e-sales-people", source: "room-sales", target: "room-people", strength: 0.2, overlap: 1 },
];

const STATUS_ORDER = ["all", "healthy", "strained", "critical"];

function RoomNode({ data }) {
  const statusClass = data.status.toLowerCase();
  const chips = [];
  if (data.showFires) chips.push(`🔥 ${data.fires} fires`);
  if (data.showOverdue) chips.push(`⏰ ${data.overdue} overdue`);
  if (data.showSentiment) chips.push(`${data.sentiment} sentiment`);
  if (data.showLastActive) chips.push(`Last active ${data.lastActive}`);

  return (
    <div className={`org-node ${statusClass}`}>
      <div className="org-node-header">
        <span className="org-node-title">{data.name}</span>
        <span className={`org-node-status ${statusClass}`}>{data.status}</span>
      </div>
      <div className="org-node-chips">
        {chips.map((chip) => (
          <span key={chip} className="org-chip">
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

  // Real data state
  const [rawRooms, setRawRooms] = useState([]);
  const [activities, setActivities] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Fetch organization data
  const fetchOrgData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      console.log('[OrgGraph] Fetching organization data...');

      // Try optimized endpoint first
      const graphData = await getOrgGraphData();

      if (graphData && graphData.rooms) {
        // Backend provided pre-calculated data
        console.log('[OrgGraph] Raw graphData response:', graphData);
        console.log('[OrgGraph] Using optimized endpoint data:', {
          rooms: graphData.rooms?.length,
          activities: graphData.activities?.length,
          notifications: graphData.notifications?.length
        });

        // Normalize members to strings
        const normalizedRooms = graphData.rooms.map((room) => ({
          ...room,
          members: (room.members || []).map((m) =>
            typeof m === "string" ? m : m.name || m.email?.split("@")[0] || "Unknown"
          ),
        }));
        setRawRooms(normalizedRooms);
        setActivities(graphData.activities || []);
        setNotifications(graphData.notifications || []);
      } else {
        // Fallback: Fetch individual endpoints
        console.log('[OrgGraph] Optimized endpoint not available, fetching individual endpoints...');

        const [roomsData, activitiesData, notificationsData] = await Promise.all([
          getRooms(),
          getActivityHistory({ days: 7, limit: 100 }),
          getNotifications({ unreadOnly: false, limit: 100 }),
        ]);

        console.log('[OrgGraph] Fetched data:', {
          rooms: (roomsData.rooms || roomsData || []).length,
          activities: (activitiesData.activities || activitiesData || []).length,
          notifications: (notificationsData.notifications || notificationsData || []).length
        });

        // Log sample activity to debug
        if ((activitiesData.activities || activitiesData || []).length > 0) {
          console.log('[OrgGraph] Sample activity:', (activitiesData.activities || activitiesData)[0]);
        }

        // Fetch members for each room
        const roomsWithMembers = await Promise.all(
          (roomsData.rooms || roomsData || []).map(async (room) => {
            try {
              const members = await getRoomMembers(room.id);
              console.log(`[OrgGraph] Room ${room.name} members:`, members);
              return {
                ...room,
                members: (members.members || members || []).map(
                  (m) => m.name || m.email?.split("@")[0] || "Unknown"
                ),
              };
            } catch (err) {
              console.warn(`Failed to fetch members for room ${room.id}:`, err);
              return { ...room, members: [] };
            }
          })
        );

        setRawRooms(roomsWithMembers);
        setActivities(activitiesData.activities || activitiesData || []);
        setNotifications(notificationsData.notifications || notificationsData || []);
      }

      setLoading(false);
    } catch (err) {
      console.error("[OrgGraph] Failed to fetch org data:", err);
      setError(err.message);
      setLoading(false);

      // Fallback to mock data if API fails
      setRawRooms(MOCK_ROOMS);
      setActivities([]);
      setNotifications([]);
    }
  }, []);

  // Fetch data on mount and set up auto-refresh
  useEffect(() => {
    fetchOrgData();

    // Auto-refresh every 30 seconds
    const interval = setInterval(() => {
      fetchOrgData();
    }, 30000);

    return () => clearInterval(interval);
  }, [fetchOrgData]);

  // Calculate enriched room data from raw data
  const enrichedRooms = useMemo(() => {
    if (rawRooms.length === 0) return MOCK_ROOMS;

    const enriched = rawRooms.map((room) => {
      const summary = getRoomSummary(room.id, activities, room.ai_summary);
      const roomActivities = getRoomActivity(room.id, activities);
      const risks = getRoomRisks(room.id, notifications);

      console.log(`[OrgGraph] Enriching room ${room.name}:`, {
        roomId: room.id,
        summary,
        activityCount: roomActivities.length,
        activities: roomActivities,
        riskCount: risks.length,
        risks,
        totalActivities: activities.length,
        totalNotifications: notifications.length
      });

      return {
        id: room.id,
        name: room.name || "Unnamed Room",
        status: calculateRoomStatus(room, notifications, activities),
        fires: calculateFires(room.id, notifications),
        overdue: calculateOverdue(room.id, activities),
        sentiment: calculateSentiment(room.id, activities),
        lastActive: calculateLastActive(room.id, activities),
        summary,
        risks,
        activity: roomActivities,
        members: room.members || [],
        position: room.position || { x: 100, y: 100 },
      };
    });

    return enriched;
  }, [rawRooms, notifications, activities]);

  // Apply positions if not already set
  const roomsWithPositions = useMemo(() => {
    const needsPositions = enrichedRooms.some(
      (r) => !r.position || (r.position.x === 100 && r.position.y === 100)
    );
    return needsPositions ? calculatePositions(enrichedRooms) : enrichedRooms;
  }, [enrichedRooms]);

  const roomById = useMemo(
    () => new Map(roomsWithPositions.map((room) => [room.id, room])),
    [roomsWithPositions]
  );

  const filteredRooms = useMemo(() => {
    const query = search.trim().toLowerCase();
    return roomsWithPositions.filter((room) => {
      const matchesSearch = query ? room.name.toLowerCase().includes(query) : true;
      const matchesStatus =
        statusFilter === "all" || room.status.toLowerCase() === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [search, statusFilter, roomsWithPositions]);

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

  const edges = useMemo(() => {
    const visibleIds = new Set(nodes.map((node) => node.id));

    // Calculate edges from real data
    const calculatedEdges = calculateEdges(
      roomsWithPositions,
      activities,
      notifications
    );

    // Filter to only show edges between visible nodes
    return calculatedEdges
      .filter((edge) => visibleIds.has(edge.source) && visibleIds.has(edge.target))
      .map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: "#94a3b8",
        },
        style: {
          stroke: "#94a3b8",
          strokeWidth: Math.max(1, edge.strength * 6),
        },
        label: `${edge.overlap} shared`,
        data: edge,
      }));
  }, [nodes, roomsWithPositions, activities, notifications]);

  const nodeTypes = useMemo(() => ({ roomNode: RoomNode }), []);

  const selectedRoom = selectedRoomId ? roomById.get(selectedRoomId) : null;

  const relatedRooms = useMemo(() => {
    if (!selectedRoom) return [];

    // Calculate edges to find related rooms
    const calculatedEdges = calculateEdges(
      roomsWithPositions,
      activities,
      notifications
    );

    return calculatedEdges
      .filter(
        (edge) =>
          edge.source === selectedRoom.id || edge.target === selectedRoom.id
      )
      .map((edge) => {
        const otherId =
          edge.source === selectedRoom.id ? edge.target : edge.source;
        const other = roomById.get(otherId);
        return {
          id: otherId,
          name: other?.name || otherId,
          overlap: edge.overlap,
        };
      });
  }, [selectedRoom, roomById, roomsWithPositions, activities, notifications]);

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

  // Show loading state
  if (loading && rawRooms.length === 0) {
    return (
      <div className="org-graph-shell">
        <div style={{ padding: "40px", textAlign: "center", color: "var(--text-secondary)" }}>
          <div style={{ fontSize: "24px", marginBottom: "8px" }}>🔄</div>
          <div>Loading organization data...</div>
        </div>
      </div>
    );
  }

  // Show error state with fallback to mock data
  if (error && rawRooms.length === 0) {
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

      {/* Room Details Section - Above Graph */}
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
              <div className="description-section-title">Summary</div>
              <p>{selectedRoom.summary}</p>
            </div>
            <div className="description-section">
              <div className="description-section-title">Key Risks</div>
              <ul>
                {selectedRoom.risks.map((risk) => (
                  <li key={risk}>{risk}</li>
                ))}
              </ul>
            </div>
            <div className="description-section">
              <div className="description-section-title">Recent Activity</div>
              <ul>
                {selectedRoom.activity.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="description-section">
              <div className="description-section-title">Top Members</div>
              <div className="description-chips">
                {selectedRoom.members.map((member) => (
                  <span key={member} className="description-chip">
                    {member}
                  </span>
                ))}
              </div>
            </div>
            <div className="description-section">
              <div className="description-section-title">Related Rooms</div>
              <ul>
                {relatedRooms.map((room) => (
                  <li key={room.id}>
                    {room.name} • {room.overlap} shared
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Graph Canvas - Full Width */}
      <div className="org-graph-body">
        <div className="org-graph-canvas" ref={canvasRef}>
          {hoveredRoom && (
            <div
              className="org-node-tooltip"
              style={{ left: hoverPos.x, top: hoverPos.y }}
            >
              <div className="tooltip-title">{hoveredRoom.name}</div>
              <div className="tooltip-meta">
                {hoveredRoom.status} • Last active {hoveredRoom.lastActive}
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
