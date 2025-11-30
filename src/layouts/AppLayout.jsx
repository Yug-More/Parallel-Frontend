// src/layouts/AppLayout.jsx
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { API_BASE_URL } from '../config';

import Dashboard from "../pages/Dashboard";
import Login from "../pages/Login";
import Signup from "../pages/Signup";
import ForgotPassword from "../pages/ForgotPassword";
import JoinWorkspace from "../pages/JoinWorkspace";

const ADMIN_EMAILS = [
  "sev777spag3@yahoo.com",
  "severin.spagnola@sjsu.edu",
  "minecraftseverin@gmail.com",
];

export default function AppLayout() {
  // authState: "checking" | "unauth" | "needsOrg" | "ready"
  const [authState, setAuthState] = useState("checking");
  const [user, setUser] = useState(null);

  // which auth screen to show when unauth
  const [page, setPage] = useState("login"); // "login" | "signup" | "forgot"

  useEffect(() => {
    let cancelled = false;

    const checkAuth = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/me`, {
          credentials: "include",
        });

        if (!res.ok) {
          if (!cancelled) {
            setAuthState("unauth");
          }
          return;
        }

        const data = await res.json();
        if (cancelled) return;

        setUser(data);

        if (!data.org_id) {
          setAuthState("needsOrg");
        } else {
          setAuthState("ready");
        }
      } catch (err) {
        console.warn("Auth check failed", err);
        if (!cancelled) setAuthState("unauth");
      }
    };

    checkAuth();
    return () => {
      cancelled = true;
    };
  }, []);

  const go = (to) => {
    setPage(to);
  };

  // After login/signup, we want to re-run the /me logic,
  // so instead of forcing "dashboard" just reload /app.
  const goDashboard = () => {
    window.location.reload();
  };

  if (authState === "checking") {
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

  let content = null;

  if (authState === "unauth") {
    // not logged in – show auth stack
    if (page === "signup") {
      content = <Signup goLogin={() => go("login")} goDashboard={goDashboard} />;
    } else if (page === "forgot") {
      content = <ForgotPassword goLogin={() => go("login")} />;
    } else {
      content = (
        <Login
          goSignup={() => go("signup")}
          goForgot={() => go("forgot")}
          goDashboard={goDashboard}
        />
      );
    }
  } else if (authState === "needsOrg") {
    const isAdmin = ADMIN_EMAILS.includes(
      (user?.email || "").toLowerCase()
    );

    if (!user?.org_id && !isAdmin) {
      // logged in, but not yet in an organization
      content = <JoinWorkspace user={user} onJoined={goDashboard} />;
    } else if (!user?.org_id && isAdmin) {
      // admin with no org yet — give backend a moment then reload to pick up org
      setTimeout(() => {
        window.location.reload();
      }, 500);
      content = (
        <div
          style={{
            display: "flex",
            height: "100vh",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <span>Setting up your workspace…</span>
        </div>
      );
    }
  } else if (authState === "ready") {
    // fully authenticated and activated
    content = <Dashboard user={user} />;
  }

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={`${authState}-${page}`}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -12 }}
        transition={{ duration: 0.28 }}
        style={{ height: "100%" }}
      >
        {content}
      </motion.div>
    </AnimatePresence>
  );
}
