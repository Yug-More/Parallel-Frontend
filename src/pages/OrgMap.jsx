import { useEffect, useState, useCallback } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import "./OrgMap.css";
import { API_BASE_URL } from "../config";
import RoomNode from "../components/graph/RoomNode";
import RoomDetailPanel from "../components/graph/RoomDetailPanel";

const nodeTypes = { roomNode: RoomNode };

export default function OrgMap() {
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedRoom, setSelectedRoom] = useState(null);

  const loadGraph = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE_URL}/api/org/graph`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to load org graph");
      const data = await res.json();
      const nextNodes = (data.rooms || data.nodes || []).map((room, idx) => ({
        id: room.id,
        type: "roomNode",
        position: {
          x: (idx % 4) * 240 + Math.random() * 40,
          y: Math.floor(idx / 4) * 160 + Math.random() * 40,
        },
        data: {
          id: room.id,
          name: room.name,
          fires: room.fires,
          sentiment: room.sentiment,
          overdue: room.overdue,
          status: room.status,
          onOpen: setSelectedRoom,
        },
      }));
      const nextEdges = (data.edges || []).map((edge) => ({
        id: `${edge.source}-${edge.target}`,
        source: edge.source,
        target: edge.target,
        label: edge.weight?.toFixed ? edge.weight.toFixed(2) : edge.weight,
      }));
      setNodes(nextNodes);
      setEdges(nextEdges);
    } catch (err) {
      console.error("Org graph failed", err);
      setError("Could not load org graph.");
    } finally {
      setLoading(false);
    }
  }, [setNodes, setEdges]);

  useEffect(() => {
    loadGraph();
  }, [loadGraph]);

  const onNodeClick = useCallback((_, node) => {
    if (node?.data) setSelectedRoom(node.data);
  }, []);

  return (
    <div className="org-map-shell">
      <div className="org-map-header">
        <div>
          <h2>Organization</h2>
          <p className="subhead">Rooms, status, and dependencies.</p>
        </div>
        <div className="org-map-actions">
          <button className="btn" onClick={loadGraph} disabled={loading}>
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </div>

      {error && <div className="auth-status">{error}</div>}

      <div className="org-map-canvas">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          nodeTypes={nodeTypes}
          onNodeClick={onNodeClick}
          fitView
        >
          <Background />
          <MiniMap />
          <Controls />
        </ReactFlow>
      </div>

      <RoomDetailPanel room={selectedRoom} onClose={() => setSelectedRoom(null)} />
    </div>
  );
}
