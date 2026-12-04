/**
 * Drops the query and hash from an analytics event's URL before it leaves the page.
 * A challenge link carries the sender's name (`?c=…&n=<name>`), which must not reach analytics.
 * @template {{ url: string }} E
 * @param {E} event  Vercel Web Analytics / Speed Insights event
 * @returns {E} the same event, or a copy with the URL cut at the first `?` or `#`
 */
export function scrubInsightsEvent(event) {
  const cut = event.url.search(/[?#]/);
  return cut === -1 ? event : { ...event, url: event.url.slice(0, cut) };
}
