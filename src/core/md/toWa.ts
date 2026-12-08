import type {
  Blockquote,
  Code,
  Definition,
  Heading,
  List,
  ListItem,
  PhrasingContent,
  Root,
  RootContent,
  Table,
} from 'mdast';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import type {
  ConversionResult,
  ConversionWarning,
  ConvertOptions,
  WarningCode,
} from '../options';
import { resolveOptions } from '../options';
import { type InlineMark, type InlineSegment, renderSegmentsToWa } from './lines';

const markdownProcessor = unified().use(remarkParse).use(remarkGfm);

/**
 * Normalises Markdown double-marker emphasis spans with inner edge whitespace
 * (e.g. `**padded **x` -> `**padded** x`, `** leading**` -> ` **leading**`,
 * `**   **` -> `   `) outside fenced code blocks and inline code spans.
 * CommonMark itself rejects spaces adjacent to `**`/`__`/`~~` delimiters,
 * so hoisting whitespace beforehand ensures REQ-3.2 and REQ-3.3 work reliably.
 */
function transformPaddedLine(line: string): string {
  // Fast path: skip lines without double emphasis markers
  if (!line.includes('**') && !line.includes('__') && !line.includes('~~')) {
    return line;
  }

  // Split by inline code spans (`...`) so code contents remain untouched
  const parts = line.split(/(`+[^`]*`+)/g);
  for (let i = 0; i < parts.length; i += 2) {
    parts[i] = parts[i].replace(
      /(\*\*|__|~~)([^\n]+?)\1/g,
      (full, marker: string, inner: string) => {
        const leadMatch = inner.match(/^[ \t]+/);
        const trailMatch = inner.match(/[ \t]+$/);
        if (!leadMatch && !trailMatch) return full;

        const trimmed = inner.trim();
        if (trimmed.length === 0) {
          // Whitespace-only emphasis span (`**   **`) -> omit markers (REQ-3.3)
          return inner;
        }
        // Avoid altering horizontal rules like `***` or `___`
        if (
          (marker === '**' && /^\*+$/.test(trimmed)) ||
          (marker === '__' && /^_+$/.test(trimmed))
        ) {
          return full;
        }
        const lead = leadMatch ? leadMatch[0] : '';
        const trail = trailMatch ? trailMatch[0] : '';
        return `${lead}${marker}${trimmed}${marker}${trail}`;
      }
    );
  }
  return parts.join('');
}

function normalizePaddedEmphasis(markdown: string): string {
  // Fast path: skip entire document if no double markers exist
  if (
    !markdown.includes('**') &&
    !markdown.includes('__') &&
    !markdown.includes('~~')
  ) {
    return markdown;
  }

  const lines = markdown.split('\n');
  let inFence: '```' | '~~~' | null = null;

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trimStart();
    if (inFence) {
      if (trimmed.startsWith(inFence)) {
        inFence = null;
      }
      continue;
    }
    if (trimmed.startsWith('```')) {
      inFence = '```';
      continue;
    }
    if (trimmed.startsWith('~~~')) {
      inFence = '~~~';
      continue;
    }
    lines[i] = transformPaddedLine(lines[i]);
  }

  return lines.join('\n');
}

interface Context {
  options: ConvertOptions;
  warnings: Map<WarningCode, ConversionWarning>;
  definitions: Map<string, string>;
}

function addWarning(
  ctx: Context,
  code: WarningCode,
  message: string,
  line?: number
): void {
  if (!ctx.warnings.has(code)) {
    ctx.warnings.set(code, { code, message, line });
  }
}

function stripHtmlTags(raw: string): string {
  // Remove HTML comments
  let cleaned = raw.replace(/<!--[\s\S]*?-->/g, '');
  // Convert <br> tags to newlines
  cleaned = cleaned.replace(/<br\s*\/?>/gi, '\n');
  // Strip remaining tags
  cleaned = cleaned.replace(/<\/?[a-zA-Z][^>]*>/g, '');
  return cleaned;
}

function extractPlainText(nodes: PhrasingContent[]): string {
  return nodes
    .map((node) => {
      switch (node.type) {
        case 'text':
          return node.value;
        case 'inlineCode':
          return node.value;
        case 'break':
          return '\n';
        case 'image':
          return node.alt ?? '';
        case 'html':
          return stripHtmlTags(node.value);
        case 'strong':
        case 'emphasis':
        case 'delete':
        case 'link':
        case 'linkReference':
          return extractPlainText(node.children);
        default:
          return '';
      }
    })
    .join('');
}

