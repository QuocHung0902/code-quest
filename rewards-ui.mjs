import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const url = process.env.GAME_URL || 'http://localhost:4173'
const id = 'cqui_' + crypto.randomUUID().slice(0, 8)
const pass = crypto.randomUUID()
console.log('Test records:', id)
const b = await chromium.launch({ channel: 'chrome', chromiumSandbox: true })
const click = (page, t) => page.getByRole('button', { name: t, exact: true }).first().click()
const input = (page, k, v) => page.locator('[name="' + k + '"]').fill(v)
let page
async function account(i, create = true) {
  const p = (page = await b.newPage({ viewport: { width: i ? 390 : 1280, height: 900 } }))
  p.setDefaultTimeout(30000)
  p.on('pageerror', console.error)
  p.on('response', (r) => {
    if (r.status() >= 400) console.log(r.status(), r.url().split('?')[0])
  })
  await p.goto(url, { waitUntil: 'domcontentloaded' })
  await click(p, 'Đăng nhập / Đăng ký')
  if (create) {
    await click(p, 'Chưa có tài khoản? Đăng ký')
    await input(p, 'nickname', i ? 'Cá nhỏ' : 'Thầy thử')
    await p.locator('[name=role]').selectOption(i ? 'student' : 'teacher')
    await input(p, 'repeat', pass)
  }
  await input(p, 'username', id + i)
  await input(p, 'password', pass)
  await click(p, create ? 'Đăng ký' : 'Đăng nhập')
  await p.getByText('Đăng xuất').waitFor()

  return p
}
try {
  const p = await account(1)
  const mobile = async () =>
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390)
  await p.locator('.daily').click()
  await click(p, 'Điểm danh nhận thưởng')
  await p.getByText('Đã nhận hôm nay', { exact: true }).waitFor()
  await mobile()
  await p.screenshot({ path: 'rewards.jpg', fullPage: true })
  await click(p, 'Đổi · 1 💎')
  await p.getByText('Đang đội', { exact: true }).waitFor()
  await click(p, 'Tạo hình')
  await click(p, 'Nháy mắt')
  await click(p, 'Bầu dục')
  await click(p, 'Màu đèn 3')
  await click(p, 'Lưu tạo hình')
  await p.getByText('Đã lưu tạo hình').waitFor()
  await mobile()
  await p.screenshot({ path: 'studio.jpg' })
  const src = await p.locator('.profile img').getAttribute('src')
  assert.equal(await p.locator('.profile img').evaluate((el) => el.naturalWidth), 120)
  await click(p, 'Trang chủ')
  await p.locator('.shortcut button').first().click()
  await p.locator('.cm-content').click()
  await p.keyboard.press('Control+a')
  await p.keyboard.insertText('print(lang)')
  await click(p, 'Nộp bài')
  await p.getByText(/Mốc 1 màn/).waitFor({ timeout: 150000 })
  await p.locator('.sync').waitFor({ state: 'hidden' })
  const q = await account(1, false)
  assert.equal(await q.locator('.profile img').getAttribute('src'), src)
  assert.match(await q.locator('.daily').innerText(), /3/)
  assert.equal((await q.locator('.cash').innerText()).trim(), '20')
  await q.locator('.daily').click()
  assert(await q.getByText('Đã nhận hôm nay', { exact: true }).isDisabled())
  await click(q, 'Bản đồ')
  assert.equal(await q.locator('.world').count(), 16)
  await q.locator('.world').nth(10).click()
  assert.equal(await q.locator('.mission:enabled').count(), 2)
  console.log('PASS check-in, exchange, robot, milestone, second session and practice unlock')
} catch (e) {
  console.log((await page.locator('body').innerText()).slice(-700))
  throw e
} finally {
  await b.close()
}
