import { useEffect, useRef, useState } from "react";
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
  const [loadingBrief, setLoadingBrief] = useState(false);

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

  const fetchBrief = async (forceRefresh = false) => {
    setLoadingBrief(true);
    try {
      const endpoint = forceRefresh
        ? "/api/brief/daily?force=true&quick_load=false"
        : "/api/brief/daily?quick_load=true";

      const response = await fetch(`https://api.parallelos.ai${endpoint}`, {
        credentials: "include",
      });
      const data = await response.json();
      setCanonicalPlan(data?.canonical || null);
      setRecommendations(data?.recommendations || []);

      if (data?.cached) {
        console.log("[Brief] Loaded from cache (no AI regeneration)");
      } else {
        console.log("[Brief] Regenerated with AI");
      }
    } catch (error) {
      console.error("Failed to fetch brief:", error);
    } finally {
      setLoadingBrief(false);
    }
  };

  useEffect(() => {
    fetchBrief(false); // quick load on mount
  }, []);

  const handleRefresh = () => fetchBrief(true);

  const loadChatMessages = async () => {
    if (!personalChatId) return;
    try {
      const res = await fetch(
        `https://api.parallelos.ai/api/chats/${personalChatId}/messages`,
        { credentials: "include" }
      );
      const msgs = await res.json();
      const normalizedMsgs = Array.isArray(msgs) ? msgs : [];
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

  return (
    <div className="intelligence-container">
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
              disabled={loadingBrief}
              title="Force regenerate brief"
            >
              {loadingBrief ? "Refreshing…" : "Force Refresh"}
            </button>
          </div>
          <DailyBrief onHistoryChange={onHistoryChange} />
        </div>
      </div>

      {toast && <div className="intelligence-toast">{toast.text}</div>}
    </div>
  );
}
