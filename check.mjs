import training from './training-solutions.mjs'
import solutions from './solutions.mjs'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const b = await chromium.launch({ channel: 'chrome', chromiumSandbox: true })
try {
  const p = await b.newPage({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 0.65 })
  p.on('console', (m) => console.log(m.text().slice(0, 200)))
  p.on('pageerror', console.error)
  p.setDefaultTimeout(30000)
  await p.goto(process.env.GAME_URL || 'http://localhost:5173', { waitUntil: 'networkidle' })
  await p.screenshot({ path: 'desktop.jpg' })
  await p.setViewportSize({ width: 390, height: 844 })
  await p.screenshot({ path: 'mobile.jpg' })
  const click = (t) => p.getByText(t, { exact: true }).first().click()
  await click('Bắt đầu chơi')
  await click('Bỏ qua')
  const edit = async (code) => {
    await p.locator('.cm-content').click()
    await p.keyboard.press('Control+a')
    await p.keyboard.insertText(code)
  }
  const F = 'move_forward()\n',
    R = 'turn_right()\n'
  for (const [i, code] of [
    'print("Xin chào")',
    'print("SOS")',
    'print("Code")\nprint("Quest")',
    F + F,
    F + F + R + F + 'print("OK")',
    'ten="Bot"\nprint(ten)',
    'vang=12\nprint(vang)',
    'print("Py"+"thon")',
    'print(int("8")+2)',
    'n=3\nfor i in range(n): move_forward()\nprint(n)',
    'print(15+7)',
    'print(4*6)',
    'print(17//5)',
    'print(17%5)',
    F + F + F + R + F + F + 'print((3+2)*10)',
    ...solutions,
    ...training,
  ].entries()) {
    if (i === 1) await p.setViewportSize({ width: 1366, height: 900 })
    await edit(code)
    await click('Nộp bài')
    try {
      await p.locator('.veil').waitFor()
    } catch (e) {
      console.log(await p.locator('main').innerText())
      throw e
    }
    console.log('Pass', i + 1)
    if (i < 79) {
      await click('Màn tiếp theo')
      if (i%5===4) await click('Bỏ qua')
    }
  }
  await p.locator('.veil button.gold').click()
  await click('Bỏ qua')
  await p.reload()
  await p.locator('footer').waitFor()
  assert.match(await p.locator('footer').innerText(), /4000 XP · 240/)
  await click('Thực hành')
  await edit('while True: pass')
  await click('Chạy')
  await p.getByText(/Quá 3 giây/).waitFor()
  console.log('Timeout OK')
} finally {
  await b.close()
}
