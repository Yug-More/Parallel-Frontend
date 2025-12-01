import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import LandingPage from "./pages/LandingPage";
import AppLayout from "./layouts/AppLayout";
import { ThemeProvider } from "./context/ThemeContext";
import { TaskProvider } from "./context/TaskContext";
import { RoomProvider } from "./context/RoomContext"; // NEW IMPORT
import JoinWorkspace from "./pages/JoinWorkspace";
import AdminPanel from "./pages/AdminPanel";
import SettingsPage from "./pages/SettingsPage";
import DailyBrief from "./pages/DailyBrief";
import OrgMap from "./pages/OrgMap";
import Outbound from "./pages/Outbound";
import Intelligence from "./pages/Intelligence";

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

function IntelligenceApp() {
  return (
    <ThemeProvider>
      <TaskProvider>
        <Intelligence />
      </TaskProvider>
    </ThemeProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Landing Page */}
        <Route path="/" element={<LandingPage />} />

        {/* Handle /index.html too */}
        <Route path="/index.html" element={<LandingPage />} />

        {/* Join workspace flow */}
        <Route path="/join-workspace" element={<JoinWorkspaceApp />} />

        {/* Admin org management */}
        <Route path="/admin" element={<AdminApp />} />

        {/* Settings / Integrations */}
        <Route path="/settings" element={<SettingsApp />} />

        {/* Intelligence hub with nested tabs */}
        <Route path="/intelligence" element={<IntelligenceApp />}>
          <Route index element={<Navigate to="personal" replace />} />
          <Route path="personal" element={<DailyBriefApp />} />
          <Route path="org" element={<OrgMapApp />} />
          <Route path="outbound" element={<OutboundApp />} />
        </Route>

        {/* Entire app under /app */}
        <Route path="/app/*" element={<DashboardApp />} />
      </Routes>
    </BrowserRouter>
  );
}
