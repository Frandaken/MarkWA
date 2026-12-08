# Design Document

**Project:** MarkWA, Markdown ⇄ WhatsApp converter

## Overview

MarkWA is a client-only React single-page app. The important logic lives in a framework-free **converter core** (`src/core`) so it can be tested without a browser and reused later (CLI, other chat dialects). Two decisions drive the design:

1. **One WhatsApp parser is the source of truth.** `parseWa()` turns a WA string into a small AST. WA → MD serialises that AST to Markdown, and the preview renders the same AST to React elements. The preview therefore always shows what the copied string will look like.
2. **Markdown is parsed with a real parser, not regexes.** MD → WA uses `remark` (mdast) with GFM, then a custom WA serialiser. Regexes break on nesting, code spans and escapes. WA has no parser library, so `parseWa()` is hand-written, which is small because WA syntax is small.

## System Architecture

### Component Map

| ID | Name | Type | Responsibility | Interfaces With |
|----|------|------|----------------|-----------------|
| COMP-1 | App shell | UI (React) | Layout, direction toggle, swap, footer, theme | COMP-2, COMP-3, COMP-4, COMP-7 |
| COMP-2 | Editor panes | UI (React) | Input textarea, output textarea (read-only), copy/clear buttons, warnings list | COMP-1, COMP-6 |
| COMP-3 | Options panel | UI (React) | Controls for `ConvertOptions` | COMP-1, COMP-7 |
| COMP-4 | WA preview | UI (React) | Renders WA AST as a message bubble | COMP-5 |
| COMP-5 | WA parser | Core (TS) | `parseWa(text) → WaDoc`, implements WA marker rules | COMP-4, COMP-8 |
| COMP-6 | Clipboard util | Browser adapter | Copy with fallback | COMP-2 |
| COMP-7 | Persistence | Browser adapter | `localStorage` load/save, debounced | COMP-1 |
| COMP-8 | WA → MD serialiser | Core (TS) | `waToMd()`: WaDoc → Markdown, escaping | COMP-5 |
| COMP-9 | MD → WA converter | Core (TS) | `mdToWa()`: mdast → WA string, line splitting, whitespace hoisting, warnings | remark |
| COMP-10 | Conversion hook | React hook | `useConversion(state)`: memoised call into core | COMP-1, COMP-8, COMP-9 |

### High-Level Architecture Diagram

```
┌──────────────────────────── Browser (static site, no network) ────────────────────────────┐
│                                                                                           │
│  ┌─────────────┐   state    ┌────────────────┐                                            │
│  │ COMP-7      │◄──────────►│ COMP-1 App     │                                            │
│  │ localStorage│            │ shell + state  │                                            │
│  └─────────────┘            └───┬─────────┬──┘                                            │
│                                 │         │                                               │
│                    ┌────────────▼──┐   ┌──▼───────────┐                                   │
│                    │ COMP-2 Editor │   │ COMP-3       │                                   │
│                    │ panes + copy  │   │ Options      │                                   │
│                    └──────┬────────┘   └──────────────┘                                   │
│                           │ input,options,direction                                       │
│                    ┌──────▼─────────┐                                                     │
│                    │ COMP-10        │                                                     │
│                    │ useConversion  │                                                     │
│                    └───┬────────┬───┘                                                     │
│          MD→WA         │        │        WA→MD                                            │
│      ┌─────────────────▼─┐    ┌─▼───────────────────┐                                     │
│      │ COMP-9 mdToWa     │    │ COMP-5 parseWa      │──┐                                  │
│      │ (remark → WA str) │    │   ▼                 │  │ WaDoc                            │
│      └──────────┬────────┘    │ COMP-8 serialiseMd  │  │                                  │
│                 │ WA string   └─────────────────────┘  │                                  │
│                 └───────────► parseWa ────────────────►▼                                  │
│                                              ┌────────────────┐                           │
│                                              │ COMP-4 Preview │                           │
│                                              └────────────────┘                           │
└───────────────────────────────────────────────────────────────────────────────────────────┘
```

## Data Flow Specifications

### Flow 1: Markdown → WhatsApp

