import { useEffect, useRef, useState } from "react";
import "./Intelligence.css";
import ChatPanel from "../components/ChatPanel";
import DailyBrief from "./DailyBrief";
import { API_BASE_URL } from "../config";
import OnboardingOverlay from "../components/onboarding/OnboardingOverlay";

export default function Intelligence({ onHistoryChange = () => {} }) {
  const [user, setUser] = useState(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardingStatus, setOnboardingStatus] = useState(null);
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
  const [isFirstTimeUser, setIsFirstTimeUser] = useState(false);
  const [loadedCanon, setLoadedCanon] = useState(false);

  useEffect(() => {
    const loadMe = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/me`, { credentials: "include" });
        if (!res.ok) throw new Error("Not authenticated");
        const data = await res.json();
        setUser({ id: data.id, name: data.name || data.email || "You" });
      } catch (err) {
        console.error("Failed to load user", err);
      } finally {
        setLoadingUser(false);
      }
    };
    loadMe();
  }, []);

  const checkOnboardingStatus = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/onboarding/status`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to load onboarding status");
      const data = await res.json();
      setOnboardingStatus(data);
      if (!data.onboarding_complete) {
        setShowOnboarding(true);
      }
    } catch (err) {
      console.error("Failed to check onboarding status", err);
    }
  };

  useEffect(() => {
    const fetchPersonalAssistantChat = async () => {
      try {
        const response = await fetch("https://api.parallelos.ai/api/assistant/chat", {
          credentials: "include",
        });
        const data = await response.json();
        setPersonalRoomId(data.room_id);
        setPersonalChatId(data.chat_id);
      } catch (err) {
        console.error("Failed to fetch personal assistant chat:", err);
      } finally {
        setLoadingChat(false);
      }
    };
    fetchPersonalAssistantChat();
  }, []);

  useEffect(() => {
    if (personalChatId) {
      loadChatMessages();
    }
  }, [personalChatId]);

  const generateInitialCanon = async () => {
    console.log("[Canon] Generating initial canon with AI...");
    try {
      const response = await fetch("https://api.parallelos.ai/api/canon/generate", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      if (!response.ok) throw new Error("Failed to generate canon");
      const data = await response.json();
      if (data?.exists) {
        setCanonicalPlan({ timeline: data.timeline, priorities: data.priorities });
        setRecommendations(data.recommendations || []);
        setIsFirstTimeUser(false);
      }
    } catch (error) {
      console.error("[Canon] Failed to generate:", error);
    } finally {
      setLoadingBrief(false);
    }
  };

  const loadCanon = async () => {
    setLoadingBrief(true);
    try {
      console.log("[Canon] Loading existing canon...");
      const response = await fetch("https://api.parallelos.ai/api/canon", {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to load canon");
      const data = await response.json();
      console.log("[Canon] Loaded:", data);

      if (data.exists === false) {
        console.log("[Canon] First-time user detected, generating initial canon");
        setIsFirstTimeUser(true);
        await generateInitialCanon();
      } else {
        setCanonicalPlan({ timeline: data.timeline, priorities: data.priorities });
        setRecommendations(data.recommendations || []);
        setIsFirstTimeUser(false);
        setLoadingBrief(false);
        setLoadedCanon(true);
      }
    } catch (error) {
      console.error("[Canon] Failed to load:", error);
      setLoadingBrief(false);
    }
  };

  useEffect(() => {
    loadCanon();
    checkOnboardingStatus();
  }, []);

  const handleRefresh = async () => {
    console.log("[Canon] Manual refresh requested");
    setRefreshing(true);
    try {
      const response = await fetch("https://api.parallelos.ai/api/canon/refresh", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      if (!response.ok) throw new Error("Failed to refresh");
      const data = await response.json();
      console.log(`[Canon] Added ${data.recommendations_added} new recommendations`);
      await loadCanon();
    } catch (error) {
      console.error("[Canon] Failed to refresh:", error);
    } finally {
      setRefreshing(false);
    }
  };

  const handleOnboardingComplete = async () => {
    setShowOnboarding(false);
    setOnboardingStatus((prev) => ({ ...(prev || {}), onboarding_complete: true }));
    await loadCanon();
    await checkOnboardingStatus();
  };

  const handleOnboardingSkip = async () => {
    try {
      await fetch(`${API_BASE_URL}/api/onboarding/skip`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
    } catch (err) {
      console.error("Failed to mark onboarding skip", err);
    } finally {
      setShowOnboarding(false);
      setOnboardingStatus((prev) => ({ ...(prev || {}), onboarding_complete: true }));
    }
  };

  const loadChatMessages = async () => {
    if (!personalChatId) return;
    try {
      const res = await fetch(
        `https://api.parallelos.ai/api/chats/${personalChatId}/messages`,
        { credentials: "include" }
      );
      const data = await res.json();
      const normalizedMsgs = Array.isArray(data.messages) ? data.messages : [];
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

  if (loadingBrief && isFirstTimeUser) {
    return (
      <div className="intelligence-loading">
        <div className="quick-loading">
          <div className="spinner" />
          <h3>Setting up your workspace...</h3>
          <p className="loading-subtitle">Analyzing your emails and calendar</p>
          <p className="loading-note">This only happens once • Takes ~30 seconds</p>
        </div>
      </div>
    );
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
      {showOnboarding && (
        <OnboardingOverlay
          user={user}
          onComplete={handleOnboardingComplete}
          onSkip={handleOnboardingSkip}
        />
      )}
      <div className="intelligence-layout">
        <div className="assistant-panel">
          <div className="assistant-header">
            <span className="assistant-icon">⭐</span>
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
          <div style={{ display: "flex", justifyContent: "flex-end", padding: "8px 12px" }}>
            <button
              className="auth-button"
              style={{ width: "auto", padding: "8px 12px" }}
              onClick={handleRefresh}
              disabled={refreshing}
              title="Force regenerate brief"
            >
              {refreshing ? "Refreshing…" : "Refresh"}
            </button>
          </div>
          <DailyBrief
            onHistoryChange={onHistoryChange}
            externalPersonalData={
              loadedCanon
                ? {
                    timeline: canonicalPlan?.timeline || {},
                    priorities: canonicalPlan?.priorities || [],
                  }
                : null
            }
            externalRecommendations={loadedCanon ? recommendations : null}
            externalLoading={loadingBrief}
            externalOnRefresh={handleRefresh}
            externalRefreshing={refreshing}
            externalReloadCanon={loadCanon}
            onboardingStatus={onboardingStatus}
            onOpenOnboarding={() => setShowOnboarding(true)}
          />
        </div>
      </div>

      {toast && <div className="intelligence-toast">{toast.text}</div>}
    </div>
  );
}
