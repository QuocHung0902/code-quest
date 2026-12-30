import React, {useState} from 'react'
import { LockKeyhole, Star, Play, Check, Shield } from 'lucide-react'
import {lessons,worlds,topics} from './lessons'
import './adventure.css'

export function scenery(i:number):React.CSSProperties {
  if(i<3)return {backgroundImage:'url(./world.png)',backgroundSize:'auto 301%',backgroundPosition:'center '+i*50+'%'}
  const j=i>=10?i-10:i-3
  return {backgroundImage:i>=10?'url(./training.png)':'url(./atlas.png)',
    backgroundSize:i>=10?'200% 300%':'200% 400%',
    backgroundPosition:(j%2)*100+'% '+Math.floor(j/2)*100/(i>=10?2:3)+'%'}
}

export function Journey({stars,limit,portrait,route,enter}:{
  stars:number[];limit:(i:number)=>number;portrait:string;route:number;enter:(i:number)=>void
}){
  const [training,toggle]=useState(route===2)
  const start=training?10:0
  const size=start?6:10
  const current=Math.min(start+size-1,Math.floor(limit(start*5)/5))
  const [spot,choose]=useState(current)
  const locked=spot*5>limit(spot*5)
  const points=Array.from({length:size},(_,n)=>{
    const col=n<size/2?n:size-n-1
    return [10+col*80/(size/2-1), (n<size/2?28:74)+(col%2?-6:4)]
  })
  const path=points.map(([x,y],i)=>i===0?'M'+x+' '+y:
    i===size/2?'C101 42 101 67 '+x+' '+y:
    'C'+(x+points[i-1][0])/2+' '+points[i-1][1]+' '+(x+points[i-1][0])/2+' '+y+' '+x+' '+y).join(' ')
  const progress=stars.slice(spot*5,spot*5+5)
  return <div className="journey">
    <div className="skyChart">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d={path} fill="none" stroke="#5474c5" strokeWidth="8" strokeOpacity=".28" vectorEffect="non-scaling-stroke"/>
        <path d={path} fill="none" stroke="#a7daff" strokeWidth="2.5" strokeDasharray="5 7" vectorEffect="non-scaling-stroke"/>
      </svg>
      {points.map(([x,y],n)=>{
        const i=n+start,closed=i*5>limit(i*5)
        return <button key={i} className={'planet '+(closed?'sealed':'')} aria-pressed={spot===i}
          title={worlds[i]} aria-label={'Xem vùng '+(i+1)+' · '+worlds[i]} onClick={()=>choose(i)}
          style={{left:x+'%',top:y+'%'}}>
          <span style={scenery(i)}/><b>{closed?<LockKeyhole/>:stars[i*5+4]?<Check/>:null}{i+1}</b>
        </button>
      })}
      <img className="navigator" alt="" src={portrait} style={{left:points[spot-start][0]+'%',top:points[spot-start][1]+'%'}}/>
    </div>
    <div className="region" aria-live="polite">
      {route===0&&<button className="link" style={{float:'right',margin:0,fontSize:12}} onClick={()=>{
        choose(start ? Math.min(9,Math.floor(limit(0)/5)):Math.min(15,Math.floor(limit(50)/5)))
        toggle(!training)
      }}>{start?'Phiêu lưu':'Luyện tập'} →</button>}
      <small>{start?'LUYỆN TẬP':'PHIÊU LƯU'} · VÙNG {spot+1}</small>
      <h3>{worlds[spot]}</h3>
      <p>{topics[spot]}</p>
      <div><Star/> {progress.reduce((a,b)=>a+(b||0),0)}/15 sao · {progress.filter(Boolean).length}/5 màn</div>
      <div><Shield/> Boss · {lessons[spot*5+4][0]}</div>
      {locked?<small className="unlock"><LockKeyhole/>Vượt Boss ở {worlds[spot-1]} để mở</small>:
        <button className="gold" onClick={()=>enter(spot)}><Play fill="currentColor"/> Vào vùng</button>}
    </div>
  </div>
}

export function Burst(){
  return <div className="burst" aria-hidden="true">
    {Array.from({length:42},(_,i)=><i key={i} style={{
      '--angle':i*137+'deg','--travel':(18+i%6*6)+'vmin',
      '--delay':(i%5)*.055+'s',background:['#77fff6','#ffd64c','#ff81b8','#ab95ff','#fff'][i%5]
    } as React.CSSProperties}/>)}
  </div>
}

export function Enemy(){
  return <svg viewBox="0 0 100 90" className="enemy" aria-hidden="true">
    <path d="M23 46Q3 27 4 5L33 22H67L96 5Q97 27 77 46" fill="#ffad50" stroke="#ffdf81" strokeWidth="4"/>
    <path d="M12 37L32 16H68L88 37V62L71 80H29L12 62Z" fill="#7342ce" stroke="#dc94ff" strokeWidth="4"/>
    <path d="M19 40L29 32H71L81 40V60L66 69H34L19 60Z" fill="#250e42"/>
    <path d="M26 40L45 48L41 55H30ZM74 40L55 48L59 55H70Z" fill="#ff516e" stroke="#ffa493" strokeWidth="2"/>
    <path d="M40 65L45 61L50 65L55 61L60 65" fill="none" stroke="white" strokeWidth="3"/>
    <path d="M50 4L59 17L50 28L41 17Z" fill="#ff68ab" stroke="#ffdbeb" strokeWidth="3"/>
  </svg>
}

export function Duel({portrait}:{portrait:string}){
  return <div className="duelFX" aria-label="Robot phá lá chắn Boss">
    <img src={portrait} alt="Robot"/><i/><div><Enemy/></div><b/>
  </div>
}