```
1. User types Markdown          → COMP-2 input (string)
2. App state update             → COMP-1 {input, direction:'md-to-wa', options}
3. useConversion(state)         → COMP-10 (memoised)
4. mdToWa(input, options)       → COMP-9
     a. normalise \r\n → \n
     b. remark-parse + remark-gfm → mdast
     c. walk mdast → flat inline segments with active marks + block structure
     d. split segments at newlines, hoist whitespace, drop empty spans
     e. apply option mappings (headings/links/images/tables/hr)
     f. protect literal markers (zero-width space) if enabled
     g. join blocks → WA string, collect warnings
5. ConversionResult             → COMP-2 output pane + warnings list
6. parseWa(result.output)       → COMP-5 → WaDoc → COMP-4 preview
```

**Data transformations:** string → mdast → segments `{text, marks:Set<bold|italic|strike|code>}` → lines → WA string → WaDoc (for preview only).

### Flow 2: WhatsApp → Markdown

```
1. User types/pastes WA text    → COMP-2 input
2. useConversion                → COMP-10
3. parseWa(input)               → COMP-5 → WaDoc
4. serialiseMd(doc, options)    → COMP-8 → Markdown with escaping
5. ConversionResult             → output pane + warnings
6. WaDoc                        → COMP-4 preview (input shown as WA)
```

### Flow 3: Swap

```
1. User presses Swap            → COMP-1
2. input := result.output; direction := opposite
3. Flow 1 or 2 runs on the new input
```

### Flow 4: Persistence

```
state change → debounce 300 ms → JSON.stringify → localStorage['markwa:v1']
load → try JSON.parse → validate shape → merge with defaults → state
```

## Integration Points

### Internal

| Source | Target | Mechanism | Data | Purpose |
|--------|--------|-----------|------|---------|
| COMP-1 | COMP-10 | React hook call | `{input, direction, options}` | Trigger conversion |
| COMP-10 | COMP-8/9 | Direct function call | strings, options | Pure conversion |
| COMP-9 | COMP-5 | Function call | WA string | Preview AST |
| COMP-1 | COMP-7 | Hook | `PersistedState` | Save/restore |

### External (build-time libraries and browser APIs)

| Name | Type | Purpose | Failure handling |
|------|------|---------|------------------|
| `unified`, `remark-parse`, `remark-gfm` | npm libs | Markdown → mdast incl. strikethrough, tables | Core wraps in try/catch; returns input + error warning |
| `navigator.clipboard.writeText` | Browser API | Copy | Fallback to select-all + manual copy message |
| `localStorage` | Browser API | Persistence | Swallow errors, run with defaults |
| Vite, Vitest, React Testing Library | Tooling | Build and tests | n/a |

There are no network calls at runtime.

## Conversion Rules

### Markdown → WhatsApp (inline)

| Markdown | WhatsApp | Notes |
|----------|----------|-------|
| `**x**`, `__x__` | `*x*` | |
| `*x*`, `_x_` | `_x_` | |
| `***x***` | `*_x_*` | nested markers |
| `~~x~~` | `~x~` | GFM |
| `` `x` `` | `` `x` `` | no inner formatting |
| `[t](u)` | `t (u)` | option `links`; `t==u` → `u` |
| `![a](u)` | `a (u)` | option `images` |
| hard/soft line break | `\n` | spans split per line |

### Markdown → WhatsApp (block)

| Markdown | WhatsApp | Notes |
|----------|----------|-------|
| `# H` … `###### H` | `*H*` | option `headings` (bold / bold-uppercase / plain), warning `HEADING_APPROXIMATED` |
| paragraph | paragraph | blank line between |
| `- a` / `* a` | `- a` | option `bulletMarker`; nested items indented 2 spaces per level |
| `3. a` | `3. a` | start number preserved |
| `> q` | `> q` | each line prefixed |
| fenced code | ` ```\ncode\n``` ` | language tag dropped |
| table (GFM) | monospace block with aligned columns | option `tables`, warning `TABLE_APPROXIMATED` |
| `---` | `────────` | option `horizontalRule` |
| raw HTML | text content only | warning `HTML_STRIPPED` |

### WhatsApp → Markdown

| WhatsApp | Markdown |
|----------|----------|
| `*x*` | `**x**` |
| `_x_` | `*x*` |
| `~x~` | `~~x~~` |
| `` `x` `` | `` `x` `` (longer fence if x contains backticks) |
| ` ```x``` ` | fenced block |
| `- x` / `* x` at line start | `- x` |
| `N. x` | `N. x` |
| `> x` | `> x` |
| literal markers / Markdown-special chars | backslash-escaped |

### WA marker recognition rules (used by `parseWa`)

