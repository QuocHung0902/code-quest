import React, { useEffect, useRef, useState } from 'react'
import CodeMirror from '@uiw/react-codemirror'
import { python } from '@codemirror/lang-python'
import { Play, Square, Send } from 'lucide-react'
import { rpc, type Task, date } from './School'
const extensions = [python()]
export default function Homework({
  task,
  initial,
  back,
}: {
  task: Task
  initial: string
  back: () => void
}) {
  const [code, set] = useState(initial),
    [stdin, input] = useState(''),
    [log, show] = useState('Sẵn sàng.'),
    [running, run] = useState(false),
    [sending, send] = useState(false),
    [error, warn] = useState('')
  const worker = useRef<Worker | null>(null),
    timer = useRef(0)
  function clear() {
    worker.current?.terminate()
    clearTimeout(timer.current)
  }
  useEffect(() => clear, [])
  function stop(text: string) {
    clear()
    run(false)
    show(text)
  }
  function execute() {
    clear()
    run(true)
    show('Đang tải Python…')
    const w = (worker.current = new Worker('./run.js', { type: 'module' }))
    w.onerror = () => stop('Không tải được Python.')
    timer.current = window.setTimeout(() => stop('Tải Python quá lâu. Vui lòng thử lại.'), 120000)
    w.onmessage = ({ data }) => {
      clearTimeout(timer.current)
      if (data === 'ready') {
        show('Đang chạy…')
        w.postMessage({ code, tests: [], stdin: stdin ? stdin + '\n' : '' })
        timer.current = window.setTimeout(() => stop('Đã dừng sau 3 giây.'), 3000)
      } else stop([data.output, data.error].filter(Boolean).join('\n') || '(Không có nội dung in)')
    }
  }
  async function submit() {
    if (!code.trim() || code.length > 20000) return warn('Hãy nhập từ 1 đến 20.000 ký tự mã Python.')
    send(true)
    warn('')
    try {
      await rpc('submit', { task: task.id, source: code })
      back()
    } catch (e: any) {
      warn(e.message)
    } finally {
      send(false)
    }
  }
  return (
    <div className="school">
      <button
        disabled={sending}
        onClick={() => {
          if (code === initial || confirm('Rời bài và bỏ các sửa đổi chưa nộp?')) back()
        }}
      >
        ← Về lớp học
      </button>
      <div className="homework mt-4">
        <article>
          <h2>{task.caption}</h2>
          <small>{task.due ? 'Hạn nộp · ' + date(task.due) : 'Không giới hạn thời gian'}</small>
          <p className="whitespace-pre-wrap">{task.instructions}</p>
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
            Chỉ mã nguồn được gửi cho giáo viên. Không ghi mật khẩu hoặc thông tin cá nhân. Hãy đọc mã
            trước khi chạy.
          </small>
        </article>
        <article>
          <h3>Python · main.py</h3>
          <CodeMirror
            value={code}
            extensions={extensions}
            theme="dark"
            height="310px"
            editable={!running && !sending}
            onChange={set}
          />
          <div className="flex flex-wrap gap-2 my-4">
            <button disabled={running || sending} onClick={execute}>
              <Play />
              Chạy
            </button>
            <button disabled={!running} onClick={() => stop('Đã dừng.')}>
              <Square />
              Dừng
            </button>
            <button disabled={running || sending} className="gold" onClick={submit}>
              <Send />
              {sending ? 'Đang nộp…' : 'Nộp bài'}
            </button>
          </div>
          {error && <p role="alert">{error}</p>}Console<pre>{log}</pre>
        </article>
      </div>
    </div>
  )
}
