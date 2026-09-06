const { chromium } = require('playwright')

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

  await browser.close()
  console.log('🎉 A11y tests passed successfully!')
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
