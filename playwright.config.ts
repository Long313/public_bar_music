import { defineConfig, devices } from '@playwright/test';

/**
 * QA suite. Two builds are served:
 *  - dist-qa (`npm run build:qa`, port 4174): the production bundle + debug tools (window.__pbm.debug) — all functional tests
 *  - dist    (`npm run build`,    port 4173): the real production build — smoke test that debug tooling is absent
 * Uses the locally installed Google Chrome (channel 'chrome'); WebGL runs on the GPU through ANGLE/Metal.
 */
const chrome = {
  channel: 'chrome' as const,
  headless: false, // replaced by --headless=new below (the new headless mode keeps the GPU / WebGL2)
  launchOptions: { args: ['--headless=new', '--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info', '--js-flags=--expose-gc'] },
};

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1, // one GPU-heavy page at a time keeps FPS numbers meaningful
  retries: 0,
  reporter: [['list'], ['json', { outputFile: 'docs/qa/playwright-results.json' }]],
  outputDir: 'test-results',
  use: { trace: 'retain-on-failure', screenshot: 'only-on-failure', viewport: { width: 1440, height: 900 }, ...chrome },
  projects: [
    { name: 'qa-desktop', testIgnore: [/prod\.spec/, /mobile\.spec/], use: { baseURL: 'http://localhost:4174/' } },
    { name: 'qa-mobile', testMatch: /mobile\.spec/, use: { ...devices['iPhone 13'], browserName: 'chromium', ...chrome, baseURL: 'http://localhost:4174/' } },
    { name: 'prod', testMatch: /prod\.spec/, use: { baseURL: 'http://localhost:4173/' } },
  ],
  webServer: [
    { command: 'npx vite preview --outDir dist-qa --port 4174 --strictPort', url: 'http://localhost:4174/', reuseExistingServer: true, timeout: 60_000 },
    { command: 'npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173/', reuseExistingServer: true, timeout: 60_000 },
    // Online Lounge server (serves dist-qa + /ws) for tests/e2e/15-online.spec.ts
    { command: 'node server/index.ts --static dist-qa --port 8788', url: 'http://localhost:8788/healthz', reuseExistingServer: true, timeout: 30_000 },
    { command: 'node scripts/peer-server.mjs', url: 'http://localhost:9000/peerjs', reuseExistingServer: true, timeout: 30_000 },
    { command: 'node server/index.ts --static dist-p2p --port 8790', url: 'http://localhost:8790/healthz', reuseExistingServer: true, timeout: 30_000 },
    { command: 'node server/index.ts --static dist --port 8789', url: 'http://localhost:8789/healthz', reuseExistingServer: true, timeout: 30_000 },
  ],
});
