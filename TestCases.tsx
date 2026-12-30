import React, { useState } from 'react'
import { Plus, Trash2, CheckCircle2, XCircle } from 'lucide-react'
export type Example = { input: string; expected: string; hidden?: boolean }
export type Attempt = { output: string; error: string }
export type Evaluation = { auto_score: number; report: (Attempt & { passed: boolean })[] }
export function Editor() {
  const [ids, set] = useState<number[]>([])
  return (
    <div className="tests">
      <h3>Bộ test · {ids.length}/10</h3>
      <small>
        {ids.length
          ? 'Chấm tự động theo số test đúng, chia đều 10 điểm. Test ẩn chỉ báo đúng hoặc sai cho học sinh.'
          : 'Chưa có test. Giáo viên sẽ chấm thủ công.'}
      </small>
      {ids.map((id, i) => (
        <div className="testbox" key={id}>
          <div className="flex items-center justify-between">
            <b>Test {i + 1}</b>
            <label style={{display:'flex',alignItems:'center',gap:6}}><input style={{width:'auto'}} type="checkbox" name={'hidden'+i}/>Test ẩn</label>
            <button
              type="button"
              aria-label={'Xóa test ' + (i + 1)}
              onClick={() => set(ids.filter((x) => x !== id))}
            >
              <Trash2 />
              Xóa
            </button>
          </div>
          <div className="testgrid">
            <label>
              Đầu vào
              <textarea
                className="font-mono"
                name="testIn"
                maxLength={4000}
                rows={3}
                placeholder="Mỗi dòng cho một lần input()"
              />
            </label>
            <label>
              Đầu ra mong đợi
              <textarea
                className="font-mono"
                name="testOut"
                maxLength={5000}
                rows={3}
                placeholder="Nhập chính xác nội dung cần in"
              />
            </label>
          </div>
        </div>
      ))}
      <button
        type="button"
        disabled={ids.length >= 10}
        onClick={() => set([...ids, Math.max(0, ...ids) + 1])}
      >
        <Plus />
        Thêm test
      </button>
      {ids.length > 0 && (
        <small>
          Ô trống nghĩa là không có dữ liệu. So sánh từng dòng, phân biệt hoa thường và bỏ khoảng trắng ở
          cuối toàn bộ kết quả. Máy chủ chạy Python cơ bản với giới hạn tính toán và bộ nhớ.
        </small>
      )}
    </div>
  )
}
export function Examples({ tests, fill }: { tests: Example[]; fill?: (text: string) => void }) {
  if (!tests?.length) return null
  return (
    <details className="tests">
      <summary>{tests.filter(t=>!t.hidden).length} công khai · {tests.filter(t=>t.hidden).length} test ẩn · Chấm trên máy chủ</summary>
      {tests.map((test, i) => test.hidden && test.input===undefined ? <div key={i} className="testbox">Test {i+1} · Ẩn</div> : (
        <div className="testbox" key={i}>
          <b>Test {i + 1}{test.hidden?' · Ẩn':''}</b>
          <small>Đầu vào</small>
          <pre>{test.input || '(trống)'}</pre>
          <small>Đầu ra mong đợi</small>
          <pre>{test.expected || '(trống)'}</pre>
          {fill && (
            <button type="button" onClick={() => fill(test.input)}>
              Dùng đầu vào này
            </button>
          )}
        </div>
      ))}
    </details>
  )
}
export function Report({ tests, result }: { tests: Example[]; result: Evaluation }) {
  if (!result?.report?.length) return null
  return (
    <div className="tests report">
      <h3>Điểm tự động · {result.auto_score}/10</h3>
      <p>
        Đạt {result.report.filter((x) => x.passed).length}/{tests.length} test
      </p>
      {result.report.map((a, i) => tests[i]?.hidden ? <details key={i} className={a.passed?'pass':'fail'}><summary>Test {i+1} · Ẩn · {a.passed?'Đúng':'Chưa đạt'}</summary>Chỉ hiển thị kết quả kiểm tra.</details> : (
        <details key={i} open={!a.passed} className={a.passed ? 'pass' : 'fail'}>
          <summary>
            {a.passed ? <CheckCircle2 /> : <XCircle />} Test {i + 1} ·{' '}
            {a.passed ? 'Đúng' : a.error ? 'Lỗi' : 'Sai kết quả'}
          </summary>
          <small>Đầu vào</small>
          <pre>{tests[i].input || '(trống)'}</pre>
          <div className="testgrid">
            <div>
              <small>Mong đợi</small>
              <pre>{tests[i].expected || '(trống)'}</pre>
            </div>
            <div>
              <small>Thực tế</small>
              <pre>{a.output || '(trống)'}</pre>
            </div>
          </div>
          {a.error && <pre className="text-orange-300">{a.error}</pre>}
        </details>
      ))}
    </div>
  )
}
