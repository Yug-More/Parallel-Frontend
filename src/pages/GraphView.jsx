import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  useEdgesState,
  useNodesState,
} from "reactflow";
import "reactflow/dist/style.css";
import "./GraphView.css";
import PipelineNode from "../components/graphs/PipelineNode";
import AdminErrorBoundary from "../components/admin/AdminErrorBoundary";

const DEFAULT_PIPELINE = {
  nodes: [
    { id: "email_ingest", label: "Email Ingestion", type: "email_ingest" },
    { id: "vector_search", label: "Vector Search", type: "vector_search" },
    { id: "reranker", label: "Reranker", type: "reranker" },
    { id: "task_extract", label: "Task Extraction", type: "task_extract" },
    { id: "brief_gen", label: "Brief Generation", type: "brief_gen" },
  ],
  edges: [
    { source: "email_ingest", target: "vector_search" },
    { source: "vector_search", target: "reranker" },
    { source: "reranker", target: "task_extract" },
    { source: "task_extract", target: "brief_gen" },
  ],
};

function transformPipelineToGraph(pipeline, diff) {
  const nodes = (pipeline?.nodes || []).map((node, idx) => {
    const x = (idx % 3) * 220 + 60;
    const y = Math.floor(idx / 3) * 160 + 80;
    const status = node.status || "pending";
    const diffStyle =
      diff?.added?.includes(node.id) ? "added" :
      diff?.removed?.includes(node.id) ? "removed" :
      diff?.modified?.includes(node.id) ? "modified" : null;
    return {
      id: node.id,
      type: "pipeline",
      position: { x, y },
      data: {
        label: node.label || node.id,
        type: node.type,
        status,
        executionTime: node.executionTime,
      },
      style: diffStyle === "added"
        ? { border: "2px solid #10b981" }
        : diffStyle === "removed"
        ? { border: "2px solid #ef4444" }
        : diffStyle === "modified"
        ? { border: "2px solid #f59e0b" }
        : undefined,
    };
  });

  const edges = (pipeline?.edges || []).map((edge) => ({
    id: `e-${edge.source}-${edge.target}`,
    source: edge.source,
    target: edge.target,
    type: "smoothstep",
  }));

  return { nodes, edges };
}

