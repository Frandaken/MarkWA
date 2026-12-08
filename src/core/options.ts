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
  | 'HEADING_APPROXIMATED'
  | 'LINK_APPROXIMATED'
  | 'IMAGE_APPROXIMATED'
  | 'TABLE_APPROXIMATED'
  | 'HR_APPROXIMATED'
  | 'HTML_STRIPPED'
  | 'NESTED_LIST_FLATTENED'
  | 'INTERNAL_ERROR';

export interface ConversionWarning {
  code: WarningCode;
  message: string;
  line?: number;
}

export interface ConversionResult {
  output: string;
  warnings: ConversionWarning[];
}

export type WaInline =
  | { type: 'text'; value: string }
  | { type: 'bold' | 'italic' | 'strike'; children: WaInline[] }
  | { type: 'code'; value: string };

export type WaBlock =
  | { type: 'paragraph'; children: WaInline[] }
  | { type: 'bullets'; items: WaInline[][] }
  | { type: 'ordered'; start: number; items: WaInline[][] }
  | { type: 'quote'; children: WaInline[] }
  | { type: 'monospace'; value: string };

export interface WaDoc {
  blocks: WaBlock[];
}

export interface PersistedState {
  v: 1;
  direction: Direction;
  input: string;
  options: ConvertOptions;
}

export const DEFAULT_OPTIONS: ConvertOptions = {
  headings: 'bold',
  links: 'text-and-url',
  images: 'alt-and-url',
  tables: 'monospace',
  horizontalRule: 'line',
  bulletMarker: '-',
  protectLiteralMarkers: false,
};

export function resolveOptions(partial?: Partial<ConvertOptions>): ConvertOptions {
  if (!partial) {
    return { ...DEFAULT_OPTIONS };
  }
  return {
    headings:
      partial.headings === 'bold' ||
      partial.headings === 'bold-uppercase' ||
      partial.headings === 'plain'
        ? partial.headings
        : DEFAULT_OPTIONS.headings,
    links:
      partial.links === 'text-and-url' ||
      partial.links === 'url-only' ||
      partial.links === 'text-only'
        ? partial.links
        : DEFAULT_OPTIONS.links,
    images:
      partial.images === 'alt-and-url' || partial.images === 'drop'
        ? partial.images
        : DEFAULT_OPTIONS.images,
    tables:
      partial.tables === 'monospace' ||
      partial.tables === 'list' ||
      partial.tables === 'drop'
        ? partial.tables
        : DEFAULT_OPTIONS.tables,
    horizontalRule:
      partial.horizontalRule === 'line' || partial.horizontalRule === 'drop'
        ? partial.horizontalRule
        : DEFAULT_OPTIONS.horizontalRule,
    bulletMarker:
      partial.bulletMarker === '-' || partial.bulletMarker === '*'
        ? partial.bulletMarker
        : DEFAULT_OPTIONS.bulletMarker,
    protectLiteralMarkers:
      typeof partial.protectLiteralMarkers === 'boolean'
        ? partial.protectLiteralMarkers
        : DEFAULT_OPTIONS.protectLiteralMarkers,
  };
}
