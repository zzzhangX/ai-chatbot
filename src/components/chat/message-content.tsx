import { useState } from "react";

type MessageContentProps = {
  text: string;
};

type MessageSegment =
  | {
      content: string;
      type: "text";
    }
  | {
      code: string;
      language: string;
      type: "code";
    };

function parseMessageContent(text: string): MessageSegment[] {
  const segments: MessageSegment[] = [];
  const codeBlockPattern = /```([\w.+-]*)\n?([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  // 只处理标准 Markdown 围栏代码块，避免把普通反引号文本误判成代码块。
  while ((match = codeBlockPattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        content: text.slice(lastIndex, match.index),
        type: "text",
      });
    }

    segments.push({
      code: match[2].replace(/\n$/, ""),
      language: match[1] || "text",
      type: "code",
    });

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    segments.push({
      content: text.slice(lastIndex),
      type: "text",
    });
  }

  return segments.length > 0 ? segments : [{ content: text, type: "text" }];
}

function InlineText({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`)/g);

  return (
    <>
      {parts.map((part, index) => {
        if (part.startsWith("`") && part.endsWith("`")) {
          return (
            <code
              key={index}
              className="rounded-md bg-(--inline-code-bg) px-1.5 py-0.5 font-mono text-[0.92em] text-(--app-fg)"
            >
              {part.slice(1, -1)}
            </code>
          );
        }

        return <span key={index}>{part}</span>;
      })}
    </>
  );
}

function CodeBlock({ code, language }: { code: string; language: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="my-4 overflow-hidden rounded-2xl bg-(--code-bg) text-(--code-fg) shadow-sm ring-1 ring-black/10">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
        <span className="font-mono text-xs text-white/55">{language}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white transition hover:bg-white/18"
        >
          {copied ? "已复制" : "复制"}
        </button>
      </div>
      <pre className="overflow-x-auto px-4 py-4 text-sm leading-6">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function MessageContent({ text }: MessageContentProps) {
  const segments = parseMessageContent(text);

  return (
    <div className="space-y-3">
      {segments.map((segment, index) => {
        if (segment.type === "code") {
          return (
            <CodeBlock
              key={`${segment.type}-${index}`}
              code={segment.code}
              language={segment.language}
            />
          );
        }

        return (
          <p
            key={`${segment.type}-${index}`}
            className="whitespace-pre-wrap break-words"
          >
            <InlineText text={segment.content} />
          </p>
        );
      })}
    </div>
  );
}
