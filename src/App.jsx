import { BrowserRouter, Routes, Route } from "react-router-dom";

import LandingPage from "./pages/LandingPage";
import AppLayout from "./layouts/AppLayout";
import { ThemeProvider } from "./context/ThemeContext";
import { TaskProvider } from "./context/TaskContext";
import { RoomProvider } from "./context/RoomContext"; // NEW IMPORT
import JoinWorkspace from "./pages/JoinWorkspace";
import AdminPanel from "./pages/AdminPanel";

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

        {/* Entire app under /app */}
        <Route path="/app/*" element={<DashboardApp />} />
      </Routes>
    </BrowserRouter>
  );
}
