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
  const [loadingBrief, setLoadingBrief] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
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

  useEffect(() => {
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
        const chatId = data?.chat_id || data?.id;
        const roomId = data?.room_id;

        console.log("[PA Chat] Extracted chatId:", chatId);
        console.log("[PA Chat] Extracted roomId:", roomId);

        if (!chatId) {
          console.error("[PA Chat] ❌ NO CHAT_ID IN RESPONSE!");
          console.error("[PA Chat] Full response:", data);
          return;
        }

        setPersonalRoomId(roomId || null);
        setPersonalChatId(chatId || null);

        console.log("[PA Chat] ✅ State updated");
        console.log("[PA Chat] personalChatId should now be:", chatId);
      } catch (err) {
        console.error("[PA Chat] ❌ Fetch error:", err);
      } finally {
        setLoadingChat(false);
      }
    };
    fetchPersonalAssistantChat();
  }, []);

  useEffect(() => {
    console.log("[PA Chat State] personalChatId:", personalChatId);
    console.log("[PA Chat State] personalRoomId:", personalRoomId);
  }, [personalChatId, personalRoomId]);

  useEffect(() => {
    if (personalChatId) {
      loadChatMessages();
    }
  }, [personalChatId]);

  const generateInitialCanon = async () => {
    console.log("[Canon] Generating initial canon with AI...");
    try {
      const response = await fetch(`${API_BASE_URL}/api/canon/generate`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      if (!response.ok) throw new Error("Failed to generate canon");
      const data = await response.json();
      if (data?.exists) {
        setCanonicalPlan({ timeline: data.timeline, priorities: data.priorities });
        setRecommendations(data.recommendations || []);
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
      const response = await fetch(`${API_BASE_URL}/api/canon`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to load canon");
      const data = await response.json();
      console.log("[Canon] Loaded:", data);

      if (data.exists === false) {
        console.log("[Canon] First-time user detected, generating initial canon");
        await generateInitialCanon();
      } else {
        setCanonicalPlan({ timeline: data.timeline, priorities: data.priorities });
        setRecommendations(data.recommendations || []);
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
  }, []);

  const handleRefresh = async () => {
    console.log("[Canon] Manual refresh requested");
    setRefreshing(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/canon/refresh`, {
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
          />
        </div>
      </div>

      {toast && <div className="intelligence-toast">{toast.text}</div>}
    </div>
  );
}
