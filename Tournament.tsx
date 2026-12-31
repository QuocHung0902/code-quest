import {SchoolLeague,Bracket,type Invite,type League} from './SchoolLeague'
import React,{useEffect,useState} from 'react'
import {Guardian,skills} from './Guardians'
type Summary={inter:boolean;id:string;title:string;boss:number;seats:number;minutes:number;stage:number;cancelled:boolean;awarded:boolean;phase:'paused'|'live'|'waiting'|'closed'}
type Team={classroom:string;local:boolean;leg:number;pool:number;seed:number;medal:number;prize:number;boss:number;id:string;name:string;players:string;size:number;joined:boolean;phase:string;place:number;hp:number;solved:number;total:number;seconds:number|null;tries:number}
export type Cup=Summary&{manage:boolean;host:string;guests:{name:string;answer:'pending'|'accepted'|'declined'}[];teams:Team[];deadline:number}
const stages=['Một vòng','Vòng bảng','Bán kết','Chung kết']
const medals=['','🏆 🥇 Vô địch','🥈 Á quân','🥉 Đồng hạng ba']
const status={paused:'Chờ giáo viên',live:'Đang thi',waiting:'Đăng ký',closed:'Đã kết thúc'}
const time=(s:number)=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
export default function Tournament({inbox,leagues,teacher,busy,cups,event,enter,action,label,refresh}:{
 inbox:Invite[];leagues:League[];teacher:boolean;busy:boolean;cups:Summary[];event:Cup|null;enter:(id:string)=>void
 action:(op:string,args?:object)=>void;label:(n:number)=>string;refresh:()=>void
}){
 const [format,setFormat]=useState('0'),[code,setCode]=useState('')
 const multi=format!=='0',inter=format==='2'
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
   <SchoolLeague {...{inbox,leagues,action,busy}}/>
   {teacher?<form onSubmit={e=>{e.preventDefault();action('cup_create',{title,boss,minutes,seats,multi,inter})}}>
     <div className="raidSetup"><Guardian region={boss}/>
       <label>Thể thức<select value={format} onChange={e=>setFormat(e.target.value)}><option value="0">Một vòng</option><option value="1">Vòng bảng → Bán kết → Chung kết</option><option value="2">Liên lớp · 3 vòng</option></select></label>
       <label>Tên giải<input required maxLength={60} placeholder="Ví dụ: Cúp Python" value={title} onChange={e=>setTitle(e.target.value)}/></label>
       <label>Boss<select value={boss} onChange={e=>setBoss(+e.target.value)}>{skills.map((_,i)=><option key={i} value={i}>{label(i)}</option>)}</select></label>
       <label>Phút mỗi vòng<input type="number" required min={1} max={180} value={minutes||''} onChange={e=>setMinutes(+e.target.value)}/></label>
       <label>Người mỗi đội<select value={seats} onChange={e=>setSeats(+e.target.value)}>{[2,3,4].map(n=><option key={n}>{n}</option>)}</select></label>
       <button className="gold" disabled={busy||!title.trim()}>Tạo giải đấu</button>
     </div>
     {multi&&<p>Từ 4 đội. Bốc thăm vào bảng A và B khi bắt đầu. Chọn Boss mở màn, hai vòng sau tự chuyển sang hai cấp độ còn lại.</p>}
   </form>:<p>Chọn giải của lớp để lập đội hoặc tham gia cùng bạn bè.</p>}
   {!cups.length&&<small>Chưa có giải đấu trong lớp.</small>}
   {cups.map(c=><button className="mission" key={c.id} onClick={()=>enter(c.id)}><span>{c.title}<small>{c.inter?'Liên lớp · ':''}{stages[c.stage]} · {label(c.boss)} · {c.minutes} phút · {c.seats} người/đội</small></span><b>{status[c.phase]}</b></button>)}
 </article>
 const c=event,waiting=c.phase==='waiting',mine=c.teams.some(t=>t.joined)
 const teams=c.teams.filter(t=>waiting||t.leg===c.stage)
 const podium=c.teams.filter(t=>t.medal).sort((a,b)=>a.medal-b.medal)
 const ready=c.teams.length>=(c.stage?4:2)&&c.teams.every(t=>t.size===c.seats)
 return <article className="cup">
   <div className="bench"><h3>🏆 {c.title}</h3><strong>{c.phase==='live'?time(left):status[c.phase]}</strong></div>
   <div className="raidSetup"><Guardian region={c.boss}/><b>{label(c.boss)} · {c.minutes} phút · {c.seats} người/đội</b></div>
   {c.inter&&<section className="inviteCard">
     <b>Liên lớp · Chủ nhà {c.host}</b>
     {waiting&&c.manage&&<>
       <p>Nhập mã lớp khách. Giáo viên lớp đó xác nhận tại Tổ đội săn Boss. Cần ít nhất hai lớp có đội thi.</p>
       <div className="bench"><input placeholder="Mã lớp khách" maxLength={20} value={code} onChange={e=>setCode(e.target.value)}/>
       <button disabled={busy||!code.trim()} onClick={()=>{action('cup_invite',{code});setCode('')}}>Mời lớp</button></div>
     </>}
     {c.guests.map((g,i)=><p key={i}>{g.name} · {{accepted:'Đã nhận lời',declined:'Từ chối',pending:'Chờ phản hồi'}[g.answer]}</p>)}
   </section>}
   {c.stage>0&&<>
     <div className="cupPath">{stages.slice(1).map((s,i)=><b key={s} aria-current={c.stage===i+1?'step':undefined}>{s}</b>)}</div>
     <p>Nhất A gặp nhì B, nhất B gặp nhì A. Hai đội thắng vào chung kết. Nếu vẫn hòa sau khi xét thời gian, ưu tiên số bốc thăm nhỏ hơn.</p>
     <small>Mỗi thành viên nhận 50 vàng khi vô địch, 30 vàng khi về nhì hoặc 10 vàng khi đồng hạng ba. Đội phải ghi điểm ít nhất một lần trong giải và còn đủ người để nhận thưởng.</small>
     {c.cancelled&&<p>Giải đã hủy, không trao thưởng.</p>}
     {!waiting&&<Bracket cup={c}/>}
     {c.awarded&&<section className="podium"><h3>🎉 Lễ trao giải</h3>{podium.map(t=><div key={t.id}>
       <b>{medals[t.medal]} · {t.name} · {t.classroom}</b><small>{t.players} · +{t.prize} vàng/người {t.joined?'✓ Đã nhận':''}</small>
     </div>)}</section>}
     {[1,2].filter(n=>n<c.stage).map(n=><details key={n}><summary>Kết quả {stages[n].toLowerCase()}</summary>
       {c.teams.filter(t=>t.leg===n).map(t=><p key={t.id}>{n===1?'Bảng '+(t.pool===1?'A':'B'):'Trận '+t.pool} · #{t.place} {t.name} · {t.total} điểm {c.teams.some(x=>x.leg===n+1&&x.seed===t.seed)?'→ Đi tiếp':'· Dừng bước'}</p>)}
     </details>)}
   </>}
   {waiting&&<p>Cần ít nhất {c.stage?4:2} đội, mỗi đội đủ {c.seats} người. Giáo viên bắt đầu đồng thời cho cả lớp. Các đội thi cùng bộ đề.</p>}
   {c.manage&&c.phase!=='closed'&&<div className="bench">
     {waiting&&<button className="gold" disabled={busy||!ready} onClick={()=>action('cup_start')}>Bắt đầu giải</button>}
     {waiting||!c.stage?<button disabled={busy} onClick={()=>confirm('Chốt kết quả ngay cho tất cả các đội?')&&action('cup_end')}>Kết thúc giải</button>:
     <button className="gold" disabled={busy} onClick={()=>confirm(c.stage===3?'Chốt chung kết và phát thưởng ngay?':'Chốt điểm và bắt đầu tính giờ vòng tiếp theo ngay?')&&action(c.stage===3?'cup_award':'cup_next',{stage:c.stage})}>{c.stage===3?'Trao cúp và huy chương':'Bắt đầu '+stages[c.stage+1].toLowerCase()}</button>}
   </div>}
   {c.manage&&c.stage>0&&!waiting&&c.phase!=='closed'&&<button className="link" disabled={busy} onClick={()=>confirm('Hủy toàn bộ giải và không trao huy chương?')&&action('cup_cancel',{stage:c.stage})}>Hủy giải</button>}
   {waiting&&!teacher&&!mine&&<div className="raidSetup"><input placeholder="Tên đội" maxLength={30} value={name} onChange={e=>setName(e.target.value)}/>
     <button className="gold" disabled={busy||!name.trim()} onClick={()=>action('cup_team',{name})}>Lập đội thi</button></div>}
   <h3>{waiting?'Danh sách đăng ký':'Bảng xếp hạng'} · {teams.length} đội</h3>
   {!waiting&&<small>Xếp theo số bài giải đúng, tổng điểm tốt nhất, máu còn lại rồi thời gian đạt điểm. Máy chủ chỉ nhận kết quả chấm trước khi hết giờ.</small>}
   {teams.map((t,i)=><React.Fragment key={t.id}>
   {!waiting&&c.stage>0&&c.stage<3&&teams[i-1]?.pool!==t.pool&&<h3>{c.stage===1?'Bảng '+(t.pool===1?'A':'B'):'Bán kết '+t.pool}</h3>}
   <div key={t.id} className={'cupRow'+(t.joined?' mine':'')}>
     {!waiting&&<strong>{!c.stage&&t.place===1?'🥇':'#'+t.place}</strong>}
     <div><b>{t.name}{t.joined?' · Đội bạn':''}</b><small>{c.inter?t.classroom+' · ':''}{t.players}{t.seed?' · Thăm số '+t.seed:''}</small></div>
     {waiting?<><b>{t.size}/{c.seats}</b>
       {c.manage?<button disabled={busy} onClick={()=>confirm('Loại đội '+t.name+' khỏi danh sách?')&&action('cup_remove',{game:t.id})}>Loại đội</button>:
       teacher||!t.local?null:t.joined?<button disabled={busy} onClick={()=>action('cup_leave',{game:t.id})}>Rời đội</button>:
       !mine&&t.size<c.seats&&<button disabled={busy} onClick={()=>action('cup_join',{game:t.id})}>Vào đội {t.name}</button>}</>:
       <div><b>{t.phase==='won'?'Đã hạ Boss':t.phase==='closed'?'Dừng thi':t.solved+'/'+c.seats+' bài'} · {t.total}/{10*c.seats} điểm</b>
       <small>{t.hp} HP · {t.tries} lượt · {t.seconds===null?'—':time(t.seconds)}</small></div>}
   </div></React.Fragment>)}
 </article>
}
