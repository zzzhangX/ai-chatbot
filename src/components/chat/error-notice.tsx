type ErrorNoticeProps = {
  canRetry: boolean;
  message: string;
  onDismiss: () => void;
  onRetry: () => void;
};

export function ErrorNotice({
  canRetry,
  message,
  onDismiss,
  onRetry,
}: ErrorNoticeProps) {
  return (
    <div className="border-t border-red-100 bg-red-50 px-5 py-4 text-sm text-red-800 sm:px-7">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p>{message}</p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRetry}
            disabled={!canRetry}
            className="rounded-full bg-red-700 px-4 py-2 text-xs font-medium text-white transition hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            重试
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-full bg-white px-4 py-2 text-xs font-medium text-red-800 ring-1 ring-red-100 transition hover:bg-red-100"
          >
            关闭
          </button>
        </div>
      </div>
    </div>
  );
}
