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

  // 5. Verify screen reader announcements for loads, secrets, errors and filter results
  const announced = (text) =>
    page
      .waitForFunction((t) => document.getElementById('announcements').textContent.includes(t), text, { timeout: 5000 })
      .catch(() => { throw new Error(`Accessibility violation: "${text}" was not announced`) })
  const capture = (urls, headers = []) => JSON.stringify({
    log: {
      version: '1.2',
      creator: { name: 'smoke-a11y', version: '1' },
      entries: urls.map((url) => ({
        startedDateTime: '2026-01-01T00:00:00.000Z',
        time: 10,
        request: { method: 'GET', url, httpVersion: 'HTTP/1.1', headers, queryString: [], cookies: [], headersSize: -1, bodySize: 0 },
        response: { status: 200, statusText: 'OK', httpVersion: 'HTTP/1.1', headers: [], cookies: [], content: { size: 2, mimeType: 'text/plain', text: 'ok' }, redirectURL: '', headersSize: -1, bodySize: 2 },
        cache: {},
        timings: { send: 1, wait: 8, receive: 1 },
      })),
    },
  })
  const upload = (name, text) =>
    page.setInputFiles('input[type="file"]', { name, mimeType: 'application/json', buffer: Buffer.from(text) })

  await page.click('button:has-text("Get Started")')
  await upload('broken.har', '{ not json')
  await announced('Could not load the capture')
  await upload('shop.har', capture(
    ['https://shop.test/api/cart', 'https://shop.test/api/user', 'https://shop.test/logo.png'],
    [{ name: 'Authorization', value: `Bearer ${'a1B2c3D4'.repeat(5)}` }],
  ))
  await announced('Loaded shop.har.')
  await announced('possible secret')

  await page.click('role=tab[name=/Requests/]')
  await page.evaluate(() => {
    window.announcements = []
    const area = document.getElementById('announcements')
    new MutationObserver(() => { if (area.textContent) window.announcements.push(area.textContent) })
      .observe(area, { childList: true, characterData: true, subtree: true })
  })
  await page.locator('input[placeholder^="Search URL"]').pressSequentially('/api/', { delay: 50 })
  await announced('Showing 2 of 3 requests')
  const spoken = await page.evaluate(() => window.announcements)
  if (spoken.length !== 1) throw new Error(`Accessibility violation: results announced while typing: ${spoken.join(' | ')}`)
  console.log('✓ Loads, secrets, errors and filter results are announced')

  await browser.close()
  console.log('🎉 A11y tests passed successfully!')
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
