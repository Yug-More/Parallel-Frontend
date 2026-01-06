import React from "react";
import "./PipelineNode.css";

const statusClass = (status) => {
  switch ((status || "").toLowerCase()) {
    case "executing":
      return "status-executing";
    case "completed":
      return "status-completed";
    case "failed":
      return "status-failed";
    case "modified":
      return "status-modified";
    default:
      return "status-pending";
  }
};

const StatusDot = ({ status }) => {
  const cls = statusClass(status);
  return <span className={`status-dot ${cls}`} />;
};

export default function PipelineNode({ data }) {
  const cls = statusClass(data.status);
  return (
    <div className={`pipeline-node ${cls}`}>
      <div className="node-header">
        <StatusDot status={data.status} />
        <span className="node-title">{data.label || data.type}</span>
      </div>
      {data.executionTime && (
        <div className="node-meta">{data.executionTime} ms</div>
      )}
      {data.status && (
        <div className="node-status-text">{data.status}</div>
      )}
    </div>
  );
}
