const { chromium } = require('playwright')

async function run() {
  const browser = await chromium.launch()
  const page = await browser.newPage()
  await page.goto(`http://localhost:${process.env.PORT || 5176}`)
  await page.waitForSelector('text=Analysor')
  await page.click('button:has-text("Get Started")')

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
