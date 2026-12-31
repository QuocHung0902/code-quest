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


  await t.locator('.raidLink').click()
  const players=[]
  for(const i of [1,2]){
    const s=await account(i)
    await input(s,'code',code)
    await click(s,'Tham gia lớp')
    await s.locator('.raidLink').click()
    players.push(s)
  }
  const [a,c]=players
  page=a
  await click(a,'Tạo tổ đội')
  await a.getByText('Đội 1 (Bạn)').waitFor()
  page=c
  await c.locator('.raid .mission').first().click()
  await click(c,'Tham gia đội')
  await click(a,'Bắt đầu trận')
  await click(c,'Tặng khiên')
  page=t
  await t.locator('.raid .mission').first().click()
  await t.getByText(/Đội 1.*🛡/).waitFor()
  assert.equal(await t.locator('.cm-content').count(),0)
  page=a
  const submit=async(p,source)=>{
    await p.locator('.cm-content').click()
    await p.keyboard.press('Control+a')
    await p.keyboard.insertText(source)
    await click(p,'Nộp bài')
  }
  await submit(a,'print(1)')
  await a.locator('.report').waitFor({timeout:25000})
  await t.getByText(/1 lượt/).waitFor()
  assert.match(await t.locator('.raidStage').innerText(),/100\/100 HP/)
  await click(a,'Sửa bài và thử lại')
  await a.waitForTimeout(2100)
  await submit(a,'print(int(input())+int(input()))')
  await a.getByText(/Đã phá phần giáp/).waitFor({timeout:25000})
  await c.getByText('50 / 100 HP').waitFor()
  assert.equal(await c.evaluate(()=>document.documentElement.scrollWidth),390)
  await c.screenshot({path:'raid.jpg'})
  page=c
  await submit(c,'print("CHAN" if int(input())%2==0 else "LE")')
  await Promise.all([a,c,t].map(p=>p.getByText('Đã hạ Boss!',{exact:true}).waitFor({timeout:25000})))
  for(const p of players){
    await p.locator('.cash').filter({hasText:'10'}).waitFor({timeout:10000})
    await p.getByText(/Bạn nhận 10 vàng/).waitFor()
  }
  console.log('PASS class raid with two students, teacher, shield, wrong and correct Python submissions, synced HP and both rewards')
} catch(e) {
  console.log((await page.locator('body').innerText()).slice(-1100))
  throw e
} finally{await b.close()}
