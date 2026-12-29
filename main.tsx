import { Account, School, loadPlayer, logout, rpc } from './School'
import React, { useState, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import {
  House,
  Map,
  Terminal,
  ShoppingBag,
  Volume2,
  VolumeX,
  LockKeyhole,
  ChevronRight,
  Play,
  Star,
  Coins,
  CodeXml,
  ChevronDown,
  Compass,
  ArrowRight,
  Trophy,
  GraduationCap,
} from 'lucide-react'
import { lessons, topics, worlds } from './lessons'
import './style.css'
const Game = lazy(() => import('./Play'))
const nav = ['Trang chủ', 'Bản đồ', 'Thực hành', 'Cửa hàng', 'Hồ sơ', 'Giáo viên']
const icons = [House, Map, Terminal, ShoppingBag]
const colors = ['#ffffff', '#ffbd42', '#ed91ff', '#8affbf']
const avatars = ['🧑‍🚀', '👩‍💻', '🧑‍🎤', '🥷']
let ctx: AudioContext
function sound(f: number) {
  try {
    ctx ??= new AudioContext()
    const o = ctx.createOscillator(),
      g = ctx.createGain()
    o.frequency.value = f
    o.connect(g)
    g.connect(ctx.destination)
    g.gain.value = 0.055
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18)
    o.start()
    o.stop(ctx.currentTime + 0.2)
  } catch {}
}
function App() {
  const [online, connect] = useState(false),
    [loading, wait] = useState(true),
    [message, warn] = useState('')
  const [pending, busy] = useState(false)
  const retry = React.useRef<null | (() => void)>(null)
  const [assignment, assigned] = useState<string | null>(null)
  function ready(player: any) {
    if (player) {
      set({ ...player, sound: sessionStorage.cqSound !== 'off' })
      connect(true)
      open(0)
    }
    wait(false)
  }
  function resume() {
    warn('')
    wait(true)
    loadPlayer()
      .then(ready)
      .catch(() => {
        wait(false)
        warn('Không tải được hồ sơ trực tuyến.')
        retry.current = resume
      })
  }
  React.useEffect(resume, [])
  async function sync(op: string, args: any) {
    busy(true)
    warn('')
    try {
      const current = await rpc(op, args)
      if (!current) throw Error('Hãy đăng nhập lại.')
      set((prev: any) => ({ ...current, sound: prev.sound }))
      retry.current = null
    } catch (e: any) {
      retry.current = () => sync(op, args)
      warn(e.message)
    } finally {
      busy(false)
    }
  }
  const [p, set] = useState(
    () =>
      JSON.parse(localStorage.quest || 'null') || {
        name: 'Tân Thủ',
        avatar: 0,
        stars: [],
        gold: 0,
        owned: [0],
        skin: 0,
        sound: true,
        days: [],
        classes: [],
      },
  )
  function save(change: any) {
    if (online) {
      if (change.sound !== undefined) {
        sessionStorage.cqSound = change.sound ? 'on' : 'off'
        set({ ...p, sound: change.sound })
      } else void sync('profile', change)
      return
    }
    const a = { ...p, ...change }
    localStorage.quest = JSON.stringify(a)
    set(a)
  }
  const [page, go] = useState(0),
    [zone, select] = useState(-1),
    [id, level] = useState(-1)
  const count = p.stars.filter(Boolean).length,
    frontier = online ? (p.stars.indexOf(0) === -1 ? lessons.length : p.stars.indexOf(0)) : count,
    xp = count * 50,
    stars = p.stars.reduce((a: number, b: number) => a + b, 0)
  function open(i: number) {
    select(-1)
    go(i)
    window.scrollTo(0, 0)
  }
  function play(i: number, fromClass: string | null = null) {
    assigned(fromClass)
    level(i)
    open(i < 0 ? 2 : 6)
  }
  const day = (n: number) =>
    new Date(Date.now() - 86400000 * n).toLocaleDateString(
      'sv-SE',
      online ? { timeZone: 'Asia/Ho_Chi_Minh' } : undefined,
    )
  let streak = 0
  while (p.days.includes(day(streak))) streak++
  function finish(i: number, n: number, source: string) {
    if (online) {
      void sync('win', { level: i, stars: n, ...(assignment ? { task: assignment, source } : {}) })
    } else {
      const s = [...p.stars]
      s[i] = Math.max(n, s[i] || 0)
      save({
        stars: s,
        gold: p.gold + (i === count ? 10 : 0) + (!streak ? 5 : 0),
        days: [...new Set([...p.days, day(0)])],
      })
    }
    if (p.sound) [523, 659, 784].forEach((f, i) => setTimeout(() => sound(f), 150 * i))
  }
  const first = Math.min(worlds.length - 3, Math.floor(frontier / 5))
  const cards = (
    <div className="cards">
      {worlds.map((w, i) => {
        if (!page && (i < first || i >= first + 3)) return null
        const locked = i * 5 > frontier,
          done = p.stars.slice(i * 5, i * 5 + 5).filter(Boolean).length
        return (
          <button
            key={w}
            disabled={locked}
            className={'world ' + (locked ? 'locked' : '')}
            onClick={() => {
              open(1)
              select(i)
            }}
          >
            <div
              className="scene"
              style={
                i < 3
                  ? { backgroundPosition: 'center ' + i * 50 + '%' }
                  : {
                      backgroundImage: 'url(./atlas.png)',
                      backgroundSize: '200% 400%',
                      backgroundPosition:
                        ((i - 3) % 2) * 100 + '% ' + (Math.floor((i - 3) / 2) * 100) / 3 + '%',
                    }
              }
            >
              <span>VÙNG {String(i + 1).padStart(2, '0')}</span>
              {locked && (
                <b>
                  <LockKeyhole />
                </b>
              )}
            </div>
            <section>
              <h3>
                {w}
                <ChevronRight className="ml-auto" />
              </h3>
              <p>{topics[i]}</p>
              {
                <div className="flex gap-3 items-center">
                  <progress max="5" value={done} />
                  {done}/5 màn
                </div>
              }
            </section>
          </button>
        )
      })}
    </div>
  )
  return (
    <div onClickCapture={() => p.sound && sound(420)}>
      <header>
        <div className="wrap bar">
          <button className="brand" onClick={() => open(0)}>
            <CodeXml />
            CODE <em>QUEST</em>
          </button>
          <nav>
            {icons.map((Icon, i) => (
              <button
                key={i}
                className={page === i ? 'active' : ''}
                onClick={() => (i === 2 ? play(-1) : open(i))}
              >
                <Icon />
                {nav[i]}
              </button>
            ))}
          </nav>
          <div className="flex gap-3 items-center ml-auto">
            <button className="cash" onClick={() => open(3)}>
              <Coins />
              {p.gold}
            </button>
            <button title="Âm thanh" onClick={() => save({ sound: !p.sound })}>
              {p.sound ? <Volume2 /> : <VolumeX />}
            </button>
            <button title="Hồ sơ" className="profile" onClick={() => open(4)}>
              <b>{avatars[p.avatar]}</b>
              <div>
                {p.name}
                <small>Cấp {1 + Math.floor(xp / 150)}</small>
              </div>
              <ChevronDown />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="userbar">
          {online ? (
            <>
              <button onClick={() => open(4)}>
                {p.name} · {p.teacher ? 'Giáo viên' : 'Học sinh'}
              </button>
              <button className="active" onClick={() => open(5)}>
                <GraduationCap />
                Lớp học
              </button>
              <button onClick={logout}>Đăng xuất</button>
            </>
          ) : (
            <>
              <small>Chơi khách · Lưu trên máy</small>
              <button className="active" onClick={() => open(7)}>
                Đăng nhập / Đăng ký
              </button>
            </>
          )}
        </div>
        {page === 7 && !online && <Account ready={ready} />}
        {(pending || loading || message) && (
          <div className="veil sync">
            <article role="status">
              {pending ? (
                'Đang lưu trực tuyến…'
              ) : loading ? (
                'Đang tải hồ sơ…'
              ) : (
                <>
                  <p>{message} Dữ liệu chưa được xác nhận.</p>
                  {online && assignment && (
                    <button
                      onClick={() => {
                        warn('')
                        open(5)
                      }}
                    >
                      Về lớp học
                    </button>
                  )}
                  <button onClick={() => retry.current?.()}>Thử lại</button>{' '}
                  <button
                    onClick={() => {
                      if (confirm('Bỏ thay đổi chưa lưu và đăng xuất?')) void logout()
                    }}
                  >
                    Đăng xuất
                  </button>
                </>
              )}
            </article>
          </div>
        )}
        {page === 0 && (
          <>
            <div className="hero">
              <div className="tag">
                <span /> ĐẤU TRƯỜNG LẬP TRÌNH <span />
              </div>
              <h1>
                CODE <em>QUEST</em>
              </h1>
              <p>Viết từng dòng code – Chinh phục cả thế giới!</p>
              <button className="gold big" onClick={() => play(Math.min(lessons.length - 1, frontier))}>
                <Play fill="currentColor" />
                {count === lessons.length ? 'Chơi lại Boss' : count ? 'Tiếp tục chơi' : 'Bắt đầu chơi'}
                <ArrowRight />
              </button>
            </div>
            <div className="row">
              <h2>
                <Compass />
                Hành trình của bạn
              </h2>
              <button className="link" onClick={() => open(1)}>
                Xem bản đồ <ChevronRight />
              </button>
            </div>
            {cards}
          </>
        )}
        {page === 1 &&
          (zone < 0 ? (
            <>
              <h2>
                <Map /> Bản đồ thế giới
              </h2>
              <p>Hoàn thành 5 màn để mở vùng kế tiếp. Bug Virus đang chờ ở cuối mỗi vùng!</p>
              {cards}
            </>
          ) : (
            <>
              <button onClick={() => select(-1)}>← Bản đồ</button>
              <h2>{worlds[zone]}</h2>
              {lessons.map(
                ([name], i) =>
                  Math.floor(i / 5) === zone && (
                    <button key={i} className="mission" disabled={i > frontier} onClick={() => play(i)}>
                      {i % 5 === 4 ? '👾 BOSS' : (i % 5) + 1} · {name}
                      <span className="ml-auto text-yellow-300">{'★'.repeat(p.stars[i] || 0)}</span>
                      {i > frontier ? <LockKeyhole /> : <ChevronRight />}
                    </button>
                  ),
              )}
            </>
          ))}
        {(page === 2 || page === 6) && (
          <Suspense fallback="Đang mở trình soạn thảo…">
            <Game
              key={id}
              id={id}
              color={colors[p.skin]}
              finish={finish}
              assignment={assignment}
              next={() => (assignment ? open(5) : id === lessons.length - 1 ? open(1) : play(id + 1))}
            />
          </Suspense>
        )}
        {page === 3 && (
          <>
            <h2>Cửa hàng & kho robot</h2>
            <p>Hoàn thành màn mới để nhận 10 vàng. Màu đã chọn sẽ hiện trên sân robot.</p>
            <div className="cards">
              {colors.map((color, i) => {
                const own = p.owned.includes(i)
                return (
                  <article key={i}>
                    <h3 style={{ color }}>🤖 {['Băng tuyết', 'Mặt trời', 'Tinh vân', 'Bạc hà'][i]}</h3>
                    <button
                      disabled={i === p.skin || (!own && p.gold < 20)}
                      onClick={() =>
                        save(own ? { skin: i } : { gold: p.gold - 20, skin: i, owned: [...p.owned, i] })
                      }
                    >
                      {i === p.skin ? 'Đang mặc' : own ? 'Trang bị' : 'Mua · 20 vàng'}
                    </button>
                  </article>
                )
              })}
            </div>
          </>
        )}
        {page === 4 && (
          <>
            <h2>Hồ sơ người chơi</h2>
            <div className="cards">
              <article>
                <h3>{p.name}</h3>
                {avatars.map((a, i) => (
                  <button
                    key={i}
                    className={i === p.avatar ? 'active' : ''}
                    onClick={() => save({ avatar: i })}
                  >
                    {a}
                  </button>
                ))}
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    save({
                      name: (e.currentTarget.elements[0] as HTMLInputElement).value.trim() || 'Tân Thủ',
                    })
                  }}
                >
                  <input maxLength={16} defaultValue={p.name} />
                  <button>Lưu tên</button>
                </form>
              </article>
              <article>
                <h3>
                  <Star />
                  Thống kê
                </h3>
                {count}/{lessons.length} màn · {stars}/{lessons.length * 3} sao
                <p>
                  {xp} XP · Cấp {1 + Math.floor(xp / 150)}
                </p>
                <progress value={xp % 150} max="150" />
                <p>🔥 {streak} ngày liên tiếp</p>
                {streak ? 'Đã nhận 5 vàng hôm nay' : 'Qua một màn hôm nay để nhận 5 vàng'}
              </article>
              <article>
                <h3>
                  <Trophy /> Huy hiệu
                </h3>
                {[
                  'Nhập môn',
                  'Thợ săn Boss',
                  'Nhà toán học',
                  'Bậc thầy chuỗi',
                  'Nhà thuật toán',
                  'Cứu thế giới',
                ].map((a, i) => (
                  <p key={i}>
                    {frontier >= [1, 5, 15, 30, 45, 50][i] ? '🏅' : '🔒'} {a} ·{' '}
                    {[1, 5, 15, 30, 45, 50][i]} màn
                  </p>
                ))}
              </article>
            </div>
          </>
        )}
        {page === 5 &&
          (online ? (
            <School teacher={p.teacher} play={(t) => play(t.level!, t.id)} />
          ) : (
            <Account ready={ready} />
          ))}
        <footer>
          <button onClick={() => open(5)}>
            <GraduationCap /> Lớp học
          </button>
          <span>
            {xp} XP · {stars} ★
          </span>
        </footer>
      </main>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
