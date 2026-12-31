import type {Invite,League} from './SchoolLeague'
import Tournament,{type Cup} from './Tournament'
import React,{useState,useEffect,useRef} from 'react'
import {ShieldCheck,Users,RefreshCw} from 'lucide-react'
import {db,type Task} from './School'
import {Guardian,skills} from './Guardians'
import {bot} from './Rewards'
import {Burst} from './Adventure'
import {lessons} from './lessons'
import {bank} from './contest-bank'
import Homework,{judge} from './Homework'
import {cue} from './soundtrack'
import './raid.css'

type Peer={name:string;me:boolean;slot:number;solved:boolean;shield:boolean;helped:boolean;best:number;attempts:number;reward:boolean}
const phases={waiting:'Chờ đồng đội',live:'Đang đấu',won:'Chiến thắng',lost:'Hết máu',closed:'Đã đóng'}
type Group={id:string;boss:number;size:number;joined:boolean;phase:keyof typeof phases;leader:string}
type State=Group&{hp:number;remaining:number;team:Peer[];canClose:boolean}
const bossName=(n:number)=>lessons[n*5+4][0]
const difficulty=(n:number)=>Math.floor(n*3/16)
const tier=(n:number)=>['Cơ bản','Vận dụng','Thử thách'][difficulty(n)]
const errors:Record<string,string>={
 invalid_class:'Mã lớp không hợp lệ hoặc trùng lớp chủ nhà.',invited:'Đã gửi lời mời cho lớp này.',two_classes:'Cần đội thi từ ít nhất hai lớp.',
 empty_final:'Chung kết cần có đội ghi điểm để trao cúp.',roster:'Đội đi tiếp thiếu thành viên.',four:'Giải nhiều vòng cần ít nhất 4 đội.',
 already:'Bạn đã có tổ đội. Hãy quay lại phòng đang mở.',teams:'Cần ít nhất hai đội đủ người.',duplicate:'Tên đội đã được dùng.',full:'Đội đã đủ người.',
 closed:'Trận đấu đã kết thúc.',denied:'Phòng đã thay đổi hoặc bạn không còn quyền tham gia.',
 size:'Cần 2 đến 4 học sinh.',unavailable:'Không thể cấp khiên lúc này.'
}
export default function Raid({room,teacher,back,refreshGold}:{
 room:{id:string;title:string};teacher:boolean;back:()=>void;refreshGold:()=>void
}){
 const [inbox,setInbox]=useState<Invite[]>([]),[leagues,setLeagues]=useState<League[]>([])
 const [cup,setCup]=useState(''),[cups,setCups]=useState<Cup[]>([]),[event,setEvent]=useState<Cup|null>(null)
 function enter(id:string){setCup(id);setEvent(null);open('')}
 const [game,select]=useState(''),[boss,choose]=useState(0)
 const [list,setList]=useState<Group[]>([]),[view,setView]=useState<State|null>(null)
 const [error,warn]=useState(''),[busy,wait]=useState(false),[sending,send]=useState(false)
 const [offline,network]=useState(false),[version,update]=useState(0)
 const [ready,setReady]=useState(false),[live,signal]=useState(false)
 const channel=useRef<ReturnType<typeof db.channel>|null>(null)
 const paid=useRef('')
 const previous=useRef<State|null>(null)
 const drafts=useRef<Record<string,string>>({})
 const refresh=()=>update(n=>n+1)
 const me=view?.team.find(p=>p.me)
 const playing=view?.phase==='live'
 function open(id:string){
   previous.current=null;setView(null);select(id);warn('');setReady(false);refresh()
   window.scrollTo(0,0)
 }
 async function api(op:string,args:object={}){
   const result=await db.rpc('team_raid',{op,args:{room:room.id,cup:cup||null,game:game||null,...args}})
   if(result.error)throw Error(errors[result.error.message]||'Không thể kết nối tổ đội.')
   return result.data
 }
 function broadcast(){
   refresh()
   if(channel.current?.state==='joined')
     void channel.current.send({type:'broadcast',event:'change',payload:{}})
 }
 useEffect(()=>{
   let timer=0
   const c=db.channel(cup?'cup-'+cup:'raid-'+room.id)
   channel.current=c
   c.on('broadcast',{event:'change'},()=>{
     if(!timer)timer=window.setTimeout(()=>{timer=0;refresh()},200)
   }).subscribe(s=>signal(s==='SUBSCRIBED'))
   return ()=>{clearTimeout(timer);channel.current=null;void db.removeChannel(c)}
 },[room.id,cup])
 useEffect(()=>{
   let active=true,timer=0
   async function load(){
     try{
       let data
       if(cup){
         const current:Cup=await api('cup_state')
         if(!active)return
         const clock=current as Cup&{ends:string;now:string}
         current.deadline=performance.now()+Date.parse(clock.ends)-Date.parse(clock.now)
         if(current.awarded&&!teacher&&paid.current!==cup){paid.current=cup;refreshGold()}
         setEvent(current)
         const id=current.phase==='waiting'?'':current.teams.find(t=>t.leg===current.stage&&t.local&&t.joined)?.id||''
         if(id!==game){open(id);return}
         if(game)data=await api('state')
       }else if(game)data=await api('state')
       else{
         const [rooms,events,invites,tables]=await Promise.all([api('list'),api('cup_list'),teacher?api('cup_inbox'):[],api('cup_school')])
         if(!active)return
         setInbox(invites);setLeagues(tables);setCups(events);data=rooms
       }
       if(!active)return
       if(game){
         const old=previous.current
         if(data.phase==='won'&&old?.phase!=='won'){
           if(old){cue('boss')}
           if(!teacher)refreshGold()
         }else if(old&&data.hp<old.hp)cue('hit')
         else if(old&&data.remaining<old.remaining)cue('blast')
         previous.current=data
         setView(data)
       }else if(!cup)setList(data)
       setReady(true);network(false)
     }catch{if(active)network(true)}
     if(active)timer=window.setTimeout(load,live?7000:3000)
   }
   void load()
   return ()=>{active=false;clearTimeout(timer)}
 },[room.id,cup,game,version,live])
 async function action(op:string,args:object={}){
   wait(true);warn('')
   try{
     const id=await api(op,args)
     if(op==='cup_create')enter(id)
     if(op==='create')open(id)
     if(op==='leave'||op==='close')open('')
     broadcast()
   }catch(e:any){warn(e.message)}finally{wait(false)}
 }
 const task=view&&me&&me.slot!==null?bank[difficulty(view.boss)*4+me.slot]:null
 return <div className="school raid">
   <div className="bench">
     <button disabled={sending||busy} onClick={()=>cup?enter(''):game?open(''):back()}>{cup?'← Các giải đấu':game?'← Danh sách đội':'← Về lớp học'}</button>
     <button className="link" onClick={refresh}><RefreshCw/>{offline?'Kết nối lại':live?'Trực tiếp':'Tự cập nhật'}</button>
   </div>
   <h2><Users/>Tổ đội săn Boss · {room.title}</h2>
   {offline&&<p role="alert">Kết nối gián đoạn. Đang thử lại, dữ liệu có thể cũ.</p>}
   {error&&<p role="alert">{error}</p>}
   {!ready&&!offline&&<p>Đang tải tổ đội…</p>}
   {(!cup&&!game||event)&&<Tournament {...{inbox,leagues,teacher,busy,cups,event,enter,action,refresh}} label={i=>bossName(i)+' · '+tier(i)}/>}
   {!game&&!cup&&<>
     <article>
       <h3>Lập đội 2–4 học sinh</h3>
       <p>Mỗi người giải một bài Python khác nhau. Cả đội vượt hết test để hạ Boss. Mỗi thành viên được 10 vàng cho lần thắng đầu tiên trước từng Boss tổ đội.</p>
       <div className="raidSetup">
         <Guardian region={boss}/>
         <select aria-label="Chọn Boss tổ đội" value={boss} onChange={e=>choose(+e.target.value)}>
           {skills.map((_,i)=><option key={i} value={i}>{bossName(i)} · {tier(i)}</option>)}
         </select>
         <button disabled={busy} className="gold" onClick={()=>action('create',{boss})}>Tạo tổ đội</button>
       </div>
       <small>Giáo viên có thể mở phòng, bắt đầu trận và theo dõi cả đội. Chỉ học sinh tham gia chiến đấu.</small>
     </article>
     <h3 className="mt-4">Các đội trong lớp</h3>
     {!list.length&&ready&&<p>Chưa có đội. Hãy chọn Boss và tạo đội đầu tiên.</p>}
     {list.map(r=><button className="mission" key={r.id} onClick={()=>open(r.id)}>
       <span>{bossName(r.boss)} · {r.size}/4 <small>{r.leader} · #{r.id.slice(0,6)} · {tier(r.boss)}</small></span>
       <span className="ml-auto">{r.joined?'Đội bạn · ':''}{phases[r.phase]}</span>
     </button>)}
   </>}
   {view&&<>
     <article className="raidArena">
       <div className="bench"><h3>{bossName(view.boss)} · #{game.slice(0,6)}</h3><b>{phases[view.phase]}</b></div>
       <div className="raidStage">
         <div><b>Tổ đội</b><progress value={view.hp} max={100}/>{view.hp}/100 HP</div>
         <div key={view.remaining} className={view.phase==='won'?'fallen':'raidEnemy'}><Guardian region={view.boss}/></div>
         <div><b>Boss</b><progress value={view.size?view.remaining:1} max={view.size||1}/>{view.size?view.remaining*50+' / '+view.size*50+' HP':'Chờ bắt đầu'}</div>
       </div>
       {view.phase==='waiting'&&<>
         <p>Thành viên trong lớp chọn cùng mã đội để tham gia. Bắt đầu khi mọi người đã sẵn sàng.</p>
         {!teacher&&!me&&<button className="gold" disabled={busy||view.team.length>=4} onClick={()=>action('join')}>Tham gia đội</button>}
         {(me||teacher)&&<button className="gold" disabled={busy||view.team.length<2} onClick={()=>action('start')}>Bắt đầu trận</button>}
         {me&&!view.canClose&&<button disabled={busy} onClick={()=>action('leave')}>Rời đội</button>}
       </>}
       {playing&&<p>Mỗi bài đạt 10/10 gây 50 sát thương. Nộp sai mất 20 máu chung. Mỗi người có thể tặng khiên một lần để chặn một đòn cho bạn.</p>}
       {view.phase==='won'&&<div className="talk"><Burst/><b>Đã hạ Boss!</b> {me&&(me.reward?'Bạn nhận 10 vàng trong trận này.':'Bạn đã nhận thưởng Boss này trước đó.')}</div>}
       {view.phase==='lost'&&<p>Đội đã hết máu. Hãy tạo đội mới để thử lại.</p>}
       {view.team.map((p,i)=><div className="raidMember" key={i}>
          <img src={bot(i*7,0,i%4)} alt="" className={p.shield?'protected':''}/>
          <div className="raidName"><b>{p.name}{p.me?' (Bạn)':''} {p.shield?'🛡️':''}</b>
            <small>{p.slot===null?'Sẵn sàng':bank[difficulty(view.boss)*4+p.slot].caption+' · '+p.attempts+' lượt · '+p.best+'/10'}{p.helped?' · Đã hỗ trợ':''}</small>
          </div>
          {p.solved?<strong>✓ Đã giải {p.reward?'· +10 vàng':''}</strong>:
            playing&&me&&!p.me&&!me.helped&&!p.shield?<button disabled={busy||sending} onClick={()=>action('help',{slot:p.slot})}><ShieldCheck/>Tặng khiên</button>:null}
       </div>)}
       {!cup&&(playing||view.phase==='waiting')&&(view.canClose||playing&&me)&&
        <button className="link mt-4" disabled={busy||sending} onClick={()=>{if(confirm('Kết thúc trận cho cả đội? Trận đang chơi sẽ không có thưởng.'))void action('close')}}>Đóng phòng cho cả đội</button>}
     </article>
     {playing&&me?.solved&&<p>Đã phá phần giáp của bạn! Hãy hỗ trợ đồng đội trong lúc chờ.</p>}
     {playing&&me&&task&&<Homework key={game} task={{...task,level:null,due:null,note:'',created:''} as Task}
       initial={drafts.current[game]??task.starter} back={()=>cup?enter(''):open('')}
       match={{team:true,closed:me.solved,busy:send,draft:s=>{drafts.current[game]=s},
        submit:async source=>{
          try{return await judge({room:room.id,game,index:me.slot,source})}finally{broadcast()}
        }}}/>}
   </>}
 </div>
}
