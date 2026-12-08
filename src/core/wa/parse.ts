import type { WaBlock, WaDoc, WaInline } from '../options';

type EmphasisKind = 'bold' | 'italic' | 'strike';

const MARKER_TO_KIND: Record<string, EmphasisKind> = {
  '*': 'bold',
  _: 'italic',
  '~': 'strike',
};

const KIND_TO_MARKER: Record<EmphasisKind, string> = {
  bold: '*',
  italic: '_',
  strike: '~',
};

const BOUNDARY_RE = /[\s\p{P}\p{S}]/u;
const WHITESPACE_RE = /\s/;
const ZWSP = '\u200B';

function isValidBoundaryChar(ch: string): boolean {
  if (ch === '') return true;
  if (ch === ZWSP) return false;
  return BOUNDARY_RE.test(ch);
}

function isInnerBoundaryChar(ch: string): boolean {
  if (ch === '') return false;
  if (ch === ZWSP) return false;
  return !WHITESPACE_RE.test(ch);
}

function canOpenMarker(line: string, idx: number): boolean {
  const prev = idx > 0 ? line[idx - 1] : '';
  const next = idx + 1 < line.length ? line[idx + 1] : '';
  if (!isValidBoundaryChar(prev)) return false;
  if (!isInnerBoundaryChar(next)) return false;
  return true;
}

function canCloseMarker(line: string, idx: number): boolean {
  const prev = idx > 0 ? line[idx - 1] : '';
  const next = idx + 1 < line.length ? line[idx + 1] : '';
  if (!isInnerBoundaryChar(prev)) return false;
  if (!isValidBoundaryChar(next)) return false;
  return true;
}

function appendInline(target: WaInline[], node: WaInline): void {
  if (node.type === 'text') {
    if (node.value.length === 0) return;
    const last = target[target.length - 1];
    if (last && last.type === 'text') {
      last.value += node.value;
      return;
    }
  }
  target.push(node);
}

function appendText(target: WaInline[], text: string): void {
  if (text.length === 0) return;
  const last = target[target.length - 1];
  if (last && last.type === 'text') {
    last.value += text;
  } else {
    target.push({ type: 'text', value: text });
  }
}

function containsKind(nodes: WaInline[], kind: EmphasisKind): boolean {
  for (const node of nodes) {
    if (node.type === kind) return true;
    if (node.type === 'bold' || node.type === 'italic' || node.type === 'strike') {
      if (containsKind(node.children, kind)) return true;
    }
  }
  return false;
}

interface StackFrame {
  kind: EmphasisKind | 'root';
  marker: string;
  children: WaInline[];
}

/**
 * Parses inline WhatsApp formatting on a single line.
 * Never crosses a newline by construction.
 */
export function parseWaLine(line: string): WaInline[] {
  const stack: StackFrame[] = [{ kind: 'root', marker: '', children: [] }];
  let i = 0;

  while (i < line.length) {
    const ch = line[i];

    // 1. Inline triple-backtick monospace (` ```text``` `) on a single line
    if (ch === '`' && line.startsWith('```', i)) {
      const closeIdx = line.indexOf('```', i + 3);
      if (closeIdx > i + 3) {
        const inner = line.slice(i + 3, closeIdx);
        appendInline(stack[stack.length - 1].children, { type: 'code', value: inner });
        i = closeIdx + 3;
        continue;
      }
      // Unclosed triple backtick: treat all three as literal text
      appendText(stack[stack.length - 1].children, '```');
      i += 3;
      continue;
    }

    // 2. Inline single-backtick code (`` `text` ``)
    if (ch === '`') {
      const closeIdx = line.indexOf('`', i + 1);
      if (closeIdx > i + 1) {
        const inner = line.slice(i + 1, closeIdx);
        appendInline(stack[stack.length - 1].children, { type: 'code', value: inner });
        i = closeIdx + 1;
        continue;
      }
      appendText(stack[stack.length - 1].children, '`');
      i += 1;
      continue;
    }

    // 3. Emphasis markers (*, _, ~)
    const kind = MARKER_TO_KIND[ch];
    if (kind) {
      // Check if this marker can close an open frame of the same kind
      let matchIdx = -1;
      if (canCloseMarker(line, i)) {
        for (let s = stack.length - 1; s >= 1; s--) {
          if (stack[s].kind === kind) {
            matchIdx = s;
            break;
          }
        }
      }

      if (matchIdx !== -1) {
        // Compute what the children would be if we flatten unclosed inner frames above matchIdx
        const frame = stack[matchIdx];
        const hasContent =
          frame.children.length > 0 || stack.length - 1 > matchIdx;

        // Disallow empty spans (`**`, `__`) and disallow direct redundant same-mark wrapping (`**x**` outer `*`)
        const wouldWrapSameMarkOnly =
          stack.length - 1 === matchIdx &&
          frame.children.length === 1 &&
          frame.children[0].type === kind;

        if (hasContent && !wouldWrapSameMarkOnly && !containsKind(frame.children, kind)) {
          // Flatten any unmatched inner frames above matchIdx into frame.children (LIFO rule)
          while (stack.length - 1 > matchIdx) {
            const unclosed = stack.pop()!;
            const parent = stack[stack.length - 1];
            appendText(parent.children, unclosed.marker);
            for (const child of unclosed.children) {
              appendInline(parent.children, child);
            }
          }
          const closed = stack.pop()!;
          const parent = stack[stack.length - 1];
          appendInline(parent.children, {
            type: kind,
            children: closed.children,
          });
          i += 1;
          continue;
        }
      }

      // Otherwise check if this marker can open a new frame
      if (canOpenMarker(line, i)) {
        stack.push({
          kind,
          marker: KIND_TO_MARKER[kind],
          children: [],
        });
        i += 1;
        continue;
      }

      // Literal marker
      appendText(stack[stack.length - 1].children, ch);
      i += 1;
      continue;
    }

    // Regular text character
    appendText(stack[stack.length - 1].children, ch);
    i += 1;
  }

  // Flatten any unclosed frames remaining on the stack
  while (stack.length > 1) {
    const unclosed = stack.pop()!;
    const parent = stack[stack.length - 1];
    appendText(parent.children, unclosed.marker);
    for (const child of unclosed.children) {
      appendInline(parent.children, child);
    }
  }

  return stack[0].children;
}

