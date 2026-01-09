import { useMemo, useState, useEffect, useCallback, useRef } from "react";
import "./ChatPanel.css";
import ChatBubble from "./ChatBubble";
import NotificationBanner from "./NotificationBanner";
import { API_BASE_URL } from "../config";
import { getUserAgent, askInChat } from "../lib/tasksApi";
import { searchRAG, formatRAGContext } from "../api/ragApi";
import { shouldUseRAG, getRAGTriggerReason } from "../utils/ragTriggers";
import { logger } from "../utils/logger";
import { getUnreadCount } from "../api/notificationApi";
import ContextUsedDrawer from "./ContextUsedDrawer";

export default function ChatPanel({
  user,
  roomId,
  chatId,
  initialMessages = [],
  onMessagesUpdate = null,
}) {
  logger.debug("[ChatPanel] Rendered with:", {
    chatId,
    roomId,
    user: user?.email || user?.name || user?.id,
    hasInitialMessages: (initialMessages?.length || 0) > 0,
  });

  const greeting = useMemo(
    () => ({
      sender: "ai",
      text: `Hey ${user?.name || "there"} — how can I help today?`,
    }),
    [user?.name]
  );
  
  const [messages, setMessages] = useState([]);
  const [contextByMsgId, setContextByMsgId] = useState({});
  const [selectedPreviewMsgId, setSelectedPreviewMsgId] = useState(null);
  const previewToggleKey = "DEBUG_CONTEXT_PREVIEW";
  const defaultPreviewEnabled =
    (import.meta.env?.DEV && localStorage.getItem(previewToggleKey) !== "0") ||
    localStorage.getItem(previewToggleKey) === "1";
  const [previewEnabled, setPreviewEnabled] = useState(defaultPreviewEnabled);
  const [sendError, setSendError] = useState(null);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState("");
  const [roomError, setRoomError] = useState("");
  const [_agentId, setAgentId] = useState(null);
  const [teamUpdatesCount, setTeamUpdatesCount] = useState(0);
  const [teamSummary, setTeamSummary] = useState(null);
  const [showTeamSummary, setShowTeamSummary] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [uploadPreviews, setUploadPreviews] = useState([]);
  const [ragInfo, setRagInfo] = useState(null);
  const fileInputRef = useRef(null);
  const ragTimeoutRef = useRef(null);
  const lastChatIdRef = useRef(null);
  const messagesInitialized = useRef(false);

  useEffect(() => {
    logger.debug("[DEBUG] chatId:", chatId);
    logger.debug("[DEBUG] roomId:", roomId);
    logger.debug("[DEBUG] user:", user);
    logger.debug("[DEBUG] input disabled?", !chatId && !roomId);
  }, [chatId, roomId, user]);

  useEffect(() => {
    logger.debug("[ChatPanel] messages:", messages);
  }, [messages]);

  useEffect(() => {
    logger.debug("[ChatPanel] input:", input);
  }, [input]);

  useEffect(() => {
    return () => {
      if (ragTimeoutRef.current) {
        clearTimeout(ragTimeoutRef.current);
      }
    };
  }, []);

  const scheduleClearRagInfo = useCallback(() => {
    if (ragTimeoutRef.current) {
      clearTimeout(ragTimeoutRef.current);
    }
    ragTimeoutRef.current = setTimeout(() => setRagInfo(null), 3000);
  }, []);

  // TEMPORARILY DISABLED FOR DEBUGGING:
  // useEffect(() => {
  //   const timer = setTimeout(() => {
  //     if (!chatId && !roomId) {
  //       console.error("[ChatPanel] Chat not loaded after 2s. State:", {
  //         chatId,
  //         roomId,
  //         user,
  //       });
  //       setStatus("Failed to load chat. Please refresh the page.");
  //     }
  //   }, 2000);
  //
  //   return () => clearTimeout(timer);
  // }, [chatId, roomId, user]);

  const setMessagesAndNotify = useCallback(
    (updater, notify = true) => {
      setMessages((prev) => {
        const nextValue = typeof updater === "function" ? updater(prev) : updater;
        const next = nextValue ?? [];
        if (notify && typeof onMessagesUpdate === "function") {
          if (onMessagesUpdate.length >= 2) {
            onMessagesUpdate(chatId, next);
          } else {
            onMessagesUpdate(next);
          }
        }
        return next;
      });
    },
    [chatId, onMessagesUpdate]
  );

  // Fetch user's agent ID on mount
  useEffect(() => {
    if (!user?.id) return;
    
    let cancelled = false;
    const loadAgent = async () => {
      try {
        const data = await getUserAgent(user.id);
        if (cancelled) return;
        
        const nextAgentId = data?.agent_id || data?.id;
        setAgentId(nextAgentId);
      } catch (err) {
        if (!cancelled) {
          logger.error("[ChatPanel] Failed to load agent", err);
        }
      }
    };

    loadAgent();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  // Poll unread counts for team updates
  useEffect(() => {
    let cancelled = false;
    const fetchUnread = async () => {
      try {
        const count = await getUnreadCount();
        if (cancelled) return;
        setTeamUpdatesCount(count);
      } catch {
        // silently fail
      }
    };
    fetchUnread();
    const interval = setInterval(fetchUnread, 30000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  const handleViewTeamUpdates = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/notifications/team-updates/summary`, {
        credentials: "include",
      });
      if (!res.ok) return;
      const data = await res.json();
      setTeamSummary(data || {});
      setShowTeamSummary(true);
      setTeamUpdatesCount(0);
    } catch (err) {
      logger.error("Failed to load team updates summary", err);
    }
  };

  const handleNotificationSummary = async (notificationData) => {
    // Build a summary prompt for the LLM
    const notifications = notificationData.notifications || [];
    const { total, urgentCount, byType } = notificationData;

    // Create a structured summary for the LLM
    const summaryLines = [
      `You have ${total} notification${total !== 1 ? 's' : ''}${urgentCount > 0 ? `, including ${urgentCount} urgent` : ''}.`,
      "",
    ];

    // Group by type
    Object.entries(byType).forEach(([type, notifs]) => {
      summaryLines.push(`**${type}** (${notifs.length}):`);
      notifs.slice(0, 3).forEach(n => {
        summaryLines.push(`- ${n.title || n.message || 'Notification'}`);
      });
      if (notifs.length > 3) {
        summaryLines.push(`  ...and ${notifs.length - 3} more`);
      }
      summaryLines.push("");
    });

    summaryLines.push("Would you like me to explain any of these in detail?");

    // Send as an AI message in the chat
    const aiMessage = {
      sender: "ai",
      text: summaryLines.join("\n"),
      role: "assistant",
    };

    setMessagesAndNotify((prev) => [...prev, aiMessage]);
  };

  // OPTIMIZED: Handle messages when chat/initialMessages change
  // KEY FIX: Only clear messages when actually switching chats, not on every render
  useEffect(() => {
    const chatChanged = lastChatIdRef.current !== chatId;
    
    if (chatChanged) {
      lastChatIdRef.current = chatId;
      messagesInitialized.current = false;
    }

    // No chat selected - show greeting
    if (!chatId) {
      setMessagesAndNotify([greeting], false);
      messagesInitialized.current = true;
      return;
    }

    // Have messages to display
    if (Array.isArray(initialMessages) && initialMessages.length > 0) {
      // Simple mapping - no complex filtering to avoid race conditions
      const mapped = initialMessages.map((m) => ({
        sender: m.role === "user" ? "user" : "ai",
        text: m.content || m.text || "",
        role: m.role,
      }));

      setMessagesAndNotify(mapped, false);
      messagesInitialized.current = true;
    } else if (chatChanged && !messagesInitialized.current) {
      // Only clear on actual chat switch, not on re-renders
      setMessagesAndNotify([], false);
      messagesInitialized.current = true;
    }
  }, [chatId, initialMessages, greeting, setMessagesAndNotify]);

  // SSE event listener for status updates
  const formatStatus = useMemo(
    () => ({
      ask_received: ({ meta }) => `Ask received (${meta?.mode || "team"})`,
      routing_agent: ({ meta }) => `Routing to ${meta?.agent || "agent"}`,
      agent_reply: ({ meta }) => `Reply from ${meta?.agent || "agent"}`,
      team_fanout_start: () => "Querying teammates...",
      synthesizing: () => "Synthesizing responses...",
      synthesis_complete: () => "Synthesis complete",
    }),
    []
  );

  useEffect(() => {
    if ((!roomId && !chatId) || !user?.id) return;

    const params = new URLSearchParams();
    if (chatId) params.set("chat_id", chatId);
    if (roomId) params.set("room_id", roomId);
    params.set("user_id", user.id);

    const url = `${API_BASE_URL}/api/events?${params.toString()}`;
    const source = new EventSource(url);

    source.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === "status") {
          const formatter = formatStatus[data.step];
          const text = formatter ? formatter(data) : data.step;
          setStatus(text);
        } else if (data.type === "error") {
          setStatus(`Error: ${data.message}`);
        }
      } catch (err) {
        logger.error("Error parsing event", err);
      }
    };

    source.onerror = () => {
      setStatus("Disconnected from backend");
    };

    return () => source.close();
  }, [formatStatus, roomId, chatId, user?.id]);

  // Guard: Don't render until user is loaded
  if (!user) {
    return (
      <div className="chat-wrapper">
        <div className="chat-scroll">
          <div className="status-bubble">Loading your workspace…</div>
        </div>
      </div>
    );
  }

  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setSelectedFiles(files);

    const previews = [];
    files.forEach((file) => {
      if (file.type.startsWith("image/")) {
        const reader = new FileReader();
        reader.onload = (event) => {
          previews.push({
            type: "image",
            url: event.target?.result,
            name: file.name,
          });
          setUploadPreviews([...previews]);
        };
        reader.readAsDataURL(file);
      } else {
        previews.push({
          type: "file",
          name: file.name,
          size: `${(file.size / 1024).toFixed(1)} KB`,
        });
        setUploadPreviews([...previews]);
      }
    });
  };

  const removeFile = (index) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
    setUploadPreviews((prev) => prev.filter((_, i) => i !== index));
  };

  async function send() {
    if (!input.trim() && selectedFiles.length === 0) return;

    if (!chatId && !roomId) {
      setRoomError("No chat is available yet. Try again in a moment.");
      setStatus("Waiting for chat to be ready…");
      return;
    }

    const userMessage = {
      sender: "user",
      text:
        input ||
        (selectedFiles.length > 0
          ? `[Uploaded ${selectedFiles.length} file(s)]`
          : ""),
      role: "user",
      user_id: user.id,
      sender_id: `user:${user.id}`,
    };
    
    setMessagesAndNotify((prev) => [...prev, userMessage]);
    const currentInput = input;
    const currentFiles = selectedFiles;
    const trimmedInput = currentInput.trim();
    setInput("");
    setSelectedFiles([]);
    setUploadPreviews([]);

    try {
      let ragContext = null;
      let usedRAG = false;

      if (trimmedInput && shouldUseRAG(trimmedInput)) {
        if (roomId) {
          const reason = getRAGTriggerReason(trimmedInput);
          usedRAG = true;
          setRagInfo({ status: "searching", reason });

          try {
            const ragResults = await searchRAG(roomId, trimmedInput, 10);
            const results =
              ragResults?.results ||
              ragResults?.items ||
              ragResults?.matches ||
              [];

            if (results.length > 0) {
              ragContext = formatRAGContext(results);
              setRagInfo({
                status: "found",
                count: results.length,
                reason,
              });
            } else {
              setRagInfo({ status: "none", reason });
            }
          } catch (err) {
            logger.error("[Chat] RAG search failed:", err);
            setRagInfo({ status: "none", reason: "History search failed" });
          } finally {
            scheduleClearRagInfo();
          }
        } else {
          logger.debug("[Chat] RAG skipped: no roomId available");
        }
      } else {
        setRagInfo(null);
      }

      const messageContent = ragContext
        ? `${ragContext}\n\n<user_query>\n${currentInput}\n</user_query>`
        : currentInput;

      setStatus("Sending to backend...");
      const targetChatId = chatId || roomId;
      const payload = {
        user_id: user.id,
        user_name: user.name,
        content: messageContent,
        chat_id: chatId || undefined,
        room_id: roomId || undefined,
        mode: "team",
      };

      // Note: file uploads are not supported in askInChat; keep existing logic if needed later
      if (currentFiles.length > 0) {
        logger.error("[ChatSend] File uploads not supported in askInChat path");
        throw new Error("File uploads not supported in ask");
      }

      const data = await askInChat(targetChatId, payload, {
        includeContextPreview: previewEnabled,
      });

      // Backend returns full conversation including user message + assistant response
      // We've already added user message optimistically, so just add assistant response
      const responseMessages = Array.isArray(data)
        ? data
        : Array.isArray(data?.messages)
        ? data.messages
        : [];
      const serverMessages = responseMessages.filter(
        (m) => m.role === "assistant"
      );
      
      if (serverMessages.length > 0) {
        const lastAssistant = serverMessages[serverMessages.length - 1];
        const clientMsgId = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
        const assistantMsg = { 
          sender: "ai", 
          text: lastAssistant.content, 
          role: "assistant",
          id: clientMsgId,
          metadata: usedRAG ? { usedRAG: true } : undefined,
        };
        
        // notify=true updates Dashboard so it doesn't need to refetch
        setMessagesAndNotify((prev) => [...prev, assistantMsg], true);
        if (data?.context_preview) {
          setContextByMsgId((prev) => ({
            ...prev,
            [clientMsgId]: data.context_preview,
          }));
          setSelectedPreviewMsgId(clientMsgId);
        }
      } else {
        // Fallback if no assistant message
        setMessagesAndNotify((prev) => [
          ...prev,
          { sender: "ai", text: "Okay, noted.", role: "assistant" },
        ], true);
      }
      
      setStatus("");
      setSendError(null);
    } catch (err) {
      setStatus(`Error: ${err?.message || "Request failed"}`);
      setSendError(err?.message || "Request failed");
      setMessagesAndNotify((prev) => [
        ...prev,
        { sender: "ai", text: "Something went wrong. Try again." },
      ], true);
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault();
    send();
  };

  return (
    <div className="chat-wrapper">
      <div className="chat-scroll">
        {messages.map((m, i) => (
          <ChatBubble
            key={i}
            sender={m.sender}
            text={m.text}
            metadata={m.metadata}
          />
        ))}
        {roomError && (
          <div className="status-bubble error">
            <span>{roomError}</span>
          </div>
        )}
        {status && (
          <div className="status-bubble">
            <span>{status}</span>
            <span className="status-dots">
              <span></span>
              <span></span>
              <span></span>
            </span>
          </div>
        )}
        {sendError && (
          <div className="status-bubble error">
            <span>Send failed ({sendError}) — check console/network</span>
          </div>
        )}
      </div>

      <ContextUsedDrawer
        preview={selectedPreviewMsgId ? contextByMsgId[selectedPreviewMsgId] : null}
        disabled={!previewEnabled}
        assistantMessages={messages
          .map((m, idx) => ({
            id: m.id || `${idx}`,
            snippet: (m.text || "").slice(0, 40) || "Assistant response",
            role: m.role,
          }))
          .filter((m) => m.role === "assistant")}
        selectedMessageId={selectedPreviewMsgId}
        onSelectMessage={(id) => setSelectedPreviewMsgId(id)}
      />

      {/* Notification Banner - shows above input but outside sticky container */}
      <NotificationBanner
        user={user}
        onRequestSummary={handleNotificationSummary}
      />

      <form className="input-container" onSubmit={handleSubmit}>

        <div style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "flex-end", marginBottom: 6, gap: 8 }}>
          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}>
            <input
              type="checkbox"
              checked={previewEnabled}
              onChange={(e) => {
                const next = e.target.checked;
                setPreviewEnabled(next);
                try {
                  localStorage.setItem(previewToggleKey, next ? "1" : "0");
                } catch {
                  // ignore
                }
              }}
            />
            Include context preview
          </label>
        </div>

        {teamUpdatesCount > 0 && (
          <div
            className="team-updates-banner"
            onClick={handleViewTeamUpdates}
            style={{
              width: "100%",
              marginBottom: 8,
              padding: "10px 12px",
              borderRadius: 8,
              background: "#eef2ff",
              color: "#1e3a8a",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            📬 {teamUpdatesCount} new team updates - Click to see summary →
          </div>
        )}
        {showTeamSummary && teamSummary && (
          <div
            className="team-updates-summary"
            style={{
              width: "100%",
              marginBottom: 8,
              padding: "12px",
              border: "1px solid #e5e7eb",
              borderRadius: 10,
              background: "#fff",
              boxShadow: "0 6px 18px rgba(0,0,0,0.06)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong>Team updates summary</strong>
              <button
                type="button"
                onClick={() => setShowTeamSummary(false)}
                style={{
                  border: "none",
                  background: "transparent",
                  cursor: "pointer",
                  fontSize: 14,
                }}
                aria-label="Close summary"
              >
                ✕
              </button>
            </div>
            <p style={{ marginTop: 6, marginBottom: 0 }}>
              {teamSummary.summary || "No summary available."}
            </p>
          </div>
        )}
        {ragInfo && (
          <div className={`rag-indicator rag-${ragInfo.status}`}>
            {ragInfo.status === "searching" && (
              <>
                <span className="rag-spinner">🔍</span>
                <span>{ragInfo.reason}...</span>
              </>
            )}
            {ragInfo.status === "found" && (
              <>
                <span className="rag-icon">✓</span>
                <span>
                  Found {ragInfo.count} relevant messages from history
                </span>
              </>
            )}
            {ragInfo.status === "none" && (
              <>
                <span className="rag-icon">ℹ️</span>
                <span>No relevant history found - using recent context</span>
              </>
            )}
          </div>
        )}
        {uploadPreviews.length > 0 && (
          <div className="file-previews">
            {uploadPreviews.map((preview, index) => (
              <div key={index} className="file-preview-item">
                {preview.type === "image" ? (
                  <img
                    src={preview.url}
                    alt={preview.name}
                    className="preview-image"
                  />
                ) : (
                  <div className="preview-file">
                    📄 {preview.name}
                    <span className="file-size">{preview.size}</span>
                  </div>
                )}
                <button
                  type="button"
                  className="remove-file-btn"
                  onClick={() => removeFile(index)}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="input-row">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileSelect}
            accept="image/*,.pdf,.txt,.md,.csv,.json,.py,.js,.jsx,.ts,.tsx,.html,.css"
            multiple
            style={{ display: "none" }}
          />
          <button
            type="button"
            className="attach-btn"
            onClick={() => fileInputRef.current?.click()}
            disabled={!chatId}
          >
            📎
          </button>
          <input
            className="chat-input"
            placeholder="Ask Parallel OS..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={!chatId}
          />
          <button
            type="submit"
            className="chat-send"
            disabled={
              (!input.trim() && selectedFiles.length === 0) || !chatId
            }
          >
            Send
          </button>
        </div>
      </form>
    </div>
  );
}
