import React,{useState} from 'react'
import {Crosshair,HeartPulse,ShieldCheck,Hexagon,RotateCcw,Zap} from 'lucide-react'
import {cue} from './soundtrack'
import './battle.css'

export const parts=['Giáp hợp kim','Pháo xung điện','Bộ sửa chữa']
const icons=[ShieldCheck,Crosshair,HeartPulse]
const base=[100,32,32], step=[15,8,7]
const stat=(slot:number,rank:number)=>base[slot]+step[slot]*rank
const text=['máu tối đa','sát thương','máu hồi']
export function cores(count:number,gear:number[]){
 return Math.min(15,1+Math.floor(count/5))-gear.reduce((a,b)=>a+b,0)
}
export function Workshop({gear,count,upgrade}:{gear:number[],count:number,upgrade:(slot:number)=>void}){
 const left=cores(count,gear)
 return <article className="forge">
   <div className="bench"><h3><Hexagon/> Xưởng nâng cấp</h3><strong>{left} lõi khả dụng</strong></div>
   <small>Nhận 1 lõi ban đầu và thêm 1 sau mỗi 5 màn khác nhau, tối đa 15 lõi. Mỗi cấp dùng 1 lõi và tự trang bị cho mọi màu robot.</small>
   {count<70&&<small>Còn {5-count%5} màn mới để nhận lõi tiếp theo.</small>}
   <div className="forgeGrid">{parts.map((part,i)=>{
     const Icon=icons[i],rank=gear[i]
     return <div key={part}>
       <h3><Icon/>{part}</h3>
       <small>Cấp {rank}/5</small>
       <div className="pips">{[1,2,3,4,5].map(n=><i key={n} className={n<=rank?'charged':''}/>)}</div>
       <p>{stat(i,rank)} {rank<5&&<b>→ {stat(i,rank+1)}</b>} {text[i]}</p>
       <button disabled={rank===5||left<=0} onClick={()=>upgrade(i)}>{rank===5?'Tối đa': 'Nâng cấp · 1 lõi'}</button>
     </div>
   })}</div>
 </article>
}

