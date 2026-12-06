import { defineConfig, devices } from '@playwright/test';
import { FAKE_SUPABASE_URL, FAKE_SUPABASE_KEY } from './e2e/fakeBackend.js';

/** `vite preview`'s port; strict, so a stale server on it fails the run instead of being tested. */
const PORT = 4173;
/** The e2e build has its own folder: CI uploads dist/, which must stay the real build. */
const OUT_DIR = 'dist-e2e';

/**
 * Browser smoke tests: the production build, played with the keyboard in headless Chromium.
 * Unit tests can't see main.js wiring, three.js or the DOM; these catch a page that no longer starts.
 */
export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.js', // not *.spec.js / *.test.js, which Vitest would pick up
  // One page at a time: software WebGL is CPU-bound, and parallel pages drop the frame rate so far that
  // game time (capped per frame by MAX_FRAME_DT) crawls and timed steps stop meaning anything.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  // A Rush round is 63 s of game time, and under 1 / MAX_FRAME_DT fps game time runs slower than real time.
  timeout: 240_000,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `vite build --outDir ${OUT_DIR} && vite preview --outDir ${OUT_DIR} --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false, // always the build made with the fake Supabase below
    timeout: 120_000,
    // Real env vars win over .env files in Vite, so a local .env.local can't point the build at production.
    env: { VITE_SUPABASE_URL: FAKE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY: FAKE_SUPABASE_KEY },
  },
});
