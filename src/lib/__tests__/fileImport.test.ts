import { describe, expect, it } from 'vitest';
import { buildFilePreviewSnippet, classifyImportFile } from '../fileImport';

describe('fileImport helpers', () => {
  it('classifies markdown, txt, and unsupported filenames case-insensitively', () => {
    expect(classifyImportFile('notes.md')).toBe('markdown');
    expect(classifyImportFile('README.MD')).toBe('markdown');
    expect(classifyImportFile('draft.markdown')).toBe('markdown');
    expect(classifyImportFile('chat.txt')).toBe('txt');
    expect(classifyImportFile('EXPORT.TXT')).toBe('txt');
    expect(classifyImportFile('document.pdf')).toBe('unsupported');
    expect(classifyImportFile('archive.json')).toBe('unsupported');
    expect(classifyImportFile('no-extension')).toBe('unsupported');
  });

  it('builds a bounded preview snippet for .txt prompts', () => {
    expect(buildFilePreviewSnippet('')).toBe('');
    expect(buildFilePreviewSnippet('Line 1\r\nLine 2')).toBe('Line 1\nLine 2');
    expect(
      buildFilePreviewSnippet('L1\nL2\nL3\nL4\nL5')
    ).toBe('L1\nL2\nL3\nL4\n…');
  });
});
