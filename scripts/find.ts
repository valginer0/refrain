import fs from 'node:fs'
import { refrains, INNER, ROUTINE } from '../src/engine.ts'
const U = JSON.parse(fs.readFileSync('data/units.json','utf8')), b = fs.readFileSync('data/emb.bin'), F = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))
const p = (INNER.length + ROUTINE.length) * 384, t = Date.now()
const R = refrains(U, F.slice(p), F.slice(0, p), { threshold: +(process.argv[2] ?? .5), limit: +(process.argv[3] ?? 5000) }); console.log((Date.now() - t) / 1000, 's')
fs.writeFileSync('data/refrains.json', JSON.stringify(R))
for (const r of R) { console.log(`\n#${r.id} ${r.kind} x${r.periods} ${r.first}..${r.last} [${r.score}] "${r.title}"`); const s = [...r.lines].sort((a, b) => b.sim - a.sim).slice(0, 3).sort((a, b) => a.date < b.date ? -1 : 1); for (const l of s) console.log('  ', l.date, l.text.slice(0, 105)) }
