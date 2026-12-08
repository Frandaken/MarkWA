import { parseWaLine } from '../wa/parse';

export type InlineMark = 'bold' | 'italic' | 'strike' | 'code';

export interface InlineSegment {
  text: string;
  marks: ReadonlySet<InlineMark>;
}

const ZWSP = '\u200B';
const LITERAL_MARKER_RE = /[*_~`]/;

function marksEqual(a: ReadonlySet<InlineMark>, b: ReadonlySet<InlineMark>): boolean {
  if (a.size !== b.size) return false;
  for (const m of a) {
    if (!b.has(m)) return false;
  }
  return true;
}

/**
 * Splits a list of inline segments at every '\n' character so that
 * no emphasis marker pair can ever cross a newline (REQ-3.4).
 */
export function splitSegmentsIntoLines(segments: InlineSegment[]): InlineSegment[][] {
  const lines: InlineSegment[][] = [[]];

  for (const seg of segments) {
    if (!seg.text.includes('\n')) {
      if (seg.text.length > 0) {
        lines[lines.length - 1].push(seg);
      }
      continue;
    }

    const parts = seg.text.split('\n');
    for (let i = 0; i < parts.length; i++) {
      if (i > 0) {
        lines.push([]);
      }
      if (parts[i].length > 0) {
        lines[lines.length - 1].push({ text: parts[i], marks: seg.marks });
      }
    }
  }

  return lines;
}

function mergeAdjacentSegments(segments: InlineSegment[]): InlineSegment[] {
  const merged: InlineSegment[] = [];
  for (const seg of segments) {
    if (seg.text.length === 0) continue;
    const prev = merged[merged.length - 1];
    if (prev && marksEqual(prev.marks, seg.marks)) {
      merged[merged.length - 1] = { text: prev.text + seg.text, marks: prev.marks };
    } else {
      merged.push({ text: seg.text, marks: seg.marks });
    }
  }
  return merged;
}

function protectPlainText(text: string): string {
  if (!LITERAL_MARKER_RE.test(text)) {
    return text;
  }
  // Only insert ZWSP if WA parser would actually interpret formatting markers in this plain text
  const parsed = parseWaLine(text);
  const hasAccidentalFormat = parsed.some((node) => node.type !== 'text');
  if (!hasAccidentalFormat) {
    return text;
  }

  // Insert a zero-width space immediately after literal markers so pairs cannot form
  let result = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '*' || ch === '_' || ch === '~' || ch === '`') {
      result += ch + ZWSP;
    } else {
      result += ch;
    }
  }
  return result;
}

function trimEdgeWhitespace(segments: InlineSegment[]): {
  leading: string;
  core: InlineSegment[];
  trailing: string;
} {
  const clone = segments.map((s) => ({ text: s.text, marks: s.marks }));
  let leading = '';
  let trailing = '';

  // Trim leading whitespace across leading segments
  while (clone.length > 0) {
    const first = clone[0];
    const match = first.text.match(/^(\s+)/);
    if (!match) break;
    leading += match[1];
    const rest = first.text.slice(match[1].length);
    if (rest.length === 0) {
      clone.shift();
    } else {
      clone[0] = { text: rest, marks: first.marks };
      break;
    }
  }

  // Trim trailing whitespace across trailing segments
  while (clone.length > 0) {
    const last = clone[clone.length - 1];
    const match = last.text.match(/(\s+)$/);
    if (!match) break;
    trailing = match[1] + trailing;
    const rest = last.text.slice(0, last.text.length - match[1].length);
    if (rest.length === 0) {
      clone.pop();
    } else {
      clone[clone.length - 1] = { text: rest, marks: last.marks };
      break;
    }
  }

  return { leading, core: clone, trailing };
}

const MARK_ORDER: Array<{ mark: 'bold' | 'italic' | 'strike'; symbol: string }> = [
  { mark: 'bold', symbol: '*' },
  { mark: 'italic', symbol: '_' },
  { mark: 'strike', symbol: '~' },
];

function renderMarkLevel(
  segments: InlineSegment[],
  level: number,
  protectLiteralMarkers: boolean
): string {
  if (segments.length === 0) return '';

  if (level >= MARK_ORDER.length) {
    // Leaf level: either inline code or plain text
    return segments
      .map((seg) => {
        if (seg.marks.has('code')) {
          if (seg.text.length === 0) return '';
          if (seg.text.includes('`')) {
            return `\`\`\`${seg.text}\`\`\``;
          }
          return `\`${seg.text}\``;
        }
        return protectLiteralMarkers ? protectPlainText(seg.text) : seg.text;
      })
      .join('');
  }

  const { mark, symbol } = MARK_ORDER[level];
  let out = '';
  let i = 0;

  while (i < segments.length) {
    const hasMark = !segments[i].marks.has('code') && segments[i].marks.has(mark);
    const run: InlineSegment[] = [];

    while (
      i < segments.length &&
      (!segments[i].marks.has('code') && segments[i].marks.has(mark)) === hasMark
    ) {
      run.push(segments[i]);
      i += 1;
    }

    if (!hasMark) {
      out += renderMarkLevel(run, level + 1, protectLiteralMarkers);
      continue;
    }

    const { leading, core, trailing } = trimEdgeWhitespace(run);
    if (core.length === 0) {
      // Empty emphasis span after trimming: omit markers (REQ-3.3)
      out += leading + trailing;
      continue;
    }

    const inner = renderMarkLevel(core, level + 1, protectLiteralMarkers);
    if (inner.trim().length === 0) {
      out += leading + inner + trailing;
      continue;
    }

    out += `${leading}${symbol}${inner}${symbol}${trailing}`;
  }

  return out;
}

/**
 * Renders inline segments into WhatsApp formatted text, splitting on newlines first
 * and hoisting whitespace outside markers so no marker pair crosses a newline or
 * touches inner whitespace.
 */
export function renderSegmentsToWa(
  segments: InlineSegment[],
  protectLiteralMarkers: boolean
): string {
  const lines = splitSegmentsIntoLines(segments);
  return lines
    .map((line) => {
      const merged = mergeAdjacentSegments(line);
      return renderMarkLevel(merged, 0, protectLiteralMarkers);
    })
    .join('\n');
}
