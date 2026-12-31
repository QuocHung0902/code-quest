import AuditPanel from './Review'
import { Editor, Examples, Report, type Example, type Evaluation } from './TestCases'
import React, { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { url, anon } from './config.js'
import { lessons } from './lessons'
import { GraduationCap, BookOpen, RefreshCw, Users, ArrowRight, Cloud } from 'lucide-react'
export const db = createClient(url, anon, {
  auth: { storage: sessionStorage, detectSessionInUrl: false },
})
export async function rpc(op: string, args: any = {}) {
  const { data, error } = await db.rpc('codequest', { op, args })
  if (error) {
    const reasons: Record<string, string> = {
      bad_tests: 'Bộ test không hợp lệ hoặc chưa chạy đủ test. Hãy tải lại bài.',
      expired: 'Đã hết hạn nộp bài.',
      graded: 'Bài đã được chấm. Không thể nộp lại.',
      changed: 'Bài nộp đã thay đổi. Mở lại mã nguồn mới trước khi chấm.',
      past: 'Hạn nộp phải ở tương lai.',
      bad_code: 'Nhập 1 đến 20.000 ký tự mã nguồn.',
      bad_mark: 'Nhập điểm từ 0 đến 10, tối đa hai chữ số thập phân.',
      missing_task: 'Bài đã được thu hồi.',
      denied: 'Bạn không có quyền thực hiện thao tác này.',
      bad_invite: 'Mã lớp không đúng hoặc đã đổi.',
      gold: 'Không đủ vàng.',
      locked: 'Màn chưa được mở hoặc bài đã bị thu hồi.',
    }
    throw Error(
      reasons[error.message] ||
        (error.code === '23505'
          ? 'Bài này đã được giao cho lớp.'
          : error.code === '23514'
            ? 'Vui lòng kiểm tra tên và độ dài dữ liệu.'
            : 'Không thể đồng bộ. Kiểm tra kết nối hoặc đăng nhập lại.'),
    )
  }
  return data
}
export async function loadPlayer() {
  const {
    data: { session },
  } = await db.auth.getSession()
  if (!session) return null
  const { name, teacher } = session.user.user_metadata
  return (
    (await rpc('load')) ??
    (await rpc('init', { name: String(name || 'Tân Thủ').slice(0, 16), teacher: teacher === true }))
  )
}
export async function logout() {
  await db.auth.signOut({ scope: 'local' }).catch(() => {})
  sessionStorage.removeItem('sb-' + new URL(url).hostname.split('.')[0] + '-auth-token')
  location.reload()
}
export function Account({ ready }: any) {
  const [signup, mode] = useState(false),
    [busy, wait] = useState(false),
    [error, warn] = useState('')
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const username = String(form.get('username')).trim().toLowerCase(),
      password = String(form.get('password'))
    wait(true)
    warn('')
    try {
      if (signup) {
        if (password !== form.get('repeat')) throw Error('Mật khẩu nhập lại chưa khớp.')
        if (new TextEncoder().encode(password).length > 72)
          throw Error('Mật khẩu quá dài. Hãy dùng tối đa 72 byte.')
        const name = String(form.get('nickname')).trim()
        if (!name) throw Error('Nhập tên hiển thị.')
        const { data, error } = await db.functions.invoke('register-player', {
          body: { username, password, name, teacher: form.get('role') === 'teacher' },
        })
        if (error || data?.status !== 'ok')
          throw Error(
            data?.status === 'unavailable_name'
              ? 'Tên đăng nhập đã dùng hoặc mật khẩu chưa phù hợp.'
              : data?.status === 'busy'
                ? 'Hệ thống đang bận. Vui lòng thử lại sau.'
                : 'Không tạo được tài khoản. Kiểm tra kết nối và thử lại.',
          )
      }
      const { error } = await db.auth.signInWithPassword({
        email: username + '@players.codequest.invalid',
        password,
      })
      if (error)
        throw Error(
          error.status === 429
            ? 'Thử lại sau ít phút.'
            : 'Không đăng nhập được. Kiểm tra tên, mật khẩu và kết nối.',
        )
      ready(await loadPlayer())
    } catch (err: any) {
      warn(err.message)
    } finally {
      wait(false)
    }
  }
  return (
    <div className="account school">
      <article>
        <Cloud />
        <h2>{signup ? 'Tạo tài khoản' : 'Đăng nhập'}</h2>
        <p>
          Lưu tiến trình trên nhiều thiết bị và tham gia lớp học. Điểm chơi khách vẫn ở riêng trên máy
          này.
        </p>
        <form onSubmit={submit} key={String(signup)}>
          {signup && (
            <>
              <label>
                Vai trò{' '}
                <select name="role">
                  <option value="student">Học sinh</option>
                  <option value="teacher">Giáo viên</option>
                </select>
              </label>
              <label>
                Tên hiển thị
                <input name="nickname" placeholder="Biệt danh trong lớp" required maxLength={16} />
              </label>
            </>
          )}
          <label>
            Tên đăng nhập
            <input
              autoComplete="username"
              name="username"
              pattern="[a-zA-Z0-9_]{4,24}"
              title="4–24 chữ cái không dấu, số hoặc dấu gạch dưới"
              placeholder="Ví dụ: sao_xanh"
              required
            />
          </label>
          {signup && (
            <small>
              4–24 chữ cái không dấu, chữ số hoặc dấu gạch dưới. Không dùng thông tin cá nhân.
            </small>
          )}
          <label>
            Mật khẩu
            <input
              type="password"
              name="password"
              autoComplete={signup ? 'new-password' : 'current-password'}
              required
              minLength={10}
              maxLength={72}
              placeholder="Tối thiểu 10 ký tự"
            />
          </label>
          {signup && (
            <>
              <label>
                Nhập lại mật khẩu
                <input type="password" name="repeat" autoComplete="new-password" required />
              </label>
              <small>
                Hãy ghi nhớ tài khoản. Chưa có khôi phục bằng email. Vai trò được chọn một lần.
              </small>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <button className="gold w-full my-4" disabled={busy}>
            {busy ? 'Đang kết nối…' : signup ? 'Đăng ký' : 'Đăng nhập'}
            <ArrowRight />
          </button>
        </form>
        <button
          disabled={busy}
          className="link"
          onClick={() => {
            mode(!signup)
            warn('')
          }}
        >
          {signup ? 'Đã có tài khoản? Đăng nhập' : 'Chưa có tài khoản? Đăng ký'}
        </button>
      </article>
    </div>
  )
}
const Raid = React.lazy(()=>import('./Raid'))
const Arena = React.lazy(() => import('./Arena'))
const Homework = React.lazy(() => import('./Homework'))
type Result = Evaluation & {
  reviewed: boolean
  stars: number | null
  submitted: string
  grade: number | null
  feedback: string
}
type Member = { id: string; name: string; count: number; results: Record<string, Result> }
export type Task = {
  id: string
  level: number | null
  note: string
  created: string
  due: string | null
  caption: string
  instructions: string
  tests: Example[]
  starter: string
}
type Room = { id: string; title: string; code: string | null; tasks: Task[]; members: Member[] }
export const date = (s: string) =>
  new Date(s).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) + ' (GMT+7)'
const localDue = (t: string | null) =>
  t ? new Date(Date.parse(t) + 7 * 3600000).toISOString().slice(0, 16) : ''
const iso = (v: string) => (v ? new Date(v + ':00+07:00').toISOString() : null)
const title = (t: Task) => (t.level === null ? t.caption : t.level + 1 + '. ' + lessons[t.level][0])
function standings(r: Room) {
  const rows = r.members
    .map((m) => {
      const graded = Object.values(m.results).filter((a) => a.grade !== null)
      return {
        m,
        total: Math.round(graded.reduce((sum, a) => sum + Number(a.grade), 0) * 100) / 100,
        n: graded.length,
      }
    })
    .sort((a, b) => b.total - a.total || b.n - a.n || a.m.name.localeCompare(b.m.name, 'vi'))
  return rows.map((row) => ({
    ...row,
    rank: row.n ? 1 + rows.filter((other) => other.total > row.total).length : null,
  }))
}
function Review({
  task,
  student,
  teacher,
  refresh,
}: {
  task: Task
  student: string
  teacher: boolean
  refresh: () => void
}) {
  const [data, load] = useState<(Result & { source: string }) | null>(null),
    [error, warn] = useState(''),
    [busy, wait] = useState(false)
  async function toggle() {
    warn('')
    if (data) {
      load(null)
      return
    }
    wait(true)
    try {
      const x = await rpc('read_code', { task: task.id, student })
      if (!x) throw Error('Không còn bài nộp.')
      load(x)
    } catch (e: any) {
      warn(e.message)
    } finally {
      wait(false)
    }
  }
  async function grade(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    wait(true)
    warn('')
    const f = new FormData(e.currentTarget)
    try {
      await rpc('grade', {
        student,
        task: task.id,
        grade: Number(f.get('grade')),
        feedback: f.get('feedback'),
        submitted: data?.submitted,
      })
      load(null)
      refresh()
    } catch (e: any) {
      warn(e.message)
    } finally {
      wait(false)
    }
  }
  return (
    <div className="review">
      <button disabled={busy} onClick={toggle}>
        {data ? 'Đóng mã' : teacher ? 'Xem mã và chấm' : 'Xem bài đã nộp'}
      </button>
      {error && <p role="alert">{error}</p>}
      {data && (
        <>
          <Report tests={task.tests} result={data} />
          <pre>{data.source ?? 'Bài nộp cũ chưa lưu mã nguồn.'}</pre>
          {teacher && (
            <form onSubmit={grade}>
              <label>
                Điểm / 10
                <input
                  type="number"
                  name="grade"
                  min="0"
                  max="10"
                  step="0.01"
                  required
                  defaultValue={data.grade ?? ''}
                />
              </label>
              <label>
                Nhận xét
                <textarea name="feedback" rows={3} maxLength={1000} defaultValue={data.feedback} />
              </label>
              <button className="gold" disabled={busy}>
                Lưu điểm
              </button>
            </form>
          )}
        </>
      )}
    </div>
  )
}
function csv(r: Room) {
  const lines = [
    [
      'Học sinh',
      'Mã',
      'Số màn',
      'Hạng',
      'Tổng điểm',
      ...r.tasks.flatMap((t) => ['Sao · ' + title(t), 'Điểm · ' + title(t)]),
    ],
    ...standings(r).map(({ m, rank, total }) => [
      "'" + m.name,
      m.id.slice(0, 8),
      m.count,
      rank ?? '',
      total,
      ...r.tasks.flatMap((t) => [m.results[t.id]?.stars ?? '', m.results[t.id]?.grade ?? '']),
    ]),
  ]
  return (
    'data:text/csv;charset=utf-8,' +
    encodeURIComponent(
      '\ufeff' +
        lines
          .map((line) => line.map((x) => '"' + String(x).replaceAll('"', '""') + '"').join(','))
          .join('\r\n'),
    )
  )
}
export function School({ teacher, play,refreshGold }: { refreshGold:()=>void; teacher: boolean; play: (t: Task) => void }) {
  const [rooms, set] = useState<Room[]>([]),
    [busy, wait] = useState(true),
    [error, warn] = useState(''),
    [selected, select] = useState('')
  const [raid,showRaid]=useState(false)
  const [arena, showArena] = useState(false)
  const [custom, choose] = useState(false),
    [work, edit] = useState<{ task: Task; initial: string } | null>(null)
  async function start(t: Task, m: Member) {
    if (t.level !== null) {
      play(t)
      return
    }
    wait(true)
    warn('')
    try {
      const last = m.results[t.id] ? await rpc('read_code', { student: m.id, task: t.id }) : null
      edit({ task: t, initial: last?.source ?? t.starter })
      window.scrollTo(0, 0)
    } catch (e: any) {
      warn(e.message)
    } finally {
      wait(false)
    }
  }
  async function request(op = 'rooms', args: any = {}, form?: HTMLFormElement) {
    wait(true)
    warn('')
    try {
      if (op !== 'rooms') await rpc(op, args)
      const list: Room[] = await rpc('rooms')
      set(list)
      if (op === 'join' || op === 'create')
        select(list.find((r) => !rooms.some((old) => old.id === r.id))?.id || '')
      form?.reset()
    } catch (e: any) {
      warn(e.message)
    } finally {
      wait(false)
    }
  }
  useEffect(() => {
    void request()
  }, [])
  const room = rooms.find((r) => r.id === selected) || rooms[0]
  const act = (op: string, data = {}, message = '') => {
    if (!message || confirm(message)) void request(op, { room: room.id, ...data })
  }
  function form(op: string, e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = e.currentTarget
    const fd = new FormData(f)
    const outputs = fd.getAll('testOut')
    const tests = fd.getAll('testIn').map((input, i) => ({ input, expected: outputs[i], hidden: fd.has('hidden'+i) }))
    tests.forEach((_,i)=>fd.delete('hidden'+i))
    fd.delete('testIn')
    fd.delete('testOut')
    const values = Object.fromEntries(fd)
    void request(op, { ...values, tests, due: iso(String(values.due || '')), room: room?.id }, f)
  }
  if(raid&&room)return <React.Suspense fallback="Đang mở tổ đội…"><Raid teacher={teacher} room={room} back={()=>showRaid(false)} refreshGold={refreshGold}/></React.Suspense>
  if (arena && room)
    return (
      <React.Suspense fallback="Đang mở phòng thi…">
        <Arena
          room={room}
          teacher={teacher}
          back={() => {
            showArena(false)
            void request()
          }}
        />
      </React.Suspense>
    )
  if (work)
    return (
      <React.Suspense fallback="Đang mở Python…">
        <Homework
          {...work}
          back={() => {
            edit(null)
            void request()
          }}
        />
      </React.Suspense>
    )
  return (
    <div className="school">
      <div className="row">
        <h2>
          <GraduationCap />
          {teacher ? 'Quản lý lớp học' : 'Lớp của tôi'}
        </h2>
        <button disabled={busy} onClick={() => request()}>
          <RefreshCw />
          Làm mới
        </button>
      </div>
      <fieldset disabled={busy}>
        <article>
          <form className="inlineform" onSubmit={(e) => form(teacher ? 'create' : 'join', e)}>
            {teacher ? (
              <input
                aria-label="Tên lớp"
                name="title"
                required
                maxLength={60}
                placeholder="Tên lớp, ví dụ 7A"
              />
            ) : (
              <input
                aria-label="Mã lớp"
                name="code"
                required
                maxLength={12}
                pattern="[a-fA-F0-9]{12}"
                placeholder="Mã lớp gồm 12 ký tự"
              />
            )}
            <button className="gold">{teacher ? 'Tạo lớp' : 'Tham gia lớp'}</button>
          </form>
          <small>
            {teacher
              ? 'Chia sẻ mã riêng với học sinh. Chỉ người tạo lớp được quản lý lớp này.'
              : 'Khi tham gia, bạn chia sẻ biệt danh, số màn đã qua và kết quả bài được giao với người tạo lớp. Mã nguồn gửi từ lớp sẽ được giáo viên xem và chấm. Chỉ dùng mã do giáo viên cung cấp.'}
          </small>
        </article>
        {busy && <p role="status">Đang đồng bộ…</p>}
        {error && <p role="alert">{error}</p>}
        <div className="flex flex-wrap gap-2 my-4">
          {rooms.map((r) => (
            <button
              key={r.id}
              className={room?.id === r.id ? 'active' : ''}
              onClick={() => select(r.id)}
            >
              {r.title}
            </button>
          ))}
        </div>
        {!room && !busy && !error && (
          <p>
            {teacher
              ? 'Tạo lớp đầu tiên để lấy mã mời và giao bài.'
              : 'Nhập mã giáo viên gửi để xem bài tập.'}
          </p>
        )}
        {room && (
          <div key={room.id}>
            <article>
              <h2>
                <Users />
                {room.title}
              </h2>
              <button className="gold raidLink" onClick={()=>showRaid(true)}>⚔️ Tổ đội săn Boss</button>
              <button className="duelLink" onClick={() => showArena(true)}>
                🏆 Phòng thi trực tuyến <ArrowRight />
              </button>
              {teacher ? (
                <>
                  <div className="flex gap-3 flex-wrap items-center">
                    Mã lớp <strong className="tracking-widest text-cyan-300">{room.code}</strong>
                    <button onClick={() => act('rotate', {}, 'Vô hiệu hóa mã cũ và cấp mã mới?')}>
                      Đổi mã
                    </button>
                    <button
                      onClick={() => {
                        const title = prompt('Tên lớp mới', room.title)?.trim()
                        if (title) act('rename', { title })
                      }}
                    >
                      Đổi tên
                    </button>
                  </div>
                  <h3 className="mt-6">
                    <BookOpen />
                    Giao bài mới
                  </h3>
                  <button className="link mb-3" onClick={() => choose(!custom)}>
                    {custom ? 'Chọn màn có sẵn' : 'Tự tạo bài Python'}
                  </button>
                  <form
                    className="composer"
                    key={String(custom) + room.tasks.length}
                    onSubmit={(e) => form(custom ? 'custom' : 'assign', e)}
                  >
                    {custom ? (
                      <>
                        <label>
                          Tên bài
                          <input name="caption" required maxLength={120} />
                        </label>
                        <label>
                          Đề bài
                          <textarea rows={5} required name="instructions" maxLength={5000} />
                        </label>
                        <label>
                          Mã khởi đầu (tùy chọn)
                          <textarea rows={4} className="font-mono" name="starter" maxLength={10000} />
                        </label>
                        <Editor />
                      </>
                    ) : (
                      <>
                        <select key={room.tasks.length} name="level" required aria-label="Chọn bài">
                          {lessons.map(([name], i) => (
                            <option key={i} value={i} disabled={room.tasks.some((t) => t.level === i)}>
                              {i + 1}. {name}
                            </option>
                          ))}
                        </select>
                        <input name="note" maxLength={240} placeholder="Lời nhắn (tùy chọn)" />
                      </>
                    )}
                    <label>
                      Hạn nộp theo giờ Việt Nam · bỏ trống nếu không giới hạn
                      <input type="datetime-local" name="due" />
                    </label>
                    <button
                      className="gold"
                      disabled={
                        !custom && room.tasks.filter((t) => t.level !== null).length === lessons.length
                      }
                    >
                      Giao bài
                    </button>
                  </form>
                </>
              ) : (
                <button
                  onClick={() =>
                    act('leave', {}, 'Rời lớp sẽ xóa kết quả trong lớp, vẫn giữ sao cá nhân. Tiếp tục?')
                  }
                >
                  Rời lớp
                </button>
              )}
              <p>
                {room.tasks.length} bài tập · Nộp từ lớp để gửi mã cho giáo viên. Bản nộp mới thay bản
                trước đến khi hết hạn hoặc giáo viên chấm tay. Điểm tự động tính theo lần nộp mới nhất.
              </p>
              {room.tasks.map((t) => {
                const result = teacher ? null : room.members[0]?.results[t.id]
                const closed = t.due && Date.parse(t.due) <= Date.now()
                return (
                  <section key={t.id} className="assignment">
                    <div>
                      <b>{title(t)}</b>
                      <small>Ngày giao · {date(t.created)}</small>
                      <div className={closed ? 'text-orange-300' : 'text-cyan-300'}>
                        {t.due
                          ? (closed ? 'Đã hết hạn · ' : 'Hạn nộp · ') + date(t.due)
                          : 'Không có hạn nộp'}
                      </div>
                      <Examples tests={t.tests} />
                      {teacher&&<AuditPanel room={room.id} task={t.id} title={title(t)} problems={[{caption:title(t),starter:t.starter}]}/>}
                      {t.instructions && (
                        <div className="my-2 whitespace-pre-wrap">{t.instructions}</div>
                      )}
                      {teacher && (
                        <form
                          key={t.due}
                          className="inlineform"
                          onSubmit={(e) => {
                            e.preventDefault()
                            act('deadline', {
                              task: t.id,
                              due: iso(String(new FormData(e.currentTarget).get('newDue') || '')),
                            })
                          }}
                        >
                          <input
                            aria-label="Hạn mới theo giờ Việt Nam"
                            type="datetime-local"
                            name="newDue"
                            defaultValue={localDue(t.due)}
                          />
                          <button>Cập nhật hạn</button>
                        </form>
                      )}
                      {t.note && <div>{t.note}</div>}
                      {teacher ? (
                        <small>
                          {room.members.filter((m) => m.results[t.id]).length}/{room.members.length} đã
                          hoàn thành
                        </small>
                      ) : result ? (
                        <>
                          <div className="text-yellow-300">
                            <span>{'★'.repeat(result.stars || 0)}</span>{' '}
                            {result.grade === null ? 'Đã nộp · Chờ chấm' : result.grade + '/10'}
                          </div>
                          <small>Nộp lúc {date(result.submitted)}</small>
                          {result.feedback && <p>Nhận xét · {result.feedback}</p>}
                          <Review
                            task={t}
                            teacher={false}
                            student={room.members[0].id}
                            refresh={() => request()}
                          />
                        </>
                      ) : (
                        <small>Chưa nộp</small>
                      )}
                    </div>
                    {teacher ? (
                      <button
                        onClick={() =>
                          act(
                            'unassign',
                            { task: t.id },
                            'Thu hồi bài và xóa kết quả của bài này trong lớp?',
                          )
                        }
                      >
                        Thu hồi
                      </button>
                    ) : (
                      <button
                        className="gold"
                        disabled={!!closed || result?.reviewed}
                        onClick={() => start(t, room.members[0])}
                      >
                        {result?.reviewed
                          ? 'Đã chấm'
                          : closed
                            ? 'Đã đóng'
                            : result
                              ? 'Làm lại'
                              : 'Làm bài'}
                      </button>
                    )}
                  </section>
                )
              })}
            </article>
            {teacher && (
              <article className="mt-4">
                <h3>🏆 Bảng xếp hạng · {room.members.length} học sinh</h3>
                <small>
                  Xếp theo tổng điểm đã chấm. Bằng điểm cùng hạng. Chọn học sinh để xem bài và chấm điểm.
                </small>
                {room.members.length > 0 && (
                  <a href={csv(room)} download="codequest.csv">
                    Xuất CSV điểm sao và điểm chấm
                  </a>
                )}
                {standings(room).map(({ m, rank, total, n }) => (
                  <details key={m.id}>
                    <summary>
                      {rank ? '#' + rank : '—'} · {m.name} · {m.id.slice(0, 8)} · {total} điểm · Đã chấm{' '}
                      {n}/{room.tasks.length}
                    </summary>
                    <small>
                      {m.count}/{lessons.length} màn · Đã nộp {Object.keys(m.results).length}/
                      {room.tasks.length} bài
                    </small>
                    {room.tasks.map((t) => {
                      const r = m.results[t.id]
                      return (
                        <section key={t.id} className="grading">
                          <b>
                            {title(t)} ·{' '}
                            {r
                              ? (r.stars ? '★'.repeat(r.stars) + ' · ' : '') + date(r.submitted)
                              : 'Chưa nộp'}
                          </b>
                          {r && (
                            <>
                              <div>
                                {r.grade === null ? 'Chờ chấm' : r.grade + '/10'} {r.feedback}
                              </div>
                              <Review task={t} student={m.id} teacher refresh={() => request()} />
                            </>
                          )}
                        </section>
                      )
                    })}
                    <button
                      onClick={() =>
                        act('remove', { student: m.id }, 'Xóa học sinh và kết quả khỏi lớp này?')
                      }
                    >
                      Xóa khỏi lớp
                    </button>
                  </details>
                ))}
              </article>
            )}
          </div>
        )}
      </fieldset>
    </div>
  )
}
