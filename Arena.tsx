import Review from './Review'
import React, { useEffect, useState, useRef } from 'react'
import { Timer, Radio, Trophy, ChevronRight, Users, RefreshCw } from 'lucide-react'
import { db, type Task, date } from './School'
import Homework, {judge} from './Homework'
import { bank } from './contest-bank'
import type { Evaluation } from './TestCases'

type Match = {
  id: string
  title: string
  minutes: number
  size: number
  state: 'waiting' | 'live' | 'done'
}
type Row = {
  name: string
  me: boolean
  total: number
  signals?: {away:number;paste:number;last:string|null}
  rank: number
  seconds: number | null
  scores: Record<number, number>
}
type State = Match & {
  now: string
  started: string | null
  ends: string | null
  joined: boolean
  board: Row[]
  problems?: Task[]
}
const labels = { waiting: 'Chờ bắt đầu', live: 'Đang thi', done: 'Đã kết thúc' }
const fmt = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0')
const errors: Record<string, string> = {
  closed: 'Phòng chưa bắt đầu hoặc đã đóng. Máy chủ không nhận bài ngoài giờ.',
  denied: 'Không có quyền vào phòng này.',
  invalid: 'Kiểm tra tên, thời lượng và danh sách bài.',
  bad_tests: 'Kết quả kiểm thử chưa đầy đủ.',
}

