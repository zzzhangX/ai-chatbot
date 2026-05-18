import { DEFAULT_SYSTEM_PROMPT } from "@/lib/chat-settings";

type SystemPromptPanelProps = {
  disabled: boolean;
  onChange: (value: string) => void;
  onReset: () => void;
  value: string;
};

export function SystemPromptPanel({
  disabled,
  onChange,
  onReset,
  value,
}: SystemPromptPanelProps) {
  return (
    <details className="border-b border-black/5 bg-white px-5 py-3 sm:px-7">
      <summary className="cursor-pointer select-none text-sm font-medium text-(--muted-fg)">
        系统提示词
      </summary>
      <div className="mt-3 space-y-3">
        <textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          rows={4}
          className="w-full resize-none rounded-2xl border border-black/10 bg-(--composer-bg) px-4 py-3 text-sm leading-6 text-(--app-fg) outline-none transition placeholder:text-(--muted-fg) focus:border-(--accent) focus:ring-4 focus:ring-emerald-700/10 disabled:cursor-not-allowed disabled:opacity-60"
          placeholder={DEFAULT_SYSTEM_PROMPT}
        />
        <div className="flex items-center justify-between gap-3 text-xs text-(--muted-fg)">
          <span>用于控制模型的角色、语气和回答边界。</span>
          <button
            type="button"
            onClick={onReset}
            disabled={disabled || value === DEFAULT_SYSTEM_PROMPT}
            className="rounded-full bg-(--surface-muted) px-3 py-1.5 font-medium text-(--app-fg) transition hover:bg-(--surface-strong) disabled:cursor-not-allowed disabled:opacity-35"
          >
            恢复默认
          </button>
        </div>
      </div>
    </details>
  );
}
