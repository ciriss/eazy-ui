/**
 * Write text with the platform Clipboard API.
 *
 * Callers must update their success UI only after this promise resolves. An
 * unavailable or rejected clipboard write is an error, never a silent success.
 */
export async function writeToClipboard(text: string): Promise<void> {
  if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
    throw new Error('Clipboard API is unavailable in this context.');
  }
  await navigator.clipboard.writeText(text);
}
