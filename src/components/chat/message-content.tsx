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

type MarkdownBlock =
  | {
      content: string;
      level: 1 | 2 | 3 | 4;
      type: "heading";
    }
  | {
      type: "divider";
    }
  | {
      items: string[];
      ordered: boolean;
      type: "list";
    }
  | {
      headers: string[];
      rows: string[][];
      type: "table";
    }
  | {
      content: string;
      type: "paragraph";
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

function isTableRow(line: string) {
  const trimmed = line.trim();

  return trimmed.startsWith("|") && trimmed.endsWith("|") && trimmed.length > 2;
}

function isTableDivider(line: string) {
  return /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(line.trim());
}

function splitTableCells(line: string) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function parseMarkdownBlocks(text: string): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    const trimmed = line.trim();

    if (!trimmed) {
      index += 1;
      continue;
    }

    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);

    if (headingMatch) {
      blocks.push({
        content: headingMatch[2],
        level: headingMatch[1].length as 1 | 2 | 3 | 4,
        type: "heading",
      });
      index += 1;
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: "divider" });
      index += 1;
      continue;
    }

    if (isTableRow(trimmed) && isTableDivider(lines[index + 1] ?? "")) {
      const headers = splitTableCells(trimmed);
      const rows: string[][] = [];
      index += 2;

      // 标准 Markdown 表格由表头、分隔线和连续数据行组成。
      while (index < lines.length && isTableRow(lines[index])) {
        rows.push(splitTableCells(lines[index]));
        index += 1;
      }

      blocks.push({ headers, rows, type: "table" });
      continue;
    }

    const unorderedMatch = /^[-*+]\s+(.+)$/.exec(trimmed);
    const orderedMatch = /^\d+[.)]\s+(.+)$/.exec(trimmed);

    if (unorderedMatch || orderedMatch) {
      const ordered = Boolean(orderedMatch);
      const items: string[] = [];

      while (index < lines.length) {
        const itemLine = lines[index].trim();
        const itemMatch = ordered
          ? /^\d+[.)]\s+(.+)$/.exec(itemLine)
          : /^[-*+]\s+(.+)$/.exec(itemLine);

        if (!itemMatch) {
          break;
        }

        items.push(itemMatch[1]);
        index += 1;
      }

      blocks.push({ items, ordered, type: "list" });
      continue;
    }

    const paragraphLines = [trimmed];
    index += 1;

    while (index < lines.length) {
      const nextLine = lines[index].trim();

      // 遇到新的 Markdown 块时结束当前段落，避免标题或列表被吞进段落里。
      if (
        !nextLine ||
        /^(#{1,4})\s+/.test(nextLine) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(nextLine) ||
        (isTableRow(nextLine) && isTableDivider(lines[index + 1] ?? "")) ||
        /^[-*+]\s+/.test(nextLine) ||
        /^\d+[.)]\s+/.test(nextLine)
      ) {
        break;
      }

      paragraphLines.push(nextLine);
      index += 1;
    }

    blocks.push({
      content: paragraphLines.join(" "),
      type: "paragraph",
    });
  }

  return blocks;
}

function InlineText({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);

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

        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <strong key={index} className="font-semibold text-(--app-fg)">
              {part.slice(2, -2)}
            </strong>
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

function MarkdownText({ text }: { text: string }) {
  const blocks = parseMarkdownBlocks(text);

  return (
    <>
      {blocks.map((block, index) => {
        if (block.type === "heading") {
          const HeadingTag = `h${block.level}` as "h1" | "h2" | "h3" | "h4";
          const sizeClass =
            block.level === 1
              ? "text-xl"
              : block.level === 2
                ? "text-lg"
                : "text-base";

          return (
            <HeadingTag
              key={`${block.type}-${index}`}
              className={`mt-5 first:mt-0 font-semibold leading-7 text-(--app-fg) ${sizeClass}`}
            >
              <InlineText text={block.content} />
            </HeadingTag>
          );
        }

        if (block.type === "divider") {
          return (
            <hr
              key={`${block.type}-${index}`}
              className="my-5 border-0 border-t border-(--assistant-border)"
            />
          );
        }

        if (block.type === "list") {
          const ListTag = block.ordered ? "ol" : "ul";

          return (
            <ListTag
              key={`${block.type}-${index}`}
              className={`my-3 space-y-1.5 pl-5 ${
                block.ordered ? "list-decimal" : "list-disc"
              }`}
            >
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex} className="break-words pl-1">
                  <InlineText text={item} />
                </li>
              ))}
            </ListTag>
          );
        }

        if (block.type === "table") {
          return (
            <div
              key={`${block.type}-${index}`}
              className="my-4 overflow-x-auto rounded-2xl border border-(--assistant-border)"
            >
              <table className="min-w-full border-collapse text-left text-sm leading-6">
                <thead className="bg-(--surface-muted)">
                  <tr>
                    {block.headers.map((header, headerIndex) => (
                      <th
                        key={headerIndex}
                        className="border-b border-(--assistant-border) px-3 py-2 font-semibold text-(--app-fg)"
                      >
                        <InlineText text={header} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, rowIndex) => (
                    <tr
                      key={rowIndex}
                      className="odd:bg-white even:bg-(--surface-muted)"
                    >
                      {block.headers.map((_, cellIndex) => (
                        <td
                          key={cellIndex}
                          className="border-t border-(--assistant-border) px-3 py-2 align-top text-(--app-fg)"
                        >
                          <InlineText text={row[cellIndex] ?? ""} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        return (
          <p
            key={`${block.type}-${index}`}
            className="whitespace-pre-wrap break-words"
          >
            <InlineText text={block.content} />
          </p>
        );
      })}
    </>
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
          <MarkdownText
            key={`${segment.type}-${index}`}
            text={segment.content}
          />
        );
      })}
    </div>
  );
}
