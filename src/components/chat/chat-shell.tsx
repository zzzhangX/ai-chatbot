"use client";

import { DEFAULT_SYSTEM_PROMPT } from "@/lib/chat-settings";
import type { ChatUIMessage } from "@/types/chat";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import type { FormEvent } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChatComposer } from "./chat-composer";
import { ChatHeader } from "./chat-header";
import { ErrorNotice } from "./error-notice";
import { MessageList } from "./message-list";
import { SystemPromptPanel } from "./system-prompt-panel";

export function ChatShell() {
  const [input, setInput] = useState("");
  const [systemPrompt, setSystemPrompt] = useState(DEFAULT_SYSTEM_PROMPT);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const transport = useMemo(
    () =>
      new DefaultChatTransport<ChatUIMessage>({
        api: "/api/chat",
        prepareSendMessagesRequest: ({ body, messages }) => ({
          body: {
            ...body,
            // 显式发送完整 messages，确保服务端每次都能拿到多轮上下文。
            messages,
            systemPrompt,
          },
        }),
      }),
    [systemPrompt],
  );

  const {
    messages,
    sendMessage,
    status,
    error,
    setMessages,
    stop,
    regenerate,
    clearError,
  } = useChat<ChatUIMessage>({
    transport,
    experimental_throttle: 60,
  });

  const isGenerating = status === "submitted" || status === "streaming";
  const hasMessages = messages.length > 0;
  const canRegenerate =
    (status === "ready" || status === "error") &&
    messages.some((message) => message.role === "user");
  const errorMessage =
    "模型请求失败，请检查 API Key、模型名称、网络连接或服务商额度后重试。";

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, status]);

  async function handleSubmit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const text = input.trim();

    if (!text || isGenerating) {
      return;
    }

    clearError();
    setInput("");
    // sendMessage 会追加用户消息并请求流式回复，输入先清空能减少重复提交误操作。
    await sendMessage({ text });
  }

  async function handleStop() {
    if (!isGenerating) {
      return;
    }

    await stop();
  }

  async function handleRegenerate() {
    if (!canRegenerate) {
      return;
    }

    clearError();
    // 重新生成只替换最后一条助手回复，避免破坏前面的上下文。
    await regenerate();
  }

  async function handleClear() {
    if (isGenerating) {
      await stop();
    }

    clearError();
    // 清空仅重置浏览器里的会话状态，API Key 和模型配置都留在服务端。
    setMessages([]);
    setInput("");
  }

  function handleExampleClick(example: string) {
    if (isGenerating) {
      return;
    }

    setInput(example);
  }

  return (
    <main className="flex h-dvh overflow-hidden bg-(--app-bg) text-(--app-fg)">
      <div className="mx-auto flex min-h-0 w-full max-w-4xl flex-col">
        <ChatHeader
          canClear={hasMessages || Boolean(input)}
          onClear={() => void handleClear()}
        />

        <section className="min-h-0 flex-1 px-5 pb-5 sm:px-8">
          <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-4xl bg-white shadow-2xl shadow-black/5 ring-1 ring-black/5">
            <SystemPromptPanel
              disabled={isGenerating}
              value={systemPrompt}
              onChange={setSystemPrompt}
              onReset={() => setSystemPrompt(DEFAULT_SYSTEM_PROMPT)}
            />

            <div className="min-h-0 flex-1 overflow-y-auto">
              <MessageList
                messages={messages}
                status={status}
                isGenerating={isGenerating}
                messagesEndRef={messagesEndRef}
                onExampleClick={handleExampleClick}
              />
            </div>

            {error && (
              <ErrorNotice
                canRetry={canRegenerate}
                message={errorMessage}
                onDismiss={clearError}
                onRetry={() => void handleRegenerate()}
              />
            )}

            <ChatComposer
              contextCount={messages.length}
              input={input}
              isGenerating={isGenerating}
              canRegenerate={canRegenerate}
              onInputChange={setInput}
              onSubmit={(event) => void handleSubmit(event)}
              onStop={() => void handleStop()}
              onRegenerate={() => void handleRegenerate()}
            />
          </div>
        </section>
      </div>
    </main>
  );
}
