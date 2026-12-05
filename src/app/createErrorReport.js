import { EVENTS, ERRORS } from '../config.js';

/** A URL's query string and hash up to the next space: a challenge link carries the player's name there. */
const URL_TAIL = /([?#])\S*/g;

/** Text of an unknown thrown value, as `Name: message` for an Error. */
function describe(value) {
  if (value instanceof Error) return `${value.name}: ${value.message}`;
  return String(value);
}

/** The file name of a script URL, without path or query. */
function fileName(filename) {
  const path = String(filename ?? '').split(/[?#]/)[0];
  return path.slice(path.lastIndexOf('/') + 1);
}

/**
 * Turns the page's runtime errors into capped, scrubbed `js_error` events.
 * @param {{ track: (name: string, props: object) => void, rules?: typeof ERRORS }} deps
 * @returns {{ onError: (event: object) => void, onRejection: (event: object) => void, onContextLost: () => void }}
 */
export function createErrorReport({ track, rules = ERRORS }) {
  const seen = new Set();

  // Everything, including turning odd values into text, runs inside the guard: a report must never
  // raise an error of its own (it would loop back into window.onerror).
  const send = (kind, read) => {
    try {
      const { message: rawMessage, source = '', line = 0 } = read();
      const message = String(rawMessage).replace(URL_TAIL, '').slice(0, rules.MESSAGE_MAX_CHARS);
      const key = `${kind}:${message}`;
      if (seen.has(key) || seen.size >= rules.MAX_PER_PAGE) return;
      seen.add(key);
      track(EVENTS.JS_ERROR, { kind, message, source, line });
    } catch {
      // Dropped on purpose: see above.
    }
  };

  return {
    onError: (event) => send('error', () => {
      const error = event?.error;
      const message = error instanceof Error ? describe(error) : (event?.message ?? '');
      return { message, source: fileName(event?.filename), line: event?.lineno ?? 0 };
    }),
    onRejection: (event) => send('rejection', () => ({ message: describe(event?.reason) })),
    onContextLost: () => send('webglLost', () => ({ message: 'WebGL context lost' })),
  };
}
