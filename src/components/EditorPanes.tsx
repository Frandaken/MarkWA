import { Check, Copy, Trash2 } from 'lucide-react';
import type { RefObject } from 'react';
import type { Direction } from '../core/options';
import { STRINGS } from '../strings';

interface EditorPanesProps {
  direction: Direction;
  input: string;
  output: string;
  copyStatus: 'idle' | 'copied' | 'fallback';
  outputRef: RefObject<HTMLTextAreaElement | null>;
  onInputChange: (value: string) => void;
  onClear: () => void;
  onCopy: () => void;
}

function formatMetrics(text: string): string {
  if (!text) return '0 characters';
  const chars = text.length;
  const lines = text.split(/\r\n|\r|\n/).length;
  const charWord = chars === 1 ? 'character' : 'characters';
  const lineWord = lines === 1 ? 'line' : 'lines';
  return `${chars.toLocaleString()} ${charWord}, ${lines.toLocaleString()} ${lineWord}`;
}

export function EditorPanes({
  direction,
  input,
  output,
  copyStatus,
  outputRef,
  onInputChange,
  onClear,
  onCopy,
}: EditorPanesProps) {
  const isMdToWa = direction === 'md-to-wa';
  const inputLabel = isMdToWa
    ? STRINGS.editor.mdInputLabel
    : STRINGS.editor.waInputLabel;
  const outputLabel = isMdToWa
    ? STRINGS.editor.waOutputLabel
    : STRINGS.editor.mdOutputLabel;
  const placeholder = isMdToWa
    ? STRINGS.editor.mdPlaceholder
    : STRINGS.editor.waPlaceholder;

  return (
    <div className="grid grid-cols-1 divide-y divide-[#E1E7E4] md:grid-cols-2 md:divide-x md:divide-y-0 dark:divide-[#222E35]">
      {/* Input Half — crisp white drafting surface */}
      <div className="flex flex-col bg-white dark:bg-[#182229]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDF1EF] px-5 py-3 dark:border-[#222E35]">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <label
              htmlFor="markwa-input"
              className="text-sm font-semibold text-[#111B21] dark:text-[#E9EDEF]"
            >
              {inputLabel}
            </label>
            <span className="text-xs tabular-nums text-[#54656F] dark:text-[#8696A0]">
              {formatMetrics(input)}
            </span>
          </div>

          <button
            type="button"
            onClick={onClear}
            disabled={input.length === 0}
            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#54656F] transition-colors hover:bg-[#F1F4F2] hover:text-[#111B21] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#008069] disabled:cursor-not-allowed disabled:opacity-40 dark:text-[#8696A0] dark:hover:bg-[#222E35] dark:hover:text-[#E9EDEF] dark:focus-visible:outline-[#00A884]"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{STRINGS.editor.clear}</span>
          </button>
        </div>

        <textarea
          id="markwa-input"
          value={input}
          onChange={(e) => onInputChange(e.target.value)}
          placeholder={placeholder}
          spellCheck={false}
          aria-label={inputLabel}
          className="min-h-[280px] w-full flex-1 resize-y bg-transparent px-5 py-4 font-mono text-[13.5px] leading-[1.65] text-[#111B21] placeholder:text-[#8696A0] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#008069] sm:min-h-[340px] dark:text-[#E9EDEF] dark:placeholder:text-[#667781] dark:focus-visible:ring-[#00A884]"
        />
      </div>

      {/* Output Half — subtly recessed read-only surface */}
      <div className="flex flex-col bg-[#F9FBFA] dark:bg-[#141D24]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDF1EF] px-5 py-3 dark:border-[#222E35]">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <label
              htmlFor="markwa-output"
              className="text-sm font-semibold text-[#111B21] dark:text-[#E9EDEF]"
            >
              {outputLabel}
            </label>
            <span className="text-xs tabular-nums text-[#54656F] dark:text-[#8696A0]">
              {formatMetrics(output)}
            </span>
          </div>

          <button
            type="button"
            onClick={onCopy}
            disabled={output.length === 0}
            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#008069] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#006B58] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#008069] disabled:cursor-not-allowed disabled:opacity-40 dark:bg-[#00A884] dark:text-[#0B141A] dark:hover:bg-[#06C29A] dark:focus-visible:outline-[#00A884]"
          >
            {copyStatus === 'copied' ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{STRINGS.editor.copied}</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{STRINGS.editor.copy}</span>
              </>
            )}
          </button>
        </div>

        <textarea
          ref={outputRef}
          id="markwa-output"
          value={output}
          readOnly
          placeholder={STRINGS.editor.outputEmptyPlaceholder}
          aria-label={outputLabel}
          className="min-h-[280px] w-full flex-1 resize-y bg-transparent px-5 py-4 font-mono text-[13.5px] leading-[1.65] text-[#111B21] placeholder:text-[#8696A0] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#008069] sm:min-h-[340px] dark:text-[#E9EDEF] dark:placeholder:text-[#667781] dark:focus-visible:ring-[#00A884]"
        />

        <div aria-live="polite" className="min-h-0">
          {copyStatus === 'fallback' && (
            <p className="border-t border-[#E1E7E4] bg-[#FFFBEB] px-5 py-2.5 text-xs text-[#78350F] dark:border-[#222E35] dark:bg-[#231D11] dark:text-[#FDE68A]">
              {STRINGS.editor.copyFallbackHint}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
