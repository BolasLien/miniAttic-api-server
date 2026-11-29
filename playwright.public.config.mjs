// 部署後驗收：直接打公開網址（不啟動本機伺服器）
import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e/public',
  workers: 1,
  timeout: 180000,
  expect: { timeout: 15000 },
  reporter: [['list']],
  use: {
    browserName: 'chromium',
    viewport: { width: 1280, height: 800 },
    video: 'on',
    screenshot: 'on',
    trace: 'retain-on-failure'
  }
})
