import type { UIMessage } from "ai";

export type ChatMessageMetadata = {
  createdAt?: number;
  durationMs?: number;
  finishReason?: string;
  inputTokens?: number;
  model?: string;
  outputTokens?: number;
  provider?: string;
  requestId?: string;
  totalTokens?: number;
};

export type ChatUIMessage = UIMessage<ChatMessageMetadata>;
