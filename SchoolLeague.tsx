import React from 'react'
import type {Cup} from './Tournament'

export type League={
 host:string
 rows:{title:string;points:number;gold:number;silver:number;bronze:number;place:number;mine:boolean}[]
 history:{title:string;name:string;date:string;room:string}[]
}
export type Invite={id:string;title:string;host:string;teacher:string}
export function SchoolLeague({leagues,inbox,action,busy}:{leagues:League[];inbox:Invite[];action:(op:string,args:object)=>void;busy:boolean}){
 return <>
  {inbox.map(i=><section className="inviteCard" key={i.id}>
   <b>✉ Lời mời · {i.title}</b><p>{i.teacher} từ lớp {i.host} mời lớp bạn thi đấu. Khi đồng ý, lớp sẽ xuất hiện trong bảng toàn trường của giáo viên này.</p>
   <div className="bench">{[true,false].map(accept=><button key={String(accept)} disabled={busy} className={accept?'gold':'link'} onClick={()=>action('cup_reply',{cup:i.id,accept})}>{accept?'Nhận lời':'Từ chối'}</button>)}</div>
  </section>)}
  {leagues.map((l,i)=><section key={i} className="league">
   <h3>🏫 Bảng xếp hạng toàn trường</h3>
   <small>Các lớp tham gia giải liên lớp do {l.host} tổ chức · Vàng 5 điểm, bạc 3, đồng 1</small>
   <div className="leagueRow"><span>Hạng</span><b>Lớp</b><span>🥇</span><span>🥈</span><span>🥉</span><b>Điểm</b></div>
   {l.rows.map((r,j)=><div className={'leagueRow'+(r.mine?' mine':'')} key={j}>
    <span>#{r.place}</span><b>{r.title}{r.mine?' ★':''}</b><span>{r.gold}</span><span>{r.silver}</span><span>{r.bronze}</span><b>{r.points}</b>
   </div>)}
   <details open><summary>🏆 Lịch sử vô địch · {l.history.length}</summary>
   {!l.history.length&&<small>Chưa có giải liên lớp trao cúp.</small>}
   {l.history.map((h,j)=><div className="cupRow" key={j}><b>🏆 {h.name} · {h.room}</b><small>{h.title} · {new Date(h.date).toLocaleDateString('vi-VN')}</small></div>)}</details>
  </section>)}
 </>
}

export function Bracket({cup:c}:{cup:Cup}){
 const at=(leg:number,pool:number,place:number)=>c.teams.find(t=>t.leg===leg&&t.pool===pool&&t.place===place)
 const match=(leg:number,pool:number,title:string)=><div className="matchCard">
   <b>{title}</b>
   {[1,2].map(pos=>{
     const team=at(leg,pool,pos)
     const from=leg===3?'Thắng BK '+pos:(pos===1?'Nhất ':'Nhì ')+(pos===pool?'A':'B')
     return <div key={pos} className={team&&(team.medal===1||c.teams.some(x=>x.seed===team.seed&&x.leg===leg+1))?'advanced':''}>
       <span>{team?team.name:from}{team&&<small>{team.classroom}</small>}</span><b>{team?.total??'–'}</b>
     </div>
   })}
 </div>
 return <details open className="tree"><summary>Sơ đồ loại trực tiếp</summary>
   <div className="bracket">
    <div>{match(2,1,'Bán kết 1')}{match(2,2,'Bán kết 2')}</div>
    <div>{match(3,1,'🏆 Chung kết')}{c.awarded&&<b className="champion">🏆 {at(3,1,1)?.name}</b>}</div>
   </div>
 </details>
}