export default function Arena({
  room,
  teacher,
  back,
}: {
  room: { id: string; title: string; tasks: Task[] }
  teacher: boolean
  back: () => void
}) {
  const [list, setList] = useState<Match[]>([]),
    [game, select] = useState(''),
    [view, setView] = useState<State | null>(null)
  const [error, warn] = useState(''),
    [busy, wait] = useState(false),
    [live, signal] = useState(false),
    [tick, clock] = useState(0)
  const [author, create] = useState(false),
    [choices, pick] = useState<string[]>([]),
    [index, solve] = useState(-1),
    [sending, send] = useState(false)
  const [refresh, bump] = useState(0)
  const deadline = useRef(0),
    drafts = useRef<Record<number, string>>({})
  const channel = useRef<ReturnType<typeof db.channel> | null>(null)
  const available = [...bank, ...room.tasks.filter((t) => t.level === null && t.tests?.length)]
  const update = () => bump((i) => i + 1)
  async function api(op: string, args: object = {}) {
    const { data, error } = await db.rpc('contest', {
      op,
      args: { room: room.id, game: game || null, ...args },
    })
    if (error) throw Error(errors[error.message] || 'Không thể kết nối phòng thi. Vui lòng thử lại.')
    return data
  }
  function broadcast() {
    update()
    if (channel.current?.state === 'joined')
      void channel.current.send({ type: 'broadcast', event: 'changed', payload: {} })
  }
  useEffect(() => {
    let trigger = 0,
      active = true
    const c = db.channel('cq-arena-' + room.id)
    channel.current = c
    c.on('broadcast', { event: 'changed' }, () => {
      if (!active || trigger) return
      trigger = window.setTimeout(() => {
        trigger = 0
        update()
      }, 250)
    }).subscribe((status) => {
      if (active) signal(status === 'SUBSCRIBED')
    })
    return () => {
      active = false
      clearTimeout(trigger)
      channel.current = null
      void db.removeChannel(c)
    }
  }, [room.id])
  const [offline, network] = useState(false)
  const have = !!view?.problems
  useEffect(() => {
    let active = true,
      timeout = 0
    async function fetchBoard() {
      const before = performance.now()
      try {
        const data = await api(game ? 'state' : 'list', { brief: have })
        if (!active) return
        network(false)
        if (game) {
          const delta = data.ends ? Date.parse(data.ends) - Date.parse(data.now) : 0
          deadline.current = before + delta
          clock(performance.now())
          setView((prev) => ({ ...data, problems: data.problems ?? prev?.problems }))
        } else setList(data)
      } catch {
        if (active) network(true)
      }
      if (active) timeout = window.setTimeout(fetchBoard, live ? 8000 : 3000)
    }
    void fetchBoard()
    return () => {
      active = false
      clearTimeout(timeout)
    }
  }, [game, refresh, have, live])
  useEffect(() => {
    if (!view?.ends) return
    const timer = window.setInterval(() => {
      clock(performance.now())
      if (performance.now() >= deadline.current) {
        clearInterval(timer)
        update()
      }
    }, 250)
    return () => clearInterval(timer)
  }, [view?.ends])
  function open(id: string) {
    select(id)
    setView(null)
    warn('')
    solve(-1)
    create(false)
    drafts.current = {}
    pick([])
  }
  async function act(op: string, args: object = {}) {
    wait(true)
    warn('')
    try {
      const data = await api(op, args)
      if (op === 'create') open(data)
      broadcast()
    } catch (e: any) {
      warn(e.message)
    } finally {
      wait(false)
    }
  }
  function make(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fields = new FormData(e.currentTarget)
    const problems = choices.map((id) => {
      const { caption, instructions, starter, tests } = available.find((t) => t.id === id)!
      const extra = fields.getAll('in-'+id).map((input,i)=>({input,expected:fields.getAll('out-'+id)[i],hidden:true}))
      return { caption, instructions, starter, tests:[...tests,...extra] }
    })
    void act('create', { title: fields.get('title'), minutes: Number(fields.get('minutes')), problems })
  }
  async function submit(source: string): Promise<Evaluation> {
    const report = await judge({room:room.id,game,index,source})
    broadcast()
    return report
  }
  const left = Math.max(0, Math.ceil((deadline.current - tick) / 1000))
  const state = view?.ends ? (left === 0 ? 'done' : 'live') : 'waiting'
  const monitor = !teacher && view?.joined && state==='live'
  useEffect(()=>{
    if(!monitor)return
    function record(kind:string){
      void api('signal',{kind}).then(broadcast).catch(()=>network(true))
    }
    function visibility(){if(document.hidden) record('away')}
    function paste(event:ClipboardEvent){
      if(event.target instanceof Element && event.target.closest('.cm-content'))record('paste')
    }
    document.addEventListener('visibilitychange',visibility)
    document.addEventListener('paste',paste,true)
    return ()=>{
      document.removeEventListener('visibilitychange',visibility)
      document.removeEventListener('paste',paste,true)
    }
  },[monitor,game])
  const me = view?.board.find((r) => r.me)
  const playing = view?.problems?.[index]
  return (
    <div className="school arenaPage">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <button disabled={sending} onClick={() => (game || author ? open('') : back())}>
          {game || author ? '← Các phòng thi' : '← Về lớp học'}
        </button>
        <button className="link" onClick={update}>
          <RefreshCw />
          {offline ? 'Kết nối lại' : live ? 'Trực tiếp' : 'Tự cập nhật'}
        </button>
      </div>
      {offline && (
        <p role="alert">Chưa kết nối được máy chủ. Đang thử lại, dữ liệu có thể chưa cập nhật.</p>
      )}
      {error && <p role="alert">{error}</p>}
      {!game ? (
        <>
          <div className="row">
            <h2>
              <Trophy />
              Phòng thi · {room.title}
            </h2>
            {teacher && !author && (
              <button className="gold" onClick={() => create(true)}>
                Tạo phòng thi
              </button>
            )}
          </div>
          {author ? (
            <article>
              <form onSubmit={make}>
                <h3>Thiết lập cuộc thi</h3>
                <div className="testgrid">
                  <label>
                    Tên phòng
                    <input name="title" required maxLength={70} placeholder="Ví dụ: Thử thách tuần 3" />
                  </label>
                  <label>
                    Thời lượng (phút)
                    <input name="minutes" type="number" defaultValue="30" min="1" max="180" required />
                  </label>
                </div>
                <p>Chọn từ 1 đến 5 bài. Mỗi bài tối đa 10 điểm. Đề được sao chép khi tạo phòng.</p>
                <h3>Ngân hàng đề · {choices.length}/5</h3>
                <div className="problemGrid">
                  {available.map((t, i) => (
                    <button
                      type="button"
                      key={t.id}
                      aria-pressed={choices.includes(t.id)}
                      disabled={choices.length >= 5 && !choices.includes(t.id)}
                      onClick={() =>
                        pick(
                          choices.includes(t.id)
                            ? choices.filter((x) => x !== t.id)
                            : [...choices, t.id],
                        )
                      }
                    >
                      <small>
                        {choices.includes(t.id)
                          ? '✓ Bài ' + (choices.indexOf(t.id) + 1)
                          : i >= bank.length
                            ? 'Bài của lớp'
                            : ['Dễ', 'Vừa', 'Khó'][Math.floor(i / 4)]}{' '}
                        · {t.tests.length} test
                      </small>
                      {t.caption}
                    </button>
                  ))}
                </div>
                <small>Mở từng đề đã chọn để thêm test ẩn riêng cho phòng thi. Test mẫu trong ngân hàng vẫn công khai.</small>
                {choices.map((id) => {
                  const t = available.find((p) => p.id === id)!
                  return (
                    <details key={id}>
                      <summary>{t.caption}</summary>
                      <p>{t.instructions}</p>
                      <PrivateTests id={id} limit={10-t.tests.length}/>
                    </details>
                  )
                })}
                <button className="gold mt-4" disabled={busy || !choices.length}>
                  Mở phòng chờ
                </button>
              </form>
            </article>
          ) : (
            <>
              <p>
                Vào phòng để thi cùng lớp. Sau khi tham gia, biệt danh và điểm thi của bạn sẽ hiện trên
                bảng xếp hạng phòng.
              </p>
              {!list.length && <article>Chưa có phòng thi. Danh sách sẽ tự cập nhật.</article>}
              {list.map((m) => (
                <button className="mission" key={m.id} onClick={() => open(m.id)}>
                  <span>
                    {m.title}
                    <small>
                      {m.size} bài · {m.minutes} phút
                    </small>
                  </span>
                  <span className="ml-auto text-cyan-300">{labels[m.state]}</span>
                  <ChevronRight />
                </button>
              ))}
            </>
          )}
        </>
      ) : !view ? (
        <p>Đang mở phòng…</p>
      ) : (
        <>
          <article className="matchHeader">
            <div>
              <small>
                {room.title} · {labels[state]}
              </small>
              <h2>{view.title}</h2>
              {view.size} bài · {view.minutes} phút {view.ends && ' · Đóng lúc ' + date(view.ends)}
            </div>
            <strong className={state === 'live' && left <= 60 ? 'urgent' : ''}>
              <Timer />
              {state === 'waiting' ? fmt(view.minutes * 60) : fmt(left)}
            </strong>
            {teacher && state === 'waiting' && (
              <button className="gold" disabled={busy} onClick={() => act('start')}>
                Bắt đầu thi
              </button>
            )}
            {teacher && state !== 'done' && (
              <button
                disabled={busy}
                onClick={() => confirm('Đóng phòng ngay và giữ kết quả hiện tại?') && act('end')}
              >
                {state === 'live' ? 'Kết thúc sớm' : 'Hủy phòng'}
              </button>
            )}
            {!teacher && !view.joined && state !== 'done' && (
              <button className="gold" disabled={busy} onClick={() => act('join')}>
                Tham gia thi
              </button>
            )}
          </article>
          <small>{teacher?'Các tín hiệu chỉ để đối chiếu, không tự động trừ điểm.':'Khi thi, giáo viên thấy số lần bạn ẩn trang thi và dán vào ô mã. Hệ thống không lưu nội dung clipboard riêng hay tự trừ điểm.'}</small>
          {state === 'waiting' && (
            <p>
              {teacher
                ? 'Bấm bắt đầu khi các học sinh đã sẵn sàng.'
                : view.joined
                  ? 'Đã vào phòng. Đề sẽ tự mở khi giáo viên bắt đầu.'
                  : 'Tham gia để có tên trên bảng xếp hạng.'}
            </p>
          )}
          {state === 'done' && <p>Phòng đã đóng. Kết quả đã chốt.</p>}
          {state === 'live' && view.joined && index < 0 && (
            <>
              <h3>Chọn bài thi</h3>
              {view.problems?.map((p, i) => (
                <button key={i} className="mission" onClick={() => solve(i)}>
                  {i + 1}. {p.caption}
                  <span className="ml-auto">{me?.scores[i] ?? '–'}/10</span>
                  <ChevronRight />
                </button>
              ))}
            </>
          )}
          {teacher && view.problems && <p>Đề thi · {view.problems.map((p) => p.caption).join(' • ')}</p>}
          {playing && view.joined && (
            <Homework
              key={index}
              task={{ ...playing, due: view.ends }}
              initial={drafts.current[index] ?? playing.starter}
              back={() => solve(-1)}
              match={{
                closed: state !== 'live',
                submit,
                draft: (code) => (drafts.current[index] = code),
                busy: send,
              }}
            />
          )}
          {(teacher || view.joined) && (
            <article className="scoreboard">
              <h3>
                <Users />
                Bảng xếp hạng · {view.board.length} thí sinh
              </h3>
              <small>
                Giữ điểm cao nhất mỗi bài. Nếu bằng điểm, ai đạt tổng đó sớm hơn xếp trước. Thời gian
                tính từ lúc bắt đầu.
              </small>
              {teacher&&view.problems&&<Review key={game} room={room.id} game={game} title={view.title} problems={view.problems}/>}
              <div className="overflow-x-auto">
                <table>
                  <thead>
                    <tr>
                      <th>Hạng</th>
                      <th>Thí sinh</th>
                      {Array.from({ length: view.size }, (_, i) => (
                        <th key={i}>Bài {i + 1}</th>
                      ))}
                      <th>Tổng</th>
                      <th>Thời gian</th>{teacher&&<th>Ẩn trang · Dán mã</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {view.board.map((r, i) => (
                      <tr key={i} className={r.me ? 'mine' : ''}>
                        <td>#{r.rank}</td>
                        <td>
                          {r.name}
                          {r.me ? ' (Bạn)' : ''}
                        </td>
                        {Array.from({ length: view.size }, (_, j) => (
                          <td key={j}>{r.scores[j] ?? '–'}</td>
                        ))}
                        <td>
                          <b>{r.total}</b>
                        </td>
                        <td>{r.seconds === null ? '–' : fmt(r.seconds)}</td>
                        {teacher && <td className={r.signals?.last?'text-orange-300':''}>{r.signals?.away??0} · {r.signals?.paste??0}{r.signals?.last && <small>Gần nhất {date(r.signals.last)}</small>}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!view.board.length && <p>Đang chờ thí sinh vào phòng…</p>}
            </article>
          )}
        </>
      )}
    </div>
  )
}

function PrivateTests({id,limit}:{id:string;limit:number}){
  const [rows,setRows]=useState<number[]>([])
  return <div className="tests">
    {rows.map((k,i)=><div className="testbox" key={k}>
      <div className="testgrid">
        <label>Đầu vào ẩn {i+1}<textarea name={'in-'+id} maxLength={4000} rows={2}/></label>
        <label>Đầu ra mong đợi<textarea name={'out-'+id} maxLength={5000} rows={2}/></label>
      </div>
      <button type="button" onClick={()=>setRows(rows.filter(x=>x!==k))}>Xóa test ẩn</button>
    </div>)}
    {rows.length<limit ? <button type="button" onClick={()=>setRows([...rows,Math.max(0,...rows)+1])}>Thêm test ẩn · {rows.length}/{limit}</button>:<small>Đã đủ 10 test.</small>}
  </div>
}
