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
type Result = { stars: number; submitted: string }
type Member = { id: string; name: string; count: number; results: Record<string, Result> }
type Task = { id: string; level: number; note: string; created: string }
type Room = { id: string; title: string; code: string | null; tasks: Task[]; members: Member[] }
const date = (s: string) => new Date(s).toLocaleString('vi-VN')
const title = (t: Task) => t.level + 1 + '. ' + lessons[t.level][0]
function csv(r: Room) {
  const lines = [
    ['Học sinh', 'Mã', 'Số màn', ...r.tasks.map(title)],
    ...r.members.map((m) => [
      "'" + m.name,
      m.id.slice(0, 8),
      m.count,
      ...r.tasks.map((t) => m.results[t.id]?.stars || 0),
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
export function School({ teacher, play }: { teacher: boolean; play: (i: number) => void }) {
  const [rooms, set] = useState<Room[]>([]),
    [busy, wait] = useState(true),
    [error, warn] = useState(''),
    [selected, select] = useState('')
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
    void request(op, { ...Object.fromEntries(new FormData(f)), room: room?.id }, f)
  }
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
              : 'Khi tham gia, bạn chia sẻ biệt danh, số màn đã qua và kết quả bài được giao với người tạo lớp. Chỉ dùng mã do giáo viên cung cấp.'}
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
                  <form className="inlineform" onSubmit={(e) => form('assign', e)}>
                    <select name="level" required aria-label="Chọn bài">
                      {lessons.map(([name], i) => (
                        <option key={i} value={i} disabled={room.tasks.some((t) => t.level === i)}>
                          {i + 1}. {name}
                        </option>
                      ))}
                    </select>
                    <input name="note" maxLength={240} placeholder="Lời nhắn (tùy chọn)" />
                    <button className="gold" disabled={room.tasks.length === lessons.length}>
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
                {room.tasks.length} bài tập · Chỉ tính lần nộp đúng sau khi giao bài. Điểm sao lấy lần
                cao nhất.
              </p>
              {room.tasks.map((t) => {
                const result = room.members[0]?.results[t.id]
                return (
                  <section key={t.id} className="assignment">
                    <div>
                      <b>{title(t)}</b>
                      <small>{date(t.created)}</small>
                      {t.note && <div>{t.note}</div>}
                      {teacher ? (
                        <small>
                          {room.members.filter((m) => m.results[t.id]).length}/{room.members.length} đã
                          hoàn thành
                        </small>
                      ) : (
                        <span className="text-yellow-300">
                          {result ? '★'.repeat(result.stars) : 'Chưa hoàn thành'}
                        </span>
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
                      <button className="gold" onClick={() => play(t.level)}>
                        {result ? 'Làm lại' : 'Làm bài'}
                      </button>
                    )}
                  </section>
                )
              })}
            </article>
            {teacher && (
              <article className="mt-4">
                <h3>Học sinh · {room.members.length}</h3>
                {room.members.length > 0 && (
                  <a href={csv(room)} download="codequest.csv">
                    Xuất CSV điểm sao
                  </a>
                )}
                {room.members.map((m) => (
                  <details key={m.id}>
                    <summary>
                      {m.name} · {m.id.slice(0, 8)} · {m.count}/50 màn · {Object.keys(m.results).length}/
                      {room.tasks.length} bài
                    </summary>
                    {room.tasks.map((t) => {
                      const r = m.results[t.id]
                      return (
                        <p key={t.id}>
                          {title(t)} ·{' '}
                          {r ? '★'.repeat(r.stars) + ' · ' + date(r.submitted) : 'Chưa hoàn thành'}
                        </p>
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
