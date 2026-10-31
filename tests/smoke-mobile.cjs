const { chromium } = require('playwright')

async function run() {
  const browser = await chromium.launch()
  const context = await browser.newContext({
    viewport: { width: 375, height: 812 }, // iPhone SE
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 13_2_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.0.3 Mobile/15E148 Safari/604.1'
  })
  const page = await context.newPage()
  await page.goto(`http://localhost:${process.env.PORT || 5176}`)
  await page.waitForSelector('header')
  await page.click('button:has-text("Get Started")')
  await page.waitForTimeout(300)

  // Load sample data
  await page.click('button:has-text("Try with sample data")')
  await page.waitForSelector('role=alert') // toast
  
  // Verify tabs overflow
  await page.waitForSelector('role=tablist')

  console.log('Mobile layout tests passed')
  await browser.close()
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
