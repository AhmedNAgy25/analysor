const { chromium } = require('playwright')

async function checkWaterfall(page) {
  const entries = Array.from({ length: 180 }, (_, i) => ({
    startedDateTime: new Date(1700000000000 + i * 20).toISOString(),
    time: 12,
    request: { method: 'GET', url: `https://example.test/asset-${i}`, headers: [] },
    response: { status: 200, headers: [], content: { size: 100, mimeType: 'text/plain' } },
    timings: { send: 1, wait: 10, receive: 1 },
  }))
  await page.getByRole('button', { name: 'Get Started' }).click()
  await page.setInputFiles('input[type=file]', {
    name: 'timings.har',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ log: { version: '1.2', entries } })),
  })
  await page.getByRole('tab', { name: 'Waterfall' }).click()
  const panel = page.locator('#tabpanel-waterfall')
  const row = (i) => panel.getByRole('button', { name: `GET example.test/asset-${i}, status 200, 12 ms` })
  const focused = (i) => row(i).and(page.locator(':focus')).waitFor({ timeout: 3000 })

  await panel.getByRole('button', { name: 'Fit' }).press('Tab')
  await focused(0)
  if (await row(entries.length - 1).count()) throw new Error('Expected a virtualized list')
  await page.keyboard.press('ArrowDown')
  await focused(1)
  // Scrolling away must not unmount the focused button.
  await row(1).hover()
  await page.mouse.wheel(0, 10000)
  await row(entries.length - 1).waitFor({ timeout: 3000 })
  await focused(1)
  await page.keyboard.press('ArrowUp')
  await focused(0)
  await page.keyboard.press('End')
  await focused(entries.length - 1)
  await page.keyboard.press('Home')
  await focused(0)
  await page.keyboard.press('Enter')
  await page.locator('#tabpanel-requests').getByRole('button', { name: 'Overview', exact: true }).waitFor({ timeout: 5000 })
}

async function run() {
  const browser = await chromium.launch()
  const page = await browser.newPage()
  const port = process.env.PORT || 5176
  await page.goto(`http://localhost:${port}`)
  await page.waitForSelector('text=Analysor')

  // 1. Verify absence of role="application" on root/container
  const appRoleCount = await page.locator('[role="application"]').count()
  if (appRoleCount > 0) {
    throw new Error(`Accessibility violation: found ${appRoleCount} elements with role="application" (breaks screen readers)`)
  }
  console.log('✓ No invalid role="application" attributes found')

  // 2. Verify Skip to Main Content link
  const skipLink = page.locator('a[href="#main-content"]')
  const skipCount = await skipLink.count()
  if (skipCount === 0) {
    throw new Error('Accessibility violation: Skip to main content link missing')
  }
  console.log('✓ Skip to main content link present')

  // 3. Verify landmarks (main, header)
  const headerCount = await page.locator('header').count()
  const mainCount = await page.locator('main').count()
  if (headerCount === 0 || mainCount === 0) {
    throw new Error('Accessibility violation: Required landmarks (header, main) missing')
  }
  console.log('✓ Landmark regions verified (header, main)')

  // 4. Verify all visible buttons have accessible text, aria-label, or title
  const buttonAudit = await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('button'))
    const nameless = []
    for (const b of buttons) {
      if (b.offsetParent === null) continue // Skip hidden
      const text = b.innerText.trim()
      const ariaLabel = b.getAttribute('aria-label')?.trim()
      const title = b.getAttribute('title')?.trim()
      if (!text && !ariaLabel && !title) {
        nameless.push(b.outerHTML.slice(0, 80))
      }
    }
    return nameless
  })

  if (buttonAudit.length > 0) {
    throw new Error(`Accessibility violation: Found visible buttons without accessible name:\n  ${buttonAudit.join('\n  ')}`)
  }
  console.log('✓ All visible buttons have accessible names')

  await checkWaterfall(page)
  await browser.close()
  console.log('🎉 A11y tests passed successfully!')
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
