/**
 * Second entry point: Vercel Web Analytics + Speed Insights. Kept apart from main.js on purpose:
 * it is not part of the app's wiring, and the app must run the same without it (ad blockers, dev).
 */
import { inject } from '@vercel/analytics';
import { injectSpeedInsights } from '@vercel/speed-insights';
import { scrubInsightsEvent } from './app/scrubInsightsEvent.js';

// Production builds only: the scripts are served by Vercel (/_vercel/…), and dev visits aren't visitors.
if (import.meta.env.PROD) {
  inject({ mode: 'production', beforeSend: scrubInsightsEvent });
  injectSpeedInsights({ beforeSend: scrubInsightsEvent });
}
