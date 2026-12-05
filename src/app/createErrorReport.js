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

  const send = (kind, rawMessage, source = '', line = 0) => {
    try {
      const message = String(rawMessage).replace(URL_TAIL, '').slice(0, rules.MESSAGE_MAX_CHARS);
      const key = `${kind}:${message}`;
      if (seen.has(key) || seen.size >= rules.MAX_PER_PAGE) return;
      seen.add(key);
      track(EVENTS.JS_ERROR, { kind, message, source, line });
    } catch {
      // Reporting must never raise an error of its own (it would loop back into window.onerror).
    }
  };

  return {
    onError(event) {
      const error = event?.error;
      const message = error instanceof Error ? describe(error) : (event?.message ?? '');
      send('error', message, fileName(event?.filename), event?.lineno ?? 0);
    },
    onRejection: (event) => send('rejection', describe(event?.reason)),
    onContextLost: () => send('webglLost', 'WebGL context lost'),
  };
}
