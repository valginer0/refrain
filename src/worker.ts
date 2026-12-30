import { units, entries, dateInName, hideNames, refrains, INNER, ROUTINE, type Unit } from './engine'

const team: Worker[] = []
const waiting = new Map<number, { ok: (v: Float32Array) => void; no: (e: Error) => void }>()
let ticket = 0
function hire() {
  const w = new Worker(new URL('./embedder.ts', import.meta.url), { type: 'module' })
  w.onmessage = ({ data: m }) => { const p = waiting.get(m.id); waiting.delete(m.id); m.error ? p?.no(new Error(m.error)) : p?.ok(m.v) }
  w.onerror = () => { for (const p of waiting.values()) p.no(new Error('the model could not start')); waiting.clear() }
  return w
}
const send = (w: Worker, texts: string[]) => new Promise<Float32Array>((ok, no) => { waiting.set(++ticket, { ok, no }); w.postMessage({ id: ticket, texts }) })

async function embed(T: string[], tick?: (f: number) => void) {
  const small = ((navigator as any).deviceMemory ?? 8) < 4
  const size = T.length < 200 ? 1 : Math.max(1, Math.min(small ? 2 : 4, (navigator.hardwareConcurrency || 2) - 1))
  const E = new Float32Array(T.length * 384), B = 32
  const o = T.map((_, i) => i).sort((a, b) => T[a].length - T[b].length), jobs: number[][] = []
  for (let k = 0; k < o.length; k += B) jobs.push(o.slice(k, k + B))
  const all = jobs.length; let done = 0
  const work = async (w: Worker) => {
    for (let ix = jobs.pop(); ix; ix = jobs.pop()) {
      const v = await send(w, ix.map(i => T[i]))
      ix.forEach((i, j) => E.set(v.subarray(j * 384, j * 384 + 384), i * 384))
      tick?.(++done / all)
    }
  }
  // Start helpers one after another. The first downloads the model, the rest find it in the browser's cache.
  // Started together, they download it several times over, and Chrome can fail the download.
  const running: Promise<void>[] = []
  for (let k = 0; k < size && jobs.length; k++) {
    if (!team[k]) {
      const w = hire()
      try { await send(w, ['ready']) } catch (e) { w.terminate(); if (!team.length) throw e; break }
      team.push(w)
    }
    const job = work(team[k]); job.catch(() => {}); running.push(job)
  }
  await Promise.all(running)
  return E
}

let pool: { text: string[]; date: string[]; V: Float32Array | Int8Array } | null = null

async function open(name: string) {
  const [s, v] = await Promise.all([fetch(`/examples/${name}/sentences.json`).then(r => r.json()), fetch(`/examples/${name}/vectors.bin`).then(r => r.arrayBuffer())])
  return { date: s.map((x: string[]) => x[0]), text: s.map((x: string[]) => x[1]), V: new Int8Array(v) }
}

self.onmessage = async ({ data: m }: MessageEvent) => {
  try {
    if (m.type === 'find') {
      const es = (m.docs as { name: string; text: string }[]).flatMap(d => entries(d.text, dateInName(d.name)))
      es.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0)
      let U: Unit[] = units(es)
      const total = U.length
      if (total < 40) return postMessage({ type: 'few', total })
      const cap = 12000
      if (total > cap) U = U.filter((_, i) => Math.floor(i * cap / total) !== Math.floor((i - 1) * cap / total))
      const t0 = performance.now()
      postMessage({ type: 'progress', step: 'load', f: 0 })
      const all = await embed([...INNER, ...ROUTINE, ...U.map(u => hideNames(u.text))], f => postMessage({ type: 'progress', step: 'read', f, n: U.length }))
      const p = (INNER.length + ROUTINE.length) * 384, V = all.slice(p)
      const R = refrains(U, V, all.slice(0, p), { limit: 3000 }, f => postMessage({ type: 'progress', step: 'find', f }))
      // With nothing found the page keeps showing the earlier writing, so searches must stay with it too.
      if (R.length) pool = { date: U.map(u => u.date), text: U.map(u => u.text), V }
      postMessage({ type: 'found', refrains: R, sentences: U.length, total, entries: es.length, seconds: (performance.now() - t0) / 1000 })
    } else if (m.type === 'ask') {
      const P = m.example ? (shelf[m.example] ??= await open(m.example)) : pool
      if (!P) return postMessage({ type: 'hits', hits: [], turn: m.turn })
      const q = await embed([hideNames(m.q)]), S = new Float32Array(P.text.length)
      const scale = P.V instanceof Int8Array ? 400 : 1
      for (let i = 0; i < S.length; i++) { let s = 0; for (let k = 0, x = i * 384; k < 384; k++) s += q[k] * P.V[x + k]; S[i] = s / scale }
      const seen = new Set<string>()
      const hits = [...S.keys()].sort((a, b) => S[b] - S[a]).filter(i => S[i] > .4 && !seen.has(P.text[i]) && seen.add(P.text[i])).slice(0, 5)
        .map(i => ({ date: P.date[i], text: P.text[i], sim: S[i] })).sort((a, b) => a.date < b.date ? -1 : 1)
      postMessage({ type: 'hits', hits, turn: m.turn })
    }
  } catch (e) { postMessage({ type: 'error', message: String((e as Error)?.message ?? e) }) }
}
const shelf: Record<string, any> = {}
