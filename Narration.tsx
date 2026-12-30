import React,{useEffect,useRef,useState} from 'react'
import { Volume2, Square } from 'lucide-react'
import { narrationVolume } from './soundtrack'

export function useNarration(volume:number,automatic:boolean){
  const player=useRef<HTMLAudioElement|null>(null)
  const [playing,mark]=useState('')
  const [failed,fail]=useState(false)
  const level=useRef(volume)
  level.current=volume
  function stop(){
    const previous=player.current
    player.current=null
    if(previous){
      previous.onended=previous.onerror=null
      previous.pause()
      previous.removeAttribute('src')
      previous.load()
      narrationVolume(false)
    }
    mark('')
  }
  function say(key:string,...queue:string[]){
    stop()
    if(!level.current||document.hidden)return
    fail(false)
    const clip=new Audio('./voice/'+key+'.mp3')
    player.current=clip
    clip.playbackRate=.92
    clip.volume=level.current/100
    mark(key)
    const error=()=>{
      if(player.current!==clip)return
      stop()
      fail(true)
    }
    clip.onerror=error
    clip.onplaying=()=>{if(player.current===clip)narrationVolume(true)}
    clip.onended=()=>{
      if(player.current!==clip)return
      stop()
      if(queue.length)say(queue[0],...queue.slice(1))
    }
    clip.play().catch(error)
  }
  useEffect(()=>{
    if(!volume)stop()
    else if(player.current)player.current.volume=volume/100
  },[volume])
  useEffect(()=>{
    if(!automatic)stop()
  },[automatic])
  useEffect(()=>{
    const hide=()=>{if(document.hidden)stop()}
    document.addEventListener('visibilitychange',hide)
    return ()=>{document.removeEventListener('visibilitychange',hide);stop()}
  },[])
  function button(key:string,label:string){
    const active=playing===key
    return <button className="listen" type="button" disabled={!volume} aria-pressed={active}
      title={volume?label:'Bật giọng nói trong mục Âm thanh'}
      onClick={()=>active?stop():say(key)}>
      {active?<Square/>:<Volume2/>}{active?'Dừng đọc':label}
    </button>
  }
  return {playing,stop,button,failed,auto:(key:string,...queue:string[])=>{
    if(automatic)say(key,...queue)
  }}
}
