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
    await input(p, 'nickname', i ? 'Đội ' + i : 'Thầy thử')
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

  await t.locator('.duelLink').click()
  await click(t, 'Tạo phòng thi')
  await input(t, 'title', 'Đua Python')
  await input(t, 'minutes', '15')
  await t.locator('.problemGrid button').first().click()
  await t.locator('.problemGrid button').nth(1).click()
  const problem=t.locator('.arenaPage form details').first()
  await problem.locator('summary').click()
  await problem.getByText(/Thêm test ẩn/).click()
  await problem.locator('textarea').first().fill('101\n202')
  await problem.locator('textarea').last().fill('303')
  await click(t, 'Mở phòng chờ')
  await t.getByText('Bắt đầu thi').waitFor()
  const students = []
  for (const i of [1, 2]) {
    const s = await account(i)
    students.push(s)
    await input(s, 'code', code)
    await click(s, 'Tham gia lớp')
    await s.locator('.duelLink').click()
    await s.locator('.mission').filter({ hasText: 'Đua Python' }).click()
    await click(s, 'Tham gia thi')
    await s.getByText(/Đã vào phòng/).waitFor()
    assert.equal(await s.locator('.cm-content').count(), 0)
  }
  const [a, b2] = students
  await t.locator('tbody tr').nth(1).waitFor()
  await click(t, 'Bắt đầu thi')
  await Promise.all(students.map((p) => p.locator('.mission').first().waitFor()))
  for (const [i, p] of students.entries()) {
    page = p
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390)
    await p.locator('.mission').first().click()
    await p.locator('.cm-content').click()
    if(!i) {
      await p.locator('.cm-content').dispatchEvent('paste',{bubbles:true})
      await p.waitForTimeout(300)
      await p.locator('.cm-content').click()
    }
    await p.keyboard.press('Control+a')
    await p.keyboard.insertText(i ? 'print(int(input())+int(input()))' : 'print(5)')
    await click(p, 'Nộp bài')
    await p.locator('.report').waitFor({ timeout: 20000 })
    await p.getByText(i ? 'Điểm tự động · 10/10' : 'Điểm tự động · 2/10').waitFor()
    assert.ok(!(await p.locator('.report').textContent()).includes('303'))
    console.log('Submitted', i + 1)
  }
  page = t
  await t.locator('tbody tr').first().filter({ hasText: 'Đội 2' }).waitFor()
  await a.locator('tbody tr').first().filter({ hasText: 'Đội 2' }).waitFor()
  assert.equal(await t.locator('tbody tr').first().locator('b').innerText(), '10')
  await t.locator('tbody tr').filter({hasText:'Đội 1'}).getByText(/Gần nhất/).waitFor()
  assert.equal(await a.getByText(/Gần nhất/).count(),0)
  await click(b2,'Sửa bài và thử lại')
  await b2.locator('.cm-content').click()
  await b2.keyboard.press('Control+a')
  await b2.keyboard.insertText('print( 5 ) # second')
  await b2.waitForTimeout(2100)
  await click(b2,'Nộp bài')
  await b2.getByText('Điểm tự động · 2/10').waitFor({timeout:20000})
  assert.equal(await a.getByText('Xuất Excel').count(),0)
  await click(t,'Lịch sử & báo cáo gian lận')
  await t.getByText(/Lịch sử nộp · 3 bản/).waitFor({timeout:12000})
  await t.getByText(/Nhóm 1 .*Trùng cấu trúc/).click({timeout:6000})
  const file=t.waitForEvent('download',{timeout:15000})
  await click(t,'Xuất Excel')
  const download=await file
  assert.match(download.suggestedFilename(),/\.xlsx$/)
  if(process.env.CQ_EXPORT)await download.saveAs(process.env.CQ_EXPORT)
  assert.equal(await t.locator('tbody tr').first().locator('b').innerText(),'10')
  console.log('PASS history, similar code, best score and Excel')
  await t.screenshot({ path: 'competition.jpg', fullPage: true })
  console.log('Status:', await t.locator('.arenaPage button.link').innerText())
  t.once('dialog', (d) => d.accept())
  await click(t, 'Kết thúc sớm')
  await Promise.all(students.map((p) => p.getByText(/Kết quả đã chốt/).waitFor()))
  console.log('PASS: lobby, 2 students, Python scores, live ranking and early close')
} catch (e) {
  console.log((await page.locator('body').innerText()).slice(-900))
  throw e
} finally {
  await b.close()
}
