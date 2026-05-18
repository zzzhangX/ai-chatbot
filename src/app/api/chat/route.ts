import {
  consumeStream,
  convertToModelMessages,
  streamText,
} from "ai";
import {
  DEFAULT_SYSTEM_PROMPT,
  MAX_SYSTEM_PROMPT_LENGTH,
} from "@/lib/chat-settings";
import { createChatModel } from "@/lib/ai-config";
import type { ChatUIMessage } from "@/types/chat";

export const maxDuration = 60;

export async function POST(req: Request) {
  const requestId = crypto.randomUUID();
  const startedAt = Date.now();

  try {
    const body = (await req.json()) as {
      messages?: ChatUIMessage[];
      systemPrompt?: string;
    };
    const messages = body.messages;

    if (!Array.isArray(messages)) {
      console.warn(`[chat:${requestId}] invalid request body`);
      return Response.json(
        { error: "请求格式错误：messages 必须是数组。" },
        { status: 400 },
      );
    }

    const chatModel = createChatModel();

    if ("error" in chatModel) {
      console.error(`[chat:${requestId}] model config error`);
      return Response.json({ error: chatModel.error }, { status: 500 });
    }

    const systemPrompt =
      typeof body.systemPrompt === "string" && body.systemPrompt.trim()
        ? body.systemPrompt.trim().slice(0, MAX_SYSTEM_PROMPT_LENGTH)
        : DEFAULT_SYSTEM_PROMPT;

    console.info(
      `[chat:${requestId}] start provider=${chatModel.providerName} model=${chatModel.modelName} messages=${messages.length}`,
    );

    const result = streamText({
      // DeepSeek 和多数 OpenAI-compatible 服务只兼容 Chat Completions，所以这里显式使用 chat model。
      model: chatModel.model,
      system: systemPrompt,
      // convertToModelMessages 会保留多轮历史，让模型能结合前文回答。
      messages: await convertToModelMessages(messages),
      // 将浏览器端的取消信号传给模型请求，停止生成时可以尽快释放服务端资源。
      abortSignal: req.signal,
    });

    return result.toUIMessageStreamResponse({
      originalMessages: messages,
      // UI Message Stream 在取消时需要消费一份 SSE 流，避免连接中断后遗留未处理的流。
      consumeSseStream: consumeStream,
      messageMetadata: ({ part }) => {
        if (part.type === "start") {
          return {
            createdAt: startedAt,
            model: chatModel.modelName,
            provider: chatModel.providerName,
            requestId,
          };
        }

        if (part.type === "finish") {
          return {
            durationMs: Date.now() - startedAt,
            finishReason: part.finishReason,
            inputTokens: part.totalUsage.inputTokens,
            outputTokens: part.totalUsage.outputTokens,
            totalTokens: part.totalUsage.totalTokens,
          };
        }
      },
      onError: (error) => {
        console.error(`[chat:${requestId}] stream failed`, error);
        return "生成回复失败，请稍后重试。";
      },
      onFinish: ({ finishReason, isAborted }) => {
        console.info(
          `[chat:${requestId}] finish reason=${finishReason ?? "unknown"} aborted=${isAborted} durationMs=${Date.now() - startedAt}`,
        );
      },
    });
  } catch (error) {
    console.error(`[chat:${requestId}] request failed`, error);
    return Response.json(
      { error: "请求解析失败，请检查输入后重试。" },
      { status: 400 },
    );
  }
}
