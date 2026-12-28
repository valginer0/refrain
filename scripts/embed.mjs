// node scripts/embed.mjs in.json out.bin : embeds an array of strings
import { pipeline, env } from '@huggingface/transformers'
import fs from 'node:fs'
env.allowRemoteModels = false; env.localModelPath = new URL('../public/models/', import.meta.url).pathname
const T = JSON.parse(fs.readFileSync(process.argv[2])), f = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', { dtype: 'q8' })
const o = T.map((_, i) => i).sort((a, b) => T[a].length - T[b].length), E = new Float32Array(T.length * 384), t = Date.now()
for (let k = 0; k < o.length; k += 64) { const ix = o.slice(k, k + 64), r = await f(ix.map(i => T[i]), { pooling: 'mean', normalize: true }); ix.forEach((i, j) => E.set(r.data.subarray(j * 384, j * 384 + 384), i * 384)) }
fs.writeFileSync(process.argv[3], Buffer.from(E.buffer)); console.log(T.length, 'in', (Date.now() - t) / 1000, 's')
