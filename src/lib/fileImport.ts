export type ImportFileKind = 'markdown' | 'txt' | 'unsupported';

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024; // 5 MB

export function classifyImportFile(fileName: string): ImportFileKind {
  const lower = fileName.trim().toLowerCase();
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) {
    return 'markdown';
  }
  if (lower.endsWith('.txt')) {
    return 'txt';
  }
  return 'unsupported';
}

export function buildFilePreviewSnippet(content: string, maxLines = 4, maxChars = 240): string {
  const normalized = content.replace(/\r\n?/g, '\n').trim();
  if (!normalized) return '';
  const lines = normalized.split('\n').slice(0, maxLines);
  let snippet = lines.join('\n');
  if (snippet.length > maxChars) {
    snippet = `${snippet.slice(0, maxChars).trimEnd()}…`;
  } else if (normalized.split('\n').length > maxLines) {
    snippet = `${snippet}\n…`;
  }
  return snippet;
}
