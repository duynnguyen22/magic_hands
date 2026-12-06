/**
 * Feeds the page's error, unhandled-rejection and WebGL-context-lost events to an error report.
 * @param {EventTarget} target  The window.
 * @param {EventTarget} canvas  The WebGL canvas.
 * @param {{ onError: Function, onRejection: Function, onContextLost: Function }} report
 */
export function bindErrorReport(target, canvas, report) {
  target.addEventListener('error', report.onError);
  target.addEventListener('unhandledrejection', report.onRejection);
  canvas.addEventListener('webglcontextlost', report.onContextLost);
}
