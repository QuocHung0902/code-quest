import {Voyage,Finale} from './StoryScenes'
import {voyages,epilogue} from './cinema'
import {worlds} from './lessons'
import React,{useEffect,useRef,useState} from 'react'
import {opening} from './story'
import {narrationVolume} from './soundtrack'
import './story.css'

type Props={mode?:'opening'|'ending'|number;portrait:string; volume:number; start:boolean; close:()=>void}
const titles=['Trái Tim Sao','Đêm vỡ sao','Những người giữ sao','Lệnh đầu tiên']

function Sky({scene,portrait}:{scene:number;portrait:string}){
  return <div className={'movieSky frame'+scene} aria-hidden="true">
    <svg viewBox="0 0 800 360" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="night" x2="0" y2="1"><stop stopColor="#090e32"/><stop offset=".62" stopColor={scene===1?'#942352':'#3345a6'}/><stop offset="1" stopColor="#ef998d"/></linearGradient>
        <linearGradient id="jewel" x2=".6" y2="1"><stop stopColor="#fffcd6"/><stop offset=".5" stopColor="#ffce54"/><stop offset="1" stopColor="#ff7c43"/></linearGradient>
        <g id="islet">
          <path d="M-64 0L-35 32 -12 28 5 54 40 21 64 0Z" fill="#1f285d"/>
          <path d="M-64 0L-12 28 5 54 10 0Z" fill="#413980"/>
          <ellipse rx="64" ry="12" fill="#44ccb9"/>
          <path fill="#182353" d="M-30 0V-29H-15V-17H-6V-48H8V-23H17V-31H32V0Z"/>
          <path fill="#e15c7d" d="M-35-29L-23-52 -10-29ZM-12-48L1-77 14-48ZM12-31L25-56 37-31Z"/>
          <path stroke="#ffdb70" strokeWidth="4" d="M0-38v8M-23-20v7M24-22v7M0-16v11"/>
        </g>
      </defs>
      <path fill="url(#night)" d="M0 0H800V360H0Z"/>
      <g className="skyPan">{Array.from({length:95},(_,i)=><circle key={i} cx={i*157%880} cy={i*73%300} r={i%5===0?1.8:.85} fill="#dcf6ff"/>)}</g>
      <g className="satellites">
        {[135,660,248,548].map((x,i)=><use key={i} href="#islet" transform={'translate('+x+' '+[180,155,255,246][i]+') scale('+[1,.85,.5,.62][i]+')'}/>)}
      </g>
      {scene===1&&<path className="lightning" d="M490-5L395 80 434 79 392 152" fill="none" stroke="#fff" strokeWidth="7"/>}
      {scene<2&&<g className="heart">
        <circle cx="400" cy="145" r="80" stroke="#fff5bb" strokeOpacity=".42" fill="none"/>
        <path d="M400 66L418 121 474 125 430 160 446 216 400 184 354 216 370 160 326 125 382 121Z" fill="url(#jewel)" stroke="#fff6c1" strokeWidth="4"/>
        <path d="M400 66L400 145 326 125 382 121ZM400 145L430 160 446 216Z" fill="#fff9cf"/>
      </g>}
      {scene>0&&Array.from({length:16},(_,i)=><g key={i} transform={'rotate('+i*22.5+' 400 145)'}>
        <path className="shard" style={{'--distance':-(84+i%4*18)+'px'} as React.CSSProperties} d="M400 131L407 145 400 159 393 145Z" fill={i%2?'#ffdb64':'#85ffff'}/>
      </g>)}
      <path fill="#191e55" d="M0 288L165 234 287 300 482 258 550 284 732 207 800 265V360H0Z"/>
      <path fill="#0a153b" d="M0 252L157 316 320 305 521 334 719 276 800 298V360H0Z"/>
    </svg>
    {scene===3&&<img src={portrait} alt=""/>}
  </div>
}

export default function Prologue({mode='opening',portrait,volume,start,close}:Props){
  const dialog=useRef<HTMLDialogElement>(null)
  const [scene,go]=useState(0),[paused,pause]=useState(false),[silent,mute]=useState(!volume)
  const travel=typeof mode==='number'
  const ending=mode==='ending'
  const total=travel?1:ending?epilogue.length:opening.length
  const label=travel?'Chuyển vùng':ending?'Phim kết thúc':'Phim mở đầu'
  const audio=travel?'voyage'+mode:ending?(scene===2?'ending':'finale'+scene):'film'+scene
  const latest=useRef(close)
  latest.current=close
  useEffect(()=>{
    const d=dialog.current!
    d.showModal()
    const hide=()=>{if(document.hidden)pause(true)}
    document.addEventListener('visibilitychange',hide)
    return ()=>{d.close();document.removeEventListener('visibilitychange',hide)}
  },[])
  useEffect(()=>{
    if(paused)return
    const clip=new Audio('./voice/'+audio+'.mp3')
    let alive=true, timer=0
    function advance(){
      if(!alive)return
      if(scene===total-1)latest.current()
      else go(scene+1)
    }
    function fallback(){
      if(!alive)return
      clearTimeout(timer)
      timer=window.setTimeout(advance,5300)
    }
    fallback()
    if(!silent&&volume){
      clip.volume=volume/100
      clip.playbackRate=.91
      clip.onplaying=()=>{if(alive){narrationVolume(true);clearTimeout(timer);timer=window.setTimeout(advance,12500)}}
      clip.onended=()=>{if(alive){clearTimeout(timer);timer=window.setTimeout(advance,650)}}
      clip.play().catch(fallback)
    }
    return ()=>{alive=false;clearTimeout(timer);clip.pause();narrationVolume(false)}
  },[scene,paused,silent,volume])
  return <dialog ref={dialog} className={'movie'+(paused?' paused':'')} aria-label={label} onCancel={e=>{e.preventDefault();close()}}>
    {travel?<Voyage region={mode} portrait={portrait}/>:ending?<Finale key={scene} scene={scene} portrait={portrait}/>:<Sky key={scene} scene={scene} portrait={portrait}/>}

    <div className="movieText">
      <small>CODE QUEST　 /　 {travel?'VÙNG '+(mode+1):'0'+(scene+1)+'　·　0'+total}</small>
      <h2>{travel?worlds[mode]:ending?epilogue[scene][0]:titles[scene]}</h2>
      <p aria-live="polite">{travel?voyages[mode]:ending?epilogue[scene][1]:opening[scene]}</p>
      <div className="movieButtons">
        <button onClick={()=>pause(!paused)}>{paused?'Phát lại cảnh':'Tạm dừng'}</button>
        {!!volume&&<button onClick={()=>mute(!silent)}>{silent?'Bật tiếng':'Tắt tiếng'}</button>}
        <button className="link" onClick={close}>Bỏ qua</button>
        <button className="gold" onClick={()=>{pause(false);scene<total-1?go(scene+1):close()}}>{scene<total-1?'Cảnh tiếp':start?'Vào game':travel?'Đến nơi':'Đóng phim'}</button>
      </div>
    </div>
  </dialog>
}