function collectDefinitions(node: Root, map: Map<string, string>): void {
  for (const child of node.children) {
    if (child.type === 'definition') {
      const def = child as Definition;
      map.set(def.identifier.toLowerCase(), def.url);
    }
  }
}

function withMark(
  marks: ReadonlySet<InlineMark>,
  mark: InlineMark
): ReadonlySet<InlineMark> {
  if (marks.has(mark)) return marks;
  const next = new Set(marks);
  next.add(mark);
  return next;
}

function collectInlineSegments(
  nodes: PhrasingContent[],
  marks: ReadonlySet<InlineMark>,
  ctx: Context,
  uppercase = false
): InlineSegment[] {
  const out: InlineSegment[] = [];

  for (const node of nodes) {
    const line = node.position?.start.line;
    switch (node.type) {
      case 'text': {
        const value = uppercase ? node.value.toUpperCase() : node.value;
        if (value.length > 0) {
          out.push({ text: value, marks });
        }
        break;
      }
      case 'break': {
        out.push({ text: '\n', marks: new Set<InlineMark>() });
        break;
      }
      case 'strong': {
        out.push(
          ...collectInlineSegments(
            node.children,
            withMark(marks, 'bold'),
            ctx,
            uppercase
          )
        );
        break;
      }
      case 'emphasis': {
        out.push(
          ...collectInlineSegments(
            node.children,
            withMark(marks, 'italic'),
            ctx,
            uppercase
          )
        );
        break;
      }
      case 'delete': {
        out.push(
          ...collectInlineSegments(
            node.children,
            withMark(marks, 'strike'),
            ctx,
            uppercase
          )
        );
        break;
      }
      case 'inlineCode': {
        const value = uppercase ? node.value.toUpperCase() : node.value;
        // Marks beyond code are ignored in WhatsApp
        out.push({ text: value, marks: new Set<InlineMark>(['code']) });
        break;
      }
      case 'link': {
        const url = node.url;
        const plain = extractPlainText(node.children).trim();
        if (plain === url.trim()) {
          // Bare autolink or matching label/URL: output URL once (lossless in WhatsApp)
          out.push({ text: url, marks });
        } else {
          addWarning(
            ctx,
            'LINK_APPROXIMATED',
            'Labelled links are not supported in WhatsApp and were formatted using your link option.',
            line
          );
          if (ctx.options.links === 'url-only') {
            out.push({ text: url, marks });
          } else if (ctx.options.links === 'text-only') {
            out.push(...collectInlineSegments(node.children, marks, ctx, uppercase));
          } else {
            out.push(...collectInlineSegments(node.children, marks, ctx, uppercase));
            out.push({ text: ` (${url})`, marks });
          }
        }
        break;
      }
      case 'linkReference': {
        const url = ctx.definitions.get(node.identifier.toLowerCase());
        if (!url) {
          out.push(...collectInlineSegments(node.children, marks, ctx, uppercase));
        } else {
          const plain = extractPlainText(node.children).trim();
          if (plain === url.trim()) {
            out.push({ text: url, marks });
          } else {
            addWarning(
              ctx,
              'LINK_APPROXIMATED',
              'Labelled links are not supported in WhatsApp and were formatted using your link option.',
              line
            );
            if (ctx.options.links === 'url-only') {
              out.push({ text: url, marks });
            } else if (ctx.options.links === 'text-only') {
              out.push(...collectInlineSegments(node.children, marks, ctx, uppercase));
            } else {
              out.push(...collectInlineSegments(node.children, marks, ctx, uppercase));
              out.push({ text: ` (${url})`, marks });
            }
          }
        }
        break;
      }
      case 'image': {
        addWarning(
          ctx,
          'IMAGE_APPROXIMATED',
          'Images cannot be embedded as Markdown in WhatsApp text and were handled using your image option.',
          line
        );
        if (ctx.options.images !== 'drop') {
          const alt = (node.alt ?? '').trim();
          const altOut = uppercase ? alt.toUpperCase() : alt;
          const text = altOut ? `${altOut} (${node.url})` : node.url;
          out.push({ text, marks });
        }
        break;
      }
      case 'imageReference': {
        const url = ctx.definitions.get(node.identifier.toLowerCase()) ?? '';
        addWarning(
          ctx,
          'IMAGE_APPROXIMATED',
          'Images cannot be embedded as Markdown in WhatsApp text and were handled using your image option.',
          line
        );
        if (ctx.options.images !== 'drop') {
          const alt = (node.alt ?? '').trim();
          const altOut = uppercase ? alt.toUpperCase() : alt;
          const text = altOut && url ? `${altOut} (${url})` : altOut || url;
          if (text) {
            out.push({ text, marks });
          }
        }
        break;
      }
      case 'html': {
        addWarning(
          ctx,
          'HTML_STRIPPED',
          'Raw HTML tags were stripped to plain text.',
          line
        );
        const stripped = stripHtmlTags(node.value);
        if (stripped.length > 0) {
          out.push({ text: uppercase ? stripped.toUpperCase() : stripped, marks });
        }
        break;
      }
      case 'footnoteReference': {
        out.push({ text: `[${node.identifier}]`, marks });
        break;
      }
      default:
        break;
    }
  }

  return out;
}

