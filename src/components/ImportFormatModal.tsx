import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { Direction } from '../core/options';
import { buildFilePreviewSnippet } from '../lib/fileImport';
import { STRINGS } from '../strings';

interface ImportFormatModalProps {
  fileName: string;
  content: string;
  onSelect: (direction: Direction) => void;
  onCancel: () => void;
}

export function ImportFormatModal({
  fileName,
  content,
  onSelect,
  onCancel,
}: ImportFormatModalProps) {
  const firstActionRef = useRef<HTMLButtonElement | null>(null);
  const snippet = buildFilePreviewSnippet(content);
  const s = STRINGS.importFile;

  useEffect(() => {
    firstActionRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCancel();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onCancel]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-format-title"
      aria-describedby="import-format-desc"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onCancel();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111B21]/50 p-4 backdrop-blur-[2px] dark:bg-black/65"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#D8E0DC] bg-white shadow-xl dark:border-[#2A3942] dark:bg-[#182229]">
        <div className="flex items-start justify-between gap-4 border-b border-[#E1E7E4] px-5 py-4 dark:border-[#222E35]">
          <div className="min-w-0">
            <h2
              id="import-format-title"
              className="font-display text-lg font-semibold tracking-tight text-[#111B21] dark:text-[#E9EDEF]"
            >
              {s.promptTitle}
            </h2>
            <p
              id="import-format-desc"
              className="mt-1 truncate text-xs text-[#54656F] dark:text-[#8696A0]"
              title={fileName}
            >
              {fileName}
            </p>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label={s.cancel}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#54656F] transition-colors hover:bg-[#F1F4F2] hover:text-[#111B21] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#008069] dark:text-[#8696A0] dark:hover:bg-[#222E35] dark:hover:text-[#E9EDEF] dark:focus-visible:outline-[#00A884]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-5 py-4">
          <p className="text-sm leading-relaxed text-[#54656F] dark:text-[#8696A0]">
            {s.promptBody}
          </p>

          {snippet && (
            <pre className="mt-3 max-h-28 overflow-hidden rounded-lg border border-[#E1E7E4] bg-[#F9FBFA] px-3.5 py-2.5 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words text-[#3B4A54] dark:border-[#222E35] dark:bg-[#111B21] dark:text-[#B1C0C9]">
              {snippet}
            </pre>
          )}

          <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              ref={firstActionRef}
              type="button"
              onClick={() => onSelect('wa-to-md')}
              className="flex min-h-11 flex-col items-start justify-center rounded-xl border border-[#D8E0DC] bg-white px-4 py-2.5 text-left transition-colors hover:border-[#008069] hover:bg-[#F6F8F7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#008069] dark:border-[#2A3942] dark:bg-[#141D24] dark:hover:border-[#00A884] dark:hover:bg-[#202C33] dark:focus-visible:outline-[#00A884]"
            >
              <span className="whitespace-nowrap text-sm font-semibold text-[#111B21] dark:text-[#E9EDEF]">
                {s.choiceWa}
              </span>
              <span className="text-xs text-[#54656F] dark:text-[#8696A0]">
                {s.choiceWaHint}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSelect('md-to-wa')}
              className="flex min-h-11 flex-col items-start justify-center rounded-xl border border-[#D8E0DC] bg-white px-4 py-2.5 text-left transition-colors hover:border-[#008069] hover:bg-[#F6F8F7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#008069] dark:border-[#2A3942] dark:bg-[#141D24] dark:hover:border-[#00A884] dark:hover:bg-[#202C33] dark:focus-visible:outline-[#00A884]"
            >
              <span className="whitespace-nowrap text-sm font-semibold text-[#111B21] dark:text-[#E9EDEF]">
                {s.choiceMd}
              </span>
              <span className="text-xs text-[#54656F] dark:text-[#8696A0]">
                {s.choiceMdHint}
              </span>
            </button>
          </div>
        </div>

        <div className="flex justify-end border-t border-[#E1E7E4] bg-[#F9FBFA] px-5 py-3 dark:border-[#222E35] dark:bg-[#141D24]">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-9 shrink-0 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-medium text-[#54656F] transition-colors hover:bg-[#EEF2F0] hover:text-[#111B21] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#008069] dark:text-[#8696A0] dark:hover:bg-[#222E35] dark:hover:text-[#E9EDEF] dark:focus-visible:outline-[#00A884]"
          >
            {s.cancel}
          </button>
        </div>
      </div>
    </div>
  );
}
