import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
const browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
try {
 const p=await browser.newPage({viewport:{width:390,height:844}})
 p.setDefaultTimeout(14000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 const click=n=>p.getByRole('button',{name:n,exact:true}).first().click()
 await p.goto(process.env.GAME_URL||'http://127.0.0.1:4173',{waitUntil:'networkidle'})
 await p.evaluate(()=>localStorage.quest=JSON.stringify({name:'Demo',stars:Array(80).fill(3),days:[],gold:800,owned:[0],skin:0,sound:true}))
 await p.reload({waitUntil:'networkidle'})
 await click('Xem phim kết thúc')
 await p.waitForTimeout(1900)
 await p.screenshot({path:'ending-preview.jpg'})
 await click('Bỏ qua')
 await click('Xem bản đồ')
 const art=new Set(),names=new Set()
 for(let r=0;r<16;r++){
   await p.locator('.world').nth(r).click()
   await click('Xem phim chuyển vùng')
   await p.locator('.flight').waitFor()
   const design=await p.locator('.waiting svg').innerHTML()
   art.add(design)
   if(r===7){
     await p.waitForTimeout(2000)
     await p.screenshot({path:'flight-preview.jpg'})
   }
   await click('Bỏ qua')
   await p.locator('.mission').last().click()
   assert.equal(await p.locator('.foe svg').innerHTML(),design)
   names.add(await p.locator('.shieldNote b').innerText())
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390)
   await click('Về danh sách màn')
   await click('← Bản đồ')
 }
 assert.equal(art.size,16)
 assert.equal(names.size,16)
 assert.deepEqual(errors,[])
 console.log('PASS 16 distinct guardians, skill names, regional films, mobile layout')
} finally {await browser.close()}
