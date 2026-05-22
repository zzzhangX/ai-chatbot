import {
  consumeStream,
  convertToModelMessages,
  stepCountIs,
  streamText,
} from "ai";
import {
  DEFAULT_SYSTEM_PROMPT,
  MAX_SYSTEM_PROMPT_LENGTH,
} from "@/lib/chat-settings";
import { createChatModel } from "@/lib/ai-config";
import { chatTools } from "@/lib/ai-tools";
import type { ChatUIMessage } from "@/types/chat";

export const maxDuration = 60;

const TOOL_WORKFLOW_PROMPT = [
  "工具调用规则：",
  "1. 当用户询问跑步、户外训练是否适合并要求训练计划时，必须先调用 getWeather 获取目标城市和日期的天气；用户说“明天”时 date 传 tomorrow。",
  "2. 拿到天气后，先判断是否适合户外跑步。适合时再调用 generateRunningPlan 生成训练计划；不适合时不要生成户外训练计划，直接说明原因和替代建议。",
  "3. 最终回答需要按 Markdown 输出：天气依据、适跑判断、训练计划或替代建议。",
].join("\n");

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
      system: `${systemPrompt}\n\n${TOOL_WORKFLOW_PROMPT}`,
      // convertToModelMessages 会保留多轮历史，让模型能结合前文回答。
      messages: await convertToModelMessages(messages),
      tools: chatTools,
      // 工具调用需要至少再给模型一次生成机会，让它拿到工具结果后组织自然语言回复。
      stopWhen: stepCountIs(4),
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
