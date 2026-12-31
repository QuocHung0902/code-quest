import React,{useEffect,useState} from 'react'
import {Guardian,skills} from './Guardians'
type Summary={id:string;title:string;boss:number;seats:number;minutes:number;phase:'live'|'waiting'|'closed'}
type Team={id:string;name:string;players:string;size:number;joined:boolean;phase:string;place:number;hp:number;solved:number;total:number;seconds:number|null;tries:number}
export type Cup=Summary&{teams:Team[];deadline:number}
const status={live:'Đang thi',waiting:'Đăng ký',closed:'Đã kết thúc'}
const time=(s:number)=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
export default function Tournament({teacher,busy,cups,event,enter,action,label,refresh}:{
 teacher:boolean;busy:boolean;cups:Summary[];event:Cup|null;enter:(id:string)=>void
 action:(op:string,args?:object)=>void;label:(n:number)=>string;refresh:()=>void
}){
 const [title,setTitle]=useState(''),[name,setName]=useState('')
 const [boss,setBoss]=useState(0),[minutes,setMinutes]=useState(20),[seats,setSeats]=useState(2)
 const [left,tick]=useState(0)
 useEffect(()=>{
   if(event?.phase!=='live')return
   const run=()=>{
     const s=Math.max(0,Math.ceil((event.deadline-performance.now())/1000))
     tick(s)
     if(!s){clearInterval(timer);refresh()}
   }
   const timer=window.setInterval(run,500)
   run()
   return ()=>clearInterval(timer)
 },[event])
 if(!event)return <article className="cup">
   <h3>🏆 Giải đấu tổ đội</h3>
   {teacher?<form onSubmit={e=>{e.preventDefault();action('cup_create',{title,boss,minutes,seats})}}>
     <div className="raidSetup"><Guardian region={boss}/>
       <label>Tên giải<input required maxLength={60} placeholder="Ví dụ: Cúp Python" value={title} onChange={e=>setTitle(e.target.value)}/></label>
       <label>Boss<select value={boss} onChange={e=>setBoss(+e.target.value)}>{skills.map((_,i)=><option key={i} value={i}>{label(i)}</option>)}</select></label>
       <label>Thời gian (phút)<input type="number" required min={1} max={180} value={minutes||''} onChange={e=>setMinutes(+e.target.value)}/></label>
       <label>Người mỗi đội<select value={seats} onChange={e=>setSeats(+e.target.value)}>{[2,3,4].map(n=><option key={n}>{n}</option>)}</select></label>
       <button className="gold" disabled={busy||!title.trim()}>Tạo giải đấu</button>
     </div>
   </form>:<p>Chọn giải của lớp để lập đội hoặc tham gia cùng bạn bè.</p>}
   {!cups.length&&<small>Chưa có giải đấu trong lớp.</small>}
   {cups.map(c=><button className="mission" key={c.id} onClick={()=>enter(c.id)}><span>{c.title}<small>{label(c.boss)} · {c.minutes} phút · {c.seats} người/đội</small></span><b>{status[c.phase]}</b></button>)}
 </article>
 const c=event,waiting=c.phase==='waiting',mine=c.teams.some(t=>t.joined)
 const ready=c.teams.length>=2&&c.teams.every(t=>t.size===c.seats)
 return <article className="cup">
   <div className="bench"><h3>🏆 {c.title}</h3><strong>{c.phase==='live'?time(left):status[c.phase]}</strong></div>
   <div className="raidSetup"><Guardian region={c.boss}/><b>{label(c.boss)} · {c.minutes} phút · {c.seats} người/đội</b></div>
   {waiting&&<p>Cần ít nhất 2 đội, mỗi đội đủ {c.seats} người. Giáo viên bắt đầu đồng thời cho cả lớp. Các đội thi cùng bộ đề.</p>}
   {teacher&&c.phase!=='closed'&&<div className="bench">
     {waiting&&<button className="gold" disabled={busy||!ready} onClick={()=>action('cup_start')}>Bắt đầu giải</button>}
     <button disabled={busy} onClick={()=>confirm('Chốt kết quả ngay cho tất cả các đội?')&&action('cup_end')}>Kết thúc giải</button>
   </div>}
   {waiting&&!teacher&&!mine&&<div className="raidSetup"><input placeholder="Tên đội" maxLength={30} value={name} onChange={e=>setName(e.target.value)}/>
     <button className="gold" disabled={busy||!name.trim()} onClick={()=>action('cup_team',{name})}>Lập đội thi</button></div>}
   <h3>{waiting?'Danh sách đăng ký':'Bảng xếp hạng'} · {c.teams.length} đội</h3>
   {!waiting&&<small>Xếp theo số bài giải đúng, tổng điểm tốt nhất, máu còn lại rồi thời gian đạt điểm. Máy chủ chỉ nhận kết quả chấm trước khi hết giờ.</small>}
   {c.teams.map(t=><div key={t.id} className={'cupRow'+(t.joined?' mine':'')}>
     {!waiting&&<strong>{t.place===1?'🥇':'#'+t.place}</strong>}
     <div><b>{t.name}{t.joined?' · Đội bạn':''}</b><small>{t.players}</small></div>
     {waiting?<><b>{t.size}/{c.seats}</b>
       {teacher?<button disabled={busy} onClick={()=>confirm('Loại đội '+t.name+' khỏi danh sách?')&&action('cup_remove',{game:t.id})}>Loại đội</button>:
       t.joined?<button disabled={busy} onClick={()=>action('cup_leave',{game:t.id})}>Rời đội</button>:
       !mine&&t.size<c.seats&&<button disabled={busy} onClick={()=>action('cup_join',{game:t.id})}>Vào đội {t.name}</button>}</>:
       <div><b>{t.phase==='won'?'Đã hạ Boss':t.phase==='closed'?'Dừng thi':t.solved+'/'+c.seats+' bài'} · {t.total}/{10*c.seats} điểm</b>
       <small>{t.hp} HP · {t.tries} lượt · {t.seconds===null?'—':time(t.seconds)}</small></div>}
   </div>)}
 </article>
}
