import { useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";

type ChatComposerProps = {
  contextCount: number;
  input: string;
  isGenerating: boolean;
  canRegenerate: boolean;
  onInputChange: (value: string) => void;
  onSubmit: (event?: FormEvent<HTMLFormElement>) => void;
  onStop: () => void;
  onRegenerate: () => void;
};

export function ChatComposer({
  contextCount,
  input,
  isGenerating,
  canRegenerate,
  onInputChange,
  onSubmit,
  onStop,
  onRegenerate,
}: ChatComposerProps) {
  const [isComposing, setIsComposing] = useState(false);

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key !== "Enter" ||
      event.shiftKey ||
      isComposing ||
      event.nativeEvent.isComposing
    ) {
      return;
    }

    event.preventDefault();
    onSubmit();
  }

  return (
    <form
      onSubmit={onSubmit}
      className="border-t border-black/5 bg-white px-4 py-4 sm:px-5"
    >
      <div className="rounded-3xl border border-black/10 bg-(--composer-bg) px-4 py-3 transition focus-within:border-(--accent) focus-within:ring-4 focus-within:ring-emerald-700/10">
        <label className="sr-only" htmlFor="chat-input">
          输入你的问题
        </label>
        <textarea
          id="chat-input"
          value={input}
          onChange={(event) => onInputChange(event.target.value)}
          onCompositionEnd={() => setIsComposing(false)}
          onCompositionStart={() => setIsComposing(true)}
          onKeyDown={handleKeyDown}
          placeholder="输入问题，Enter 发送，Shift + Enter 换行"
          rows={3}
          disabled={isGenerating}
          className="min-h-20 w-full resize-none border-0 bg-transparent px-1 py-2 text-sm leading-7 text-(--app-fg) outline-none placeholder:text-(--muted-fg) disabled:cursor-not-allowed disabled:opacity-60"
        />
        <div className="flex items-center justify-between gap-3 border-t border-black/5 pt-3">
          <span className="text-xs text-(--muted-fg)">
            已保留 {contextCount} 条上下文
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRegenerate}
              disabled={!canRegenerate || isGenerating}
              className="h-9 rounded-full bg-(--surface-muted) px-4 text-sm font-medium text-(--app-fg) transition hover:bg-(--surface-strong) disabled:cursor-not-allowed disabled:opacity-35"
            >
              重生成
            </button>
            {isGenerating ? (
              <button
                type="button"
                onClick={onStop}
                className="h-9 rounded-full bg-red-600 px-4 text-sm font-medium text-white transition hover:bg-red-700"
              >
                停止
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                className="h-9 rounded-full bg-(--accent) px-5 text-sm font-medium text-white transition hover:bg-(--app-fg) disabled:cursor-not-allowed disabled:opacity-35"
              >
                发送
              </button>
            )}
          </div>
        </div>
      </div>
    </form>
  );
}
