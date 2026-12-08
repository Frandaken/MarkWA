import { MessageSquare } from 'lucide-react';
import { Fragment, type ReactNode } from 'react';
import type { Direction, WaBlock, WaDoc, WaInline } from '../core/options';
import { STRINGS } from '../strings';

interface WaPreviewProps {
  doc: WaDoc;
  direction: Direction;
  onLoadSample: () => void;
}

function renderTextWithBreaks(text: string, keyPrefix: string): ReactNode {
  if (!text.includes('\n')) {
    return text;
  }
  const parts = text.split('\n');
  return parts.map((part, idx) => (
    <Fragment key={`${keyPrefix}-br-${idx}`}>
      {idx > 0 && <br />}
      {part}
    </Fragment>
  ));
}

function renderInlines(nodes: WaInline[], keyPrefix: string): ReactNode {
  return nodes.map((node, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (node.type) {
      case 'text':
        return <Fragment key={key}>{renderTextWithBreaks(node.value, key)}</Fragment>;
      case 'bold':
        return (
          <strong key={key} className="font-semibold">
            {renderInlines(node.children, key)}
          </strong>
        );
      case 'italic':
        return (
          <em key={key} className="italic">
            {renderInlines(node.children, key)}
          </em>
        );
      case 'strike':
        return (
          <del key={key} className="line-through opacity-85">
            {renderInlines(node.children, key)}
          </del>
        );
      case 'code':
        return (
          <code
            key={key}
            className="rounded bg-black/[0.07] px-1 py-0.5 font-mono text-[0.87em] dark:bg-white/[0.12]"
          >
            {node.value}
          </code>
        );
    }
  });
}

function renderBlock(block: WaBlock, idx: number): ReactNode {
  const key = `blk-${idx}`;
  switch (block.type) {
    case 'paragraph':
      return (
        <p key={key} className="break-words whitespace-pre-wrap">
          {renderInlines(block.children, key)}
        </p>
      );
    case 'bullets':
      return (
        <ul key={key} className="list-disc space-y-1 pl-5">
          {block.items.map((item, itemIdx) => (
            <li key={`${key}-li-${itemIdx}`} className="break-words">
              {renderInlines(item, `${key}-li-${itemIdx}`)}
            </li>
          ))}
        </ul>
      );
    case 'ordered':
      return (
        <ol key={key} start={block.start} className="list-decimal space-y-1 pl-5">
          {block.items.map((item, itemIdx) => (
            <li key={`${key}-ol-${itemIdx}`} className="break-words">
              {renderInlines(item, `${key}-ol-${itemIdx}`)}
            </li>
          ))}
        </ol>
      );
    case 'quote':
      return (
        <blockquote
          key={key}
          className="rounded-md border border-black/10 bg-black/[0.05] px-3 py-2 text-[13.5px] text-[#111B21]/90 dark:border-white/15 dark:bg-black/20 dark:text-[#E9EDEF]/90"
        >
          {renderInlines(block.children, key)}
        </blockquote>
      );
    case 'monospace':
      return (
        <pre
          key={key}
          className="overflow-x-auto rounded-md border border-black/10 bg-black/[0.05] px-3 py-2 font-mono text-[12.5px] leading-relaxed dark:border-white/15 dark:bg-black/25"
        >
          <code>{block.value}</code>
        </pre>
      );
  }
}

export function WaPreview({ doc, direction, onLoadSample }: WaPreviewProps) {
  const subtitle =
    direction === 'md-to-wa'
      ? STRINGS.preview.subtitleOutput
      : STRINGS.preview.subtitleInput;

  return (
    <section
      id="preview"
      aria-labelledby="wa-preview-heading"
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-1">
        <h2
          id="wa-preview-heading"
          className="font-display text-xl font-semibold tracking-tight text-[#111B21] dark:text-[#E9EDEF]"
        >
          {STRINGS.preview.heading}
        </h2>
        <p className="max-w-2xl text-sm text-[#54656F] dark:text-[#8696A0]">
          {subtitle}
        </p>
      </div>

      {/* Tactile WhatsApp chat frame — the distinctive visual anchor of the page */}
      <div className="overflow-hidden rounded-2xl border border-[#D8E0DC] dark:border-[#222E35]">
        {/* Authentic WhatsApp conversation header bar */}
        <div className="flex items-center gap-3 bg-[#008069] px-4 py-3 text-white dark:bg-[#202C33] dark:text-[#E9EDEF]">
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white dark:bg-[#2A3942] dark:text-[#8696A0]"
          >
            <MessageSquare className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium leading-tight">
              {STRINGS.preview.chatTitle}
            </p>
            <p className="truncate text-xs text-white/80 dark:text-[#8696A0]">
              {direction === 'md-to-wa'
                ? 'Showing converted output'
                : 'Showing pasted WhatsApp input'}
            </p>
          </div>
        </div>

        {/* Chat wallpaper canvas */}
        <div className="wa-chat-stage px-4 py-6 sm:px-8 sm:py-8">
          {doc.blocks.length === 0 ? (
            <div className="mx-auto max-w-md py-6 text-center">
              <p className="text-sm font-medium text-[#111B21] dark:text-[#E9EDEF]">
                {STRINGS.preview.emptyTitle}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#54656F] dark:text-[#8696A0]">
                {STRINGS.preview.emptyDescription}
              </p>
              <button
                type="button"
                onClick={onLoadSample}
                className="mt-4 inline-flex min-h-10 items-center rounded-lg border border-[#008069] bg-white px-4 py-2 text-xs font-semibold text-[#008069] transition-colors hover:bg-[#008069] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#008069] dark:border-[#00A884] dark:bg-[#182229] dark:text-[#00A884] dark:hover:bg-[#00A884] dark:hover:text-[#0B141A] dark:focus-visible:outline-[#00A884]"
              >
                {STRINGS.editor.loadSample}
              </button>
            </div>
          ) : (
            <div className="flex justify-end pr-2">
              <div
                data-testid="wa-preview-bubble"
                className="wa-bubble-tail w-full max-w-[540px] rounded-lg rounded-tr-none bg-[#D9FDD3] px-3.5 py-2.5 text-[14.5px] leading-[1.48] text-[#111B21] shadow-[0_1px_1px_rgba(17,27,33,0.12)] dark:bg-[#005C4B] dark:text-[#E9EDEF] dark:shadow-[0_1px_1px_rgba(0,0,0,0.3)]"
              >
                <div className="space-y-2.5">
                  {doc.blocks.map((block, idx) => renderBlock(block, idx))}
                </div>

                <div
                  aria-hidden="true"
                  className="mt-1.5 flex items-center justify-end gap-1 text-[11px] tabular-nums text-[#54656F] dark:text-[#99BEB7]"
                >
                  <span>12:00</span>
                  <svg
                    viewBox="0 0 16 11"
                    width="15"
                    height="10"
                    fill="none"
                    className="text-[#53BDEB]"
                  >
                    <path
                      d="M11.07 0.73L4.97 6.83L2.27 4.13L1.13 5.27L4.97 9.11L12.21 1.87L11.07 0.73Z"
                      fill="currentColor"
                    />
                    <path
                      d="M14.73 0.73L8.63 6.83L7.56 5.76L6.42 6.9L8.63 9.11L15.87 1.87L14.73 0.73Z"
                      fill="currentColor"
                    />
                  </svg>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
