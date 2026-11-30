import { defineConfig } from 'vite';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// MediaPipe loads its WASM runtime at run time from a folder URL, and the npm
// package doesn't export those files. This plugin serves them in dev and copies
// them into dist/ on build, so nothing is fetched from a CDN.
const WASM_DIR = fileURLToPath(new URL('./node_modules/@mediapipe/tasks-vision/wasm/', import.meta.url));
const WASM_BASE = 'mediapipe/wasm';

function mediapipeWasm() {
  const files = () => readdirSync(WASM_DIR);
  return {
    name: 'mediapipe-wasm',
    configureServer(server) {
      server.middlewares.use(`/${WASM_BASE}/`, (req, res, next) => {
        const file = req.url.split('?')[0].replace(/^\//, '');
        if (!files().includes(file)) return next();
        res.setHeader('Content-Type', file.endsWith('.wasm') ? 'application/wasm' : 'text/javascript');
        res.end(readFileSync(WASM_DIR + file));
      });
    },
    generateBundle() {
      for (const file of files()) {
        this.emitFile({ type: 'asset', fileName: `${WASM_BASE}/${file}`, source: readFileSync(WASM_DIR + file) });
      }
    },
  };
}

export default defineConfig({
  plugins: [mediapipeWasm()],
  server: { port: 5173 },
  // three.js + MediaPipe alone are ~650 kB minified (~180 kB gzip); that's expected here.
  build: { chunkSizeWarningLimit: 800 },
});
