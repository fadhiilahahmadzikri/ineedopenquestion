'use client';

import { zip, type AsyncZippable } from 'fflate';

/** Triggers a native browser download for an object URL or raw Blob without leaving DOM nodes behind. */
export function triggerUrlDownload(url: string, filename: string): void {
  if (typeof document === 'undefined') return;
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

/** Triggers a native browser download from an in-memory Blob and revokes the temporary object URL. */
export function triggerBlobDownload(blob: Blob, filename: string): void {
  if (typeof URL === 'undefined' || typeof document === 'undefined') return;
  const url = URL.createObjectURL(blob);
  triggerUrlDownload(url, filename);
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
}

/** Downloads arbitrary serializable data as formatted UTF-8 JSON. */
export function triggerJsonDownload(data: unknown, filename: string): void {
  const json = JSON.stringify(data, null, 2);
  triggerBlobDownload(new Blob([json], { type: 'application/json;charset=utf-8' }), filename);
}

/** Compresses a named file map into a standard PKZIP Blob with optional AbortSignal cancellation. */
export function compressFilesToZipBlob(
  entries: AsyncZippable,
  signal?: AbortSignal,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Ekspor ZIP dibatalkan.', 'AbortError'));
      return;
    }

    let settled = false;
    const cancelZip = zip(entries, (err, data) => {
      if (settled) return;
      settled = true;
      signal?.removeEventListener('abort', onAbort);
      if (err) {
        reject(err);
        return;
      }
      const copy = new Uint8Array(new ArrayBuffer(data.byteLength));
      copy.set(data);
      resolve(new Blob([copy], { type: 'application/zip' }));
    });

    function onAbort() {
      if (settled) return;
      settled = true;
      cancelZip();
      reject(new DOMException('Ekspor ZIP dibatalkan.', 'AbortError'));
    }

    signal?.addEventListener('abort', onAbort, { once: true });
  });
}
