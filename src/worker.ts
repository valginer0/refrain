import embedder from './embedder?worker&url'
import { hire } from './hire'
import { units, entries, dayFirst, dateInName, hideNames, refrains, INNER, ROUTINE, type Unit } from './engine'

/** One copy of the model. If it breaks, only its own work fails, and it is never used again. */
class Reader {
  w = hire(embedder)
  dead = false
  waiting = new Map<number, { ok: (v: Float32Array) => void; no: (e: Error) => void }>()
  ticket = 0
  constructor() {
    this.w.onmessage = ({ data: m }) => { const p = this.waiting.get(m.id); this.waiting.delete(m.id); if (m.error) { this.stop(); p?.no(new Error(m.error)) } else p?.ok(m.v) }
    // Without preventDefault the error would travel on and stop the whole reader.
    this.w.onerror = e => { e.preventDefault(); this.stop(); for (const p of this.waiting.values()) p.no(new Error('the model could not start')); this.waiting.clear() }
  }
  send(texts: string[]) { return new Promise<Float32Array>((ok, no) => { this.waiting.set(++this.ticket, { ok, no }); this.w.postMessage({ id: this.ticket, texts }) }) }
  stop() { this.dead = true; this.w.terminate() }
}
let team: Reader[] = []
const home = new URL('/', import.meta.url).href // this worker's own address is a blob

async function embed(T: string[], tick?: (f: number) => void) {
  const small = ((navigator as any).deviceMemory ?? 8) < 4
  const size = T.length < 200 ? 1 : Math.max(1, Math.min(small ? 2 : 4, (navigator.hardwareConcurrency || 2) - 1))
  const E = new Float32Array(T.length * 384), B = 32
  const o = T.map((_, i) => i).sort((a, b) => T[a].length - T[b].length), jobs: number[][] = []
  for (let k = 0; k < o.length; k += B) jobs.push(o.slice(k, k + B))
  const all = jobs.length; let done = 0
  let broke: unknown
  // If a copy breaks, its batch goes back on the pile for the others, and it is not used again.
  const work = async (w: Reader) => {
    for (let ix = jobs.pop(); ix; ix = jobs.pop()) {
      let v: Float32Array
      try { v = await w.send(ix.map(i => T[i])) } catch (e) { broke = e; w.stop(); jobs.push(ix); return }
      ix.forEach((i, j) => E.set(v.subarray(j * 384, j * 384 + 384), i * 384))
      tick?.(++done / all)
    }
  }
  // Start helpers one after another. The first downloads the model, the rest find it in the browser's cache.
  // Started together, they download it several times over, and Chrome can fail the download.
  team = team.filter(w => !w.dead)
  const running: Promise<void>[] = []
  for (let k = 0; k < size && jobs.length; k++) {
    if (!team[k]) {
      const w = new Reader()
      // Too little memory for another copy is fine as long as one is working.
      try { await w.send(['ready']) } catch (e) { w.stop(); broke = e; break }
      team.push(w)
    }
    running.push(work(team[k]))
  }
  await Promise.all(running)
  // A batch can be handed back after the others have finished.
  for (const w of team) if (jobs.length && !w.dead) await work(w)
  if (jobs.length) throw broke
  return E
}

let pool: { text: string[]; date: string[]; V: Float32Array | Int8Array } | null = null

async function open(name: string) {
  const get = async (f: string) => { const r = await fetch(`${home}examples/${name}/${f}`); if (!r.ok) throw new Error('the example could not be loaded'); return r }
  const [s, v] = await Promise.all([get('sentences.json').then(r => r.json()), get('vectors.bin').then(r => r.arrayBuffer())])
  return { date: s.map((x: string[]) => x[0]), text: s.map((x: string[]) => x[1]), V: new Int8Array(v) }
}

// One request at a time, so that two never start the model twice.
let line = Promise.resolve()
self.onmessage = ({ data: m }: MessageEvent) => { line = line.then(() => answer(m)) }

async function answer(m: any) {
  try {
    if (m.type === 'find') {
      const docs = m.docs as { name: string; text: string }[], dmy = docs.some(d => dayFirst(d.text))
      const es = docs.flatMap(d => entries(d.text, dateInName(d.name), dmy))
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
      if (!P) throw new Error('your writing is no longer loaded. Please find your refrains again')
      const q = await embed([hideNames(m.q)]), S = new Float32Array(P.text.length)
      const scale = P.V instanceof Int8Array ? 400 : 1
      for (let i = 0; i < S.length; i++) { let s = 0; for (let k = 0, x = i * 384; k < 384; k++) s += q[k] * P.V[x + k]; S[i] = s / scale }
      const seen = new Set<string>()
      const hits = [...S.keys()].sort((a, b) => S[b] - S[a]).filter(i => S[i] > .4 && !seen.has(P.text[i]) && seen.add(P.text[i])).slice(0, 5)
        .map(i => ({ date: P.date[i], text: P.text[i], sim: S[i] })).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0)
      postMessage({ type: 'hits', hits, turn: m.turn })
    }
  } catch (e) { postMessage({ type: 'error', of: m.type, turn: m.turn, message: String((e as Error)?.message ?? e) }) }
}
const shelf: Record<string, any> = {}
