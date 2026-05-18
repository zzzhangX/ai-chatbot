type ChatHeaderProps = {
  canClear: boolean;
  onClear: () => void;
};

export function ChatHeader({ canClear, onClear }: ChatHeaderProps) {
  return (
    <header className="mx-auto flex w-full max-w-4xl items-center justify-between gap-4 px-5 py-6 sm:px-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-normal text-(--app-fg) sm:text-3xl">
          AI 问答助手
        </h1>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onClear}
          disabled={!canClear}
          className="h-9 rounded-full bg-(--accent) px-4 text-sm font-medium text-white transition hover:bg-(--app-fg) disabled:cursor-not-allowed disabled:opacity-35"
        >
          清空
        </button>
      </div>
    </header>
  );
}
