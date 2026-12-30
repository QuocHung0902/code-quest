import React, { useState } from 'react'
import { Gift, Gem, CalendarCheck, Check, LockKeyhole } from 'lucide-react'
export const milestones = [1, 5, 10, 20, 30, 40, 50, 60, 70, 80]
export const costs = [0, 1, 3, 5, 8, 12, 15]
const names = ['Không đội', 'Mầm xanh', 'Tai mèo', 'Vương miện', 'Tai thỏ', 'Sừng rồng', 'Vành sao']
const hues = ['#39eaff', '#ffa742', '#e587ff', '#8afca9', '#ff668c', '#fcf467']
const hats = [
  '<path d="M60 37V21" stroke="#bed6fa" stroke-width="5"/><circle cx="60" cy="18" r="7" fill="ACC"/>',
  '<path d="M60 39 Q60 11 35 12Q33 29 60 31Q85 31 86 6Q62 7 60 26" fill="#78ed62" stroke="#269f66" stroke-width="3"/>',
  '<path d="M20 46L23 10L49 32 M71 32L97 10L100 46" fill="#ff90c8" stroke="BODY" stroke-width="7" stroke-linejoin="round"/>',
  '<path d="M33 34L27 8L48 21L60 4L72 21L93 8L87 34Z" fill="#ffcf33" stroke="#fff39b" stroke-width="3"/><circle cx="60" cy="24" r="5" fill="#ff525f"/>',
  '<g fill="#ff9bd2" stroke="BODY" stroke-width="6"><ellipse cx="43" cy="22" rx="10" ry="19"/><ellipse cx="77" cy="22" rx="10" ry="19"/></g>',
  '<path d="M35 39 Q10 33 18 4 Q20 27 51 22L60 8L69 22Q100 27 102 4Q110 33 85 39" fill="#ff613e" stroke="#ffa84f" stroke-width="4"/>',
  '<ellipse cx="60" cy="18" rx="40" ry="9" fill="none" stroke="#fff372" stroke-width="5"/><path d="M78 5L81 15L91 18L81 21L78 31L75 21L65 18L75 15Z" fill="white"/>',
]
export function bot(look: number, hat: number, skin: number) {
  const accent = hues[look % 6],
    face = Math.floor(look / 6) % 4,
    shape = Math.floor(look / 24)
  const eyes = [
    'M42 53v8m36-8v8',
    'M34 59q8-14 16 0m20 0q8-14 16 0',
    'M36 51l12 6-12 6M84 51l-12 6 12 6',
    'M42 52v9m29-4h14',
  ]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
 <defs><linearGradient id="metal" x2="0" y2="1"><stop stop-color="white"/><stop offset=".35" stop-color="BODY"/><stop offset="1" stop-color="#8597cc"/></linearGradient></defs>
 <g stroke="#13254f" stroke-width="3" fill="url(#metal)">
 <rect x="34" y="71" width="52" height="41" rx="16"/>
 <rect x="16" y="83" width="19" height="25" rx="9" transform="rotate(23 25 95)"/><rect x="85" y="83" width="19" height="25" rx="9" transform="rotate(-23 94 95)"/>
 <rect x="7" y="43" width="106" height="26" rx="9" fill="ACC"/>
 <rect x="16" y="28" width="88" height="55" rx="${[24, 10, 33][shape]}" />
 <rect x="24" y="37" width="72" height="38" rx="${[17, 6, 21][shape]}" fill="#08142f"/>
 </g>
 <g fill="none" stroke="ACC" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="${eyes[face]}"/><path d="M54 64q6 7 12 0" stroke-width="3"/></g>
 <path d="M35 81Q60 92 85 81L82 91Q60 100 38 91Z" fill="ACC"/>
 <path d="M51 97l-6 4 6 4m18-8 6 4-6 4m-7-9-4 10" stroke="#172e59" stroke-width="3" fill="none"/>${hats[hat] || hats[0]}</svg>`
  return (
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
      svg
        .replaceAll('BODY', ['#edf5ff', '#ffbd42', '#ed91ff', '#8affbf'][skin])
        .replaceAll('ACC', accent),
    )
  )
}
export function gems(p: any) {
  const n = (p.checkins || []).length
  return (
    n +
    3 * Math.floor(n / 7) +
    3 * milestones.filter((m) => p.stars.filter(Boolean).length >= m).length -
    (p.gear || [0]).reduce((a: number, g: number) => a + costs[g], 0)
  )
}
export function Studio({ p, save, open }: any) {
  const [v, set] = useState<number>(p.look ?? 0),
    [hat, wear] = useState<number>(p.hat || 0)
  const face = Math.floor(v / 6) % 4,
    shape = Math.floor(v / 24)
  return (
    <article className="studio">
      <div className="mirror">
        <img src={bot(v, hat, p.skin)} alt="Robot cá nhân" />
        <strong>{p.name}</strong>
      </div>
      <div>
        <h3>Tạo hình robot</h3>
        {['Màu đèn', 'Biểu cảm', 'Kiểu đầu', 'Phụ kiện'].map((label, i) => (
          <div key={i} className="choices">
            <small>{label}</small>
            {[
              hues,
              ['Tươi tỉnh', 'Vui vẻ', 'Quyết tâm', 'Nháy mắt'],
              ['Bo tròn', 'Vuông', 'Bầu dục'],
              names,
            ][i].map((x, j) => {
              if (i === 3 && !(p.gear || [0]).includes(j)) return null
              return (
                <button
                  key={j}
                  aria-label={i ? x : 'Màu đèn ' + (j + 1)}
                  aria-pressed={[v % 6, face, shape, hat][i] === j}
                  onClick={() =>
                    i === 3 ? wear(j) : set(v + [1, 6, 24][i] * (j - [v % 6, face, shape][i]))
                  }
                >
                  {i ? x : <i style={{ background: x }} />}
                </button>
              )
            })}
          </div>
        ))}
        <button
          className="gold mt-4"
          disabled={p.look === v && p.hat === hat}
          onClick={() => save({ look: v, hat })}
        >
          {p.look === v && p.hat === hat ? 'Đã lưu tạo hình' : 'Lưu tạo hình'}
        </button>
        <button className="link ml-4" onClick={() => open(8)}>
          Đổi phụ kiện
        </button>
      </div>
    </article>
  )
}
export function Rewards({ p, today, claim, redeem, open }: any) {
  const dates: string[] = p.checkins || [],
    n = dates.length,
    done = dates.includes(today),
    total = p.stars.filter(Boolean).length
  const cycle = n % 7 || (done && n ? 7 : 0)
  return (
    <div className="rewards">
      <div className="row">
        <h2>
          <Gift />
          Trạm quà tặng
        </h2>
        <button onClick={() => open(4)}>Tạo hình</button>
      </div>
      <div className="prizegrid">
        <article>
          <h3>
            <CalendarCheck />
            Điểm danh · {n} ngày
          </h3>
          <p>Nhận 5 vàng và 1 pha lê mỗi ngày. Cứ 7 lượt được thêm 3 pha lê, không cần liên tiếp.</p>
          <div className="week">
            {Array.from({ length: 7 }, (_, i) => (
              <div key={i} className={i < cycle ? 'collected' : ''}>
                <small>Ngày {i + 1}</small>
                {i < cycle ? <Check /> : <Gem />}+{i === 6 ? 4 : 1}
              </div>
            ))}
          </div>
          <button className="gold" disabled={done} onClick={claim}>
            {done ? 'Đã nhận hôm nay' : 'Điểm danh nhận thưởng'}
          </button>
          <small className="mt-4">Làm mới lúc 0 giờ Việt Nam · Thưởng học tập tính riêng.</small>
        </article>
        <article>
          <h3>🏅 Mốc vượt màn · {total}/80</h3>
          <p>Mỗi mốc tự cộng 3 pha lê vào kho. Chơi lại một màn không tăng số mốc.</p>
          <div className="steps">
            {milestones.map((m) => (
              <div key={m} className={total >= m ? 'collected' : ''}>
                {total >= m ? <Check /> : <LockKeyhole />}
                {m}
              </div>
            ))}
          </div>
          <progress value={total} max="80" />
          <small>
            {total === 80
              ? 'Đã nhận toàn bộ mốc'
              : 'Còn ' + (milestones.find((m) => m > total)! - total) + ' màn tới mốc tiếp theo'}
          </small>
        </article>
      </div>
      <div className="row">
        <h2>
          <Gem />
          {gems(p)} pha lê
        </h2>
        <small>Đổi quà trong game</small>
      </div>
      <div className="cards">
        {names.slice(1).map((name, index) => {
          const i = index + 1,
            owned = (p.gear || [0]).includes(i)
          return (
            <article className="gift" key={i}>
              <img src={bot(p.look ?? 0, i, p.skin)} alt={name} />
              <div>
                <h3>{name}</h3>
                <button
                  disabled={(p.hat === i && p.look != null) || (!owned && gems(p) < costs[i])}
                  onClick={() => redeem(i)}
                >
                  {owned
                    ? p.hat === i && p.look != null
                      ? 'Đang đội'
                      : 'Trang bị'
                    : 'Đổi · ' + costs[i] + ' 💎'}
                </button>
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
