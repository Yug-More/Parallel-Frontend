import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { pushBootlog } from "./boot/bootlog";

import LandingPage from "./pages/LandingPage";
import AppLayout from "./layouts/AppLayout";
import { ThemeProvider } from "./context/ThemeContext";
import { TaskProvider } from "./context/TaskContext";
import { RoomProvider } from "./context/RoomContext";
import JoinWorkspace from "./pages/JoinWorkspace";
import AdminPanel from "./pages/AdminPanel";
import AdminDashboard from "./components/admin/AdminDashboard";
import SettingsPage from "./pages/SettingsPage";
import DailyBrief from "./pages/DailyBrief";
import OrgMap from "./pages/OrgMap";
import Outbound from "./pages/Outbound";
import OAuthAuthorize from "./pages/OAuthAuthorize";
import GraphView from "./pages/GraphView";
import ErrorBoundary from "./components/ErrorBoundary";

function DashboardApp() {
  return (
    <ThemeProvider>
      <RoomProvider>
        <TaskProvider>
          <AppLayout />
        </TaskProvider>
      </RoomProvider>
    </ThemeProvider>
  );
}

function JoinWorkspaceApp() {
  return (
    <ThemeProvider>
      <TaskProvider>
        <JoinWorkspace />
      </TaskProvider>
    </ThemeProvider>
  );
}

function AdminApp() {
  return (
    <ThemeProvider>
      <TaskProvider>
        <AdminDashboard />
      </TaskProvider>
    </ThemeProvider>
  );
}

function LegacyAdminApp() {
  return (
    <ThemeProvider>
      <TaskProvider>
        <AdminPanel />
      </TaskProvider>
    </ThemeProvider>
  );
}

function SettingsApp() {
  return (
    <ThemeProvider>
      <TaskProvider>
        <SettingsPage />
      </TaskProvider>
    </ThemeProvider>
  );
}

function DailyBriefApp() {
  return (
    <ThemeProvider>
      <TaskProvider>
        <DailyBrief />
      </TaskProvider>
    </ThemeProvider>
  );
}

function OrgMapApp() {
  return (
    <ThemeProvider>
      <TaskProvider>
        <OrgMap />
      </TaskProvider>
    </ThemeProvider>
  );
}

function OutboundApp() {
  return (
    <ThemeProvider>
      <TaskProvider>
        <Outbound />
      </TaskProvider>
    </ThemeProvider>
  );
}

function OAuthApp() {
  return (
    <ThemeProvider>
      <ErrorBoundary message="OAuth authorization encountered an error. Please try starting the flow again from VS Code.">
        <OAuthAuthorize />
      </ErrorBoundary>
    </ThemeProvider>
  );
}

function OAuthAuthorizeRedirect() {
  const location = useLocation();
  return <Navigate to={`/vscode/connect${location.search || ""}`} replace />;
}

function RouterBootLogger() {
  const location = useLocation();

  useEffect(() => {
    const tag = window.__bootlogRouterReady ? "route" : "router init";
    window.__bootlogRouterReady = true;
    pushBootlog({
      tag,
      path: location.pathname,
      search: location.search,
    });
  }, [location.pathname, location.search]);

  return null;
}

export default function App() {
  const handleBoundaryError = (error, info) => {
    pushBootlog({
      tag: "error-boundary",
      message: error?.message,
      name: error?.name,
      stack: error?.stack,
      componentStack: info?.componentStack,
    });
    if (typeof window !== "undefined" && window.__bootlog?.dump) {
      window.__bootlog.dump("error-boundary", true);
    }
  };

  return (
    <ErrorBoundary
      message="App encountered an error. Please refresh."
      onError={handleBoundaryError}
    >
      <BrowserRouter>
        <RouterBootLogger />
        <Routes>
          {/* Landing Page */}
          <Route path="/" element={<LandingPage />} />

          {/* Handle /index.html too */}
          <Route path="/index.html" element={<LandingPage />} />

          {/* Join workspace flow */}
          <Route path="/join-workspace" element={<JoinWorkspaceApp />} />

          {/* Admin Debug Dashboard (new tabbed interface) */}
          <Route path="/admin/*" element={<AdminApp />} />

          {/* Legacy Admin org management */}
          <Route path="/admin-legacy" element={<LegacyAdminApp />} />

          {/* Settings / Integrations (standalone fallback; main is via /app) */}
          <Route path="/settings" element={<Navigate to="/app/settings" replace />} />

          {/* VS Code extension (direct entry) */}
          <Route path="/vscode" element={<Navigate to="/app/vscode" replace />} />
          <Route path="/ide" element={<Navigate to="/app/vscode" replace />} />

          {/* Experimental graph view */}
          <Route path="/graphs/:agentId" element={<GraphView />} />
          <Route path="/graphs" element={<GraphView />} />

          {/* OAuth authorization flow for VS Code extension */}
          <Route path="/vscode/connect" element={<OAuthApp />} />
          <Route path="/oauth/authorize" element={<OAuthAuthorizeRedirect />} />
          <Route path="/oauth/callback" element={<OAuthAuthorizeRedirect />} />

          {/* Entire app under /app */}
          <Route path="/app/*" element={<DashboardApp />} />
        </Routes>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
