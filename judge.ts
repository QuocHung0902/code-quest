import { Runtime, run, sessionOptions } from 'npm:@micro-monty/wasm@0.0.6/core'

async function loadEngine() {
  const url = 'https://cdn.jsdelivr.net/npm/@micro-monty/wasm@0.0.6/guests/mm_wasm_guest_codemode_bundle.wasm'
  const bytes = await (await fetch(url)).arrayBuffer()
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)), x=>x.toString(16).padStart(2,'0')).join('')
  if(hash !== 'ce82a9176be07656fb2ee5ff17c52f3fc60819e88886b06366cc0c0dc7f79b68') throw Error('engine')
  return Runtime.create(new Uint8Array(bytes))
}
let engine: ReturnType<typeof loadEngine> | undefined
async function execute(source:string, stdin:string) {
  const runtime = await (engine ??= loadEngine().catch(e=>{engine=undefined;throw e}))
  const session = runtime.session(sessionOptions({limits:{memory:8<<20}}))
  const lines=stdin.replaceAll('\r\n','\n').split('\n')
  if(lines.at(-1)==='') lines.pop()
  let output=''
  session.setOutput((stream,text)=>{
    if(stream==='stdout') output+=text
    if(output.length>5000) throw Error('output')
  })
  session.define({name:'',functions:[{name:'input',params:[{name:'prompt',default:''}]}]})
  session.setupDone()
  try {
    const result=await run(session,source,{tools:{input:({args})=>{
      output+=String(args[0]??'')
      if(output.length>5000 || !lines.length) throw Error('EOF')
      return lines.shift()!
    }},fuelBudget:300000})
    const error=result.kind==='complete'?'':result.kind==='error'?result.progress.error.typeName:'Vượt giới hạn tính toán'
    return {output:output.replaceAll('\0','�'),error}
  } catch {return {output:'',error:'Vượt giới hạn hoặc lỗi Python'}}
}
const url=Deno.env.get('SUPABASE_URL')!
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info'}
Deno.serve(async req=>{
  if(req.method==='OPTIONS') return new Response('ok',{headers})
  const reply=(body:unknown,status=200)=>Response.json(body,{status,headers})
  if(req.method!=='POST')return reply({},405)
  try {
    const auth=await fetch(url+'/auth/v1/user',{headers:{apikey:key,Authorization:req.headers.get('Authorization')||''}})
    if(!auth.ok)return reply({},401)
    const actor=(await auth.json()).id
    const {source,task,room,game,index}=await req.json()
    if(!actor||typeof source!=='string'||source.length>20000||!source.trim())return reply({},400)
    const payload=game?{room,game,index,source}:{task,source}
    async function rpc(outputs?:unknown[]){
      const res=await fetch(url+'/rest/v1/rpc/judge_submission',{method:'POST',
        headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
        body:JSON.stringify({actor,payload,outputs})})
      const data=await res.json()
      if(!res.ok)throw Error(data.message)
      return data
    }
    const inputs=await rpc()
    if(!Array.isArray(inputs)||!inputs.length||inputs.length>10)return reply({},400)
    const outputs=[]
    for(const input of inputs)outputs.push(await execute(source,input))
    return reply(await rpc(outputs))
  }catch(e){
    const reason=e instanceof Error?e.message:''
    if(['expired','closed','slow','graded','denied'].includes(reason))return reply({reason})
    return reply({},503)
  }
})
