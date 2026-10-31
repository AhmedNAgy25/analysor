const { chromium } = require('playwright')

async function run() {
  const browser = await chromium.launch()
  const page = await browser.newPage()
  await page.goto(`http://localhost:${process.env.PORT || 5176}`)
  await page.waitForSelector('text=Analysor')
  await page.click('button:has-text("Get Started")')
  await page.waitForTimeout(300)

  // 1. Check default theme class
  let htmlClass = await page.evaluate(() => document.documentElement.className)
  console.log('Default theme class:', htmlClass)

  // 2. Click theme toggle until class is dark
  let newHtmlClass = htmlClass
  for (let i = 0; i < 3; i++) {
    await page.click('button[title^="Theme:"]')
    await page.waitForTimeout(100)
    newHtmlClass = await page.evaluate(() => document.documentElement.className)
    if (newHtmlClass.includes('dark')) break;
  }
  
  console.log('New theme class:', newHtmlClass)
  
  if (!newHtmlClass.includes('dark')) {
    throw new Error('Theme class did not change to dark after clicking toggle')
  }

  // 4. Reload page
  await page.reload()
  await page.waitForSelector('text=Analysor')

  // 5. Check theme persisted
  let reloadedHtmlClass = await page.evaluate(() => document.documentElement.className)
  if (reloadedHtmlClass !== newHtmlClass) {
    throw new Error('Theme preference did not persist after reload')
  }

  console.log('Theme tests passed')
  await browser.close()
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