function GraphChat({ agentId, onProposedChange }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [proposedChange, setProposedChange] = useState(null);
  const [sending, setSending] = useState(false);

  const sendMessage = async () => {
    if (!input.trim()) return;
    const userMsg = { role: "user", content: input };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setSending(true);

    try {
      const response = await fetch(`/api/v1/graphs/${agentId || "test-agent"}/modify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ request: userMsg.content }),
      });
      const data = await response.json().catch(() => ({}));
      const payload = data?.data || data || {};
      if (data?.success) {
        setProposedChange(payload);
        if (payload.explanation) {
          setMessages((prev) => [...prev, { role: "agent", content: payload.explanation }]);
        }
        onProposedChange?.(payload);
      } else {
        setMessages((prev) => [...prev, { role: "agent", content: data?.error || "Request failed" }]);
      }
    } catch (err) {
      setMessages((prev) => [...prev, { role: "agent", content: err?.message || "Network error" }]);
    } finally {
      setSending(false);
    }
  };

  const approveChange = () => {
    if (proposedChange?.pipeline) {
      onProposedChange?.(proposedChange);
    }
    setProposedChange(null);
  };

  return (
    <div className="chat-panel">
      <div className="messages">
        {messages.map((msg, i) => (
          <div key={i} className={`message ${msg.role}`}>
            {msg.content}
          </div>
        ))}
      </div>

      {proposedChange && (
        <div className="proposed-change">
          <h4>Proposed Changes</h4>
          <pre>{JSON.stringify(proposedChange?.diff || proposedChange, null, 2)}</pre>
          <div className="proposed-actions">
            <button onClick={approveChange}>Approve</button>
            <button onClick={() => setProposedChange(null)}>Reject</button>
          </div>
        </div>
      )}

      <div className="input-area">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Tell the agent what to change..."
          onKeyDown={(e) => e.key === "Enter" && sendMessage()}
        />
        <button onClick={sendMessage} disabled={sending}>
          {sending ? "Sending..." : "Send"}
        </button>
      </div>
    </div>
  );
}

const nodeTypes = { pipeline: PipelineNode };

export default function GraphView() {
  const { agentId: routeAgentId } = useParams();
  const resolvedAgentId = routeAgentId || null;
  const [pipeline, setPipeline] = useState(DEFAULT_PIPELINE);
  const [diff, setDiff] = useState(null);
  const [selectedNode, setSelectedNode] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const eventSourceRef = useRef(null);

  const applyPipeline = useCallback(
    (pipe, nextDiff) => {
      const { nodes: n, edges: e } = transformPipelineToGraph(pipe, nextDiff);
      setNodes(n);
      setEdges(e);
    },
    [setNodes, setEdges]
  );

  useEffect(() => {
    applyPipeline(pipeline, diff);
  }, [pipeline, diff, applyPipeline]);

  const updateNodeStatus = useCallback(
    (nodeId, status) => {
      setNodes((nds) =>
        nds.map((n) =>
          n.id === nodeId
            ? {
                ...n,
                data: { ...n.data, status },
              }
            : n
        )
      );
    },
    [setNodes]
  );

  const fetchPipeline = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const endpoint = resolvedAgentId ? `/api/v1/graphs/${resolvedAgentId}` : "/api/v1/graphs/me";
      const res = await fetch(endpoint, {
        credentials: "include",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const payload = data?.data || data || DEFAULT_PIPELINE;
      setPipeline(payload.pipeline || payload);
      setDiff(null);
    } catch (err) {
      console.error("[GraphView] Failed to fetch pipeline:", err);
      setError(err);
      setPipeline(DEFAULT_PIPELINE);
    } finally {
      setLoading(false);
    }
  }, [resolvedAgentId]);

  useEffect(() => {
    fetchPipeline();
  }, [fetchPipeline]);

  useEffect(() => {
    if (eventSourceRef.current) return;
    const es = new EventSource("/api/v1/events", { withCredentials: true });
    eventSourceRef.current = es;
    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.event_type === "graph.node.completed") {
          updateNodeStatus(data.payload?.node_id, "completed");
        }
        if (data.event_type === "graph.node.failed") {
          updateNodeStatus(data.payload?.node_id, "failed");
        }
        if (data.event_type === "graph.pipeline.modified") {
          setDiff(data.payload?.diff || null);
          if (data.payload?.new_pipeline) {
            setPipeline(data.payload.new_pipeline);
          }
        }
      } catch (err) {
        console.warn("[GraphView] SSE parse error:", err);
      }
    };
    es.onerror = (err) => {
      console.warn("[GraphView] SSE error:", err);
    };
    return () => {
      es.close();
      eventSourceRef.current = null;
    };
  }, [updateNodeStatus]);

  const executePipeline = async () => {
    const order = ["email_ingest", "vector_search", "reranker", "task_extract", "brief_gen"];
    for (const id of order) {
      updateNodeStatus(id, "executing");
      // Simulate work
      // eslint-disable-next-line no-await-in-loop
      await new Promise((r) => setTimeout(r, 700));
      updateNodeStatus(id, "completed");
    }
  };

  const handleProposedChange = (change) => {
    if (change?.pipeline) {
      const newPipeline = change.pipeline;
      const newDiff = {
        added: change.diff?.added || [],
        removed: change.diff?.removed || [],
        modified: change.diff?.modified || [],
      };
      setDiff(newDiff);
      setPipeline(newPipeline);
    }
  };

  const inspector = useMemo(() => {
    if (!selectedNode) return null;
    return (
      <div className="node-inspector">
        <h3>{selectedNode.data?.label}</h3>
        <div className="node-details">
          <div>Type: {selectedNode.data?.type}</div>
          <div>Status: {selectedNode.data?.status}</div>
          {selectedNode.data?.config && (
            <pre>{JSON.stringify(selectedNode.data.config, null, 2)}</pre>
          )}
          {selectedNode.data?.output && (
            <div>
              <h4>Last Output:</h4>
              <pre>{JSON.stringify(selectedNode.data.output, null, 2)}</pre>
            </div>
          )}
        </div>
      </div>
    );
  }, [selectedNode]);

  return (
    <AdminErrorBoundary tabName="Graph View">
      <div className="graph-view">
        <div className="graph-panel">
          <div className="graph-toolbar">
            <div>
              <h2>Agent Pipeline</h2>
              <p className="subhead">Agent ID: {resolvedAgentId || "me"}</p>
            </div>
            <div className="graph-actions">
              <button onClick={fetchPipeline} disabled={loading}>
                {loading ? "Loading..." : "Refresh"}
              </button>
              <button onClick={executePipeline}>Execute</button>
            </div>
          </div>

          {error && (
            <div className="graph-error">
              <div style={{ fontWeight: 600 }}>Failed to load pipeline</div>
              <div style={{ fontSize: 12 }}>{error.message || "Unknown error"}</div>
            </div>
          )}

          <AnimatePresence>
            <motion.div
              key="reactflow"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="reactflow-wrapper"
            >
              <ReactFlow
                nodes={nodes}
                edges={edges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onNodeClick={(_, node) => setSelectedNode(node)}
                nodeTypes={nodeTypes}
                fitView
              >
                <Background />
                <MiniMap />
                <Controls />
              </ReactFlow>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="chat-panel-shell">
          <GraphChat agentId={resolvedAgentId || "test-agent"} onProposedChange={handleProposedChange} />
          {inspector}
        </div>
      </div>
    </AdminErrorBoundary>
  );
}
