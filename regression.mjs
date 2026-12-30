import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', chromiumSandbox: true })
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  page.setDefaultTimeout(15000)
  await page.goto(process.env.GAME_URL || 'http://localhost:5173', { waitUntil: 'networkidle' })
  await page.evaluate(
    () =>
      (localStorage.quest = JSON.stringify({
        name: 'Tân Thủ',
        stars: Array(15).fill(3),
        avatar: 0,
        skin: 0,
        gold: 155,
        owned: [0],
        days: [],
        classes: [],
        sound: false,
      })),
  )
  await page.reload()
  await page.getByText('Xem bản đồ').click()
  assert.equal(await page.locator('.world').count(), 16)
  assert.equal(await page.locator('.world:enabled').count(), 5)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
  await page.locator('.world').nth(3).click()
  assert.equal(await page.locator('.mission:enabled').count(), 1)
  await page.locator('.mission').first().click()
  await page.locator('.cm-content').click()
  await page.keyboard.press('Control+a')
  await page.keyboard.insertText('if True: print("MỞ")')
  await page.getByText('Nộp bài').click()
  await page.getByText(/Thử lại với pin=4/).waitFor()
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.quest).stars.length), 15)
  console.log('OK: saved progress, 16 worlds, mobile map, incorrect sample-only solution')
} finally {
  await browser.close()
}
