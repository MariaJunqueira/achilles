import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'qa',
  // Not Playwright's default, which is emptied at every run and can sit in the parent folder.
  outputDir: '.achilles/test-results',
  timeout: 15_000,
  expect: { timeout: 2_000 },
  use: { baseURL: process.env.PLAYWRIGHT_TEST_BASE_URL, video: 'on', screenshot: 'on' },
})
