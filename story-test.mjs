import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import solutions from './solutions.mjs'
import training from './training-solutions.mjs'
const browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
try {
 const p=await browser.newPage({viewport:{width:1366,height:900}})
 p.setDefaultTimeout(25000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 const click=name=>p.getByRole('button',{name,exact:true}).first().click()
 await p.addInitScript(()=>{
   window.spoken=[]
   document.addEventListener('playing',()=>{},true)
   window.Audio=class extends Audio{
     constructor(url){
       super(url)
       this.addEventListener('playing',()=>{window.spoken.push(url);this.playbackRate=4})
     }
   }
 })
 const hear=key=>p.waitForFunction(key=>window.spoken.includes('./voice/'+key+'.mp3'),key)
 await p.goto(process.env.GAME_URL||'http://127.0.0.1:4173',{waitUntil:'networkidle'})
 await p.locator('.saga button').click()
 await hear('film3')
 await p.locator('dialog').waitFor({state:'detached'})
 for(const last of [79,49]){
   await p.evaluate(last=>{
     const stars=Array(80).fill(3)
     stars[last]=0
     localStorage.quest=JSON.stringify({name:'Tester',stars,skin:0,owned:[0],avatar:0,days:[],gold:790,sound:true})
   },last)
   await p.reload({waitUntil:'networkidle'})
   await click('Tiếp tục chơi')
   const n=Math.floor(last/5)
   await hear('boss'+n)
   await hear('reply'+n)
   await p.locator('.cm-content').click()
   await p.keyboard.press('Control+a')
   await p.keyboard.insertText(last===79?training.at(-1):solutions.at(-1))
   await click('Nộp bài')
   await p.locator('.victory').waitFor()
   await hear('bossFarewell'+n)
   await hear('home'+n)
   await hear('ending')
   assert.match(await p.locator('.exchange').innerText(),/16\/16/)
   await click('Xem phim kết thúc')
   await hear('finale0')
   await p.locator('.reel0').waitFor()
   await hear('finale1')
   await p.locator('.reel2').waitFor()
   await hear('finale3')
   await hear('finale4')
   await p.locator('dialog').waitFor({state:'detached'})
   await p.locator('.skyChart').waitFor()
   assert.deepEqual(errors,[])
   console.log('PASS story ending with last Boss',n+1)
 }
}finally{await browser.close()}
