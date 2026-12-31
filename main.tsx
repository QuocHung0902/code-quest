import {Workshop,cores,parts} from './Battle'
import Prologue from './Prologue'
import {chapters,ending} from './story'
import {cue,mix,titles,unlock} from './soundtrack'
import {Journey,Burst,scenery} from './Adventure'
import { Studio, Rewards, bot, milestones, costs, gems } from './Rewards'
import { tiers } from './training'
import { Gift, Flame, Rocket, Palette, Zap, Search, CheckCircle2 } from 'lucide-react'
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
import './interface.css'
const Game = lazy(() => import('./Play'))
const nav = ['Trang chủ', 'Bản đồ', 'Thực hành', 'Cửa hàng', 'Hồ sơ', 'Giáo viên']
const icons = [House, Map, Terminal, ShoppingBag]
const colors = ['#ffffff', '#ffbd42', '#ed91ff', '#8affbf']
const avatars = ['🧑‍🚀', '👩‍💻', '🧑‍🎤', '🥷']
function App() {
  const [audioOpen,panel]=useState(false)
  const [music,volume]=useState(Number(localStorage.cqMusic??32))
  const [speech,voiceLevel]=useState(Number(localStorage.cqVoice??80))
  const [automatic,autoplay]=useState(localStorage.cqAutoVoice!=='off')
  const [effects,intensity]=useState(Number(localStorage.cqEffects??65))
  const controls=React.useRef<HTMLDivElement>(null)
  React.useEffect(()=>{
    const outside=(e:PointerEvent)=>{if(!controls.current?.contains(e.target as Node))panel(false)}
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')panel(false)}
    document.addEventListener('pointerdown',outside)
    document.addEventListener('keydown',escape)
    return ()=>{
      document.removeEventListener('pointerdown',outside)
      document.removeEventListener('keydown',escape)
    }
  },[])
  const [online, connect] = useState(false),
    [loading, wait] = useState(true),
    [message, warn] = useState('')
  const [pending, busy] = useState(false)
  const retry = React.useRef<null | (() => void)>(null)
  const [assignment, assigned] = useState<string | null>(null)
  function ready(player: any) {
    if (player) {
      set({ ...player, sound: sessionStorage.cqSound !== 'off' })
      drafts.current = {}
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
      if (op === 'checkin')
        notify('Đã điểm danh · ' + current.gold + ' vàng · ' + current.crystals + ' pha lê')
      if (op === 'upgrade') notify(parts[args.slot]+' · Cấp '+current.equipment[args.slot])
      if (op === 'redeem') notify('Đã trang bị phụ kiện!')
      retry.current = null
    } catch (e: any) {
      if(op==='upgrade'){
        // Another device may have spent the last core or the response may have been lost.
        const saved=await rpc('load').catch(()=>null)
        if(saved){
          set((prev:any)=>({...saved,sound:prev.sound}))
          notify(saved.equipment[args.slot]>=args.rank?'Đã đồng bộ trang bị.':'Chưa nâng cấp. Đã cập nhật số lõi hiện có.')
          retry.current=null
          return
        }
      }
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
  const [notice, notify] = useState('')
  React.useEffect(() => {
    if (notice) {
      cue('reward')
      const t = setTimeout(() => notify(''), 3500)
      return () => clearTimeout(t)
    }
  }, [notice])
  function claim() {
    if (p.checkins?.includes(day(0))) return
    if (online) void sync('checkin', {})
    else save({ checkins: [...(p.checkins || []), day(0)], gold: p.gold + 5 })
  }
  function redeem(hat: number) {
    const gear: number[] = p.gear || [0]
    if (!gear.includes(hat) && gems(p) < costs[hat]) return
    if (online) void sync('redeem', { hat })
    else save({ gear: [...new Set([...gear, hat])], hat, look: p.look ?? 0 })
  }
  function save(change: any) {
    if (online) {
      if (change.sound !== undefined) {
        sessionStorage.cqSound = change.sound ? 'on' : 'off'
        set({ ...p, sound: change.sound })
      } else void sync('profile', change)
      return
    }
    if (change.checkins)
      notify(
        'Điểm danh thành công · +5 vàng · +' + (change.checkins.length % 7 === 0 ? 4 : 1) + ' pha lê',
      )
    if (change.gear) notify('Đã trang bị phụ kiện!')
    const a = { ...p, ...change }
    localStorage.quest = JSON.stringify(a)
    set(a)
  }
  const [route, filter] = useState(0)
  const [search, find] = useState('')
  const drafts = React.useRef<Record<string,string>>({})
  const [page, go] = useState(0),
    [zone, select] = useState(-1),
    [id, level] = useState(-1)
  const draftKey = (assignment || 'quest') + ':' + id
  const [movie,screen]=useState<'start'|'replay'|'ending'|number|null>(null)
  const fragments=worlds.filter((_,i)=>p.stars[i*5+4]).length
  const audioZone=typeof movie==='number'?movie:movie==='ending'?15:movie?0:page===6?Math.floor(id/5):page===1?zone:-1
  const bossTrack=page===6&&id%5===4
  React.useEffect(()=>{
    mix(audioZone,bossTrack,p.sound,music,effects)
  },[audioZone,bossTrack,p.sound,music,effects])
  function toggleAudio(){
    mix(audioZone,bossTrack,!p.sound,music,effects)
    unlock()
    save({sound:!p.sound})
  }
  const count = p.stars.filter(Boolean).length,
    firstMissing = (start: number, end: number) => {
      for (let i = start; i < end; i++) if (!p.stars[i]) return i
      return end
    },
    frontier = firstMissing(0, 50),
    training = firstMissing(50, lessons.length),
    limit = (i: number) => (i >= 50 ? training : frontier),
    current = frontier === 50 ? training : frontier,
    portrait = p.look != null ? bot(p.look, p.hat || 0, p.skin) : undefined,
    xp = count * 50,
    stars = p.stars.reduce((a: number, b: number) => a + b, 0)
  const equipment:number[]=p.equipment??[0,0,0]
  function upgrade(slot:number){
    if(cores(count,equipment)<1||equipment[slot]>=5)return
    const rank=equipment[slot]+1
    if(online)void sync('upgrade',{slot,rank})
    else {
      save({equipment:equipment.map((v,i)=>i===slot?rank:v)})
      notify(parts[slot]+' · Cấp '+rank)
    }
  }
  function open(i: number) {
    select(-1)
    if(i!==1 || page!==1){ filter(0); find('') }
    go(i)
    window.scrollTo(0, 0)
  }
  function play(i: number, fromClass: string | null = null) {
    assigned(fromClass)
    level(i)
    open(i < 0 ? 2 : 6)
  }
  const day = (n: number) =>
    new Date(Date.now() - 86400000 * n).toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' })
  const [, tick] = useState(0)
  React.useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 60000)
    return () => clearInterval(t)
  }, [])
  let streak = 0
  while (p.days.includes(day(streak))) streak++
  function finish(i: number, n: number, source: string) {
    if (online) {
      void sync('win', { level: i, stars: n, ...(assignment ? { task: assignment, source } : {}) })
    } else {
      const s = Array.from({ length: lessons.length }, (_, k) => p.stars[k] || 0)
      s[i] = Math.max(n, s[i] || 0)
      save({
        stars: s,
        gold: p.gold + (!p.stars[i] ? 10 : 0) + (!streak ? 5 : 0),
        days: [...new Set([...p.days, day(0)])],
      })
    }
  }
  const first = Math.min(worlds.length - 3, Math.floor(current / 5))
  const upcoming = Math.min(lessons.length-1,current)
  const plain = (s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('đ','d')
  const visible = worlds.map((w,i)=> (!route || (route===1?i<10:route===2?i>=10:i*5<=limit(i*5))) &&
    plain([w,topics[i],...lessons.slice(i*5,i*5+5).map(l=>l[0])].join(' ')).includes(plain(search.trim())))
  const cards = (
    <div className="cards">
      {worlds.map((w, i) => {
        if (page ? !visible[i] : (i < first || i >= first + 3)) return null
        const locked = i * 5 > limit(i * 5),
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
              style={scenery(i)}
            >
              <span>{i >= 10 ? tiers[i - 10] : 'VÙNG ' + String(i + 1).padStart(2, '0')}</span>
              {!locked && <b className="worldState">{done===5?<CheckCircle2/>:<Play fill="currentColor"/>}</b>}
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
    <div className={"screen screen-"+page} onClickCapture={e=>{
      unlock()
      if((e.target as Element).closest('button')&&!controls.current?.contains(e.target as Node))cue('tap')
    }}>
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
                aria-current={page===i?"page":undefined}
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
            <div className="audioMenu" ref={controls}>
              <button title="Âm thanh" aria-label="Âm thanh" aria-expanded={audioOpen} onClick={()=>panel(!audioOpen)}>
                {p.sound&&(music||effects||speech)? <Volume2/>:<VolumeX/>}
              </button>
              {audioOpen&&<div className="mixer">
                <button aria-pressed={p.sound} onClick={toggleAudio}>{p.sound?'Tắt tất cả':'Bật âm thanh'}</button>
                <h3>Âm thanh</h3>
                <small>{audioZone<0?'Chọn một vùng để nghe nhạc.':titles[audioZone]+(bossTrack?' · Boss':'')}</small>
                <label>Nhạc nền <b>{music}%</b>
                  <input type="range" min="0" max="100" aria-label="Nhạc nền" value={music} onChange={e=>{
                    volume(+e.target.value);localStorage.cqMusic=e.target.value
                  }}/>
                </label>
                <label>Hiệu ứng <b>{effects}%</b>
                  <input type="range" min="0" max="100" aria-label="Hiệu ứng" value={effects} onChange={e=>{
                    intensity(+e.target.value);localStorage.cqEffects=e.target.value
                  }} onPointerUp={()=>cue('step')}/>
                </label>
                <label>Giọng nói <b>{speech}%</b>
                  <input type="range" min="0" max="100" aria-label="Giọng nói" value={speech} onChange={e=>{
                    voiceLevel(+e.target.value);localStorage.cqVoice=e.target.value
                  }}/>
                </label>
                <label className="autoVoice"><input type="checkbox" checked={automatic} onChange={e=>{
                  autoplay(e.target.checked);localStorage.cqAutoVoice=e.target.checked?'on':'off'
                }}/>Tự đọc lời thoại</label>
              </div>}
            </div>
            <button title="Hồ sơ" className="profile" onClick={() => open(4)}>
              <b>{portrait ? <img src={portrait} alt="Robot" /> : avatars[p.avatar]}</b>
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
        {notice && (
          <div className="rewardtoast" role="status">
            <Burst/><Gift/> {notice}
          </div>
        )}
        <div className="userbar">
          <button className="daily" onClick={() => open(8)}>
            <Gift />
            {p.checkins?.includes(day(0)) ? 'Đổi quà' : 'Điểm danh'} · 💎 {gems(p)}
          </button>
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
        {page === 8 && <Rewards {...{ p, today: day(0), claim, redeem, open }} />}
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
        {movie!==null&&<Prologue mode={typeof movie==='number'?movie:movie==='ending'?'ending':'opening'} portrait={portrait??bot(0,0,p.skin)} volume={p.sound&&automatic?speech:0} start={movie==='start'} close={()=>{
          localStorage.cqPrologue='seen'
          screen(null)
          if(movie==='start')play(upcoming)
          else if(page===9){
            if(typeof movie==='number')play(movie*5)
            else open(1)
          }
        }}/>}
        {page === 0 && (
          <>
            <div className="hero">
              <div className="sparkSky" aria-hidden="true">{Array.from({length:12},(_,i)=><i key={i} style={{left:48+(i*31)%49+'%',top:6+(i*17)%86+'%',animationDelay:-i*.31+'s'}}/>)}</div>
              <div className="tag">
                <span /> HỌC PYTHON QUA TRÒ CHƠI <span />
              </div>
              <h1>
                CODE <em>QUEST</em>
              </h1>
              <p>{count===lessons.length?'Bạn đã chinh phục cả 16 vùng đất!':count?worlds[Math.floor(upcoming/5)]+' · '+lessons[upcoming][0]:'Viết lệnh đầu tiên, đưa robot qua 16 vùng đất.'}</p>
              <button className="gold big" onClick={() => !count&&!localStorage.cqPrologue?screen('start'):play(upcoming)}>
                <Play fill="currentColor" />
                {count === lessons.length ? 'Chơi lại Boss' : count ? 'Tiếp tục chơi' : 'Bắt đầu chơi'}
                <ArrowRight />
              </button>
            </div>
            <div className="saga"><span>✦ Trái Tim Sao · {fragments}/16 mảnh</span>
              <button className="link" onClick={()=>screen('replay')}>▶ Phim mở đầu</button></div>
            {fragments===16&&<div className="talk">{ending} <button onClick={()=>screen('ending')}>Xem phim kết thúc</button></div>}
            <div className="dashboard">
              <div className="stats">
                <div><Compass/><div><small>Tiến độ</small><b>{count}/{lessons.length} màn</b><progress max={lessons.length} value={count}/></div></div>
                <div><Zap/><div><small>Kinh nghiệm</small><b>{xp} XP</b></div></div>
                <div><Star/><div><small>Sao đạt được</small><b>{stars}/240</b></div></div>
                <div><Flame/><div><small>Liên tiếp</small><b>{streak} ngày</b></div></div>
              </div>
              <button onClick={()=>play(Math.min(training,79))}><Rocket/><span>Luyện tập<small>{tiers[Math.min(5,Math.floor((training-50)/5))]}</small></span><ChevronRight/></button>
              <button onClick={()=>open(4)}><Palette/><span>Tạo hình nhân vật<small>Kho robot</small></span><ChevronRight/></button>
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
              <p>
                Hai lộ trình độc lập · 10 vùng phiêu lưu và 6 vùng luyện tập. Vượt Boss thứ năm để mở
                vùng tiếp theo.
              </p>
              <div className="mapTools">
                <div>{['Tất cả','Phiêu lưu','Luyện tập','Đã mở'].map((name,i)=><button key={i} aria-pressed={route===i} onClick={()=>filter(i)}>{name}</button>)}</div>
                <label><Search/><input type="search" aria-label="Tìm vùng hoặc bài học" placeholder="Tìm vùng hoặc bài học" value={search} onChange={e=>find(e.target.value)}/></label>
              </div>
              {!search.trim()&&route!==3&&<>
                <Journey key={route} route={route} portrait={portrait??bot(0,0,p.skin)} stars={p.stars} limit={limit}
                  enter={i=>{select(i);window.scrollTo(0,0)}}/>
                <h3>{route===0?'Tất cả 16 vùng đất':'Danh sách vùng'}</h3>
              </>}
              {!visible.some(Boolean)&&<article>Không có bài phù hợp. <button onClick={()=>{filter(0);find('')}}>Xóa bộ lọc</button></article>}
              {cards}
            </>
          ) : (
            <>
              <button onClick={() => select(-1)}>← Bản đồ</button>
              <h2>{worlds[zone]}</h2>
              <div className="zoneBanner" style={scenery(zone)}><img src={portrait??bot(0,0,p.skin)} alt="Robot"/><strong>{topics[zone]}</strong></div>
              <div className="talk">Chương {zone+1} · {chapters[zone][0]} <button className="listen" onClick={()=>screen(zone)}>Xem phim chuyển vùng</button></div>
              {lessons.map(
                ([name], i) =>
                  Math.floor(i / 5) === zone && (
                    <button key={i} className="mission" disabled={i > limit(i)} onClick={() => play(i)}>
                      {i % 5 === 4 ? '👾 BOSS' : (i % 5) + 1} · {name}
                      <span className="ml-auto text-yellow-300">{'★'.repeat(p.stars[i] || 0)}</span>
                      {i > limit(i) ? <LockKeyhole /> : <ChevronRight />}
                    </button>
                  ),
              )}
            </>
          ))}
        {(page === 2 || page === 6) && (
          <Suspense fallback="Đang mở trình soạn thảo…">
            <Game
              key={draftKey}
              speech={p.sound?speech:0}
              automatic={automatic}
              initial={drafts.current[draftKey]}
              onDraft={(code:string)=>{drafts.current[draftKey]=code}}
              back={()=>{if(assignment)open(5);else{open(1);select(Math.floor(id/5))}}}
              id={id}
              color={colors[p.skin]}
              equipment={equipment}
              newCore={!p.stars[id]&&count<70&&(count+1)%5===0}
              fragments={fragments}
              firstClear={!p.stars[id]}
              portrait={portrait??bot(0,0,p.skin)}
              milestone={!p.stars[id] && milestones.includes(count + 1) ? count + 1 : 0}
              finish={finish}
              assignment={assignment}
              next={(finale:boolean)=>{
                if(assignment)return open(5)
                if(finale){open(9);screen('ending');return}
                if(id===lessons.length-1)return open(1)
                if(id%5===4){open(9);screen((id+1)/5);return}
                play(id+1)
              }}
            />
          </Suspense>
        )}
        {page === 3 && (
          <>
            <h2>Cửa hàng & kho robot</h2>
            <Workshop gear={equipment} count={count} upgrade={upgrade}/>
            <button onClick={() => open(8)}>Đổi pha lê lấy phụ kiện</button>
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
            <Studio {...{ p, save, open }} />
            <div className="cards">
              <article>
                <h3>{p.name}</h3>
                {avatars.map((a, i) => (
                  <button
                    key={i}
                    className={p.look == null && i === p.avatar ? 'active' : ''}
                    onClick={() => save({ avatar: i, look: null })}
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
            <School refreshGold={()=>void sync('load',{})} teacher={p.teacher} play={(t) => play(t.level!, t.id)} />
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
