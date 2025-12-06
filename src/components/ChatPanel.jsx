import { useMemo, useState, useEffect, useCallback } from "react";
import "./ChatPanel.css";
import ChatBubble from "./ChatBubble";
import { API_BASE_URL } from "../config";

export default function ChatPanel({
  user,
  roomId,
  chatId,
  initialMessages = [],
  onMessagesUpdate = null,
}) {
  const greeting = useMemo(
    () => ({
      sender: "ai",
      text: `Hey ${user?.name || "there"} — how can I help today?`,
    }),
    [user?.name]
  );
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [status, setStatus] = useState("");
  const [roomError, setRoomError] = useState("");

  const setMessagesAndNotify = useCallback(
    (updater, notify = true) => {
      setMessages((prev) => {
        const nextValue = typeof updater === "function" ? updater(prev) : updater;
        const next = nextValue ?? [];
        if (notify && typeof onMessagesUpdate === "function") {
          onMessagesUpdate(next);
        }
        return next;
      });
    },
    [onMessagesUpdate]
  );

  // Replace history when chat changes
  useEffect(() => {
    console.log(
      "[ChatPanel] Chat/messages changed - chatId:",
      chatId,
      "initialMessages:",
      initialMessages?.length || 0
    );

    // ALWAYS clear / reset when chatId changes
    if (!chatId) {
      console.log("[ChatPanel] No chat selected, showing greeting");
      setMessagesAndNotify([greeting], false);
      return;
    }

    if (Array.isArray(initialMessages) && initialMessages.length > 0) {
      console.log("[ChatPanel] Received", initialMessages.length, "messages from backend");
      
      // Filter to only current user's messages
      // Backend should have added user_id field to all messages
      const filtered = initialMessages.filter((m) => {
        // If backend added user_id, use that (simplest)
        if (m.user_id) {
          const matches = m.user_id === user?.id;
          console.log(`[ChatPanel] Message user_id=${m.user_id}, current user=${user?.id}, match=${matches}`);
          return matches;
        }
        
        // Fallback: Check sender_id for user messages
        if (m.role === 'user') {
          const sender = m.sender_id || '';
          const senderUserId = sender.startsWith('user:') ? sender.replace('user:', '') : null;
          const matches = senderUserId === user?.id;
          console.log(`[ChatPanel] User message from ${senderUserId}, current user=${user?.id}, match=${matches}`);
          return matches;
        }
        
        // For assistant messages without user_id, show all (temporary)
        // This shouldn't happen if backend is correctly adding user_id
        console.log(`[ChatPanel] Assistant message without user_id - showing (role=${m.role})`);
        return m.role === 'assistant' || m.role === 'system';
      });
      
      console.log("[ChatPanel] Filtered to", filtered.length, "messages for user", user?.id);
      
      if (filtered.length === 0) {
        console.warn("[ChatPanel] No messages passed filter! Check if backend is adding user_id field");
        console.log("[ChatPanel] Sample message:", initialMessages[0]);
      }

      // Map server format to UI format
      const mapped = filtered.map((m) => ({
        sender: m.role === "user" ? "user" : "ai",
        text: m.content || m.text || "",
        role: m.role,
      }));

      setMessagesAndNotify(mapped, false);
    } else {
      // Chat selected but no messages yet - CLEAR to show loading state
      console.log("[ChatPanel] No messages or waiting for messages, clearing");
      setMessagesAndNotify([], false);
    }
  }, [chatId, initialMessages, greeting, user?.id, setMessagesAndNotify]);

  // If user isn't loaded yet, just show a placeholder
  if (!user) {
    return (
      <div className="chat-wrapper">
        <div className="status-bubble">Loading your workspace…</div>
      </div>
    );
  }

  async function send() {
    if (!input.trim()) return;

    if (!chatId && !roomId) {
      setRoomError("No chat is available yet. Try again in a moment.");
      setStatus("Waiting for chat to be ready…");
      return;
    }

    const userMessage = { sender: "user", text: input };
    setMessagesAndNotify((prev) => [...prev, userMessage]);
    setInput("");
    setTyping(true);

    try {
      setStatus("Sending to backend...");
      const target = chatId
        ? `${API_BASE_URL}/api/chats/${chatId}/ask`
        : `${API_BASE_URL}/api/rooms/${roomId}/ask`;
      const res = await fetch(target, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          user_id: user.id,
          user_name: user.name,
          content: userMessage.text,
          chat_id: chatId || undefined,
          room_id: roomId || undefined,
          mode: "team",
        }),
      });

      if (!res.ok) {
        const detail = await res.json().catch(() => ({}));
        const msg = detail?.detail || `Request failed (${res.status})`;
        console.error("Ask failed", res.status, msg);
        throw new Error(typeof msg === "string" ? msg : JSON.stringify(msg));
      }

      const data = await res.json();
      const serverMessages = (data.messages || []).map((m) => ({
        sender: m.sender_name || m.sender_id || "agent",
        text: m.content,
        role: m.role,
      }));

      // Prefer coordinator / final assistant only
      const reversed = [...serverMessages].reverse();
      const coordinator = reversed.find((m) =>
        (m.sender || "").toLowerCase().includes("coordinator")
      );
      const lastAssistant = reversed.find((m) => m.role === "assistant");
      const assistantMsg = coordinator || lastAssistant;

      setMessagesAndNotify((prev) => [
        ...prev,
        assistantMsg || { sender: "agent", text: "Okay, noted.", role: "assistant" },
      ]);
      setStatus("");
    } catch (err) {
      setStatus(`Error: ${err?.message || "Request failed"}`);
      setMessagesAndNotify((prev) => [
        ...prev,
        { sender: "ai", text: "Something went wrong. Try again." },
      ]);
    } finally {
      setTyping(false);
    }
  }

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
        console.error("Error parsing event", err);
      }
    };

    source.onerror = () => {
      setStatus("Disconnected from backend");
    };

    return () => source.close();
  }, [formatStatus, roomId, chatId, user.id]);

  const handleSubmit = (e) => {
    e.preventDefault();
    send();
  };

  return (
    <div className="chat-wrapper">
      <div className="chat-scroll">
        {messages.map((m, i) => (
          <ChatBubble key={i} sender={m.sender} text={m.text} />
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
      </div>

      <form className="input-container" onSubmit={handleSubmit}>
        <input
          className="chat-input"
          placeholder="Ask Parallel OS..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={!chatId && !roomId}
        />
        <button type="submit" className="chat-send" disabled={!chatId && !roomId}>
          Send
        </button>
      </form>
    </div>
  );
}
