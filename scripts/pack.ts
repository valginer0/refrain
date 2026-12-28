// Prepares the example: refrains, all sentences, and their vectors squeezed to one byte per number.
import fs from 'node:fs'
import { INNER, ROUTINE } from '../src/engine.ts'
const U = JSON.parse(fs.readFileSync('data/units.json','utf8')), R = JSON.parse(fs.readFileSync('data/refrains.json','utf8'))
const b = fs.readFileSync('data/emb.bin'), F = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)).slice((INNER.length + ROUTINE.length) * 384)
const q = new Int8Array(F.length); for (let i = 0; i < F.length; i++) q[i] = Math.max(-127, Math.min(127, Math.round(F[i] * 400)))
fs.writeFileSync('public/pepys/refrains.json', JSON.stringify(R.slice(0, 20)))
fs.writeFileSync('public/pepys/sentences.json', JSON.stringify(U.map((u: any) => [u.date, u.text])))
fs.writeFileSync('public/pepys/vectors.bin', Buffer.from(q.buffer))
