import type { ChatUIMessage } from "@/types/chat";
import { MessageContent } from "./message-content";

type ChatMessageProps = {
  isGenerating?: boolean;
  message: ChatUIMessage;
};

type ToolProgressPart = {
  errorText?: string;
  state?: string;
  toolName?: string;
  type: string;
};

type ProgressStep = {
  description?: string;
  key: string;
  label: string;
  status: "active" | "done" | "error" | "pending";
};

function getToolName(part: ToolProgressPart) {
  if (part.type === "dynamic-tool") {
    return part.toolName;
  }

  return part.type.startsWith("tool-") ? part.type.slice("tool-".length) : null;
}

function isToolProgressPart(part: ChatUIMessage["parts"][number]) {
  return part.type === "dynamic-tool" || part.type.startsWith("tool-");
}

function getToolStatus(part?: ToolProgressPart): ProgressStep["status"] {
  if (!part) {
    return "pending";
  }

  if (part.state === "output-error") {
    return "error";
  }

  if (part.state === "output-available") {
    return "done";
  }

  return "active";
}

function ToolProgress({
  isGenerating,
  message,
  text,
}: {
  isGenerating: boolean;
  message: ChatUIMessage;
  text: string;
}) {
  const toolParts = message.parts
    .filter(isToolProgressPart)
    .map((part) => part as ToolProgressPart);

  if (!isGenerating && toolParts.length === 0) {
    return null;
  }

  const weatherPart = toolParts.find((part) => getToolName(part) === "getWeather");
  const planPart = toolParts.find(
    (part) => getToolName(part) === "generateRunningPlan",
  );
  const hasRunningWorkflow = Boolean(weatherPart || planPart);
  const toolsDone =
    toolParts.length > 0 &&
    toolParts.every(
      (part) => part.state === "output-available" || part.state === "output-error",
    );
  const isComplete = !isGenerating && (text.trim().length > 0 || toolsDone);

  const steps: ProgressStep[] = [
    {
      key: "analysis",
      label: "正在分析问题",
      status:
        toolParts.length > 0 || text.trim()
          ? "done"
          : isGenerating
            ? "active"
            : "done",
    },
  ];

  if (hasRunningWorkflow) {
    const planStatus =
      !planPart && isComplete ? "done" : getToolStatus(planPart);

    steps.push(
      {
        description: weatherPart?.errorText,
        key: "weather",
        label:
          getToolStatus(weatherPart) === "done"
            ? "已查询天气"
            : "正在查询天气",
        status: getToolStatus(weatherPart),
      },
      {
        description: planPart?.errorText,
        key: "plan",
        label: !planPart && isComplete
          ? "未生成训练计划"
          : planStatus === "done"
            ? "已生成训练计划"
            : "正在生成训练计划",
        status: planStatus,
      },
    );
  } else {
    toolParts.forEach((part) => {
      const toolName = getToolName(part) ?? "工具";
      const status = getToolStatus(part);

      steps.push({
        description: part.errorText,
        key: part.type,
        label: status === "done" ? `已调用 ${toolName}` : `正在调用 ${toolName}`,
        status,
      });
    });
  }

  steps.push({
    key: "done",
    label: isComplete ? "完成" : "等待最终回复",
    status: isComplete ? "done" : toolsDone ? "active" : "pending",
  });

  return (
    <div className="mb-4 rounded-2xl border border-emerald-900/10 bg-emerald-50/70 px-4 py-3">
      <div className="space-y-2">
        {steps.map((step) => (
          <div key={step.key} className="flex gap-3 text-xs leading-5">
            <span
              className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                step.status === "done"
                  ? "bg-emerald-600"
                  : step.status === "active"
                    ? "animate-pulse bg-amber-500"
                    : step.status === "error"
                      ? "bg-red-500"
                      : "bg-black/15"
              }`}
            />
            <div>
              <p className="font-medium text-(--app-fg)">
                {step.status === "error" ? "执行失败" : step.label}
              </p>
              {step.description && (
                <p className="text-(--muted-fg)">{step.description}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ChatMessage({ isGenerating = false, message }: ChatMessageProps) {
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
        {!isUser && (
          <ToolProgress
            isGenerating={isGenerating}
            message={message}
            text={text}
          />
        )}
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
