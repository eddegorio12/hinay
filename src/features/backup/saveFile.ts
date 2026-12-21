export type SaveResult = 'shared' | 'downloaded' | 'cancelled';

/**
 * Hands a text file to the user. On touch devices that can share files (most phones),
 * the system share sheet lets them save it to Files, Drive or a chat with themselves.
 * Elsewhere the file is downloaded.
 */
export async function saveTextFile(text: string, fileName: string): Promise<SaveResult> {
  const file = new File([text], fileName, { type: 'application/octet-stream' });
  const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

  if (touch && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: fileName });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
      // Sharing failed for another reason: fall back to a download.
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.rel = 'noopener';
    document.body.append(link);
    link.click();
    link.remove();
  } finally {
    // Give the browser time to start the download before revoking the URL.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
  return 'downloaded';
}
