import { CARD } from '../config.js';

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

/**
 * Share the card with the Web Share API, or download it and copy the caption.
 * @param {Blob} blob PNG
 * @param {{filename:string, caption?:string, nav?:Navigator, download?:(blob:Blob, filename:string)=>void}} opts
 * @returns {Promise<'shared'|'downloaded'|'downloadedNoCaption'|'cancelled'>} 'downloaded' means the
 *   caption was copied too; 'downloadedNoCaption' that the download went ahead without it
 */
export async function shareCard(blob, { filename, caption = CARD.CAPTION, nav = navigator, download = downloadBlob }) {
  const files = [new File([blob], filename, { type: 'image/png' })];
  if (nav.canShare?.({ files })) {
    try {
      await nav.share({ files, text: caption });
      return 'shared';
    } catch (err) {
      if (err?.name === 'AbortError') return 'cancelled';
      // Any other share failure: fall through to the download path.
    }
  }
  download(blob, filename);
  return (await copyText(nav, caption)) ? 'downloaded' : 'downloadedNoCaption';
}

/** @returns {Promise<boolean>} whether the text reached the clipboard */
async function copyText(nav, text) {
  if (!nav.clipboard?.writeText) return false;
  try {
    await nav.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard needs permission/focus; the caption is a bonus, the download already succeeded.
    return false;
  }
}
