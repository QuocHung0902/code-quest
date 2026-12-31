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
    await p.locator('[name=role]').selectOption(i && i!==9 ? 'student' : 'teacher')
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


  const guest=await account(9)
  await input(guest,'title','Lớp 8B')
  await click(guest,'Tạo lớp')
  const codeB=await guest.locator('.school strong').innerText()
  await guest.locator('.raidLink').click()
  await t.locator('.raidLink').click()
  await t.getByPlaceholder('Ví dụ: Cúp Python').fill('Cúp 8A')
  await t.locator('.cup select').first().selectOption('2')
  await click(t,'Tạo giải đấu')
  await t.getByText('Bắt đầu giải').waitFor()
  await t.getByPlaceholder('Mã lớp khách').fill(codeB)
  await click(t,'Mời lớp')
  await click(guest,'Nhận lời')
  await t.getByText(/8B · Đã nhận lời/).waitFor()
  const players=[]
  for(const i of [1,2,3,4,5,6,7,8]){
    const s=await account(i)
    await input(s,'code',i<=4?code:codeB)
    await click(s,'Tham gia lớp')
    await s.locator('.raidLink').click()
    await s.locator('.cup .mission').first().click()
    const team='Club'+Math.ceil(i/2)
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
  t.on('dialog',d=>d.accept())
  await Promise.all([0,2,4,6].map(i=>submit(players[i],'print(int(input())+int(input()))')))
  await t.locator('.cupRow').filter({hasText:'10/20 điểm'}).nth(3).waitFor()
  await click(t,'Bắt đầu bán kết')
  await t.getByRole('heading',{name:'Bán kết 2',exact:true}).waitFor()
  await click(t,'Bắt đầu chung kết')
  await t.getByText('Trao cúp và huy chương',{exact:true}).waitFor()
  const team=Number((await t.locator('.cupRow').first().innerText()).match(/Club(\d)/)[1])
  page=players[2*team-2]
  await page.locator('.cupPath [aria-current]').filter({hasText:'Chung kết'}).waitFor()
  await page.locator('.raidArena').getByText(/ngoặc/i).first().waitFor()
  await submit(page,'n=0\nfor x in input():\n    n+=1 if x=="(" else -1\n    if n<0: break\nprint("YES" if n==0 else "NO")')
  await t.locator('.cupRow').filter({hasText:'10/20 điểm'}).first().waitFor()
  await click(t,'Trao cúp và huy chương')
  await page.locator('.podium').getByText(/50 vàng.*Đã nhận/).waitFor()
  assert.equal(await t.locator('.podium div').count(),4)
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390)
  await t.locator('.champion').filter({hasText:'Club'+team}).waitFor()
  await click(t,'← Các giải đấu')
  await t.locator('.league .cupRow').filter({hasText:'Club'+team}).waitFor()
  assert.equal(await t.locator('.leagueRow').count(),3)
  console.log('PASS invitation, two classes, bracket, school rankings and history')
} catch(e) {
  console.log((await page.locator('body').innerText()).slice(-1100))
  throw e
} finally{await b.close()}
