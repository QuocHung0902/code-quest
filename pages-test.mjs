import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const b = await chromium.launch({ channel: 'chrome', chromiumSandbox: true })
try {
  const p = await b.newPage({ viewport: { width: 390, height: 844 } })
  p.setDefaultTimeout(145000)
  p.on('response', (r) => {
    if (r.status() >= 400 || r.url().includes('/py/')) console.log(r.status(), r.url())
  })
  p.on('pageerror', console.error)
  p.on('requestfailed', (r) => console.log(r.url(), r.failure()))
  await p.goto('https://quochung0902.github.io/code-quest/', { waitUntil: 'networkidle' })
  console.log(await p.title())
  await p.getByText('Bắt đầu chơi', { exact: true }).click()
  await p.getByText('Bỏ qua',{exact:true}).click()
  const run = async (code, button) => {
    await p.locator('.cm-content').click()
    await p.keyboard.press('Control+a')
    await p.keyboard.insertText(code)
    await p.getByText(button, { exact: true }).click()
  }
  await run('print("Xin chào")', 'Nộp bài')
  await p.locator('.veil').waitFor()
  await p.reload()
  await p.getByText('Tiếp tục chơi', { exact: true }).waitFor()
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.quest).stars[0]), 3)
  await p.getByText('Xem bản đồ').click()
  assert.equal(await p.locator('.world').count(), 16)
  await p.getByText('Thực hành', { exact: true }).click()
  await run('for i in range(3): move_forward()\nprint(6*7)', 'Chạy')
  await p.locator('pre').filter({ hasText: '42' }).waitFor()
  console.log('PASS: public game, Python, stars, reload, map, robot')
} finally {
  await b.close()
}
