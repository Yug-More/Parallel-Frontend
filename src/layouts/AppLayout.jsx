// src/layouts/AppLayout.jsx
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

import Dashboard from "../pages/Dashboard";
import Login from "../pages/Login";
import Signup from "../pages/Signup";
import ForgotPassword from "../pages/ForgotPassword";

const apiBase = import.meta.env.VITE_API_BASE || "http://localhost:8000";

export default function AppLayout() {
  const [page, setPage] = useState("loading");

  // On mount, check if we already have a valid session cookie
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const res = await fetch(`${apiBase}/me`, {
          credentials: "include",
        });
        if (res.ok) {
          setPage("dashboard");
        } else {
          setPage("login");
        }
      } catch (err) {
        console.warn("Auth check failed", err);
        setPage("login");
      }
    };

    checkAuth();
  }, []);

  const go = (to) => {
    setPage(to);
  };

  if (page === "loading") {
    return (
      <div
        style={{
          display: "flex",
          height: "100vh",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <span>Loading workspace…</span>
      </div>
    );
  }

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={page}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -12 }}
        transition={{ duration: 0.28 }}
        style={{ height: "100%" }}
      >
        {page === "login" && (
          <Login
            goSignup={() => go("signup")}
            goForgot={() => go("forgot")}
            goDashboard={() => go("dashboard")}
          />
        )}
        {page === "signup" && (
          <Signup
            goLogin={() => go("login")}
            goDashboard={() => go("dashboard")}
          />
        )}
        {page === "forgot" && <ForgotPassword goLogin={() => go("login")} />}
        {page === "dashboard" && <Dashboard />}
      </motion.div>
    </AnimatePresence>
  );
}
