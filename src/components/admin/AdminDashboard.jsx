import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import TimelineDebugDashboard from './timeline/TimelineDebugDashboard';
import VSCodeDebugDashboard from './vscode/VSCodeDebugDashboard';
import CollaborationDebugDashboard from './collaboration/CollaborationDebugDashboard';
import SystemOverviewDashboard from './system/SystemOverviewDashboard';
import OrganizationManagement from './org/OrganizationManagement';
import './AdminDashboard.css';

const AdminDashboard = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // Tab configuration
  const tabs = [
    { id: 'orgs', label: 'Organizations', path: '/admin/organizations' },
    { id: 'timeline', label: 'Timeline Debug', path: '/admin/timeline-debug' },
    { id: 'vscode', label: 'VSCode Debug', path: '/admin/vscode-debug' },
    { id: 'collaboration', label: 'Collaboration', path: '/admin/collaboration-debug' },
    { id: 'system', label: 'System Overview', path: '/admin/system-overview' }
  ];

  const activeTab = tabs.find(tab => location.pathname.startsWith(tab.path))?.id || 'orgs';

  return (
    <div className="admin-dashboard">
      {/* Header */}
      <div className="admin-header">
        <h1>Admin Debug Dashboard</h1>
        <p className="text-sm text-gray-600">Monitor and debug core system features</p>
      </div>

      {/* Tab Navigation */}
      <div className="admin-tabs">
        {tabs.map(tab => (
          <button
            key={tab.id}
            className={`admin-tab ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => navigate(tab.path)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="admin-content">
        <Routes>
          <Route path="/" element={<Navigate to="/admin/organizations" replace />} />
          <Route path="/organizations" element={<OrganizationManagement />} />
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
