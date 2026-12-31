import React,{useState} from 'react'
import {cue} from './soundtrack'
import './guardians.css'

// Skill, accent, projectile, counter puzzle, choices, correct index, tactical note.
export const skills:[string,string,string,string,string[],number,string][]=[
 ['Xung nhiễu','#5af1dd','⌁','Tín hiệu cần hai chữ hoa. Chọn lệnh đúng.',['print("Ok")','print("OK")'],1,'Giữ nguyên chữ hoa và kiểm tra thứ tự rẽ.'],
 ['Lưới biến số','#cc98ff','✳','range(3) tạo bao nhiêu lượt?',['3','4'],0,'Vòng lặp đếm từ 0 và dừng trước 3.'],
 ['Hơi thở rực lửa','#ff805b','🔥','Muốn cộng trước khi nhân, chọn biểu thức nào?',['a+b*10','(a+b)*10'],1,'Đặt phép cộng trong ngoặc để tập trung sát thương.'],
 ['Cổng phân thân','#6bf0ff','◇','Có thẻ và pin bằng 5. Cổng nào mở?',['A','B'],0,'Xét điều kiện chặt hơn trước khi xét nhánh tiếp theo.'],
 ['Sóng dung nham','#ffb04b','♨','Vòng while cần gì để thoát?',['Biến đếm thay đổi','In số liên tục'],0,'Đừng làm mất giá trị ban đầu của số bước.'],
 ['Ảo ảnh phản chiếu','#60d3ff','◐','Chuỗi nào đối xứng sau khi bỏ khoảng trắng và đổi về chữ thường?',['A b c','A b a'],1,'Chuẩn hóa chuỗi rồi so sánh với bản đảo ngược.'],
 ['Ấn lãng quên','#ffdb6c','♛','Một tên có hai lượt 2 và 3. Tổng là bao nhiêu?',['3','5'],1,'Cộng vào giá trị cũ thay vì ghi đè.'],
 ['Búa bánh răng','#f7a361','⚙','Lệnh nào gửi kết quả về nơi gọi hàm?',['return','print'],0,'Phân biệt giá trị trả về và nội dung in ra.'],
 ['Bẫy chia đôi','#ffe19b','△','Dãy tăng dần, mục tiêu nhỏ hơn phần tử giữa. Tìm tiếp ở đâu?',['Nửa phải','Nửa trái'],1,'Loại cả vị trí giữa khi đã biết nó không khớp.'],
 ['Bão lệnh lỗi','#ff68a1','⚡','Gặp mã lệnh lạ thì làm gì?',['Bỏ qua','Dừng toàn bộ'],0,'Chỉ tính bước tiến từ lệnh hợp lệ.'],
 ['Lốc hạt giống','#b5ed69','❧','Ba ô, mỗi ô gieo hai hạt. Đã dùng mấy hạt?',['6','5'],0,'Tính số hạt đã gieo trước rồi trừ khỏi lượng ban đầu.'],
 ['Vực thủy triều','#81beff','≈','Ở độ sâu 30, vùng nước nào bắt đầu?',['GIỮA','SÂU'],1,'Kiểm tra riêng hai mốc 10 và 30.'],
 ['Mưa bào tử','#ffa2d2','●','Chuỗi FRLF có mấy bước tiến?',['4','2'],1,'Chỉ tăng bộ đếm khi rô bốt thực sự tiến.'],
 ['Bão cát cổ tự','#f7cc68','✧','A và B cùng tần suất cao nhất. Chọn ký tự nào?',['A','B'],0,'Khi hòa, ưu tiên ký tự nhỏ hơn theo bảng chữ cái.'],
 ['Băng nứt','#9efaff','❄','Dãy 1, 2, 2 có đoạn tăng nghiêm ngặt dài nhất bằng mấy?',['2','3'],0,'Hai giá trị bằng nhau sẽ ngắt đoạn tăng.'],
 ['Hố xoáy hấp dẫn','#be9dff','✦','Để tới một ô bên trong ma trận, chọn chi phí nào?',['Lớn hơn','Nhỏ hơn'],1,'So sánh chi phí từ trên và từ trái trước khi cộng giá trị ô hiện tại.']
]

