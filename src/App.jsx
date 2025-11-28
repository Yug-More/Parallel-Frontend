import { BrowserRouter, Routes, Route } from "react-router-dom";

import LandingPage from "./pages/LandingPage";
import AppLayout from "./layouts/AppLayout";
import { ThemeProvider } from "./context/ThemeContext";
import { TaskProvider } from "./context/TaskContext";
import { RoomProvider } from "./context/RoomContext"; // NEW IMPORT

function DashboardApp() {
  return (
    <ThemeProvider>
      <RoomProvider> {/* NEW: Wrap with RoomProvider */}
        <TaskProvider>
          <AppLayout />
        </TaskProvider>
      </RoomProvider>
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

        {/* Entire app under /app */}
        <Route path="/app/*" element={<DashboardApp />} />
      </Routes>
    </BrowserRouter>
  );
}