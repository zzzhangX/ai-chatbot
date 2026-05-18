import type { ChatUIMessage } from "@/types/chat";
import { MessageContent } from "./message-content";

type ChatMessageProps = {
  message: ChatUIMessage;
};

export function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === "user";
  const text = message.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("");

  return (
    <article className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[92%] rounded-3xl px-5 py-4 text-sm leading-7 ring-1 sm:max-w-[82%] ${
          isUser
            ? "bg-(--user-bubble) text-(--app-fg) ring-(--user-border)"
            : "bg-(--assistant-bubble) text-(--app-fg) ring-(--assistant-border)"
        }`}
      >
        <p
          className={`mb-2 text-xs font-medium ${
            isUser ? "text-(--user-label)" : "text-(--muted-fg)"
          }`}
        >
          {isUser ? "你" : "AI 助手"}
        </p>
        <MessageContent text={text} />
        {!isUser && message.metadata && (
          <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 border-t border-black/5 pt-3 text-xs text-(--muted-fg)">
            {message.metadata.totalTokens != null && (
              <span>{message.metadata.totalTokens} tokens</span>
            )}
            {message.metadata.durationMs != null && (
              <span>{(message.metadata.durationMs / 1000).toFixed(2)}s</span>
            )}
            {message.metadata.model && <span>{message.metadata.model}</span>}
          </div>
        )}
      </div>
    </article>
  );
}