export function Guardian({region:r}:{region:number}){
 const accent=skills[r][1],ink='#101330',gold='#ffd66a'
 const pair=(part:React.ReactNode)=><>{part}<g transform="translate(120 0) scale(-1 1)">{part}</g></>
 const eyes=(y=58)=><g transform={'translate(0 '+(y-58)+')'}>
   <rect x="32" y="44" width="56" height="28" rx="13" fill={ink}/>
   {pair(<path d="M39 51L55 57L51 64H43Z" fill={accent} stroke="none"/>)}
 </g>
 const crown=<path d="M33 40L26 10L47 24L60 4L73 24L94 10L87 40Z" fill={gold}/>
 const gem=<path d="M60 12L69 25L60 37L51 25Z" fill="#fff2aa"/>
 const designs=[
  <>{pair(<><path d="M50 50Q13 15 6 53Q-3 91 47 78Z" fill="#a1f4ff"/><path d="M47 39L30 13M24 76L10 92M47 88L37 106"/><circle cx="30" cy="13" r="7"/></>)}<ellipse cx="60" cy="65" rx="33" ry="40"/><path d="M34 78H86M40 90H80" strokeWidth="8"/>{eyes(54)}</>,
  <>{pair(<path d="M48 44L25 20L6 42M40 55L19 43L4 66M40 68L16 67L8 92M42 80L26 89L23 108" fill="none" stroke={accent} strokeWidth="7"/>)}<circle cx="60" cy="48" r="37" fill="#7047ba"/><circle cx="60" cy="72" r="31"/>{eyes(70)}{pair(<circle cx="47" cy="43" r="5" fill="white"/>)}</>,
  <>{pair(<><path d="M47 47L6 22L15 50L4 85L43 73Z" fill="#c03951"/><path d="M32 45L21 5L54 36" fill={gold}/></>)}<path d="M24 49L60 15L96 49L82 91L60 106L38 91Z"/>{eyes(54)}<rect x="36" y="72" width="48" height="24" rx="10" fill="#ffbf70"/>{pair(<circle cx="49" cy="82" r="3"/>)}</>,
  <>{pair(<path d="M22 91H7V28L33 8V30L22 40Z"/>)}<path d="M60 7L94 33V82L60 107L26 82V33Z" fill="#2476b3"/>{gem}{eyes()}<path d="M48 82L60 92L72 82" fill="none" stroke={accent}/></>,
  <>{[0,1,2,3].map(i=><ellipse key={i} cx={35+i*10} cy={90-i*12} rx="30" ry="15" fill={i%2?accent:'#c54e2d'}/>)}<path d="M36 64L23 23L46 34L63 5L78 30L101 18L93 68Z"/>{eyes(51)}</>,
  <>{pair(<path d="M15 99L94 32L103 33L98 48L25 106Z" fill="#e0faff"/>)}<circle cx="60" cy="64" r="35" fill="#efbe82"/>{eyes(60)}<path d="M13 39Q28 39 33 20Q60-2 87 20Q92 39 107 39L96 51H24Z" fill="#31335e"/><path d="M48 25L72 39M48 39L72 25" stroke="white"/><circle cx="74" cy="60" r="12" fill={ink}/></>,
  <>{pair(<path d="M34 56L10 103L60 91" fill="#a63c81"/>)}<path d="M30 29H90V74L60 108L30 74Z" fill="#7b488d"/>{crown}{eyes()}<path d="M45 79H75L60 101Z" fill="white"/></>,
  <>{pair(<><rect x="4" y="40" width="30" height="53" rx="7"/><path d="M14 40V16H26V40" fill="#8a92b1"/></>)}<rect x="27" y="20" width="66" height="83" rx="12" fill="#656d91"/>{eyes(48)}<circle cx="60" cy="81" r="14"/><path d="M47 81H73M60 68V94"/></>,
  <>{pair(<path d="M44 40L9 10L17 62L5 90L46 79Z" fill="#ebb651"/>)}<path d="M26 49L60 10L94 49L81 86L60 106L39 86Z" fill="#318b9a"/>{eyes()}<path d="M49 74H71L60 87Z" fill={gold}/>{gem}</>,
  <>{pair(<path d="M35 40L7 6L12 53L2 80L30 72L19 105L50 89" fill="#99308a"/>)}<path d="M60 4L99 54L83 98L60 83L37 98L21 54Z"/>{eyes()}<path d="M53 12L64 27L55 32L69 44" fill="none" stroke="#fff"/></>,
  <>{pair(<><path d="M38 61Q-1 68 7 21Q46 28 38 61Z" fill="#6ea944"/><path d="M36 80Q2 71 9 102Q41 106 36 80Z"/></>)}<ellipse cx="60" cy="67" rx="33" ry="36"/>{crown}{eyes(63)}<path d="M51 82Q60 92 69 82" fill="none"/></>,
  <>{[0,1,2,3].map(i=><g key={i}>{pair(<path d={'M'+(38+i*6)+' 69q-4 '+(12+i*6)+' -'+(29-i*7)+' '+(5+i*9)} stroke={accent} strokeWidth="8" fill="none"/>)}</g>)}<ellipse cx="60" cy="45" rx="39" ry="37" fill="#8656dc"/>{eyes(48)}<circle cx="60" cy="69" r="7"/></>,
  <><rect x="33" y="37" width="54" height="66" rx="20" fill="#ffefdc"/>{eyes(74)}<path d="M6 57Q9 11 60 6Q111 11 114 57Q60 67 6 57Z" fill="#df4782"/>{pair(<circle cx="33" cy="38" r="9" fill="white"/>)}<circle cx="60" cy="22" r="10" fill="white"/></>,
  <><path d="M12 30L32 8H88L108 30L93 62L110 100H10L27 62Z"/>{[34,50,66,82].map(y=><path key={y} d={'M20 '+y+'H100'} stroke="#286392" strokeWidth="8"/>)}<path d="M32 30H88V74L60 99L32 74Z" fill={gold}/>{eyes()}{gem}</>,
  <>{pair(<circle cx="28" cy="25" r="17" fill="white"/>)}<path d="M14 61L28 25L60 15L92 25L106 61L91 94L60 106L29 94Z" fill="#def6ff"/>{eyes(54)}<ellipse cx="60" cy="80" rx="21" ry="16"/><path d="M50 74H70L60 84Z" fill={ink}/></>,
  <><circle cx="60" cy="56" r="44" fill="#432078" stroke={accent}/>{pair(<ellipse cx="60" cy="56" rx="60" ry="20" transform="rotate(40 60 56)" fill="none" stroke="#ffd872" strokeWidth="3"/>)}<circle cx="60" cy="56" r="23"/><circle cx="60" cy="56" r="13" fill={ink}/><circle cx="65" cy="51" r="5" fill="white" stroke="none"/></>
 ]
 return <svg className="enemy" viewBox="0 0 120 112" aria-hidden="true"><g fill={accent} stroke={ink} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">{designs[r]}</g></svg>
}

export function Counter({region,onGuard}:{region:number;onGuard:()=>void}){
 const [name,color,,question,options,answer,note]=skills[region]
 const [wrong,miss]=useState(false)
 return <div className="counter" style={{borderColor:color}}>
   <b style={{color}}>{name} · Phản đòn</b>
   <p>{question}</p>
   {options.map((o,i)=><button key={o} onClick={()=>{
     if(i===answer){cue('reward');onGuard()}else{miss(true);cue('hit')}
   }}>{o}</button>)}
   <small role="status">{wrong?'Thử lại nhé. '+note:'Chọn đúng để hóa giải chiêu và nhận chỉ dẫn. Không trừ sao.'}</small>
 </div>
}
