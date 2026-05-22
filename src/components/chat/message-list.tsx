import type { RefObject } from "react";
import type { ChatUIMessage } from "@/types/chat";
import { ChatMessage } from "./chat-message";
import { EmptyState } from "./empty-state";

type MessageListProps = {
  messages: ChatUIMessage[];
  status: string;
  isGenerating: boolean;
  messagesEndRef: RefObject<HTMLDivElement | null>;
  onExampleClick: (example: string) => void;
};

export function MessageList({
  messages,
  status,
  isGenerating,
  messagesEndRef,
  onExampleClick,
}: MessageListProps) {
  if (messages.length === 0) {
    return (
      <EmptyState
        isGenerating={isGenerating}
        onExampleClick={onExampleClick}
      />
    );
  }

  return (
    <div className="space-y-6 px-5 py-6 sm:px-7">
      {messages.map((message, index) => (
        <ChatMessage
          key={message.id}
          isGenerating={
            isGenerating &&
            message.role === "assistant" &&
            index === messages.length - 1
          }
          message={message}
        />
      ))}

      {status === "submitted" && (
        <div className="flex items-center gap-3 text-sm text-(--muted-fg)">
          <span className="h-2 w-2 animate-pulse rounded-full bg-(--accent)" />
          正在连接模型...
        </div>
      )}

      <div ref={messagesEndRef} />
    </div>
  );
}
