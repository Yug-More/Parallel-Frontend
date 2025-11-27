import { BrowserRouter, Routes, Route } from "react-router-dom";

import LandingPage from "./pages/LandingPage";       // <-- new landing page
import AppLayout from "./layouts/AppLayout";         // <-- your dashboard
import { ThemeProvider } from "./context/ThemeContext";
import { TaskProvider } from "./context/TaskContext";

// Wrap dashboard providers ONLY around the /app routes
function DashboardApp() {
  return (
    <ThemeProvider>
      <TaskProvider>
        <AppLayout />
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

        {/* Entire React app under /app */}
        <Route path="/app/*" element={<DashboardApp />} />
      </Routes>
    </BrowserRouter>
  );
}
