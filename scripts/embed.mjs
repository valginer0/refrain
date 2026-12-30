// node scripts/embed.mjs in.json out.bin : embeds an array of strings
import { pipeline, env } from '@huggingface/transformers'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
env.allowRemoteModels = false; env.localModelPath = fileURLToPath(new URL('../public/models/', import.meta.url))
const T = JSON.parse(fs.readFileSync(process.argv[2])), f = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', { dtype: 'q8' })
// One sentence at a time, like the site, so the same text always gives the same numbers.
const E = new Float32Array(T.length * 384), t = Date.now()
for (let i = 0; i < T.length; i++) E.set((await f(T[i], { pooling: 'mean', normalize: true })).data, i * 384)
fs.writeFileSync(process.argv[3], Buffer.from(E.buffer)); console.log(T.length, 'in', (Date.now() - t) / 1000, 's')
