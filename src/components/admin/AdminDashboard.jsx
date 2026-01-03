import React, { useEffect, useState } from "react";
import { Routes, Route, Navigate, useNavigate, useLocation } from "react-router-dom";
import TimelineDebugDashboard from "./timeline/TimelineDebugDashboard";
import VSCodeDebugDashboard from "./vscode/VSCodeDebugDashboard";
import CollaborationDebugDashboard from "./collaboration/CollaborationDebugDashboard";
import SystemOverviewDashboard from "./system/SystemOverviewDashboard";
import { API_BASE_URL } from "../../config";
import "./AdminDashboard.css";

const AdminDashboard = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [me, setMe] = useState(null);
  const [loadingMe, setLoadingMe] = useState(true);
  const [status, setStatus] = useState("");

  const tabs = [
    { id: "timeline", label: "Timeline Debug", path: "/admin/timeline-debug" },
    { id: "vscode", label: "VSCode Debug", path: "/admin/vscode-debug" },
    { id: "collaboration", label: "Collaboration", path: "/admin/collaboration-debug" },
    { id: "system", label: "System Overview", path: "/admin/system-overview" },
  ];

  const activeTab = tabs.find((tab) => location.pathname.startsWith(tab.path))?.id || "timeline";

  useEffect(() => {
    const loadMe = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/me`, { credentials: "include" });
        if (!res.ok) throw new Error("Not authenticated");
        const data = await res.json();
        setMe(data);
      } catch (err) {
        console.error("Failed to load user", err);
        setStatus("Not authenticated.");
      } finally {
        setLoadingMe(false);
      }
    };
    loadMe();
  }, []);

  const isAdmin = me?.is_platform_admin === true;

  if (loadingMe) {
    return (
      <div className="admin-dashboard">
        <div className="admin-card">Loading admin dashboard...</div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="admin-dashboard">
        <div className="admin-card">
          <h3>Access denied</h3>
          <p className="admin-subhead">{status || "This area is for platform admins only."}</p>
          <button className="admin-primary-btn" onClick={() => navigate("/app")}>
            Go to app
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-dashboard">
      <div className="admin-header">
        <div>
          <h1>Admin Debug Dashboard</h1>
          <p className="admin-subhead">Monitor and debug core system features</p>
        </div>
      </div>

      <div className="admin-tabs">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            className={`admin-tab ${activeTab === tab.id ? "active" : ""}`}
            onClick={() => navigate(tab.path)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="admin-content">
        <Routes>
          <Route path="/" element={<Navigate to="/admin/timeline-debug" replace />} />
          <Route path="/timeline-debug" element={<TimelineDebugDashboard />} />
          <Route path="/vscode-debug" element={<VSCodeDebugDashboard />} />
          <Route path="/collaboration-debug" element={<CollaborationDebugDashboard />} />
          <Route path="/system-overview" element={<SystemOverviewDashboard />} />
        </Routes>
      </div>
    </div>
  );
};

export default AdminDashboard;
