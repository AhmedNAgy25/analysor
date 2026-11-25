const { chromium } = require('playwright')

const WHATS_NEW = 'role=dialog[name="What\'s New"]'

async function checkWhatsNew(page) {
  const isOpen = () => page.locator(WHATS_NEW).isVisible()
  const reload = async () => {
    await page.reload()
    await page.waitForSelector('button[aria-label="What\'s New"]')
  }
  if (await isOpen()) throw new Error('New users should see the tour, not What\'s New')

  await page.click('button[aria-label="What\'s New"]')
  await page.waitForSelector(`${WHATS_NEW} >> text=1.0.0`)
  await page.keyboard.press('Escape')
  await page.waitForSelector(WHATS_NEW, { state: 'detached' })

  // Someone who used a version from before this dialog existed
  await page.evaluate(() => {
    const key = 'analysor-preferences'
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)), lastSeenVersion: '' }))
  })
  await reload()
  if (!(await isOpen())) throw new Error('What\'s New should open after an update')
  await page.click(`${WHATS_NEW} >> button:has-text("Got it")`)
  await reload()
  if (await isOpen()) throw new Error('What\'s New should open only once')
}

async function run() {
  const browser = await chromium.launch()
  const page = await browser.newPage()
  await page.goto(`http://localhost:${process.env.PORT || 5176}`)
  await page.waitForSelector('text=Analysor')
  await page.click('button:has-text("Get Started")')
  await checkWhatsNew(page)

  // 1. Try with sample data
  await page.click('button:has-text("Try with sample data")')

  // Wait for file to load (Toast appears)
  await page.waitForSelector('role=alert')
  const toastText = await page.innerText('role=alert')
  console.log('Toast:', toastText)
  if (!toastText.includes('Loaded')) throw new Error('Load toast not shown')

  // Wait for Summary view to render
  await page.waitForSelector('text=Summary')

  // 2. Hash routing check
  await page.click('button:has-text("Waterfall")')
  await page.waitForTimeout(100) // hash update is fast but async
  if (!page.url().includes('#/waterfall')) throw new Error('Hash routing failed')

  // 3. Clear all confirmation
  await page.click('button[title="Remove file"]')
  await page.waitForSelector('role=alertdialog')
  
  // 4. Cancel
  await page.click('button:has-text("Cancel")')
  
  // Ensure file is still there
  await page.waitForSelector('button:has-text("Waterfall")')
  
  // 5. Confirm clear
  await page.click('button[title="Remove file"]')
  await page.waitForSelector('role=alertdialog')
  await page.click('role=alertdialog >> button:has-text("Remove")')

  // Ensure DropZone is shown
  await page.waitForSelector('text=Try with sample data')

  console.log('UX tests passed')
  await browser.close()
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