type Move='idle'|'blast'|'repair'|'barrier'|'absorb'|'wound'|'counter'|'finish'
export function useBattle(region:number,gear:number[]){
 const maxHp=stat(0,gear[0]),maxBoss=100+region*6
 const fresh={hp:maxHp,foe:maxBoss,energy:3,shield:false,move:'idle' as Move,seq:0,delta:0}
 const [b,set]=useState(fresh)
 const power=stat(1,gear[1]),heal=stat(2,gear[2])
 const strike=24+Math.floor(region/3)*3
 const damage=b.foe<=maxBoss/2?Math.ceil(strike/2):strike
 function act(move:Move){
   set(prev=>{
     const next={...prev,move,seq:prev.seq+1,delta:0}
     if(move==='idle')return {...fresh,seq:next.seq}
     if(!prev.hp||!prev.foe)return prev
     if(move==='finish')return {...next,foe:0,delta:prev.foe}
     if(move==='wound'){
       const loss=prev.shield?0:Math.min(prev.hp,damage)
       return {...next,move:prev.shield?'absorb' as Move:move,hp:prev.hp-loss,shield:false,energy:Math.min(3,prev.energy+1),delta:loss}
     }
     if(move==='counter'||move==='blast'){
       const cost=move==='blast'?1:0
       if(prev.energy<cost||prev.foe===1&&cost)return prev
       const hit=Math.min(prev.foe-1,move==='blast'?power:20)
       return {...next,foe:prev.foe-hit,delta:hit,energy:cost?prev.energy-1:Math.min(3,prev.energy+1)}
     }
     if(prev.energy<1)return prev
     if(move==='barrier'&&!prev.shield)return {...next,shield:true,energy:prev.energy-1}
     if(move==='repair'&&prev.hp<maxHp){
       const amount=Math.min(maxHp-prev.hp,heal)
       return {...next,hp:prev.hp+amount,energy:prev.energy-1,delta:amount}
     }
     return prev
   })
 }
 return {...b,act,maxHp,maxBoss,damage,power,heal}
}
type Battle=ReturnType<typeof useBattle>
export function Meters({battle:b,name}:{battle:Battle;name:string}){
 return <div className="meters">
  {['CODE BOT',name].map((label,i)=>{
   const value=i?b.foe:b.hp, max=i?b.maxBoss:b.maxHp
   return <div key={i} className={i?'bossLife':'botLife'}>
     <div><b>{label}</b><span>{value}/{max}</span></div>
     <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
       <i style={{width:(value/max*100)+'%'}}/>
     </div>
   </div>
  })}
 </div>
}
export function Skills({battle:b,busy,restart}:{battle:Battle;busy:boolean;restart:()=>void}){
 if(!b.hp)return <div className="reboot"><b>Robot hết máu</b><p>Mã và gợi ý của bạn vẫn được giữ. Cả hai sẽ hồi đầy máu.</p>
   <button className="gold" onClick={restart}><RotateCcw/>Khởi động lại trận</button>
 </div>
 const messages:Record<Move,string>={
   idle:'Dùng kỹ năng để hỗ trợ. Nộp mã đúng để hạ Boss.',
   blast:'Pháo trúng đích, Boss mất '+b.delta+' máu.',
   barrier:'Khiên sẽ chặn lần phản công tiếp theo.',
   repair:'Robot hồi '+b.delta+' máu.',
   wound:'Robot mất '+b.delta+' máu.',
   absorb:'Khiên đã chặn toàn bộ sát thương!',
   counter:'Phản đòn thành công! Boss mất '+b.delta+' máu.',
   finish:'Đã hạ Boss!'
 }
 return <div className="skills">
  <div className="bench"><strong><Zap/>{b.energy}/3</strong><small>{b.shield?'Khiên đang bật':b.foe===1?'Cần nộp mã đúng':b.foe<=b.maxBoss/2?'Boss suy yếu · −'+b.damage+' HP':'Boss phản công · −'+b.damage+' HP'}</small></div>
  <div className="skillRow">
    <button disabled={busy||!b.energy||b.foe<=1} onClick={()=>{b.act('blast');cue('blast')}}><Crosshair/>Bắn pháo<small>−{b.power} HP</small></button>
    <button disabled={busy||!b.energy||b.shield} onClick={()=>{b.act('barrier');cue('barrier')}}><ShieldCheck/>Bật khiên<small>Chặn 1 đòn</small></button>
    <button disabled={busy||!b.energy||b.hp===b.maxHp} onClick={()=>{b.act('repair');cue('repair')}}><HeartPulse/>Sửa chữa<small>+{b.heal} HP</small></button>
  </div>
  <div role="status">{messages[b.move]}</div>
  <small>Mỗi kỹ năng tốn 1 năng lượng. Hồi 1 khi Boss tấn công hoặc bạn phản đòn đúng. Boss còn nửa máu sẽ đánh yếu đi.</small>
 </div>
}
export function Impact({battle:b,x,y}:{battle:Battle;x:number;y:number}){
 const attack=['blast','counter','finish'].includes(b.move)
 const tx=(222+(x-y)*53)/5,ty=(104+(x+y)*28)/3.95-8
 return <>
   {b.shield&&<div className="forcefield" style={{left:tx+'%',top:ty+'%'}}/>}
   <div key={b.seq} className={'impact '+b.move} aria-hidden="true">
    {attack&&<svg viewBox="0 0 500 395"><path d={'M'+tx*5+' '+ty*3.95+' L275 266'} pathLength="1"/></svg>}
    {b.move!=='idle'&&<div style={{left:(attack?55:tx)+'%',top:(attack?66:ty)+'%'}}>
      <b>{b.delta?(b.move==='repair'?'+':'−')+b.delta:'🛡'}</b>
      {Array.from({length:10},(_,i)=><i key={i} style={{rotate:i*36+'deg'}}/>)}
    </div>}
   </div>
 </>
}
