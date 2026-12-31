import CodeKeys from './CodeKeys'
import type { ReactCodeMirrorRef } from '@uiw/react-codemirror'
import { Examples, Report, type Attempt, type Evaluation } from './TestCases'
import React, { useEffect, useRef, useState } from 'react'
import CodeMirror from '@uiw/react-codemirror'
import { python } from '@codemirror/lang-python'
import { Play, Square, Send } from 'lucide-react'
import { db, rpc, type Task, date } from './School'
export async function judge(body:object):Promise<Evaluation>{
  const {data,error}=await db.functions.invoke('judge',{body})
  if(error||!data)throw Error('Không nhận được điểm từ máy chủ. Kiểm tra kết nối và thử lại.')
  if(data.reason)throw Error(({slow:'Hãy chờ 2 giây trước khi nộp lại.',closed:'Phòng thi đã đóng.',expired:'Đã hết hạn nộp.',graded:'Giáo viên đã chấm bài.'} as Record<string,string>)[data.reason]||'Không thể nộp bài này.')
  return data
}
const extensions = [python()]
export default function Homework({
  task,
  initial,
  back,
  match,
}: {
  task: Task
  initial: string
  back: () => void
  match?: {
    team?: boolean
    closed: boolean
    submit: (source: string) => Promise<Evaluation>
    draft: (code: string) => void
    busy: (v: boolean) => void
  }
}) {
  const [result, grade] = useState<Evaluation | null>(null),
    [progress, status] = useState('')
  const editor = useRef<ReactCodeMirrorRef>(null)
  const [code, set] = useState(initial),
    [stdin, input] = useState(''),
    [log, show] = useState('Sẵn sàng.'),
    [running, run] = useState(false),
    [sending, send] = useState(false),
    [error, warn] = useState('')
  const cancel = useRef<null | (() => void)>(null)
  const live = useRef(true)
  useEffect(() => {
    live.current = true
    return () => {
      live.current = false
      cancel.current?.()
    }
  }, [])
  function executeOnce(text: string): Promise<Attempt> {
    return new Promise((resolve, reject) => {
      const w = new Worker('./run.js', { type: 'module' })
      let timer = 0
      function end() {
        clearTimeout(timer)
        w.terminate()
        cancel.current = null
      }
      function abort(message: string) {
        end()
        reject(new Error(message))
      }
      cancel.current = () => abort('Đã dừng. Chưa gửi bài.')
      w.onerror = () => abort('Không tải được Python. Vui lòng thử lại.')
      timer = window.setTimeout(() => abort('Tải Python quá lâu. Hãy thử lại.'), 120000)
      w.onmessage = ({ data }) => {
        if (data === 'ready') {
          clearTimeout(timer)
          w.postMessage({ code, tests: [], stdin: text && !text.endsWith('\n') ? text + '\n' : text })
          timer = window.setTimeout(() => {
            end()
            resolve({ output: '', error: 'Quá thời gian 3 giây.' })
          }, 3000)
        } else {
          end()
          if (typeof data?.output !== 'string' && typeof data?.error !== 'string')
            return reject(new Error('Không đọc được kết quả Python.'))
          resolve({
            output: (data.output || '').replaceAll('\u0000', '�'),
            error: (data.error || '').replaceAll('\u0000', '�').slice(0, 600),
          })
        }
      }
    })
  }
  async function execute() {
    run(true)
    warn('')
    show('Đang tải Python…')
    try {
      const a = await executeOnce(stdin)
      show([a.output, a.error].filter(Boolean).join('\n') || '(Không có nội dung in)')
    } catch (e: any) {
      show(e.message)
    } finally {
      run(false)
    }
  }
  async function submit() {
    if (!code.trim() || code.length > 20000) return warn('Hãy nhập từ 1 đến 20.000 ký tự mã Python.')
    match?.busy(true)
    send(true)
    warn('')
    grade(null)
    try {
      status(task.tests?.length?'Đang chấm trên máy chủ…':'Đang lưu…')
      const data = match ? await match.submit(code)
        : task.tests?.length ? await judge({task:task.id,source:code})
        : await rpc('submit',{task:task.id,source:code})
      if (!live.current) return
      if (data.report?.length) {
        grade(data)
        window.scrollTo(0, 0)
      } else back()
    } catch (e: any) {
      warn(e.message)
    } finally {
      match?.busy(false)
      send(false)
      status('')
    }
  }
  if (result)
    return (
      <div className="school">
        {!match?.team&&<button onClick={back}>{match ? '← Danh sách bài thi' : '← Về lớp học'}</button>}
        <article className="mt-4">
          <h2>{task.caption} · Đã nộp</h2>
          <Report tests={task.tests} result={result} />
          {!match?.closed && <button onClick={() => grade(null)}>Sửa bài và thử lại</button>}
        </article>
      </div>
    )
  return (
    <div className="school">
      {!match?.team&&<button
        disabled={sending}
        onClick={() => {
          if (match || code === initial || confirm('Rời bài và bỏ các sửa đổi chưa nộp?')) back()
        }}
      >
        {match ? '← Danh sách bài thi' : '← Về lớp học'}
      </button>}
      <div className="homework mt-4">
        <article>
          <h2>{task.caption}</h2>
          <small>{task.due ? 'Hạn nộp · ' + date(task.due) : 'Không giới hạn thời gian'}</small>
          <p className="whitespace-pre-wrap">{task.instructions}</p>
          {!!task.tests?.length && <small>Chạy thử trên máy. Khi nộp, máy chủ chấm bằng Micro-Monty (Python cơ bản, 8 MiB mỗi test, giới hạn tính toán). Một số thư viện và cú pháp nâng cao có thể không dùng được.</small>}
          <Examples tests={task.tests} fill={input} />
          <label>
            Đầu vào cho input()
            <textarea
              rows={5}
              value={stdin}
              placeholder="Mỗi giá trị trên một dòng"
              onChange={(e) => input(e.target.value)}
            />
          </label>
          <small>
            {match?.team?'Mỗi lần nộp sai có thể làm cả đội mất máu. Hãy chạy thử trước khi nộp.':match
              ? 'Điểm được tính khi máy chủ nhận đủ kết quả test. Hãy nộp sớm.'
              : 'Giáo viên xem được mã nguồn và kết quả các test khi nộp bài.'}{' '}
            Không ghi mật khẩu hoặc thông tin cá nhân. Hãy đọc mã trước khi chạy.
          </small>
        </article>
        <article>
          <h3>Python · main.py</h3>
          <CodeKeys editor={editor} disabled={running||sending}/>
          <CodeMirror
            ref={editor}
            value={code}
            extensions={extensions}
            theme="dark"
            height="310px"
            editable={!running && !sending}
            onChange={(text) => {
              set(text)
              match?.draft(text)
            }}
          />
          <div className="flex flex-wrap gap-2 my-4">
            <button disabled={running || sending} onClick={execute}>
              <Play />
              Chạy
            </button>
            <button
              disabled={!running}
              onClick={() => cancel.current?.()}
            >
              <Square />
              Dừng
            </button>
            <button disabled={running || sending || match?.closed} className="gold" onClick={submit}>
              <Send />
              {match?.closed ? (match.team?'Đã giải':'Hết giờ') : sending ? progress : 'Nộp bài'}
            </button>
          </div>
          {error && <p role="alert">{error}</p>}Console<pre>{log}</pre>
        </article>
      </div>
    </div>
  )
}
