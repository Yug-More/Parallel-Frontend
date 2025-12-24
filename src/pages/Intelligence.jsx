import { useCallback, useEffect, useRef, useState } from "react";
import "./Intelligence.css";
import ChatPanel from "../components/ChatPanel";
import DailyBrief from "./DailyBrief";
import { API_BASE_URL } from "../config";

export default function Intelligence({ onHistoryChange = () => {} }) {
  const [user, setUser] = useState(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [personalChatId, setPersonalChatId] = useState(null);
  const [personalRoomId, setPersonalRoomId] = useState(null);
  const [loadingChat, setLoadingChat] = useState(true);
  const [messagesByChat, setMessagesByChat] = useState({});
  const [currentMessages, setCurrentMessages] = useState([]);
  const [lastSeenAssistantMessageId, setLastSeenAssistantMessageId] = useState(null);
  const [hasNewAssistantMessages, setHasNewAssistantMessages] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const [canonicalPlan, setCanonicalPlan] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [loadingBrief, setLoadingBrief] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadedCanon, setLoadedCanon] = useState(false);
  const [refreshInterval, setRefreshInterval] = useState(1);
  const [oAuthError, setOAuthError] = useState(null);
  const loadCanonRef = useRef(null);
  const refreshingRef = useRef(false);
  const [lastCanonSync, setLastCanonSync] = useState(null);

  useEffect(() => {
    const loadMe = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/me`, { credentials: "include" });
        if (!res.ok) throw new Error("Not authenticated");
        const data = await res.json();
        setUser({ ...data, name: data.name || data.email || "You" });
      } catch (err) {
        console.error("Failed to load user", err);
      } finally {
        setLoadingUser(false);
      }
    };
    loadMe();
  }, [API_BASE_URL]);

  useEffect(() => {
    if (loadingUser) return;

    const intervalFromUser = user?.preferences?.canon_refresh_interval_minutes;
    if (intervalFromUser !== undefined && intervalFromUser !== null) {
      const parsed = Number(intervalFromUser);
      const interval = Number.isNaN(parsed) ? 1 : parsed;
      setRefreshInterval(interval);
      console.log("[Canon] Auto-refresh interval:", interval, "minutes");
      return;
    }

    let cancelled = false;
    const loadUserPreferences = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/me`, {
          credentials: "include",
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const userData = await response.json();
        if (cancelled) return;
        const pref = userData?.preferences?.canon_refresh_interval_minutes;
        const parsed = Number(pref);
        const interval = Number.isNaN(parsed) ? 1 : parsed;
        setRefreshInterval(interval);
        console.log("[Canon] Auto-refresh interval:", interval, "minutes");
      } catch (err) {
        console.error("[Canon] Failed to load preferences:", err);
      }
    };

    loadUserPreferences();
    return () => {
      cancelled = true;
    };
  }, [loadingUser, user?.preferences?.canon_refresh_interval_minutes]);

  useEffect(() => {
    if (!user?.id) return;
    if (personalChatId) {
      setLoadingChat(false);
      return;
    }

    const cachedChatId = localStorage.getItem("assistantChatId");
    const cachedRoomId = localStorage.getItem("assistantRoomId");
    if (cachedChatId) {
      console.log("[PA Chat] Using cached chatId from localStorage:", cachedChatId);
      setPersonalChatId(cachedChatId);
      if (cachedRoomId) {
        setPersonalRoomId(cachedRoomId);
      }
      setLoadingChat(false);
      return;
    }

    let cancelled = false;
    let attempts = 0;

    const fetchPersonalAssistantChat = async () => {
      try {
        console.log("[PA Chat] Starting fetch...");

        const response = await fetch(`${API_BASE_URL}/api/assistant/chat`, {
          credentials: "include",
        });

        console.log("[PA Chat] Response status:", response.status);
        console.log("[PA Chat] Response ok:", response.ok);

        const text = await response.text();
        console.log("[PA Chat] Raw response text:", text);

        let data;
        try {
          data = JSON.parse(text);
          console.log("[PA Chat] Parsed data:", data);
        } catch (e) {
          console.error("[PA Chat] JSON parse error:", e);
          return;
        }

        // Backend returns: { room_id, chat_id, room_name, chat_name, is_personal }
        const payload =
          data?.chat ||
          data?.assistant_chat ||
          data?.personal_chat ||
          data?.data ||
          data;
        const chatId =
          payload?.chat_id ||
          payload?.id ||
          payload?.chatId ||
          data?.chat_id ||
          data?.id;
        const roomId =
          payload?.room_id ||
          payload?.roomId ||
          data?.room_id ||
          data?.roomId ||
          data?.room?.id ||
          data?.room?.room_id;

        console.log("[PA Chat] Extracted chatId:", chatId);
        console.log("[PA Chat] Extracted roomId:", roomId);

        if (!chatId) {
          console.error("[PA Chat] ❌ NO CHAT_ID IN RESPONSE!");
          console.error("[PA Chat] Full response:", data);
          if (!cancelled && attempts < 2) {
            attempts += 1;
            setTimeout(fetchPersonalAssistantChat, 1500);
          }
          return;
        }

        setPersonalRoomId(roomId || null);
        setPersonalChatId(chatId || null);
        localStorage.setItem("assistantChatId", chatId);
        if (roomId) {
          localStorage.setItem("assistantRoomId", roomId);
        }

        console.log("[PA Chat] ✅ State updated");
        console.log("[PA Chat] personalChatId should now be:", chatId);
      } catch (err) {
        console.error("[PA Chat] ❌ Fetch error:", err);
        if (!cancelled && attempts < 2) {
          attempts += 1;
          setTimeout(fetchPersonalAssistantChat, 1500);
        }
      } finally {
        setLoadingChat(false);
      }
    };
    fetchPersonalAssistantChat();
    return () => {
      cancelled = true;
    };
  }, [user?.id, personalChatId]);

  useEffect(() => {
    console.log("[PA Chat State] personalChatId:", personalChatId);
    console.log("[PA Chat State] personalRoomId:", personalRoomId);
  }, [personalChatId, personalRoomId]);

  useEffect(() => {
    if (personalChatId) {
      loadChatMessages();
    }
  }, [personalChatId]);

  const generateInitialCanon = useCallback(async () => {
    console.log("[Canon] Generating initial canon with AI...");
    try {
      console.log("[Canon] API URL:", `${API_BASE_URL}/api/canon/generate`);
      console.log("[Canon] Credentials:", "include");
      const response = await fetch(`${API_BASE_URL}/api/canon/generate`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      console.log("[Canon] Response status:", response.status);
      console.log("[Canon] Response ok:", response.ok);

      const raw = await response.text();
      console.log("[Canon] Raw response text:", raw);

      let data = null;
      try {
        data = raw ? JSON.parse(raw) : null;
      } catch (err) {
        console.error("[Canon] JSON parse error:", err);
        if (response.ok) throw err;
      }

      if (!response.ok) {
        console.error("[Canon] Failed:", response.status, raw);
        throw new Error("Failed to generate canon");
      }

      console.log("[Canon] Response data:", data);
      console.log(
        "[Canon] Data keys:",
        data && typeof data === "object" ? Object.keys(data) : []
      );
      console.log("[Canon] Setting state with data");
      if (!data || typeof data !== "object") {
        console.error("[Canon] Unexpected response shape:", data);
        throw new Error("Invalid canon response");
      }
      if (data?.exists) {
        setCanonicalPlan({
          timeline: data.timeline,
          priorities: data.priorities,
          integrations: data.integrations || {},
          data_stale: data.data_stale || false,
          needs_reconnect: data.needs_reconnect || false,
          last_sync: data.last_sync || data.last_ai_sync || null,
        });
        setRecommendations(data.recommendations || []);
        setLoadedCanon(true);
        setOAuthError(null);
        localStorage.removeItem("canonOAuthError");
        setLastCanonSync(data.last_sync || data.last_ai_sync || null);
      }
    } catch (error) {
      console.error("[Canon] Failed to generate:", error);
    } finally {
      setLoadingBrief(false);
    }
  }, [API_BASE_URL]);

  const performCanonRefresh = useCallback(async () => {
    console.log("[Canon] API URL:", `${API_BASE_URL}/api/canon/refresh`);
    console.log("[Canon] Credentials:", "include");

    const response = await fetch(`${API_BASE_URL}/api/canon/refresh`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
    });

    console.log("[Canon] Response status:", response.status);
    console.log("[Canon] Response ok:", response.ok);

    const raw = await response.text();
    console.log("[Canon] Raw response text:", raw);

    let data = null;
    try {
      data = raw ? JSON.parse(raw) : null;
    } catch (err) {
      console.error("[Canon] JSON parse error:", err);
    }

    return { response, data, raw };
  }, [API_BASE_URL]);

  const loadCanon = useCallback(async ({ skipEmptyCheck = false } = {}) => {
    setLoadingBrief(true);
    try {
      console.log("[Canon] Loading existing canon...");
      console.log("[Canon] API URL:", `${API_BASE_URL}/api/canon`);
      console.log("[Canon] Credentials:", "include");
      const response = await fetch(`${API_BASE_URL}/api/canon`, {
        credentials: "include",
      });
      console.log("[Canon] Response status:", response.status);
      console.log("[Canon] Response ok:", response.ok);

      const raw = await response.text();
      console.log("[Canon] Raw response text:", raw);

      let data = null;
      try {
        data = raw ? JSON.parse(raw) : null;
      } catch (err) {
        console.error("[Canon] JSON parse error:", err);
        if (response.ok) throw err;
      }

      if (!response.ok) {
        if (response.status === 401 && data?.error === "oauth_refresh_failed") {
          const oauthPayload = {
            provider: data?.provider || "google",
            message:
              data?.message || "Please reconnect your accounts in Settings.",
            error: data?.error,
          };
          setOAuthError(oauthPayload);
          localStorage.setItem("canonOAuthError", JSON.stringify(oauthPayload));
          return;
        }

        console.error("[Canon] Failed:", response.status, raw);
        throw new Error("Failed to load canon");
      }

      console.log("[Canon] Response data:", data);
      console.log(
        "[Canon] Data keys:",
        data && typeof data === "object" ? Object.keys(data) : []
      );
      console.log("[Canon] Setting state with data");
      if (!data || typeof data !== "object") {
        console.error("[Canon] Unexpected response shape:", data);
        throw new Error("Invalid canon response");
      }

      if (data.exists === false) {
        console.log("[Canon] First-time user detected, generating initial canon");
        await generateInitialCanon();
        return;
      }

      const timeline = data.timeline || {};
      const priorities = Array.isArray(data.priorities) ? data.priorities : [];
      setLastCanonSync(data.last_sync || data.last_ai_sync || null);
      const isEmpty = !skipEmptyCheck &&
        Object.values(timeline).every((timeframe) => {
          if (!timeframe || typeof timeframe !== "object") return true;
          return Object.values(timeframe).every((section) => {
            if (!Array.isArray(section)) return true;
            return section.length === 0;
          });
        });

      if (isEmpty && priorities.length === 0) {
        console.log("[Canon] Canon exists but is empty, triggering refresh...");
        setOAuthError({
          message: "Your timeline is empty. Refreshing from Gmail and Calendar...",
          error: "empty_canon",
        });

        let refreshResult = null;
        try {
          refreshingRef.current = true;
          setRefreshing(true);
          refreshResult = await performCanonRefresh();
        } catch (err) {
          console.error("[Canon] Refresh error:", err);
          setOAuthError({
            message: "Failed to refresh canon. Please try again.",
            error: "refresh_failed",
          });
          return;
        } finally {
          refreshingRef.current = false;
          setRefreshing(false);
        }

        if (refreshResult.response.status === 401) {
          console.error("[Canon] OAuth error:", refreshResult.data);
          const oauthPayload = {
            provider: refreshResult.data?.provider || "google",
            message:
              refreshResult.data?.message || "Please reconnect your accounts",
            error: refreshResult.data?.error,
          };
          setOAuthError(oauthPayload);
          localStorage.setItem("canonOAuthError", JSON.stringify(oauthPayload));
          return;
        }

        if (!refreshResult.response.ok) {
          console.error(
            "[Canon] Refresh failed:",
            refreshResult.response.status,
            refreshResult.raw
          );
          setOAuthError({
            message: "Failed to refresh canon. Please try again.",
            error: "refresh_failed",
          });
          return;
        }

        setOAuthError(null);
        localStorage.removeItem("canonOAuthError");
        if (loadCanonRef.current) {
          await loadCanonRef.current({ skipEmptyCheck: true });
        }
        return;
      }

      setCanonicalPlan({
        timeline,
        priorities,
        integrations: data.integrations || {},
        data_stale: data.data_stale || false,
        needs_reconnect: data.needs_reconnect || false,
        last_sync: data.last_sync || data.last_ai_sync || null,
      });
      setRecommendations(data.recommendations || []);
      setLoadedCanon(true);
      setOAuthError(null);
      localStorage.removeItem("canonOAuthError");
    } catch (error) {
      console.error("[Canon] Failed to load:", error);
    }
    finally {
      setLoadingBrief(false);
    }
  }, [API_BASE_URL, generateInitialCanon, performCanonRefresh]);

  useEffect(() => {
    loadCanonRef.current = loadCanon;
  }, [loadCanon]);

  useEffect(() => {
    loadCanon();
  }, [loadCanon]);

  const handleRefresh = useCallback(async ({ source = "manual" } = {}) => {
    if (refreshingRef.current) {
      console.log("[Canon] Refresh skipped; already in progress");
      return;
    }

    refreshingRef.current = true;
    setRefreshing(true);
    console.log(
      `[Canon] ${source === "auto" ? "Auto" : "Manual"} refresh triggered`
    );

    try {
      const refreshResult = await performCanonRefresh();

    if (refreshResult.response.status === 401) {
      console.error("[Canon] OAuth error:", refreshResult.data);
      const oauthPayload = {
        provider: refreshResult.data?.provider || "google",
        message:
          refreshResult.data?.message || "Please reconnect your accounts",
        error: refreshResult.data?.error,
      };
      setOAuthError(oauthPayload);
      localStorage.setItem("canonOAuthError", JSON.stringify(oauthPayload));
      return;
    }

      if (!refreshResult.response.ok) {
        console.error(
          "[Canon] Refresh failed:",
          refreshResult.response.status,
          refreshResult.raw
        );
        setOAuthError({
          message: "Failed to refresh canon. Please try again.",
          error: "refresh_failed",
        });
        return;
      }

    console.log("[Canon] Refresh successful:", refreshResult.data);
    setOAuthError(null);
    localStorage.removeItem("canonOAuthError");

    await loadCanon({ skipEmptyCheck: true });
    } catch (err) {
      console.error("[Canon] Refresh error:", err);
      setOAuthError({
        message: "Failed to refresh canon. Please try again.",
        error: "refresh_failed",
      });
    } finally {
      refreshingRef.current = false;
      setRefreshing(false);
    }
  }, [loadCanon, performCanonRefresh]);

  useEffect(() => {
    if (refreshInterval === 0) {
      console.log("[Canon] Auto-refresh disabled by user");
      return;
    }

    if (!refreshInterval || Number.isNaN(refreshInterval)) return;

    console.log(
      `[Canon] Setting up auto-refresh every ${refreshInterval} minutes`
    );

    const intervalMs = refreshInterval * 60 * 1000;
    const timer = setInterval(() => {
      console.log("[Canon] Auto-refresh triggered");
      handleRefresh({ source: "auto" });
    }, intervalMs);

    return () => {
      console.log("[Canon] Clearing auto-refresh timer");
      clearInterval(timer);
    };
  }, [refreshInterval, handleRefresh]);

  const loadChatMessages = async () => {
    if (!personalChatId) return;
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/chats/${personalChatId}/messages`,
        { credentials: "include" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        console.error("[PA] Failed to load assistant messages", {
          status: res.status,
          body: data,
        });
        return;
      }
      const normalizedMsgs = Array.isArray(data)
        ? data
        : Array.isArray(data.messages)
        ? data.messages
        : [];
      console.log("[PA] Assistant messages loaded", {
        count: normalizedMsgs.length,
      });
      setMessagesByChat((prev) => ({
        ...prev,
        [personalChatId]: normalizedMsgs,
      }));
      setCurrentMessages(normalizedMsgs);
      if (normalizedMsgs.length > 0 && !lastSeenAssistantMessageId) {
        const lastId = normalizedMsgs[normalizedMsgs.length - 1]?.id;
        setLastSeenAssistantMessageId(lastId || null);
        setHasNewAssistantMessages(false);
      }
    } catch (err) {
      console.error("Failed to load assistant messages:", err);
    }
  };

  if (loadingUser || loadingChat) {
    return <div className="intelligence-loading">Loading your assistant…</div>;
  }

  if (loadingBrief && !canonicalPlan) {
    return (
      <div className="intelligence-loading">
        <div className="quick-loading">
          <div className="spinner" />
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="intelligence-container">
      <div className="intelligence-layout">
        <div className="assistant-panel">
          <div className="assistant-header">
            <span className="assistant-icon"></span>
            <div className="assistant-title">
              <h2>Parallel</h2>
              <p>Your AI Chief of Staff</p>
            </div>
            {hasNewAssistantMessages && <span className="assistant-unread-dot" />}
          </div>
          <div className="assistant-chat-wrap">
            <ChatPanel
              user={user}
              roomId={personalRoomId}
              chatId={personalChatId}
              initialMessages={currentMessages}
              onMessagesUpdate={(msgs) => {
                setMessagesByChat((prev) => ({
                  ...prev,
                  [personalChatId]: msgs || [],
                }));
                setCurrentMessages(msgs || []);
                if (Array.isArray(msgs) && msgs.length > 0) {
                  const lastMsg = msgs[msgs.length - 1];
                  const lastId = lastMsg?.id;
                  const isAssistant = lastMsg?.role === "assistant";
                  const isProactive = lastMsg?.metadata?.type === "proactive";
                  if (lastId && lastId !== lastSeenAssistantMessageId && (isAssistant || isProactive)) {
                    setHasNewAssistantMessages(true);
                    if (
                      isProactive &&
                      (lastMsg?.metadata?.trigger === "urgent_email" ||
                        lastMsg?.metadata?.trigger === "approaching_deadline")
                    ) {
                      if (toastTimer.current) clearTimeout(toastTimer.current);
                      setToast({ id: lastId, text: "New urgent assistant update" });
                      toastTimer.current = setTimeout(() => setToast(null), 3500);
                    }
                  }
                }
              }}
            />
          </div>
        </div>

        <div className="brief-panel">
          {oAuthError && (
            <div className="oauth-error-banner">
              <div className="error-content">
                <span className="error-icon">⚠️</span>
                <div className="error-text">
                  <strong>Connection Required</strong>
                  <p>{oAuthError.message}</p>
                </div>
                <button
                  className="reconnect-btn"
                  onClick={() => {
                    window.location.href = "/settings";
                  }}
                >
                  Reconnect Accounts
                </button>
                <button
                  className="dismiss-btn"
                  onClick={() => setOAuthError(null)}
                >
                  ✕
                </button>
              </div>
            </div>
          )}
          <DailyBrief
            onHistoryChange={onHistoryChange}
            externalPersonalData={
              loadedCanon
                ? {
                    timeline: canonicalPlan?.timeline || {},
                    priorities: canonicalPlan?.priorities || [],
                    integrations: canonicalPlan?.integrations || {},
                    data_stale: canonicalPlan?.data_stale || false,
                    needs_reconnect: canonicalPlan?.needs_reconnect || false,
                    last_sync: canonicalPlan?.last_sync || null,
                  }
                : null
            }
            externalRecommendations={loadedCanon ? recommendations : null}
            externalLoading={loadingBrief}
            externalOnRefresh={handleRefresh}
            externalRefreshing={refreshing}
            externalReloadCanon={loadCanon}
            externalRefreshInterval={refreshInterval}
            externalLastSync={lastCanonSync}
          />
        </div>
      </div>

      {toast && <div className="intelligence-toast">{toast.text}</div>}
    </div>
  );
}
