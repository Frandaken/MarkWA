/**
 * Copies text to the clipboard using the async Clipboard API.
 * Returns 'fallback' when the API is unavailable or permission is denied.
 */
export async function copyText(text: string): Promise<'copied' | 'fallback'> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return 'copied';
    } catch {
      return 'fallback';
    }
  }
  return 'fallback';
}
