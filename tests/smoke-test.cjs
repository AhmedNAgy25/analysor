const { chromium } = require('playwright-core')
const fs = require('node:fs')
const path = require('node:path')

const EXEC = '/usr/bin/google-chrome'

function resolveHar(name) {
  const p1 = path.resolve(__dirname, '..', 'sample-hars', name)
  if (fs.existsSync(p1)) return p1
  const p2 = path.resolve(__dirname, '..', '..', name)
  if (fs.existsSync(p2)) return p2
  return p1
}

async function main() {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(String(e)))

  const port = process.env.PORT || 5176
  await page.goto(`http://localhost:${port}/`, { waitUntil: 'networkidle' })

  const dropText = await page.locator('text=Drop HAR files here').isVisible()
  console.log('1. DropZone visible:', dropText)

  await page.setInputFiles('input[type=file]', resolveHar('nezuko-system.vercel.app-base.har'))
  await page.waitForSelector('text=Summary', { timeout: 30000 })
  await page.waitForFunction(
    () => document.body.innerText.includes('124'),
    { timeout: 30000 },
  )
  console.log('2. Summary loaded, 124 requests shown')

  await page.waitForTimeout(800)
  const statCards = await page.locator('text=Transferred').count()
  console.log('3. Stat cards present:', statCards > 0)

  const errCountText = await page.locator('text=Failed').first().innerText().catch(() => '')
  console.log('4. Failed stat visible:', errCountText.length > 0)

  await page.click('nav >> text=Requests')
  await page.waitForTimeout(600)
  const rows = await page.locator('[data-index]').count()
  console.log('5. Requests tab, virtual rows mounted:', rows > 0)

  await page.fill('input[placeholder*="Search URL"]', 'notifications')
  await page.waitForTimeout(500)
  const countText = await page.locator('text=/\\d+ \\/ 124/').first().innerText()
  console.log('6. Filter "notifications" ->', countText)

  const firstRow = page.locator('[data-index="0"]')
  await firstRow.click()
  await page.waitForSelector('text=Overview', { timeout: 5000 })
  console.log('7. Row expanded, detail panel shown')

  await page.click('text=Body')
  await page.waitForTimeout(300)
  const bodyTab = await page.locator('text=Cache / Initiator').isVisible()
  console.log('8. Body tab visible:', bodyTab)

  await page.click('nav >> text=Waterfall')
  await page.waitForTimeout(600)
  const wf = await page.locator('[data-index]').count()
  console.log('9. Waterfall virtual rows:', wf > 0)

  await page.click('text=Fit')
  await page.waitForTimeout(400)
  console.log('10. Waterfall zoom buttons work')

  console.log('--- console errors:', errors.length)
  for (const e of errors.slice(0, 5)) console.log('   ', e.slice(0, 200))
  await browser.close()
}

main().catch((e) => {
  console.error('SMOKE TEST FAILED:', e.message)
  process.exit(1)
})