function renderHeading(node: Heading, ctx: Context): string {
  addWarning(
    ctx,
    'HEADING_APPROXIMATED',
    'Headings are not supported in WhatsApp and were converted using your heading option.',
    node.position?.start.line
  );

  const initialMarks = new Set<InlineMark>();
  let uppercase = false;

  if (ctx.options.headings === 'bold') {
    initialMarks.add('bold');
  } else if (ctx.options.headings === 'bold-uppercase') {
    initialMarks.add('bold');
    uppercase = true;
  }

  const segments = collectInlineSegments(node.children, initialMarks, ctx, uppercase);
  return renderSegmentsToWa(segments, ctx.options.protectLiteralMarkers);
}

function renderCodeBlock(node: Code): string {
  const value = node.value ?? '';
  if (value.length === 0) {
    return '```\n```';
  }
  return `\`\`\`\n${value}\n\`\`\``;
}

function renderTable(node: Table, ctx: Context): string | null {
  addWarning(
    ctx,
    'TABLE_APPROXIMATED',
    'Tables are not natively supported in WhatsApp and were converted using your table option.',
    node.position?.start.line
  );

  if (ctx.options.tables === 'drop') {
    return null;
  }

  const rows: string[][] = node.children.map((row) =>
    row.children.map((cell) => {
      const segs = collectInlineSegments(cell.children, new Set<InlineMark>(), ctx);
      return renderSegmentsToWa(segs, ctx.options.protectLiteralMarkers)
        .replace(/\n+/g, ' ')
        .trim();
    })
  );

  if (rows.length === 0) {
    return null;
  }

  if (ctx.options.tables === 'list') {
    const headers = rows[0] ?? [];
    const dataRows = rows.slice(1);
    const marker = ctx.options.bulletMarker;

    if (dataRows.length === 0) {
      return headers.map((h) => `${marker} ${h}`).join('\n');
    }

    return dataRows
      .map((row) => {
        const parts = row
          .map((cell, colIdx) => {
            const header = headers[colIdx];
            if (header && cell) return `${header}: ${cell}`;
            return cell || header || '';
          })
          .filter((p) => p.length > 0);
        return `${marker} ${parts.join(', ')}`;
      })
      .join('\n');
  }

  // Default: monospace aligned table (use plain cell text inside monospace so WA markers stay clean)
  const plainRows: string[][] = node.children.map((row) =>
    row.children.map((cell) =>
      extractPlainText(cell.children).replace(/\s+/g, ' ').trim()
    )
  );
  const colCount = Math.max(...plainRows.map((r) => r.length));
  const widths = Array.from({ length: colCount }, (_, colIdx) =>
    Math.max(1, ...plainRows.map((r) => (r[colIdx] ?? '').length))
  );

  const formatRow = (row: string[]) =>
    Array.from({ length: colCount }, (_, idx) =>
      (row[idx] ?? '').padEnd(widths[idx], ' ')
    )
      .join(' | ')
      .trimEnd();

  const headerLine = formatRow(plainRows[0]);
  const dividerLine = widths.map((w) => '-'.repeat(w)).join('-+-');
  const bodyLines = plainRows.slice(1).map(formatRow);

  const tableLines = [headerLine, dividerLine, ...bodyLines];
  return `\`\`\`\n${tableLines.join('\n')}\n\`\`\``;
}

