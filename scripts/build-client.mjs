// 把 client-src/ 下的源码片段按文件名顺序拼接为单文件 client.js（DSH Web Client 模块格式）。
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const srcDir = join(root, 'client-src')
const files = readdirSync(srcDir).filter(f => f.endsWith('.js')).sort()

let body = ''
for (const file of files) {
  body += `\n// ===== ${file} =====\n`
  body += readFileSync(join(srcDir, file), 'utf8')
  body += '\n'
}

const out = `/* dsh-workflow-orchestrator · Web 客户端 bundle（由 scripts/build-client.mjs 从 client-src/ 生成，请勿手改） */
window.__ModuleLoader__.load({
  id: 'dsh-workflow-orchestrator',
  factory(require) {
    var React = require('react')
    var h = React.createElement
    var useState = React.useState
    var useEffect = React.useEffect
    var useRef = React.useRef
    var useMemo = React.useMemo
    var useCallback = React.useCallback
${body}
    return { name: 'dsh-workflow-orchestrator', inject: ['slots', 'layout'], apply: apply }
  },
})
`

writeFileSync(join(root, 'client.js'), out)
console.log(`client.js written: ${out.length} bytes, ${files.length} source files: ${files.join(', ')}`)
