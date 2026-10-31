const { chromium } = require('playwright')
const path = require('node:path')
const os = require('node:os')
const fs = require('node:fs')

const SHOTS = path.join(os.tmpdir(), 'analysor-smoke')
fs.mkdirSync(SHOTS, { recursive: true })

async function main() {
  const browser = await chromium.launch({ headless: true })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(String(e)))
  const port = process.env.PORT || 5176
  await page.goto(`http://localhost:${port}/`, { waitUntil: 'networkidle' })
  await page.click('button:has-text("Get Started")')
  await page.setInputFiles('input[type=file]', [
    path.resolve(__dirname, '..', 'sample-hars/nezuko-system.vercel.app-base.har'),
    path.resolve(__dirname, '..', 'sample-hars/nezuko-system.vercel.app-baseEmp.har'),
  ])
  await page.waitForFunction(() => document.body.innerText.includes('Clear all'), { timeout: 40000 })
  await page.waitForFunction(() => document.body.innerText.includes('124'), { timeout: 40000 })
  await page.waitForFunction(() => {
    const chips = [...document.querySelectorAll('header div.group')]
    return chips.length === 2 && chips.every((c) => c.querySelectorAll('button').length === 3)
  }, { timeout: 40000 })
  console.log('1. Two files fully loaded, active = nezuko-system.vercel.app-base.har (124)')

  const chipBtns = page.locator('header div[class*="group"] button')
  const n = await chipBtns.count()
  for (let i = 0; i < n; i++) {
    const txt = await chipBtns.nth(i).innerText()
    if (txt.includes('nezuko-system.vercel.app-baseEmp.har')) {
      await chipBtns.nth(i).click()
      break
    }
  }
  await page.waitForFunction(() => document.body.innerText.includes('31'), { timeout: 15000 })
  console.log('2. Switched to nezuko-system.vercel.app-baseEmp.har (31 shown)')

  const cBtn = page.locator('header div.group button[title="Compare with active"]').first()
  await cBtn.click()
  await page.waitForTimeout(800)
  const compareHeader = await page.locator('text=Compare:').first().innerText()
  console.log('3. Compare panel:', compareHeader.slice(0, 70))
  await page.screenshot({ path: path.join(SHOTS, 'shot-compare.png') })

  await page.click('nav >> text=Requests')
  await page.waitForTimeout(800)
  await page.screenshot({ path: path.join(SHOTS, 'shot-requests.png') })

  await page.locator('[data-index="0"]').click()
  await page.waitForTimeout(400)
  await page.click('text=Body')
  await page.waitForTimeout(600)
  await page.screenshot({ path: path.join(SHOTS, 'shot-detail.png') })

  await page.click('nav >> text=Waterfall')
  await page.waitForTimeout(800)
  await page.screenshot({ path: path.join(SHOTS, 'shot-waterfall.png') })

  console.log('4. Screenshots saved. console errors:', errors.length)
  for (const e of errors.slice(0, 5)) console.log('   ', e.slice(0, 160))
  await browser.close()
}

main().catch((e) => {
  console.error('FAILED:', e.message)
  process.exit(1)
})
