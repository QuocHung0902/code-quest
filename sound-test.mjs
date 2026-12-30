import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome',chromiumSandbox:true})
try{
 const p=await b.newPage({viewport:{width:390,height:844}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{
  window.notes=[]
  window.AudioContext=class extends AudioContext{
    createDynamicsCompressor(){
      const c=super.createDynamicsCompressor()
      window.analyser=this.createAnalyser()
      c.connect(window.analyser)
      return c
    }
    createOscillator(){
      const o=super.createOscillator()
      const start=o.start.bind(o)
      o.start=t=>{window.notes.push(o.frequency.value);start(t)}
      return o
    }
  }
 })
 await p.goto(process.env.GAME_URL||'http://localhost:4173',{waitUntil:'networkidle'})
 await p.evaluate(()=>localStorage.quest=JSON.stringify({stars:Array(80).fill(3),sound:true,days:[],gold:800,owned:[0],avatar:0,skin:0,name:'Test'}))
 await p.reload({waitUntil:'networkidle'})
 const click=n=>p.getByRole('button',{name:n,exact:true}).first().click()
 const peak=()=>p.evaluate(()=>{const buf=new Float32Array(2048);window.analyser.getFloatTimeDomainData(buf);return Math.max(...buf)})
 const titles=new Set()
 await click('Xem bản đồ')
 for(let i=0;i<16;i++){
   await p.locator('.world').nth(i).click()
   await click('Âm thanh')
   titles.add(await p.locator('.mixer small').innerText())
   await p.waitForTimeout(210)
   assert.ok(await peak()>.0001,'silent region '+i)
   await click('Âm thanh')
   await click('← Bản đồ')
 }
 assert.equal(titles.size,16)
 await p.locator('.world').first().click()
 await click('Âm thanh')
 await click('Tắt tất cả')
 await p.waitForTimeout(400)
 assert.ok(await peak()<.0001)
 await click('Bật âm thanh')
 await p.waitForTimeout(320)
 assert.ok(await peak()>.0001)
 await p.getByRole('slider',{name:'Nhạc nền'}).press('Home')
 await p.waitForTimeout(380)
 assert.ok(await peak()<.0001)
 await click('Âm thanh')
 await click('← Bản đồ')
 await p.reload({waitUntil:'networkidle'})
 await click('Âm thanh')
 assert.equal(await p.getByRole('slider',{name:'Nhạc nền'}).inputValue(),'0')
 assert.deepEqual(errors,[])
 console.log('PASS 16 themes, output levels, mute, restore, volume persistence')
}finally{await b.close()}
