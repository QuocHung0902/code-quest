import React from 'react'
import {Guardian,skills} from './Guardians'
import {scenery} from './Adventure'
import './cinema.css'

function Stars(){
 return <div className="starlight">{Array.from({length:72},(_,i)=><i key={i} style={{left:i*71%99+'%',top:i*39%93+'%',animationDelay:-.1*i+'s'}}/>)}</div>
}
export function Voyage({region,portrait}:{region:number;portrait:string}){
 return <div className="movieSky flight" aria-hidden="true" style={{'--tint':skills[region][1]} as React.CSSProperties}>
   <Stars/>
   <div className="depart" style={scenery(Math.max(0,region-1))}/>
   <div className="arrive" style={scenery(region)}/>
   <svg viewBox="0 0 800 360">
    <path d="M80 259 Q280 2 665 178" fill="none" stroke="var(--tint)" strokeDasharray="8 10" strokeWidth="4"/>
   </svg>
   <div className="flightBot"><img src={portrait} alt=""/></div>
   <div className="waiting"><Guardian region={region}/></div>
 </div>
}

export function Finale({scene,portrait}:{scene:number;portrait:string}){
 return <div className={'movieSky credits reel'+scene} aria-hidden="true">
   <Stars/>
   {scene<3&&Array.from({length:16},(_,i)=>{
     const t=i*Math.PI/8
     return <div key={i} className="returning" style={{'--x':Math.cos(t)*37+'cqw','--y':Math.sin(t)*17+'cqw','--tint':skills[i][1],'--i':i} as React.CSSProperties}>
       {scene===0?<Guardian region={i}/>:<span>✦</span>}
     </div>
   })}
   {scene>=3&&<div className="villages">{Array.from({length:16},(_,i)=><div key={i} style={{...scenery(i),animationDelay:i*.07+'s'}}/>)}</div>}
   {(scene===1||scene===2)&&<div className="coreStar">★</div>}
   {scene!==2&&<img className="friend" src={portrait} alt=""/>}
   {scene===4&&<strong>CODE <em>QUEST</em></strong>}
 </div>
}
