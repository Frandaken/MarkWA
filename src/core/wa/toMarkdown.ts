import type { ConversionResult, ConvertOptions, WaBlock, WaDoc, WaInline } from '../options';
import { resolveOptions } from '../options';
import { parseWa } from './parse';

/**
 * Escapes inline Markdown syntax characters in plain WhatsApp text.
 */
function escapeMdInlineText(text: string): string {
  return text.replace(/([\\*_~`[\]<])/g, '\\$1');
}

/**
 * Escapes line-start Markdown block triggers (headings, blockquotes, lists, HRs)
 * within paragraph text lines.
 */
function escapeMdLineStart(line: string): string {
  // Leading ATX heading (`# `, `## `, etc.)
  if (/^\s*#{1,6}(?:\s|$)/.test(line)) {
    return line.replace(/^(\s*)(#)/, '$1\\$2');
  }
  // Leading blockquote `>`
  if (/^\s*>/.test(line)) {
    return line.replace(/^(\s*)(>)/, '$1\\$2');
  }
  // Leading `+ ` list marker
  if (/^\s*\+\s/.test(line)) {
    return line.replace(/^(\s*)(\+)/, '$1\\$2');
  }
  // Leading horizontal rule made of dashes `---`
  if (/^\s*-(?:\s*-){2,}\s*$/.test(line)) {
    return line.replace(/^(\s*)(-)/, '$1\\$2');
  }
  return line;
}

function serialiseInlineCode(value: string): string {
  const matches = value.match(/`+/g);
  const maxRun = matches ? Math.max(...matches.map((m) => m.length)) : 0;
  const fence = '`'.repeat(maxRun + 1);
  const needsPadding =
    value.startsWith('`') ||
    value.endsWith('`') ||
    (value.startsWith(' ') && value.endsWith(' ') && value.trim().length > 0);
  return needsPadding ? `${fence} ${value} ${fence}` : `${fence}${value}${fence}`;
}

function serialiseInlines(nodes: WaInline[], escapeLineStarts: boolean): string {
  const raw = nodes
    .map((node) => {
      switch (node.type) {
        case 'text':
          return escapeMdInlineText(node.value);
        case 'bold':
          return `**${serialiseInlines(node.children, false)}**`;
        case 'italic':
          return `*${serialiseInlines(node.children, false)}*`;
        case 'strike':
          return `~~${serialiseInlines(node.children, false)}~~`;
        case 'code':
          return serialiseInlineCode(node.value);
      }
    })
    .join('');

  if (!escapeLineStarts) {
    return raw;
  }

  return raw
    .split('\n')
    .map((line) => escapeMdLineStart(line))
    .join('\n');
}

function serialiseFencedCode(value: string): string {
  const matches = value.match(/`+/g);
  const maxRun = matches ? Math.max(...matches.map((m) => m.length)) : 0;
  const fence = '`'.repeat(Math.max(3, maxRun + 1));
  return `${fence}\n${value}\n${fence}`;
}

function serialiseBlock(block: WaBlock): string {
  switch (block.type) {
    case 'paragraph':
      return serialiseInlines(block.children, true);
    case 'bullets':
      return block.items.map((item) => `- ${serialiseInlines(item, false)}`).join('\n');
    case 'ordered':
      return block.items
        .map((item, idx) => `${block.start + idx}. ${serialiseInlines(item, false)}`)
        .join('\n');
    case 'quote': {
      const content = serialiseInlines(block.children, false);
      return content
        .split('\n')
        .map((line) => `> ${line}`)
        .join('\n');
    }
    case 'monospace':
      return serialiseFencedCode(block.value);
  }
}

export function serialiseMd(doc: WaDoc, _options?: ConvertOptions): string {
  return doc.blocks.map(serialiseBlock).join('\n\n');
}

export function waToMd(
  input: string,
  partialOptions?: Partial<ConvertOptions>
): ConversionResult {
  if (!input) {
    return { output: '', warnings: [] };
  }

  try {
    const options = resolveOptions(partialOptions);
    const doc = parseWa(input);
    const output = serialiseMd(doc, options);
    return { output, warnings: [] };
  } catch {
    return {
      output: input,
      warnings: [
        {
          code: 'INTERNAL_ERROR',
          message: 'An unexpected error occurred during conversion. Input was returned unchanged.',
        },
      ],
    };
  }
}