1. Markers: `*`, `_`, `~`, `` ` `` (inline); ` ``` ` (block).
2. An opening marker is valid only at line start or after whitespace or punctuation, and must be followed by a non-space character.
3. A closing marker must be preceded by a non-space character; the pair must be on the same line.
4. The span must contain at least one character; `**` or `__` is literal.
5. Inline code and monospace contents are literal, with no nested parsing.
6. Nesting of `*`, `_`, `~` is allowed, and spans must close in LIFO order, otherwise the inner unmatched marker is literal.
7. Block markers (`- `, `* `, `N. `, `> `) are recognised only at line start and followed by a space. A line starting `* ` is a bullet, not an opening bold marker.

These follow observed WhatsApp behaviour and are validated against real clients in task 1.3. Treat that task's findings as authoritative over this table.

### MD → WA line-splitting algorithm (REQ-3)

```
serialiseInline(node, activeMarks) → Segment[]            // Segment = {text, marks}
  text node        → [{text, marks: activeMarks}]
  strong/emphasis/delete → recurse with marks ∪ {bold|italic|strike}
  inlineCode       → [{text, marks: {code}}]              // marks beyond code are ignored
  break / "\n"     → [{text:"\n", marks: ∅}]

renderLine(segments):
  merge adjacent segments with equal marks
  for each segment with marks:
      split leading/trailing whitespace → emit outside markers
      if trimmed text empty → emit whitespace only
      else wrap: open markers in fixed order bold→italic→strike, close in reverse
split on "\n" first, so a marker pair can never cross a newline
```

## Data Models

```ts
export type Direction = 'md-to-wa' | 'wa-to-md';

export interface ConvertOptions {
  headings: 'bold' | 'bold-uppercase' | 'plain';
  links: 'text-and-url' | 'url-only' | 'text-only';
  images: 'alt-and-url' | 'drop';
  tables: 'monospace' | 'list' | 'drop';
  horizontalRule: 'line' | 'drop';
  bulletMarker: '-' | '*';
  protectLiteralMarkers: boolean;
}

export type WarningCode =
  | 'HEADING_APPROXIMATED' | 'LINK_APPROXIMATED' | 'IMAGE_APPROXIMATED'
  | 'TABLE_APPROXIMATED'   | 'HR_APPROXIMATED'   | 'HTML_STRIPPED'
  | 'NESTED_LIST_FLATTENED'| 'INTERNAL_ERROR';

export interface ConversionWarning { code: WarningCode; message: string; line?: number }
export interface ConversionResult  { output: string; warnings: ConversionWarning[] }

// WhatsApp AST
export type WaInline =
  | { type: 'text';   value: string }
  | { type: 'bold' | 'italic' | 'strike'; children: WaInline[] }
  | { type: 'code';   value: string };

export type WaBlock =
  | { type: 'paragraph'; children: WaInline[] }
  | { type: 'bullets';   items: WaInline[][] }
  | { type: 'ordered';   start: number; items: WaInline[][] }
  | { type: 'quote';     children: WaInline[] }
  | { type: 'monospace'; value: string };
export interface WaDoc { blocks: WaBlock[] }

export interface PersistedState {
  v: 1; direction: Direction; input: string; options: ConvertOptions;
}
```

## Interfaces

```ts
// src/core/index.ts: pure, synchronous, never throws
export function mdToWa(input: string, options?: Partial<ConvertOptions>): ConversionResult;
export function waToMd(input: string, options?: Partial<ConvertOptions>): ConversionResult;
export function parseWa(input: string): WaDoc;

// src/hooks/useConversion.ts
export function useConversion(s: { input: string; direction: Direction; options: ConvertOptions }):
  { result: ConversionResult; previewDoc: WaDoc };

// src/lib/clipboard.ts
export function copyText(text: string): Promise<'copied' | 'fallback'>;

// src/lib/storage.ts
export function loadState(): PersistedState | null;
export function saveState(s: PersistedState): void;
```

## Round-trip Guarantees

| Path | Guarantee |
|------|-----------|
| WA → MD → WA | Stable for supported syntax: output equals input after normalising bullet marker (`* ` → `- `) |
| MD → WA → MD | Not guaranteed; headings, links, tables and images are lossy. Tests assert only for the supported subset |
| X → X' → X'' | Idempotent: converting the output a second time in the same direction pair yields the same string |

## Error Handling

| Category | Handling |
|----------|----------|
| Parser/internal exception | Catch at core boundary, return `{output: input, warnings:[INTERNAL_ERROR]}` |
| Clipboard denied/unavailable | Fallback to `select()` plus hint text |
| Corrupt `localStorage` | Ignore, start from defaults |
| Very large input | Convert in `useMemo` with deferred value (`useDeferredValue`) so typing stays responsive |

