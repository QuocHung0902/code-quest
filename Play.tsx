import {useBattle,Meters,Skills,Impact} from './Battle'
import {chapters,ending,retryLine} from './story'
import {useNarration} from './Narration'
import {challenges,lines} from './dialogue'
import {cue} from './soundtrack'
import {Guardian,Counter,skills} from './Guardians'
import {Duel,Burst} from './Adventure'
import CodeKeys from './CodeKeys'
import type { ReactCodeMirrorRef } from '@uiw/react-codemirror'
import { extraCases } from './training'
import { fixtures } from './advanced'
import React, { useState, useRef, useEffect } from 'react'
import CodeMirror from '@uiw/react-codemirror'
import { python } from '@codemirror/lang-python'
import { lessons, worlds } from './lessons'
import { Bot, Lightbulb, Play, Square, RotateCcw, Trophy, ArrowLeft, Maximize2, Minimize2, Terminal } from 'lucide-react'
const labels: Record<string, string> = {
  If: 'if hoặc elif',
  Else: 'else',
  While: 'while',
  For: 'for',
  And: 'and',
  FunctionDef: 'def',
  Return: 'return',
  FloorDiv: '//',
  Break: 'break',
  Dict: 'từ điển',
  Tuple: 'tuple hoặc tách cặp',
  Subscript: 'truy cập bằng []',
  Slice: 'cắt chuỗi với dấu :',
  Assign: 'phép gán',
  Add: '+',
  Mult: '*',
  Mod: '%',
}
const extensions = [python()]
function track(s: string) {
  let x = 0,
    y = 0,
    d = 0,
    hit = false
  for (const a of s) {
    if (a === 'F') {
      x += [1, 0, -1, 0][d]
      y += [0, 1, 0, -1][d]
    } else d = (d + (a === 'R' ? 1 : 3)) % 4
    if (x < 0 || x > 4 || y < 0 || y > 3 || (x === 1 && y === 2)) {
      hit = true
      break
    }
  }
  return { x, y, d, hit }
}
function Board({ battle,region,casting,reflected, path, goal, boss, portrait }: any) {
  const r=track(path),g=track(goal)
  const place=(x:number,y:number)=>({left:(222+(x-y)*53)/5+'%',top:(104+(x+y)*28)/3.95+'%'})
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!.getContext('2d')!
    c.clearRect(0, 0, 500, 395)
    function icon(t: string, x: number, y: number, n = 38) {
      c.textAlign = 'center'
      c.font = 'bold ' + n + 'px Arial'
      c.fillStyle = 'white'
      c.fillText(t, x, y)
    }
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 5; x++) {
        const u = 222 + (x - y) * 53,
          v = 104 + (x + y) * 28
        for (let h = 16; h >= 0; h -= 4) {
          c.beginPath()
          c.moveTo(u, v - 27 + h)
          c.lineTo(u + 52, v + h)
          c.lineTo(u, v + 27 + h)
          c.lineTo(u - 52, v + h)
          c.closePath()
          c.fillStyle = h ? '#185277' : (x + y) % 2 ? '#31a996' : '#48c4a6'
          c.fill()
          c.strokeStyle = h ? '#185277' : '#8deacc'
          c.stroke()
        }
        if (x === 1 && y === 2) icon('🌲', u, v, 60)
        if (!boss && x === 4 && y === 3) icon('🏰',u,v,54)
      }
  }, [boss])
  return <div className="island">
    <canvas width="500" height="395" ref={ref}/>
    {boss&&<Impact battle={battle} x={r.x} y={r.y}/>}
    {boss&&<div className="foe"><Guardian region={region}/></div>}
    {goal&&<span className="token" style={place(g.x,g.y)}>🪙</span>}
    {(casting||reflected)&&<div key={reflected?'return':'attack'} aria-hidden="true" className={'spells pattern'+region+(reflected?' reflected':'')}>{Array.from({length:6},(_,i)=><i key={i} style={{
      color:reflected?'#73ffdb':skills[region][1],animationDelay:i*.12+'s',
      '--tx':(r.x-r.y-1)*1.18+'em','--ty':(r.x+r.y-7)*.62+'em',
      '--arc':((i%3)-1)*(2+region%4)+'em','--spin':(region%2?-1:1)*(i+1)*60+'deg'
    } as React.CSSProperties}>{reflected?'✦':skills[region][2]}</i>)}</div>}
    <div className="pilot" style={place(r.x,r.y)}>
      <div key={path} className={path.endsWith('F')?'hop':''}><img src={portrait} alt="Robot"/></div>
      <b>{['↘','↙','↖','↗'][r.d]}</b>
    </div>
  </div>
}
export default function Game({ equipment,newCore,fragments, speech, automatic, firstClear, initial, onDraft, back, id, finish, next, color, assignment, portrait, milestone }: any) {
  const tests = (id >= 50 ? extraCases[id - 50] : fixtures[id - 15]) ?? []
  const [countered,deflect]=useState(false)
  const [blocked,block]=useState(false)
  const [earned, reward]=useState(false)
  const [bonus, award] = useState(0)
  const free = id === -1,
    boss = !free && id % 5 === 4
  const [name, task, info, start, target, hint, need, goal = ''] = lessons[id] || [
    'Phòng thực hành',
    'Thử một ý tưởng bằng Python hoặc điều khiển robot trên sân.',
    'Dùng print(...) để xem kết quả trong Console.',
    'print("Code Quest")',
    '',
    'Thử dùng for i in range(3): rồi thụt vào 4 dấu cách và gọi move_forward().',
  ]
  const voice=useNarration(speech,automatic)
  const mission=free?'practice':'task'+id
  const region=Math.floor(id/5)
  const battle=useBattle(Math.max(0,region),equipment)
  const [coreWon,setCore]=useState(false)
  function restart(){
    voice.stop()
    battle.act('idle')
    walk('')
    block(false)
    deflect(false)
    show('Robot đã sẵn sàng. Mã của bạn vẫn còn.')
    cue('repair')
  }
  const intro='boss'+region
  const chapter=chapters[region]
  const [finale,complete]=useState(false)
  const firstHint=goal?'path':'check'
  const secondHint=free?'practiceHint':'hint'+id
  useEffect(()=>{
    if(boss)voice.auto(intro,'reply'+region,mission)
    else if(id===0)voice.auto('hello','lead0',mission)
    else if(!free&&id%5===0)voice.auto('lead'+region,mission)
    else voice.auto(mission)
  },[])
  const [focus, expand] = useState(false)
  const editor = useRef<ReactCodeMirrorRef>(null)
  const [code, set] = useState<string>(initial ?? start),
    [log, show] = useState('Sẵn sàng.'),
    [path, walk] = useState(''),
    [tips, tell] = useState(0),
    [busy, run] = useState(false),
    [won, win] = useState(0)
  const worker = useRef<Worker | null>(null),
    timer = useRef(0)
  function clear() {
    worker.current?.terminate()
    clearTimeout(timer.current)
  }
  useEffect(() => clear, [])
  function stop(msg = 'Đã dừng.') {
    clear()
    run(false)
    show(msg)
  }
  function strike(){
    battle.act('wound')
    block(true)
    deflect(false)
    cue('shield')
    voice.auto('blocked','retryLine')
  }
  function execute(submit: boolean) {
    if(boss&&submit&&!battle.hp)return
    clear()
    voice.stop()
    block(false)
    run(true)
    walk('')
    show('Đang tải Python… Lần đầu có thể mất 1–2 phút trên mạng chậm.')
    const w = (worker.current = new Worker('./run.js', { type: 'module' }))
    timer.current = window.setTimeout(
      () => stop('Tải Python quá lâu. Kiểm tra mạng rồi thử lại.'),
      120000,
    )
    w.onerror = () => stop('Không tải được Python. Kiểm tra máy chủ.')
    w.onmessage = ({ data }) => {
      clearTimeout(timer.current)
      if (data === 'ready') {
        show('Đang chạy…')
        w.postMessage({ code, tests })
        timer.current = window.setTimeout(
          () => stop('Quá 3 giây. Kiểm tra điều kiện dừng vòng lặp.'),
          3000,
        )
        return
      }
      w.terminate()
      const { error, output, actions, nodes } = data
      if (error) {
        if(submit&&boss)strike()
        const explanations: any = {
          SyntaxError: 'Kiểm tra ngoặc, dấu nháy và dấu hai chấm.',
          NameError: 'Kiểm tra cách viết tên và khai báo biến trước khi dùng.',
          TypeError: 'Kiểm tra kiểu dữ liệu. Số và chuỗi cần chuyển về cùng kiểu.',
          IndentationError: 'Thụt vào 4 dấu cách sau dấu hai chấm.',
          ZeroDivisionError: 'Không thể chia cho 0.',
        }
        return stop(
          (output || '') +
            '\n' +
            (explanations[Object.keys(explanations).find((k) => error.includes(k)) || ''] ||
              'Kiểm tra lại lệnh ở dòng báo lỗi.') +
            '\n' +
            error,
        )
      }
      function step(i: number) {
        const s = actions.slice(0, i).join(''),
          r = track(s),
          g = track(goal)
        if (r.hit) {
          if(submit&&boss)strike()
          else cue('hit')
          return stop('Robot gặp cây hoặc ra ngoài sân. Kiểm tra hướng đi.')
        }
        if(i)cue(s.endsWith('F')?'step':'turn')
        walk(s)
        if (i < actions.length) {
          timer.current = window.setTimeout(() => step(i + 1), 310)
          return
        }
        const available = [...nodes]
        const missing = need?.split(' ').find((key: string) => {
          const j = available.indexOf(key)
          if (j < 0) return true
          available.splice(j, 1)
          return false
        })
        const wrong = free
          ? ''
          : goal && (r.x !== g.x || r.y !== g.y)
            ? 'Robot chưa đến đồng vàng.'
            : output !== target
              ? 'So sánh từng dòng với kết quả cần in.'
              : tests.length && goal && s !== goal
                ? 'Kiểm tra thứ tự lệnh robot.'
                : missing
                  ? 'Hãy kiểm tra cách dùng ' + (labels[missing] || missing) + ' trong bài.'
                  : data.feedback
        stop(
          (output || '(Không có nội dung in)') +
            (free
              ? ''
              : '\n' + (wrong || 'Chính xác! ' + info + (submit ? '' : ' Nhấn Nộp bài để nhận sao.'))),
        )
        if (submit && boss && wrong) strike()
        if (submit && !wrong && !free) {
          if(boss)battle.act('finish')
          setCore(newCore)
          cue(boss?'boss':'clear')
          const lastPiece=boss&&firstClear&&fragments===15
          complete(lastPiece)
          if(boss)voice.auto('bossFarewell'+region,'home'+region,...(lastPiece?['ending']:[]))
          else voice.auto('win')
          reward(firstClear)
          award(milestone)
          win(3 - tips)
          finish(id, 3 - tips, code)
        }
      }
      step(0)
    }
  }
  useEffect(()=>{
    function keys(e:KeyboardEvent){
      if(e.key==='Escape')expand(false)
      if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!busy&&!won&&!document.querySelector('.veil')){
        e.preventDefault()
        execute(false)
      }
    }
    window.addEventListener('keydown',keys,true)
    return ()=>window.removeEventListener('keydown',keys,true)
  })
  return (
    <div className={focus?'workspace focused':'workspace'}>
      <div className="lessonTitle">
      <button aria-label={assignment?'Về lớp học':'Về danh sách màn'} onClick={back}><ArrowLeft/></button>
      <h2>
        {free
          ? 'Python'
          : worlds[Math.floor(id / 5)] + '  /  ' + (boss ? 'BOSS' : 'Màn ' + ((id % 5) + 1))}{' '}
        · {name}
      </h2>
      </div>
      <div className="jump">
        {['Đề bài','Sân robot','Viết mã'].map((label,i)=><button key={label} onClick={()=>document.querySelectorAll('.game article')[i]?.scrollIntoView({block:'start'})}>{label}</button>)}
      </div>
      <div className="game">
        <article>
          {!free&&id%5!==0&&<details className="chapterNote"><summary>Chương {region+1} · Trái Tim Sao</summary><p>{chapter[0]}</p>{voice.button('lead'+region,'Nghe lời dẫn')}</details>}
          {!free&&id%5===0&&<div className="talk"><b>Chương {region+1} · {worlds[region]}</b><br/>{chapter[0]} {voice.button('lead'+region,'Nghe lời dẫn')}</div>}
          <h3>🎯 Nhiệm vụ</h3>
          <p>{task}</p>
          {voice.button(mission,'Nghe nhiệm vụ')}
          {voice.playing&&voice.playing!==mission&&<button className="listen" onClick={voice.stop}>Dừng lời thoại</button>}
          {!speech&&<small>Bật giọng nói trong mục Âm thanh để nghe hướng dẫn.</small>}
          {voice.failed&&<small role="status">Chưa phát được giọng nói. Nhấn nút nghe để thử lại.</small>}
          {tests.length > 0 && (
            <>
              Dữ liệu có sẵn<pre>{tests[0][0]}</pre>
              <small>
                Dùng biến đã cho thay vì nhập lại giá trị mẫu. Bài được chạy với nhiều bộ dữ liệu.
              </small>
            </>
          )}
          {target && (
            <>
              Kết quả cần in<pre>{target}</pre>
            </>
          )}
          <h3>
            <Bot /> CODE BOT
          </h3>
          {id===0&&<p className="talk">{lines.hello} {voice.button('hello','Nghe chào hỏi')}</p>}
          <p>{info}</p>
          <button onClick={() => {
            voice.auto(tips===0?firstHint:secondHint)
            tell(tips + 1)
          }} disabled={tips === 2}>
            <Lightbulb /> Gợi ý {tips}/2
          </button>
          {tips>0&&<div className="talk">{lines[firstHint]} {voice.button(firstHint,'Nghe gợi ý 1')}</div>}
          {tips>1&&<div className="talk">{free?lines.practiceHint:hint} {voice.button(secondHint,'Nghe gợi ý 2')}</div>}
          {!free && <small>Mỗi gợi ý giảm một sao. Có thể chơi lại.</small>}
        </article>
        <article className={boss?'arena bossArena'+(blocked&&!countered?' guarded':''):'arena'}>
          <h3>{boss ? '👾 Boss · ' + name : 'Sân robot'}</h3>
          {boss&&<div className="talk villain"><b>{name} · </b>{blocked?lines.blocked:challenges[Math.floor(id/5)]} {voice.button(blocked?'blocked':intro,'Nghe Boss')}</div>}
          {boss&&<div className="talk"><b>CODE BOT · </b>{blocked?retryLine:chapter[1]} {voice.button(blocked?'retryLine':'reply'+region,'Nghe robot')}</div>}
          {boss&&<Meters battle={battle} name={name}/>}
          <Board battle={battle} region={region} casting={blocked&&!countered} reflected={blocked&&countered} {...{ path, goal, boss, color, portrait }} />
          {boss&&<Skills battle={battle} busy={busy} restart={restart}/>}
          {boss&&battle.hp>0&&<div className="shieldNote" role="status">
            <b style={{color:skills[region][1]}}>{skills[region][2]} {skills[region][0]}</b> · {blocked?(countered?'Đã hóa giải! '+skills[region][6]:'Đòn phản công! Thử câu hỏi bên dưới hoặc sửa mã rồi nộp lại.'):'Nộp lời giải đúng để phá lá chắn Boss.'}
          </div>}
          {blocked&&!countered&&battle.hp>0&&<Counter region={region} onGuard={()=>{voice.stop();battle.act('counter');deflect(true)}}/>}
          <p>
            move_forward() · tiến một ô<br />
            turn_right() · rẽ phải 90°
            <br />
            turn_left() · rẽ trái 90°
          </p>
        </article>
        <article className="editorPanel">
          <h3>
            <Terminal/> main.py
            <button className="ml-auto" title={focus?'Thu nhỏ':'Mở rộng trình soạn thảo'} onClick={()=>expand(!focus)}>{focus?<Minimize2/>:<Maximize2/>}</button>
            <button
              title="Đặt lại"
              onClick={() => {
                if(code!==start&&!confirm('Đưa mã về mẫu ban đầu?'))return
                block(false)
                onDraft(start)
                stop('Đã đặt lại.')
                set(start)
                walk('')
              }}
            >
              <RotateCcw />
            </button>
          </h3>
          <CodeKeys editor={editor} disabled={busy}/>
          <CodeMirror
            ref={editor}
            value={code}
            extensions={extensions}
            theme="dark"
            height={focus?'48dvh':tests.length ? '315px' : '245px'}
            editable={!busy}
            onChange={v=>{set(v);onDraft(v)}}
          />
          <div className="flex flex-wrap gap-2 my-4">
            <button className="runCode" title="Chạy (Ctrl + Enter)" disabled={busy} onClick={() => execute(false)}>
              <Play />
              Chạy
            </button>
            <button disabled={!busy} onClick={() => stop()}>
              <Square />
              Dừng
            </button>
            {!free && (
              <button className="gold" disabled={busy} onClick={() => boss&&!battle.hp?restart():execute(true)}>
                {boss&&!battle.hp?'Hồi sinh robot':'Nộp bài'}
              </button>
            )}
          </div>
          <div className="consoleLabel">Kết quả <small>{busy?'Đang xử lý…':'Ctrl + Enter để chạy'}</small></div>
          <pre role="status" className={log.includes('Chính xác!')?'correct':''}>{log}</pre>
          <small>Mã nháp được giữ khi chuyển màn cho đến khi tải lại trang.</small>
        </article>
      </div>
      {won > 0 && (
        <div className="veil victory">
          <Burst/>
          <article className="text-center" role="dialog" aria-label="Kết quả màn chơi">
            {boss&&<Meters battle={battle} name={name}/>}
            {boss&&<Duel region={region} portrait={portrait}/>}
            <Trophy className="mx-auto text-yellow-300" />
            {!assignment && id === lessons.length - 1 && <div className="scene trophy" />}
            <h2>
              {id === lessons.length - 1
                ? 'Đã chinh phục Ngân Hà!'
                : boss
                  ? 'Đã vượt qua Boss!'
                  : 'Hoàn thành!'}
            </h2>
            <h2 className="text-yellow-300 starWin">{Array.from({length:won},(_,i)=><span key={i} style={{animationDelay:((boss ? .85 : 0)+i*.14)+'s'}}>★</span>)}</h2>
            {boss?<div className="exchange">
              <div className="talk villain"><b>{name} · </b>{chapter[2]} {voice.button('bossFarewell'+region,'Nghe Boss')}</div>
              <div className="talk"><b>CODE BOT · </b>{chapter[3]} {voice.button('home'+region,'Nghe robot')}</div>
              <strong>✦ Trái Tim Sao · {fragments}/16 mảnh</strong>
              {finale&&<p>{ending} {voice.button('ending','Nghe đoạn kết')}</p>}
            </div>:<div className="talk">{lines.win} {voice.button('win','Nghe lại')}</div>}
            {!boss&&<p>{info}</p>}
            {bonus > 0 && <h3 className="justify-center text-cyan-300">Mốc {bonus} màn · +3 💎</h3>}
            {coreWon&&<strong className="coreWon">⬡ +1 lõi · Nâng cấp tại Cửa hàng</strong>}
            {earned?<div className="loot"><b>⚡ +50 XP</b><b>🪙 +10 vàng</b></div>:<p>Đã lưu kết quả chơi lại</p>}
            <button
              onClick={() => {
                voice.stop()
                block(false)
                battle.act('idle')
                deflect(false)
                walk('')
                if(boss)voice.auto(intro,'reply'+region,mission)
                win(0)
                tell(0)
              }}
            >
              Chơi lại
            </button>{' '}
            <button className="gold" onClick={()=>{voice.stop();next(finale)}}>
              {assignment ? 'Về lớp học' : finale?'Xem phim kết thúc': id === lessons.length - 1 ? 'Bản đồ' : 'Màn tiếp theo'}
            </button>
          </article>
        </div>
      )}
    </div>
  )
}
