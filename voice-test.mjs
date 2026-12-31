import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {readdirSync} from 'node:fs'
const browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
try{
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{
   window.clips=[]
   window.Audio=class extends Audio{
    constructor(url){
      super(url)
      window.clips.push(this)
    }
   }
 })
 const click=name=>p.getByRole('button',{name,exact:true}).first().click()
 const heard=key=>p.waitForFunction(key=>window.clips.some(a=>!a.paused&&a.src.endsWith('/'+key+'.mp3')&&a.currentTime>0),key,{timeout:12000})
 await p.goto(process.env.GAME_URL||'http://localhost:4173',{waitUntil:'networkidle'})
 await click('Bắt đầu chơi')
 await heard('film0')
 await p.screenshot({path:'opening.jpg'})
 await click('Tạm dừng')
 await click('Phát lại cảnh')
 await heard('film0')
 await click('Cảnh tiếp')
 await heard('film1')
 await click('Cảnh tiếp')
 await heard('film2')
 await click('Cảnh tiếp')
 await heard('film3')
 await click('Vào game')
 await heard('hello')
 await heard('task0')
 await click('Gợi ý 0/2')
 await heard('check')
 await click('Gợi ý 1/2')
 await heard('hint0')
 await click('Dừng đọc')
 await click('Nghe gợi ý 2')
 await heard('hint0')
 assert.equal(await p.evaluate(()=>window.clips.filter(a=>!a.paused).length),1)
 await click('Âm thanh')
 await click('Tắt tất cả')
 assert.equal(await p.evaluate(()=>window.clips.filter(a=>!a.paused).length),0)
 await click('Bật âm thanh')
 await p.getByLabel('Tự đọc lời thoại').uncheck()
 await p.evaluate(()=>{const q=JSON.parse(localStorage.quest);q.stars=[3,3,3,3];localStorage.quest=JSON.stringify(q)})
 await p.reload({waitUntil:'networkidle'})
 await click('Tiếp tục chơi')
 await p.locator('.villain').waitFor()
 assert.equal(await p.evaluate(()=>window.clips.length),0)
 await click('Nghe Boss')
 await heard('boss0')
 await click('Âm thanh')
 await p.getByLabel('Tự đọc lời thoại').check()
 await click('Âm thanh')
 const submit=async code=>{
   await p.locator('.cm-content').click()
   await p.keyboard.press('Control+a')
   await p.keyboard.insertText(code)
   await click('Nộp bài')
 }
 await submit('print(1)')
 await p.locator('.guarded').waitFor()
 await heard('blocked')
 await heard('retryLine')
 await submit('move_forward()\nmove_forward()\nturn_right()\nmove_forward()\nprint("OK")')
 await p.locator('.victory').waitFor()
 await heard('bossFarewell0')
 await heard('home0')
 await click('Chơi lại')
 await click('Về danh sách màn')
 assert.equal(await p.evaluate(()=>window.clips.filter(a=>!a.paused).length),0)
 assert.deepEqual(errors,[])
 console.log('PASS Vietnamese greeting, task, both hints, replay, mute, manual Boss, navigation')
 if(!process.env.GAME_URL||process.env.CHECK_AUDIO){
  const files=readdirSync('public/voice').filter(f=>f.endsWith('.mp3'))
  assert.equal(files.length,254)
  const decoded=await p.evaluate(async files=>{
    const ctx=new AudioContext()
    const durations=[]
    for(const f of files){
      const a=await ctx.decodeAudioData(await (await fetch('./voice/'+f)).arrayBuffer())
      durations.push(a.duration)
    }
    await ctx.close()
    return [durations.length,Math.min(...durations),Math.max(...durations)]
  },files)
  console.log('Decoded count and duration range',decoded)
 }
}finally{await browser.close()}
