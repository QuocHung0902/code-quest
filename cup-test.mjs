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
  await t.getByPlaceholder('Ví dụ: Cúp Python').fill('Cúp 8A')
  await click(t,'Tạo giải đấu')
  await t.getByText('Bắt đầu giải').waitFor()
  const players=[]
  for(const i of [1,2,3,4]){
    const s=await account(i)
    await input(s,'code',code)
    await click(s,'Tham gia lớp')
    await s.locator('.raidLink').click()
    await s.locator('.cup .mission').first().click()
    const team=i<3?'Alpha':'Beta'
    if(i%2){
      await s.getByPlaceholder('Tên đội').fill(team)
      await click(s,'Lập đội thi')
    }else await click(s,'Vào đội '+team)
    await s.getByText(/Đội bạn/).waitFor()
    players.push(s)
  }
  const [,,a,c]=players
  page=t
  await click(t,'Bắt đầu giải')
  page=a
  const submit=async(p,source)=>{
    await p.locator('.cm-content').click()
    await p.keyboard.press('Control+a')
    await p.keyboard.insertText(source)
    await click(p,'Nộp bài')
  }
  await submit(a,'print(int(input())+int(input()))')
  await t.locator('.cupRow').first().filter({hasText:'10/20 điểm'}).waitFor()
  assert.match(await t.locator('.cupRow').first().innerText(),/Beta/)
  page=c
  await submit(c,'print("CHAN" if int(input())%2==0 else "LE")')
  await t.getByText(/Đã hạ Boss/).waitFor()
  assert.equal(await c.evaluate(()=>document.documentElement.scrollWidth),390)
  t.once('dialog',d=>d.accept())
  await click(t,'Kết thúc giải')
  await players[0].getByText('Đã kết thúc',{exact:true}).first().waitFor()
  console.log('PASS two teams, server judging, live rank change, victory and teacher stop')
} catch(e) {
  console.log((await page.locator('body').innerText()).slice(-1100))
  throw e
} finally{await b.close()}