function renderList(node: List, ctx: Context, depth: number): string {
  if (depth > 0) {
    addWarning(
      ctx,
      'NESTED_LIST_FLATTENED',
      'Nested lists are not natively supported in WhatsApp and were indented with spaces.',
      node.position?.start.line
    );
  }

  const indent = '  '.repeat(depth);
  const start = node.start ?? 1;
  const lines: string[] = [];

  node.children.forEach((item: ListItem, idx: number) => {
    const prefix = node.ordered
      ? `${indent}${start + idx}. `
      : `${indent}${ctx.options.bulletMarker} `;

    const checkboxPrefix =
      item.checked === true ? '[x] ' : item.checked === false ? '[ ] ' : '';

    const itemLines: string[] = [];

    item.children.forEach((child, childIdx) => {
      if (child.type === 'list') {
        const nested = renderList(child, ctx, depth + 1);
        if (nested.length > 0) {
          itemLines.push(nested);
        }
      } else {
        const rendered = renderBlock(child, ctx, depth);
        if (rendered !== null && rendered.length > 0) {
          if (childIdx === 0) {
            const split = rendered.split('\n');
            itemLines.push(`${prefix}${checkboxPrefix}${split[0]}`);
            for (let k = 1; k < split.length; k++) {
              itemLines.push(`${indent}  ${split[k]}`);
            }
          } else {
            const split = rendered.split('\n');
            for (const s of split) {
              itemLines.push(`${indent}  ${s}`);
            }
          }
        }
      }
    });

    if (itemLines.length === 0) {
      lines.push(`${prefix}${checkboxPrefix}`.trimEnd());
    } else {
      lines.push(itemLines.join('\n'));
    }
  });

  return lines.join('\n');
}

function renderBlockquote(node: Blockquote, ctx: Context, depth: number): string {
  const innerBlocks = node.children
    .map((child) => renderBlock(child, ctx, depth))
    .filter((b): b is string => b !== null && b.length > 0);

  const joined = innerBlocks.join('\n\n');
  return joined
    .split('\n')
    .map((line) => (line.length > 0 ? `> ${line}` : '>'))
    .join('\n');
}

function renderBlock(node: RootContent, ctx: Context, depth: number): string | null {
  switch (node.type) {
    case 'paragraph': {
      const segments = collectInlineSegments(
        node.children,
        new Set<InlineMark>(),
        ctx
      );
      return renderSegmentsToWa(segments, ctx.options.protectLiteralMarkers);
    }
    case 'heading':
      return renderHeading(node, ctx);
    case 'list':
      return renderList(node, ctx, depth);
    case 'blockquote':
      return renderBlockquote(node, ctx, depth);
    case 'code':
      return renderCodeBlock(node);
    case 'table':
      return renderTable(node, ctx);
    case 'thematicBreak': {
      addWarning(
        ctx,
        'HR_APPROXIMATED',
        'Horizontal rules are not supported in WhatsApp and were handled using your divider option.',
        node.position?.start.line
      );
      return ctx.options.horizontalRule === 'drop' ? null : '────────';
    }
    case 'html': {
      addWarning(
        ctx,
        'HTML_STRIPPED',
        'Raw HTML blocks were stripped to plain text.',
        node.position?.start.line
      );
      const stripped = stripHtmlTags(node.value).trim();
      return stripped.length > 0 ? stripped : null;
    }
    case 'definition':
      // Reference link definitions do not render directly
      return null;
    case 'footnoteDefinition': {
      const inner = node.children
        .map((c) => renderBlock(c, ctx, depth))
        .filter((b): b is string => b !== null && b.length > 0)
        .join(' ');
      return inner ? `[${node.identifier}]: ${inner}` : null;
    }
    default:
      return null;
  }
}

export function mdToWa(
  input: string,
  partialOptions?: Partial<ConvertOptions>
): ConversionResult {
  if (!input) {
    return { output: '', warnings: [] };
  }

  try {
    const normalized = normalizePaddedEmphasis(input.replace(/\r\n?/g, '\n'));
    const options = resolveOptions(partialOptions);
    const tree = markdownProcessor.parse(normalized) as Root;

    const definitions = new Map<string, string>();
    collectDefinitions(tree, definitions);

    const ctx: Context = {
      options,
      warnings: new Map<WarningCode, ConversionWarning>(),
      definitions,
    };

    const renderedBlocks = tree.children
      .map((child) => renderBlock(child, ctx, 0))
      .filter((block): block is string => block !== null && block.length > 0);

    return {
      output: renderedBlocks.join('\n\n'),
      warnings: Array.from(ctx.warnings.values()),
    };
  } catch {
    return {
      output: input,
      warnings: [
        {
          code: 'INTERNAL_ERROR',
          message:
            'An unexpected error occurred during conversion. Input was returned unchanged.',
        },
      ],
    };
  }
}
