/** Keep the blob URL alive this long after the click; Safari/Firefox start the download asynchronously. */
const REVOKE_DELAY_MS = 10_000;

/**
 * Save a blob via a temporary <a download> link.
 * @param {Blob} blob
 * @param {string} filename
 */
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
}
