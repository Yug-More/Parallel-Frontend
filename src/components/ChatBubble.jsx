import "./ChatBubble.css";
import { motion } from "framer-motion";
import { useMemo } from "react";
import { marked } from "marked";
import DOMPurify from "dompurify";

export default function ChatBubble({ sender, text, metadata }) {
  const isUser = sender === "user";
  const isProactive = metadata?.type === "proactive";

  const html = useMemo(() => {
    const rendered = marked.parse(text || "", { breaks: true });
    return DOMPurify.sanitize(rendered);
  }, [text]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className={`chat-bubble ${isUser ? "user-bubble" : "ai-bubble"}`}
    >
      {!isUser && isProactive && (
        <div className="proactive-label">⚡ Proactive</div>
      )}
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </motion.div>
  );
}
