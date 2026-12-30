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
  p.setDefaultTimeout(60000)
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
  await click(p, 'Lớp học')
  return p
}
try {
  const t = await account(0)
  await input(t, 'title', 'Lớp 8A')
  await click(t, 'Tạo lớp')
  const code = await t.locator('.school strong').innerText()
  await t.locator('[name=level]').selectOption('10')
  await input(t, 'note', 'Bài kiểm tra')
  await click(t, 'Giao bài')
  await t.getByText('Bài kiểm tra').waitFor()
  const s = await account(1)
  await input(s, 'code', code)
  await click(s, 'Tham gia lớp')
  await s.getByText('Bài kiểm tra').waitFor()
  assert.equal(await s.evaluate(() => document.documentElement.scrollWidth), 390)
  await click(s, 'Làm bài')
  await s.locator('.cm-content').click()
  await s.keyboard.press('Control+a')
  await s.keyboard.insertText('print(15+7)')
  await click(s, 'Nộp bài')
  await s.getByRole('button', { name: 'Về lớp học', exact: true }).click({ timeout: 145000 })
  await s.locator('.assignment').getByText('★★★').waitFor()
  await click(s, 'Đăng xuất')
  await s.getByText('Đăng nhập / Đăng ký').waitFor()
  const another = await account(1, false)
  await another.locator('.assignment').getByText('★★★').waitFor()
  page = t
  await click(t, 'Làm mới')
  await t.locator('summary').click()
  await t.getByText(/11. Nạp pin · ★★★/).waitFor()
  await t.getByText('Xuất CSV điểm sao').waitFor()
  await click(t, 'Xem mã và chấm')
  await t.locator('.review pre').filter({ hasText: 'print(15+7)' }).waitFor()
  await click(t, 'Đóng mã')
  await click(t, 'Tự tạo bài Python')
  await input(t, 'caption', 'Gấp đôi')
  await input(t, 'instructions', 'Đọc một số và in gấp đôi.')
  await input(t, 'starter', 'n=int(input())')
  for (const [i, [a, b]] of [
    ['21', '42'],
    ['-3', '-6'],
    ['0', '0'],
  ].entries()) {
    await click(t, 'Thêm test')
    if(i===1)await t.locator('[name=hidden1]').check()
    await t.locator('[name=testIn]').nth(i).fill(a)
    await t.locator('[name=testOut]').nth(i).fill(b)
  }
  await input(t, 'due', new Date(Date.now() + 48 * 3600000).toISOString().slice(0, 16))
  await click(t, 'Giao bài')
  await t.locator('.assignment').getByText('Gấp đôi', { exact: true }).waitFor()
  page = another
  await click(another, 'Làm mới')
  await click(another, 'Làm bài')
  await another.locator('.cm-content').click()
  await another.keyboard.press('Control+End')
  await another.keyboard.insertText('\nprint(abs(2*n))')
  await another.locator('textarea[placeholder]').fill('21')
  await click(another, 'Chạy')
  await another
    .locator('.homework article:last-child pre')
    .filter({ hasText: '42' })
    .waitFor({ timeout: 145000 })
  await click(another, 'Nộp bài')
  await another.getByText('Điểm tự động · 6.67/10').waitFor({ timeout: 180000 })
  assert.equal(await another.locator('.report .pass').count(), 2)
  assert.equal(await another.locator('.report .fail').count(), 1)
  assert.ok(!(await another.locator('.report').textContent()).includes('-6'))
  assert.equal(await another.evaluate(() => document.documentElement.scrollWidth), 390)
  await click(another, '← Về lớp học')
  await another.locator('.assignment').filter({ hasText: 'Gấp đôi' }).getByText('6.67/10').waitFor()
  page = t
  await click(t, 'Làm mới')
  const row = t.locator('.grading').filter({ hasText: 'Gấp đôi' })
  await row.getByRole('button', { name: 'Xem mã và chấm' }).click()
  await row.locator('pre').filter({ hasText: 'print(abs(2*n))' }).waitFor()
  await row.getByText('Điểm tự động · 6.67/10').waitFor()
  await input(t, 'grade', '9.5')
  await input(t, 'feedback', 'Cách giải tốt')
  await click(t, 'Lưu điểm')
  await t
    .locator('summary')
    .filter({ hasText: /#1.*9.5 điểm/ })
    .waitFor()
  await click(another, 'Làm mới')
  await another.getByText(/Nhận xét · Cách giải tốt/).waitFor()
  console.log('PASS: custom Python, input, code, score, feedback and ranking')
  console.log('PASS school UI, assignment, mobile, online sync, logout, second login, teacher report')
} catch (e) {
  console.log((await page.locator('body').innerText()).slice(-800))
  throw e
} finally {
  await b.close()
}
