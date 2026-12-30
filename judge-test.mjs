import {readFileSync,readdirSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {Runtime,run,sessionOptions} from '@micro-monty/wasm/core'
import assert from 'node:assert/strict'

// Use the pinned local binary and the same execution code as the Edge Function.
const root='node_modules/@micro-monty/wasm/guests/'
const bytes=readFileSync(root+readdirSync(root).find(x=>x.endsWith('.wasm')))
const source=readFileSync('judge.ts','utf8').split('const url=Deno.env')[0].replace(/^.*import .*$/m,'')
const execute=Function('Runtime','run','sessionOptions','fetch',stripTypeScriptTypes(source)+'\nreturn execute')(Runtime,run,sessionOptions,async()=>new Response(bytes))
assert.deepEqual(await execute('print(int(input())+int(input()))','101\n202'),{output:'303\n',error:''})
assert.equal((await execute('while True: pass','')).error,'Vượt giới hạn tính toán')
assert.ok((await execute('print(1/0)','')).error)
assert.ok((await execute('print(missing_name)','')).error)
assert.equal((await execute('print(sum(map(int,input().split())))','2 3 4')).output,'9\n')
console.log('PASS Python arithmetic, input, limits and errors')