## Testing Strategy

### Unit tests (Vitest), `src/core`

- Table-driven golden fixtures, one row per mapping above. Examples:

| Direction | Input | Expected output |
|-----------|-------|-----------------|
| MD→WA | `**bold** and *it* and ~~old~~` | `*bold* and _it_ and ~old~` |
| MD→WA | `# Title` | `*Title*` |
| MD→WA | `**line one\nline two**` | `*line one*\n*line two*` |
| MD→WA | `**padded **x` | `*padded* x` |
| MD→WA | `[site](https://a.id)` | `site (https://a.id)` |
| MD→WA | `- a\n- b` | `- a\n- b` |
| WA→MD | `*b* _i_ ~s~` | `**b** *i* ~~s~~` |
| WA→MD | `snake_case_name` | `snake\_case\_name` |
| WA→MD | `*unclosed` | `\*unclosed` |
| WA→MD | `` `*not bold*` `` | `` `*not bold*` `` |

- Property tests (`fast-check`): never throws; WA output never has a marker pair spanning a newline; `parseWa` output re-serialised to WA is stable.
- Coverage ≥ 90% on `src/core`.

### Component tests (React Testing Library)

- Typing updates output; swap exchanges panes; copy button calls clipboard; warnings render in the live region; options change output; persistence restores state.

### Manual / device validation

- Paste converter output into WhatsApp (Android, iOS, Web) and compare with the preview for a fixed checklist of 15 samples. Record mismatches and fix `parseWa` or the preview.

### Accessibility

- `axe` check in CI on the main page; manual keyboard pass.

## Project Structure

```
markwa/
├─ src/
│  ├─ core/
│  │  ├─ index.ts            # public API
│  │  ├─ options.ts          # defaults + types
│  │  ├─ wa/parse.ts         # COMP-5
│  │  ├─ wa/toMarkdown.ts    # COMP-8
│  │  ├─ md/toWa.ts          # COMP-9
│  │  ├─ md/lines.ts         # split + hoist whitespace
│  │  └─ __tests__/          # golden + property tests
│  ├─ components/            # App, Editor, Options, Preview, Warnings
│  ├─ hooks/useConversion.ts
│  ├─ lib/{clipboard,storage}.ts
│  ├─ strings.ts             # all UI text
│  └─ main.tsx
├─ index.html
├─ vite.config.ts
├─ Dockerfile                # optional
└─ README.md
```

## Deployment

Static build (`vite build` → `dist/`) deployable to any static host (GitHub Pages, Cloudflare Pages, Netlify) or served by nginx.

```dockerfile
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
```

Security headers (via host or nginx): `Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'`, `Referrer-Policy: no-referrer`.

No environment variables are required.

## Performance Targets

- Conversion ≤ 20 ms for 10 KB input on a mid-range phone; ≤ 200 ms for 100 KB.
- First load JS ≤ 150 KB gzip (remark stack is the largest part; lazy-load the options panel and preview if needed).

## Security Considerations

- Preview renders React elements only, never `dangerouslySetInnerHTML`, so pasted HTML or scripts are inert.
- Raw HTML in Markdown is stripped to text by the converter, never executed.
- No third-party scripts, no analytics, strict CSP.
- Zero-width spaces inserted by "protect literal markers" are documented in the UI so users aren't surprised.

## System Boundaries

**In scope:** bidirectional MD ⇄ WA text conversion, preview, options, copy, persistence, static deployment.

**Out of scope:** WhatsApp APIs, WYSIWYG editing, other chat dialects (core is structured so a new dialect is a new parser/serialiser pair), server-side features.

**Assumptions:** WA syntax rules as listed above (validated in task 1.3); modern browsers with ES2020 and `localStorage`.

## Design Decisions and Alternatives

| Decision | Alternative | Why this way |
|----------|-------------|--------------|
| remark for MD parsing | regex replacements | Nesting, code spans and escapes need a real parser |
| Hand-written `parseWa` | regex | LIFO nesting and boundary rules are easier to get right in a tokenizer |
| Shared WaDoc for preview and WA→MD | separate preview renderer from string | One parser means preview cannot drift from conversion |
| TypeScript | JavaScript | Option and AST types catch mapping gaps; small cost |
| No backend | Serverless function | Privacy requirement and zero hosting cost |
