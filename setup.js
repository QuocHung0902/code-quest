import { mkdirSync, copyFileSync } from 'node:fs'
mkdirSync('public/py', { recursive: true })
for (const f of [
  'pyodide.mjs',
  'pyodide.asm.mjs',
  'pyodide.asm.wasm',
  'python_stdlib.zip',
  'pyodide-lock.json',
])
  copyFileSync('node_modules/pyodide/' + f, 'public/py/' + f)
