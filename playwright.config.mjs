// 端到端測試：真的打開舊前台、舊後台（先跑 e2e/build-apps.sh 打包），接本機 Worker
import { defineConfig } from '@playwright/test'

const STATE = '.wrangler/e2e-state'

export default defineConfig({
  testDir: 'e2e',
  testIgnore: 'public/**',
  workers: 1,
  timeout: 120000,
  expect: { timeout: 10000 },
  reporter: [['list']],
  use: {
    browserName: 'chromium',
    viewport: { width: 1280, height: 800 },
    video: 'on',
    screenshot: 'on',
    trace: 'retain-on-failure'
  },
  webServer: [
    {
      command: `npx wrangler d1 migrations apply DB --local --persist-to ${STATE} && npx wrangler dev --port 8787 --test-scheduled --persist-to ${STATE}`,
      url: 'http://localhost:8787/heartbeat',
      reuseExistingServer: false,
      timeout: 60000
    },
    { command: 'node e2e/static-server.mjs .e2e-dist/front 4101', url: 'http://127.0.0.1:4101/', reuseExistingServer: false },
    { command: 'node e2e/static-server.mjs .e2e-dist/back 4102', url: 'http://127.0.0.1:4102/', reuseExistingServer: false }
  ]
})
