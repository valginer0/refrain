// node --experimental-strip-types scripts/build-example.ts writing.(txt|json) [name]
// Prints the refrains found in any writing. With a name, also saves them as an example for the site.
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { entries, units, hideNames, refrains, INNER, ROUTINE } from '../src/engine.ts'
const [file, name] = process.argv.slice(2), raw = fs.readFileSync(file, 'utf8')
const es = file.endsWith('.json') ? JSON.parse(raw) : entries(raw), U = units(es)
fs.mkdirSync('data', { recursive: true })
fs.writeFileSync(`data/${process.pid}-in.json`, JSON.stringify([...INNER, ...ROUTINE, ...U.map(u => hideNames(u.text))]))
execFileSync('node', ['scripts/embed.mjs', `data/${process.pid}-in.json`, `data/${process.pid}-out.bin`])
const b = fs.readFileSync(`data/${process.pid}-out.bin`), F = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), p = (INNER.length + ROUTINE.length) * 384
const V = F.slice(p), R = refrains(U, V, F.slice(0, p), { limit: 3000 })
console.log(es.length, 'entries', U.length, 'sentences')
for (const r of R) { console.log(`#${r.id} ${r.kind} x${r.periods} [${r.score}] ${r.title.slice(0, 130)}`) }
if (name) {
  // Project Gutenberg prints pounds as L300.
  const pounds = (s: string) => name === 'pepys' ? s.replace(/\bL(\d)/g, '£$1') : s
  const q = new Int8Array(V.length), dir = `public/examples/${name}`; fs.mkdirSync(dir, { recursive: true })
  for (let i = 0; i < V.length; i++) q[i] = Math.max(-127, Math.min(127, Math.round(V[i] * 400)))
  // Left out of the public example by hand: Pepys on women he pressed himself on.
  const shown = R.filter(r => !r.title.includes('had her lips'))
  fs.writeFileSync(`${dir}/refrains.json`, JSON.stringify(shown.slice(0, name === 'pepys' ? 20 : 14).map(r => ({ ...r, title: pounds(r.title), lines: r.lines.map(l => ({ ...l, text: pounds(l.text) })) }))))
  fs.writeFileSync(`${dir}/sentences.json`, JSON.stringify(U.map(u => [u.date, pounds(u.text)])))
  fs.writeFileSync(`${dir}/vectors.bin`, Buffer.from(q.buffer))
}
