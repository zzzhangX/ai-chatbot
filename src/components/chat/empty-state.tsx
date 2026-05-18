import { promptExamples } from "./chat-data";

type EmptyStateProps = {
  isGenerating: boolean;
  onExampleClick: (example: string) => void;
};

export function EmptyState({ isGenerating, onExampleClick }: EmptyStateProps) {
  return (
    <div className="flex min-h-107.5 flex-col justify-center px-5 py-12 sm:px-7">
      <p className="text-sm font-medium text-(--muted-fg)">新对话</p>
      <h2 className="mt-4 max-w-3xl text-3xl font-semibold leading-tight text-(--app-fg) sm:text-4xl">
        有什么想问的？
      </h2>
      <p className="mt-4 max-w-2xl text-base leading-7 text-(--muted-fg)">
        输入问题后会实时返回答案，你可以随时停止或重新生成。
      </p>

      <div className="mt-10 grid gap-3 md:grid-cols-3">
        {promptExamples.map((example) => (
          <button
            key={example}
            type="button"
            onClick={() => onExampleClick(example)}
            disabled={isGenerating}
            className="group min-h-20 rounded-2xl bg-(--surface-muted) px-5 py-4 text-left transition hover:-translate-y-0.5 hover:bg-white hover:shadow-lg hover:shadow-black/5 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span className="block text-sm font-medium leading-6 text-(--app-fg)">
              {example}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
