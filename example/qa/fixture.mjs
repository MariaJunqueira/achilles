// Playwright's page, plus the two variables achilles-mutate uses to break the page on purpose.
import { test as base, expect } from '@playwright/test'

export const test = base.extend({
  page: async ({ page }, use) => {
    const { E2E_MUTATION_INIT: init, E2E_MUTATION_CSS: css } = process.env
    if (init) await page.addInitScript({ content: init })
    if (css) page.on('load', () => { page.addStyleTag({ content: css }).catch(() => {}) })
    await use(page)
  },
})
export { expect }
