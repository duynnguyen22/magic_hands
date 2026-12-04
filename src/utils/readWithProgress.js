/**
 * Reads a download's body while reporting how much has arrived, so the start screen can show a
 * percentage instead of a frozen "loading…" on a slow connection.
 * @param {Response} response
 * @param {(ratio: number) => void} onProgress  0..1 after each chunk; never called when the size is unknown
 * @returns {Promise<Uint8Array>} the whole body
 */
export async function readWithProgress(response, onProgress) {
  if (!response.ok) throw new Error(`Download failed (${response.status}): ${response.url}`);
  const total = Number(response.headers.get('content-length')) || 0;
  if (!total || !response.body) return new Uint8Array(await response.arrayBuffer());

  const reader = response.body.getReader();
  const chunks = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    onProgress(Math.min(1, received / total));
  }
  return concat(chunks, received);
}

/** @param {Uint8Array[]} chunks @param {number} length */
function concat(chunks, length) {
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}
