import { loadPyodide } from './py/pyodide.mjs'
const send = self.postMessage.bind(self)
const py = await loadPyodide({
  indexURL: new URL('./py/', location.href).href,
  jsglobals: Object.create(null),
})
onmessage = ({ data }) => {
  try {
    py.globals.set('source', data.code)
    py.globals.set('stdin_text', data.stdin || '')
    py.globals.set('fixtures', JSON.stringify(data.tests))
    send(
      JSON.parse(
        py.runPython(`
import json, io, contextlib, traceback, ast, sys
class Output(io.StringIO):
    def write(self,s):
        if self.tell()+len(s)>5000: raise ValueError("Quá nhiều ký tự")
        return super().write(s)
def run_case(inputs):
    actions=[]
    def act(a):
        if len(actions)>=100: raise ValueError("Tối đa 100 hành động")
        actions.append(a)
    env=dict(move_forward=lambda:act("F"),turn_right=lambda:act("R"),turn_left=lambda:act("L"))
    stream=io.StringIO(stdin_text)
    def read_input(prompt=""):
        print(prompt,end="")
        line=stream.readline()
        if not line: raise EOFError("Hãy thêm một dòng dữ liệu vào ô đầu vào")
        return line.rstrip("\\r\\n")
    env["input"]=read_input
    out=Output()
    error=""
    nodes=[]
    try:
        tree=ast.parse(source,"main.py")
        for n in ast.walk(tree):
            nodes.append(type(n).__name__)
            if isinstance(n,ast.If) and n.orelse: nodes.append("Else")
            if isinstance(n,ast.Call): nodes.append(getattr(n.func,"id",getattr(n.func,"attr","")))
        exec(inputs,env)
        previous=sys.stdin
        try:
            sys.stdin=stream
            with contextlib.redirect_stdout(out):
                exec(compile(tree,"main.py","exec"),env)
        finally:
            sys.stdin=previous
    except BaseException as e:
        line=getattr(e,"lineno",None) or next((f.lineno for f in reversed(traceback.extract_tb(e.__traceback__)) if f.filename=="main.py"),1)
        error=f"Dòng {line} · {type(e).__name__}: {e}"
    return dict(output=out.getvalue().rstrip(),actions=actions,error=error,nodes=nodes)
cases=json.loads(fixtures)
result=run_case(cases[0][0] if cases else "")
result["feedback"]=""
if not result["error"] and cases and result["output"]==cases[0][1]:
    for inputs,expected,*route in cases[1:]:
        test=run_case(inputs)
        if test["error"] or test["output"]!=expected or (route and "".join(test["actions"])!=route[0]):
            detail=test["error"] or (f"Cần in: {expected!r}. Kết quả: {test['output']!r}" if test["output"]!=expected else "Kiểm tra thứ tự các lệnh robot.")
            result["feedback"]=f"Thử lại với {inputs}. {detail}"
            break
json.dumps(result)
`),
      ),
    )
  } catch (e) {
    send({ error: String(e) })
  }
}
send('ready')
