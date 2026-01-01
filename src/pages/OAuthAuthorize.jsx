// src/pages/OAuthAuthorize.jsx
import { useEffect, useState, useCallback } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { API_BASE_URL } from "../config";
import "./OAuthAuthorize.css";

const DEFAULT_SCOPES = [
  { id: "tasks:read", label: "View your tasks", description: "Read task titles, status, and assignments" },
  { id: "chats:read", label: "View assistant conversations", description: "Read chat history with Parallel" },
  { id: "messages:read", label: "View message content", description: "Read full message text in chats" },
];

const APP_INFO = {
  name: "Parallel VS Code",
  icon: "💻",
  publisher: "Parallel",
  description: "AI-powered coding assistant with workspace context",
};

function parseScopes(scopeParam) {
  if (!scopeParam) return DEFAULT_SCOPES.map((s) => s.id);
  return scopeParam.split(/[\s,]+/).filter(Boolean);
}

function getScopeInfo(scopeId) {
  const found = DEFAULT_SCOPES.find((s) => s.id === scopeId);
  if (found) return found;
  // Fallback for unknown scopes
  return { id: scopeId, label: scopeId.replace(/[_:]/g, " "), description: "" };
}

export default function OAuthAuthorize() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [authState, setAuthState] = useState("checking"); // checking | needsLogin | ready | approving | success | error
  const [user, setUser] = useState(null);
  const [error, setError] = useState("");
  const [countdown, setCountdown] = useState(3);

  // OAuth params
  const clientId = searchParams.get("client_id") || "vscode";
  const redirectUri = searchParams.get("redirect_uri") || "";
  const state = searchParams.get("state") || "";
  const scopeParam = searchParams.get("scope") || "";
  const responseType = searchParams.get("response_type") || "code";

  const scopes = parseScopes(scopeParam);

  // Check if user is logged in
  useEffect(() => {
    let cancelled = false;

    const checkAuth = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/me`, {
          credentials: "include",
        });

        if (!res.ok) {
          if (!cancelled) {
            setAuthState("needsLogin");
          }
          return;
        }

        const data = await res.json();
        if (!cancelled) {
          setUser(data);
          setAuthState("ready");
        }
      } catch (err) {
        console.error("Auth check failed", err);
        if (!cancelled) {
          setAuthState("needsLogin");
        }
      }
    };

    checkAuth();
    return () => {
      cancelled = true;
    };
  }, []);

  // Countdown after success
  useEffect(() => {
    if (authState !== "success") return;

    const timer = setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) {
          clearInterval(timer);
          // If we have a redirect URI, go there
          if (redirectUri) {
            window.location.href = redirectUri;
          }
          return 0;
        }
        return c - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [authState, redirectUri]);

  const handleApprove = useCallback(async () => {
    setAuthState("approving");
    setError("");

    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/oauth/authorize`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_id: clientId,
          redirect_uri: redirectUri,
          state,
          scope: scopes.join(" "),
          response_type: responseType,
          approved: true,
        }),
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || `Authorization failed (${res.status})`);
      }

      const data = await res.json();

      // If backend returns a redirect URL, use it
      if (data.redirect_url || data.redirect_uri) {
        setAuthState("success");
        setTimeout(() => {
          window.location.href = data.redirect_url || data.redirect_uri;
        }, 2000);
        return;
      }

      // Otherwise show success state
      setAuthState("success");
    } catch (err) {
      console.error("OAuth approve failed", err);
      setError(err.message || "Failed to authorize. Please try again.");
      setAuthState("ready");
    }
  }, [clientId, redirectUri, state, scopes, responseType]);

  const handleCancel = useCallback(() => {
    // If we have a redirect URI, go back with error
    if (redirectUri) {
      const url = new URL(redirectUri);
      url.searchParams.set("error", "access_denied");
      url.searchParams.set("error_description", "User cancelled authorization");
      if (state) url.searchParams.set("state", state);
      window.location.href = url.toString();
      return;
    }

    // Otherwise navigate to app
    navigate("/app/vscode");
  }, [redirectUri, state, navigate]);

  const handleLogin = useCallback(() => {
    // Store current URL to return after login
    const returnUrl = window.location.href;
    sessionStorage.setItem("oauth_return_url", returnUrl);
    navigate("/app");
  }, [navigate]);

  // Checking state
  if (authState === "checking") {
    return (
      <div className="oauth-container">
        <motion.div
          className="oauth-card glass"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <div className="oauth-loading">
            <div className="oauth-spinner" />
            <p>Checking authentication...</p>
          </div>
        </motion.div>
      </div>
    );
  }

  // Need to login first
  if (authState === "needsLogin") {
    return (
      <div className="oauth-container">
        <motion.div
          className="oauth-card glass"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="oauth-header">
            <div className="oauth-app-icon">{APP_INFO.icon}</div>
            <h2>Sign in required</h2>
            <p className="oauth-subtitle">
              Sign in to Parallel to authorize {APP_INFO.name}
            </p>
          </div>

          <button className="oauth-button primary" onClick={handleLogin}>
            Sign in to Parallel
          </button>

          <button className="oauth-button ghost" onClick={handleCancel}>
            Cancel
          </button>
        </motion.div>
      </div>
    );
  }

  // Success state
  if (authState === "success") {
    return (
      <div className="oauth-container">
        <motion.div
          className="oauth-card glass"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <div className="oauth-success">
            <div className="oauth-success-icon">✓</div>
            <h2>Authorization successful</h2>
            <p className="oauth-subtitle">
              Returning to VS Code{countdown > 0 ? ` in ${countdown}...` : "..."}
            </p>
            <div className="oauth-success-hint">
              You can close this tab if it doesn't redirect automatically.
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  // Main approval screen
  return (
    <div className="oauth-container">
      <motion.div
        className="oauth-card glass"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="oauth-header">
          <div className="oauth-app-icon">{APP_INFO.icon}</div>
          <h2>Authorize {APP_INFO.name}</h2>
          <p className="oauth-subtitle">
            {APP_INFO.name} by <strong>{APP_INFO.publisher}</strong> wants to access your Parallel account
          </p>
        </div>

        <div className="oauth-user-badge">
          <span className="oauth-user-avatar">
            {(user?.name || user?.email || "U")[0].toUpperCase()}
          </span>
          <div className="oauth-user-info">
            <div className="oauth-user-name">{user?.name || "User"}</div>
            <div className="oauth-user-email">{user?.email}</div>
          </div>
        </div>

        <div className="oauth-permissions">
          <div className="oauth-permissions-header">
            <span className="oauth-permissions-icon">🔐</span>
            <span>This will allow {APP_INFO.name} to:</span>
          </div>
          <ul className="oauth-scopes-list">
            {scopes.map((scopeId) => {
              const scope = getScopeInfo(scopeId);
              return (
                <li key={scopeId} className="oauth-scope-item">
                  <span className="oauth-scope-check">✓</span>
                  <div>
                    <div className="oauth-scope-label">{scope.label}</div>
                    {scope.description && (
                      <div className="oauth-scope-desc">{scope.description}</div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="oauth-notice">
          <span className="oauth-notice-icon">ℹ️</span>
          <span>
            VS Code cannot write files without explicit confirmation in your editor.
            You can revoke access anytime from Settings.
          </span>
        </div>

        {error && <div className="oauth-error">{error}</div>}

        <div className="oauth-actions">
          <button
            className="oauth-button primary"
            onClick={handleApprove}
            disabled={authState === "approving"}
          >
            {authState === "approving" ? (
              <>
                <span className="oauth-button-spinner" />
                Authorizing...
              </>
            ) : (
              "Authorize"
            )}
          </button>
          <button
            className="oauth-button ghost"
            onClick={handleCancel}
            disabled={authState === "approving"}
          >
            Cancel
          </button>
        </div>

        <div className="oauth-footer">
          <p>
            By authorizing, you agree to Parallel's{" "}
            <a href="https://parallelos.ai/terms" target="_blank" rel="noopener noreferrer">
              Terms of Service
            </a>{" "}
            and{" "}
            <a href="https://parallelos.ai/privacy" target="_blank" rel="noopener noreferrer">
              Privacy Policy
            </a>
          </p>
        </div>
      </motion.div>
    </div>
  );
}



