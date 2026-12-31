// Each score uses scale steps. A dot sustains the space between attacks.
const major=[0,2,4,5,7,9,11], minor=[0,2,3,5,7,8,10], dorian=[0,2,3,5,7,9,10]
const lydian=[0,2,4,6,7,9,11], desert=[0,1,4,5,7,8,10]
type Score=[title:string,root:number,bpm:number,scale:number[],chords:string,melody:string,voice:number,groove:number]
const scores:Score[]=[
 ['Nắng trên mái nhà',60,94,major,'05234031','2.4..51.3..2.0..',0,0],
 ['Qua tán lá',62,82,dorian,'03642053','4..2.01...5.32..',1,1],
 ['Những bậc mây',57,102,lydian,'01340521','0.34.6..52..1.4.',2,2],
 ['Đèn phố lên',59,108,dorian,'05263046','0..42.6..54.20.1',3,3],
 ['Tiếng vọng pha lê',57,76,minor,'06530264','7...4..1..2.0...',1,2],
 ['Sóng đan chữ',60,96,major,'03140534','4.2..35.1..4..2.',0,1],
 ['Cờ bay trên tháp',58,88,major,'04253104','0..24..7.6.4.3..',2,0],
 ['Bánh răng tí hon',60,112,minor,'03560324','2.0.42.1..36.4.0',3,3],
 ['Lối rẽ bí mật',61,92,dorian,'02630465','1..3.64..2.0..5.',1,2],
 ['Cổng lửa',55,116,minor,'05060314','0.0.32..6.4.21..',3,0],
 ['Cánh quạt đón gió',62,98,major,'03412530','5.42..0.1..3.2..',0,2],
 ['Thủy triều xanh',58,78,lydian,'02140513','2...5.73...4.1..',1,1],
 ['Đom đóm đêm',60,86,dorian,'06235043','6..42..3.10...4.',2,1],
 ['Gió trên cồn cát',57,104,desert,'01035610','0.12..4.5.41..2.',0,3],
 ['Quỹ đạo xa',59,72,lydian,'04132501','3...6..4..1..5..',1,0],
 ['Chuyến tàu sao',60,110,major,'05312034','0.25..7.4.6..21.',2,3],
]
export const titles=scores.map(s=>s[0])
type Cue='blast'|'repair'|'barrier'|'tap'|'step'|'turn'|'hit'|'shield'|'boss'|'clear'|'reward'
let compressor:DynamicsCompressorNode
let ctx:AudioContext, music:GainNode, effects:GainNode, track:GainNode|undefined
let index=-1, combat=false, enabled=false, bg=0, fx=0, timer=0, next=0, tick=0
function level(node:GainNode,value:number){
  node.gain.setTargetAtTime(value,ctx.currentTime,.025)
}
function voice(bus:GainNode,t:number,hz:number,len:number,amp:number,wave:OscillatorType='sine',end=hz,attack=.008){
  const osc=ctx.createOscillator(),gain=ctx.createGain()
  osc.type=wave
  osc.frequency.setValueAtTime(hz,t)
  if(end!==hz)osc.frequency.exponentialRampToValueAtTime(end,t+len)
  gain.gain.setValueAtTime(0,t)
  gain.gain.linearRampToValueAtTime(amp,t+attack)
  gain.gain.exponentialRampToValueAtTime(.0001,t+len)
  osc.connect(gain).connect(bus)
  osc.start(t)
  osc.stop(t+len+.01)
}
function barStep(n:number,t:number,bus:GainNode){
  const [,root,bpm,scale,chords,melody,voiceId,groove]=scores[index]
  const beat=60/(bpm+(combat?14:0)),bar=Math.floor(n/8)%16,k=n%8
  const chord=Number(chords[bar%8])
  const hz=(d:number)=>440*2**((root+scale[(d+70)%7]+12*Math.floor(d/7)-69)/12)
  if(k===0){
    for(const d of [0,2,4])voice(bus,t+d*.018,hz(chord+d-7),beat*5,.083,'sine',hz(chord+d-7),.15)
  }
  if(k===0||k===(groove===1?5:4))
    voice(bus,t,hz(chord-14+(k&&bar%2?4:0)),beat*1.85,.19,'triangle')
  if(k%4===0 || (combat&&k===6))voice(bus,t,138,.16,combat?.26:.12,'sine',46)
  if(('00100010 01001001 00010010 01100101'.split(' ')[groove])[k]==='1'||(combat&&k%2===1))
    voice(bus,t,combat?930:1760,.046,.032,'triangle',550)
  const letter=melody[(n+(bar>=8?4:0))%16]
  if(letter!=='.'&&!(bar%8===7&&k>3)){
    const d=Number(letter)+chord+(bar%4===2?2:0)
    const f=hz(d>10?d-7:d)
    voice(bus,t,f,beat*[1.2,2.5,1.65,.85][voiceId],.17,voiceId%2?'sine':'triangle',f,voiceId===1?.065:.009)
    voice(bus,t,f*[2,3.01,2.003,1.5][voiceId],beat*.56,.044)
    voice(bus,t+beat*.75,f,beat,.035)
  }
  return beat/2
}
function schedule(){
  if(!track)return
  if(next<ctx.currentTime)next=ctx.currentTime+.02
  while(next<ctx.currentTime+.16)next+=barStep(tick++,next,track)
}
function refresh(reset=false){
  if(!ctx)return
  if((!enabled||!fx)&&effects.gain.value>0){
    effects.disconnect()
    effects=ctx.createGain()
    effects.gain.value=0
    effects.connect(compressor)
  }
  level(music,enabled?bg*(speaking ? .16 : .64):0)
  level(effects,enabled?fx*.8:0)
  const play=enabled&&bg>0&&index>=0&&!document.hidden
  if(track&&(reset||!play)){
    clearInterval(timer)
    const previous=track
    level(previous,0)
    setTimeout(()=>previous.disconnect(),240)
    track=undefined
  }
  if(play&&!track){
    track=ctx.createGain()
    track.connect(music)
    tick=0
    next=ctx.currentTime+.025
    schedule()
    timer=window.setInterval(schedule,70)
  }
}
export function mix(zone:number,boss:boolean,on:boolean,musicVolume:number,effectVolume:number){
  const change=index!==zone||combat!==boss
  index=zone
  combat=boss
  enabled=on
  bg=musicVolume/100
  fx=effectVolume/100
  refresh(change)
}
export function unlock(){
  if(!enabled)return
  try{
    if(!ctx){
      ctx=new AudioContext()
      compressor=ctx.createDynamicsCompressor()
      compressor.connect(ctx.destination)
      music=ctx.createGain()
      effects=ctx.createGain()
      music.gain.value=effects.gain.value=0
      music.connect(compressor)
      effects.connect(compressor)
      document.addEventListener('visibilitychange',()=>{
        refresh()
        if(document.hidden)void ctx.suspend().catch(()=>{})
        else if(enabled)void ctx.resume().catch(()=>{})
      })
      refresh()
    }
    if(ctx.state!=='running')void ctx.resume().catch(()=>{})
  }catch{/* Audio may be unavailable in an embedded browser. */}
}
export function cue(kind:Cue){
  if(!ctx||!enabled||!fx||document.hidden)return
  const now=ctx.currentTime
  const play=(offset:number,hz:number,duration:number,amp:number,end=hz,wave:OscillatorType='sine')=>
    voice(effects,now+offset,hz,duration,amp,wave,end)
  if(kind==='blast')return play(0,1250,.31,.24,94,'triangle')
  if(kind==='barrier')return play(0,240,.36,.19,870)
  if(kind==='repair')return play(0,420,.45,.17,1200,'triangle')
  if(kind==='tap')return play(0,510,.075,.09,680)
  if(kind==='step'){
    play(0,330,.09,.18,610,'triangle')
    return play(.075,150,.1,.22,62)
  }
  if(kind==='turn')return play(0,720,.15,.14,305,'triangle')
  if(kind==='hit'||kind==='shield'){
    play(0,240,.23,.25,52,'triangle')
    if(kind==='shield')play(.06,1320,.5,.19,490)
    return
  }
  const delay=kind==='boss'?1:0
  if(kind==='boss'){
    play(.3,320,.23,.21,1320,'triangle')
    play(.48,1700,.26,.18,160)
    play(.65,180,.55,.45,38,'triangle')
  }
  const tones=kind==='reward'?[880,1318.51,1760]:[523.25,659.25,783.99,1046.5]
  tones.forEach((f,i)=>{
    play(delay+i*.115,f,.48,.205)
    play(delay+i*.115,f*2,.19,.055)
  })
  if(kind==='boss')play(1.36,392,.85,.2,392,'triangle')
}

let speaking=false
export function narrationVolume(active:boolean){
  speaking=active
  if(ctx)level(music,enabled?bg*(active ? .16 : .64):0)
}