const BULLET_RE = /^[-*] (.*)$/;
const ORDERED_RE = /^(\d+)\. (.*)$/;
const QUOTE_RE = /^> (.*)$/;

function isBlockStartLine(line: string): boolean {
  return (
    line.trim() === '' ||
    line.startsWith('```') ||
    BULLET_RE.test(line) ||
    ORDERED_RE.test(line) ||
    QUOTE_RE.test(line)
  );
}

/**
 * Parses a WhatsApp formatted string into a WaDoc AST.
 * Shared single source of truth for WA -> MD conversion and the live preview.
 */
export function parseWa(input: string): WaDoc {
  if (!input) {
    return { blocks: [] };
  }

  const normalized = input.replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  const blocks: WaBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Skip blank lines between blocks
    if (line.trim() === '') {
      i += 1;
      continue;
    }

    // 1. Monospace block (` ```...``` `)
    if (line.startsWith('```')) {
      // Single-line monospace block: ` ```text``` `
      if (line.length >= 6 && line.endsWith('```')) {
        const inner = line.slice(3, -3);
        if (!inner.includes('```')) {
          blocks.push({ type: 'monospace', value: inner });
          i += 1;
          continue;
        }
      }

      // Multi-line monospace block: find closing ` ``` `
      let endIdx = -1;
      for (let j = i + 1; j < lines.length; j++) {
        if (lines[j].trimEnd().endsWith('```')) {
          endIdx = j;
          break;
        }
      }

      if (endIdx !== -1) {
        const firstRest = line.slice(3);
        const lastLine = lines[endIdx].trimEnd();
        const lastBeforeFence = lastLine.slice(0, -3);
        const codeLines: string[] = [];

        if (firstRest.length > 0) {
          codeLines.push(firstRest);
        }
        for (let k = i + 1; k < endIdx; k++) {
          codeLines.push(lines[k]);
        }
        if (lastBeforeFence.length > 0) {
          codeLines.push(lastBeforeFence);
        }

        blocks.push({ type: 'monospace', value: codeLines.join('\n') });
        i = endIdx + 1;
        continue;
      }
      // If unclosed, fall through to paragraph parsing so ` ``` ` is preserved literally
    }

    // 2. Bullet list (`- item` or `* item`)
    if (BULLET_RE.test(line)) {
      const items: WaInline[][] = [];
      while (i < lines.length) {
        const match = lines[i].match(BULLET_RE);
        if (!match) break;
        items.push(parseWaLine(match[1]));
        i += 1;
      }
      blocks.push({ type: 'bullets', items });
      continue;
    }

    // 3. Ordered list (`1. item`, preserving start number)
    const orderedFirst = line.match(ORDERED_RE);
    if (orderedFirst) {
      const start = parseInt(orderedFirst[1], 10);
      const items: WaInline[][] = [];
      while (i < lines.length) {
        const match = lines[i].match(ORDERED_RE);
        if (!match) break;
        items.push(parseWaLine(match[2]));
        i += 1;
      }
      blocks.push({ type: 'ordered', start: Number.isNaN(start) ? 1 : start, items });
      continue;
    }

    // 4. Blockquote (`> text`)
    if (QUOTE_RE.test(line)) {
      const children: WaInline[] = [];
      let first = true;
      while (i < lines.length) {
        const match = lines[i].match(QUOTE_RE);
        if (!match) break;
        if (!first) {
          appendText(children, '\n');
        }
        first = false;
        for (const node of parseWaLine(match[1])) {
          appendInline(children, node);
        }
        i += 1;
      }
      blocks.push({ type: 'quote', children });
      continue;
    }

    // 5. Paragraph (one or more consecutive regular lines; each line parsed independently)
    const paraChildren: WaInline[] = [];
    let firstLine = true;
    while (i < lines.length) {
      const current = lines[i];
      if (!firstLine && isBlockStartLine(current)) {
        break;
      }
      if (!firstLine) {
        appendText(paraChildren, '\n');
      }
      firstLine = false;
      for (const node of parseWaLine(current)) {
        appendInline(paraChildren, node);
      }
      i += 1;
    }
    blocks.push({ type: 'paragraph', children: paraChildren });
  }

  return { blocks };
}
