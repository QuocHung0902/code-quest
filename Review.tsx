import React,{useState} from 'react'
import {parser} from '@lezer/python'
import {db} from './School'
import type {Row} from 'write-excel-file/browser'

type Entry={id:number;student:string;name:string;problem:number;time:string;source:string;score:number|null;legacy:boolean}
type Player={student:string;name:string;rank:number;total:number;seconds:number|null;scores:Record<number,number>;signals:{away:number;paste:number;last:string|null}}
type Props={room:string;game?:string;task?:string;title:string;problems:{caption:string;starter:string}[]}
const stamp=(s:string)=>new Date(s).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})
const label=(a:{name:string;student:string})=>a.name+' · '+a.student.slice(0,8)
function structure(code:string){
  const names=new Map<string,number>(),tokens:string[]=[]
  parser.parse(code).iterate({enter(n){
    if(n.name==='Comment')return false
    let value=code.slice(n.from,n.to)
    if(n.name==='VariableName'&&!/^(print|input|int|float|str|list|dict|set|range|sum|len|max|min|abs|map|sorted|round|enumerate|zip)$/.test(value)){
      if(!names.has(value))names.set(value,names.size)
      value='@'+names.get(value)
    }
    tokens.push(n.name)
    if(!n.node.firstChild && n.name!=='Script') tokens.push(value)
  },leave(){tokens.push(')')}})
  return JSON.stringify(tokens)
}
function compare(entries:Entry[],problems:Props['problems']){
  const starters=problems.map(p=>structure(p.starter||''))
  const groups=new Map<string,Entry[]>()
  for(const a of entries){
    const sig=structure(a.source)
    if(sig===starters[a.problem]||!a.source.trim())continue
    const key=a.problem+':'+sig
    if(!groups.has(key))groups.set(key,[])
    groups.get(key)!.push(a)
  }
  return [...groups.values()].filter(g=>new Set(g.map(a=>a.student)).size>1)
}
const reason=(g:Entry[])=>g.every(x=>x.source===g[0].source)?'Trùng nguyên văn':'Trùng cấu trúc'
function sheet(sheet:string,headers:string[],rows:(string|number)[][]){
  const head:Row=headers.map(value=>({value,fontWeight:'bold',color:'#FFFFFF',backgroundColor:'#124563'}))
  return {sheet,stickyRowsCount:1,columns:headers.map(h=>({width:h.includes('Học sinh')||h.includes('Đề')?34:22})),data:[head,...rows]}
}
export default function Review({room,game,task,title,problems}:Props){
  const [data,set]=useState<{entries:Entry[];groups:Entry[][];board:Player[];at:string}|null>(null)
  const [busy,wait]=useState(false),[error,warn]=useState(''),[filter,pick]=useState('')
  async function load(download=false){
    wait(true); warn('')
    try{
      async function query(op:string){
        const res=await db.rpc('contest',{op,args:{room,game,task,brief:true}})
        if(res.error)throw res.error
        return res.data
      }
      const entries:Entry[]=await query('history')
      const board:Player[]=game?(await query('state')).board:[]
      const groups=compare(entries,problems)
      const at=stamp(new Date().toISOString())
      set({entries,board,groups,at})
      if(download){
        const {default:write}=await import('write-excel-file/browser')
        const sheets=[
          sheet('Kết quả',['Phòng thi','Hạng','Học sinh',...problems.map((p,i)=>'Đề '+(i+1)+' · '+p.caption),'Tổng','Thời gian (giây)','Số bản lưu','Xuất lúc (VN)'],
            board.map(p=>[title,p.rank,label(p),...problems.map((_,i)=>p.scores[i]??'–'),p.total,p.seconds??'–',entries.filter(a=>a.student===p.student).length,at])),
          sheet('Lịch sử',['Mã bản','Học sinh','Đề thi','Nộp lúc (VN)','Điểm tự động','Dữ liệu'],entries.map(a=>[a.id,label(a),problems[a.problem].caption,stamp(a.time),a.score??'–',a.legacy?'Bản cũ':'Mới'])),
          sheet('Tín hiệu',['Học sinh','Ẩn trang','Dán mã','Gần nhất (VN)','Nhóm trùng','Đánh giá'],board.map(p=>[label(p),p.signals.away,p.signals.paste,p.signals.last?stamp(p.signals.last):'–',groups.flatMap((g,i)=>g.some(a=>a.student===p.student)?[i+1]:[]).join(', '),'Cần đối chiếu'])),
          sheet('Mã giống nhau',['Nhóm','Dấu hiệu','Đề thi','Học sinh','Mã bản','Nộp lúc (VN)'],groups.flatMap((g,i)=>g.map(a=>[i+1,reason(g),problems[a.problem].caption,label(a),a.id,stamp(a.time)])))
        ]
        await write(sheets).toFile('CodeQuest-'+game?.slice(0,8)+'.xlsx')
      }
    }catch(e){console.error(e);warn(download?'Không xuất được Excel. Hãy thử lại.':'Không tải được lịch sử. Hãy thử lại.')}
    finally{wait(false)}
  }
  const card=(a:Entry)=><div key={a.id} style={{minWidth:0}}>
    <b>{label(a)} · #{a.id}</b>
    <small>{stamp(a.time)} · {a.score===null?'Không có điểm tự động':a.score+'/10'}{a.legacy?' · Bản cũ':''}</small>
    <pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',maxHeight:320,overflow:'auto'}}>{a.source}</pre>
  </div>
  return <div style={{marginBlock:12,minWidth:0}}>
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={busy} onClick={()=>data?set(null):load()}>{data?'Đóng báo cáo':'Lịch sử & báo cáo gian lận'}</button>
      {game&&<button type="button" className="gold" disabled={busy} onClick={()=>load(true)}>Xuất Excel</button>}
      {data&&<button type="button" disabled={busy} onClick={()=>load()}>Làm mới báo cáo</button>}
    </div>
    {busy&&<small>Đang tổng hợp…</small>}{error&&<p role="alert">{error}</p>}
    {data&&<>
      <h3>Đối chiếu bài nộp · {data.groups.length} nhóm giống nhau</h3>
      <small>Cập nhật {data.at} (VN). So sánh cùng đề, bỏ qua chú thích, khoảng trắng định dạng và một số tên biến. Loại bản trùng mã khởi đầu. Bài ngắn thường giống nhau. Đây là tín hiệu để xác minh, không tự động kết luận gian lận.</small>
      {data.board.filter(p=>p.signals.away+p.signals.paste>0).map(p=><p key={p.student}>{label(p)} · Ẩn trang {p.signals.away} · Dán mã {p.signals.paste} · {p.signals.last&&stamp(p.signals.last)}</p>)}
      {data.groups.map((g,i)=><details key={i}>
        <summary>Nhóm {i+1} · {problems[g[0].problem].caption} · {reason(g)} · {new Set(g.map(label)).size} học sinh</summary>
        <div className="testgrid">{g.map(card)}</div>
      </details>)}
      <h3>Lịch sử nộp · {data.entries.length} bản</h3>
      <small>Gần nhất trước. Trước khi nâng cấp chỉ có bản thi tốt nhất hoặc bài tập cuối cùng còn lưu.</small>
      <select aria-label="Lọc lịch sử theo học sinh" value={filter} onChange={e=>pick(e.target.value)}>
        <option value="">Tất cả học sinh</option>
        {[...new Map(data.entries.map(a=>[a.student,label(a)]))].map(([id,name])=><option key={id} value={id}>{name}</option>)}
      </select>
      {data.entries.filter(a=>!filter||a.student===filter).map(a=><details key={a.id}>
        <summary>#{a.id} · {label(a)} · {problems[a.problem].caption} · {stamp(a.time)} {a.score!==null&&' · '+a.score+'/10'}</summary>
        {card(a)}
      </details>)}
    </>}
  </div>
}
