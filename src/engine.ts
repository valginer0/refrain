// Refrain's engine. Pure functions, no DOM, no network: the same code runs in the
// browser worker and in the script that prepares the Pepys example.

export interface Unit { date: string; text: string; seq: number }
export interface Line { date: string; text: string; sim: number }
export interface Refrain {
  id: number
  title: string
  lines: Line[]
  periods: number
  first: string
  last: string
  kind: 'refrain' | 'anniversary'
  day?: string
  years?: number
  score: number
}

const MONTHS = 'january february march april may june july august september october november december'.split(' ')
const monthOf = (s: string) => MONTHS.findIndex(m => m.startsWith(s.toLowerCase().slice(0, 3))) + 1
const iso = (y: number, m: number, d: number) =>
  y > 1399 && y < 2100 && m >= 1 && m <= 12 && d >= 1 && d <= new Date(Date.UTC(y, m, 0)).getUTCDate()
    ? `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : ''

const MON = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)'
const LEAD = '^[\\s#>*_\\-\\[(]*(?:(?:Mon|Tues?|Wed(?:nes)?|Thu(?:rs)?|Fri|Sat(?:ur)?|Sun)(?:day)?\\.?,?\\s+)?'

/** 5/12/2023 is May 12 or December 5. One 25/12/2023 anywhere in the text settles it. */
export const dayFirst = (raw: string) => [...raw.matchAll(new RegExp(LEAD + '(\\d{1,2})/(\\d{1,2})/\\d{4}(?!\\d)', 'gim'))].some(m => +m[1] > 12 && +m[1] <= 31 && +m[2] >= 1 && +m[2] <= 12)

/** A date at the start of a line (a diary heading), or null */
export function dateAtStart(line: string, dmy = false): { date: string; rest: string } | null {
  const tries: [RegExp, (m: RegExpMatchArray) => string][] = [
    [new RegExp(LEAD + '(\\d{4})[-/.](\\d{1,2})[-/.](\\d{1,2})(?!\\d)(?:T[\\d:.]+(?:Z|[+-]\\d{2}:?\\d{2})?)?', 'i'), m => iso(+m[1], +m[2], +m[3])],
    [new RegExp(LEAD + `(${MON})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})(?!\\d)`, 'i'), m => iso(+m[3], monthOf(m[1]), +m[2])],
    [new RegExp(LEAD + `(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MON})\\.?,?\\s+(\\d{4})(?!\\d)`, 'i'), m => iso(+m[3], monthOf(m[2]), +m[1])],
    [new RegExp(LEAD + '(\\d{1,2})/(\\d{1,2})/(\\d{4})(?!\\d)', 'i'), m => dmy || +m[1] > 12 ? iso(+m[3], +m[2], +m[1]) : iso(+m[3], +m[1], +m[2])],
  ]
  for (const [re, f] of tries) {
    const m = line.match(re)
    if (m) { const date = f(m); if (date) return { date, rest: line.slice(m[0].length).replace(/^[\s\])*_:.,–—-]+/, '') } }
  }
  return null
}

export function dateInName(name: string): string {
  const m = name.match(/(?<!\d)(\d{4})[-_. ]?(\d{2})[-_. ]?(\d{2})(?!\d)/)
  return m ? iso(+m[1], +m[2], +m[3]) : ''
}

/** Many diaries print the year once and then only "January 10." */
function dateWithoutYear(line: string, year: number): { date: string; rest: string } | null {
  let m = line.match(new RegExp(LEAD + `(${MON})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?=[\\]_*)]*(?:[.,:;–—-]|\\s*$))`, 'i')), date = m ? iso(year, monthOf(m[1]), +m[2]) : ''
  if (!date) { m = line.match(new RegExp(LEAD + `(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MON})(?=[\\]_*)]*(?:[.,:;–—-]|\\s*$))`, 'i')); date = m ? iso(year, monthOf(m[2]), +m[1]) : '' }
  return m && date ? { date, rest: line.slice(m[0].length).replace(/^[\s\])*_:.,–—-]+/, '') } : null
}

/** Split raw writing into dated entries. Undated text keeps date '', one entry per paragraph. */
export function entries(raw: string, fallback = '', dmy = dayFirst(raw)): { date: string; text: string }[] {
  const out: { date: string; text: string }[] = []
  let date = fallback, buf: string[] = [], year = +fallback.slice(0, 4)
  const flush = () => { const text = buf.join('\n').trim(); if (date) { if (text) out.push({ date, text }) } else for (const p of text.split(/\n\s*\n/)) if (p.trim()) out.push({ date, text: p.trim() }); buf = [] }
  for (const line of raw.replace(/\r/g, '').split('\n')) {
    const y = line.match(/^[\s#*_[(]*(1[5-9]\d\d|20\d\d)[\s.*_\])]*$/)
    if (y) { flush(); year = +y[1]; date = ''; continue }
    const d = dateAtStart(line, dmy) ?? (year ? dateWithoutYear(line, year) : null)
    if (d) { flush(); year = +d.date.slice(0, 4); date = d.date; if (d.rest) buf.push(d.rest) } else buf.push(line)
  }
  flush()
  return out
}

const ABBR = /\b(Mr|Mrs|Ms|Dr|St|Capt|Coll|Prof|Sir [A-Z]|e\.g|i\.e|etc|vs)\./g

/** "Things I Want To Say About Headings" is a title, not a thought. */
const heading = (s: string) => { const w = s.match(/[A-Za-z][A-Za-z'’]*/g) ?? []; return w.filter(x => /^[A-Z]/.test(x)).length > w.length * .8 }

/** Sentences in which the writer speaks about themselves. */
export function units(es: { date: string; text: string }[]): Unit[] {
  const out: Unit[] = []
  es.forEach((e, seq) => {
    const t = e.text.replace(/\s*\n\s*\n\s*/g, '. ').replace(/\s+/g, ' ').replace(ABBR, '$1\u0001')
    for (let s of t.split(/(?<=[.;!?:])\s+/)) {
      s = s.replace(/^[\s,.;:—–-]+|[\s,.;:—–-]+$/g, '').replace(/\u0001/g, '.')
      const n = s.split(' ').length
      if (n >= 6 && n <= 40 && !heading(s) && /\b(I|[Mm]e|[Mm]y|[Mm]yself)\b/.test(s)) out.push({ date: e.date, text: s, seq })
    }
  })
  return out
}

/** Names pull sentences together because of who is in them, not what is felt. Hide them. */
export function hideNames(s: string): string {
  return s.split(' ').map((w, i) =>
    i > 0 && /^[“‘"'(]*(?:[A-Z][a-zé]|[A-HJ-Z][.,]?$)/.test(w) && !/^[“‘"'(]*(God|Lord|Christmas|I['’])/.test(w) ? 'someone' : w)
    .join(' ').replace(/\b(Mr|Mrs|Ms|Dr|Sir|Lady|Lord)\.?( [A-Z])? (?=someone)/g, '').replace(/someone(?:,? (?:and |of |the )?someone)+/g, 'someone')
}

export const INNER = ['I resolve to do better from now on', 'I promised myself I would stop', 'I am afraid of what will happen', 'I am ashamed of myself', 'I wish I had not done it', 'I feel happy and grateful for my life', 'I am worried about money', 'I cannot stop thinking about it', 'I must work harder', 'I love her', 'I am tired of this', 'I was angry and jealous', 'I am proud of what I have achieved', 'I regret wasting my time', 'I feel guilty', 'I hope that one day']
export const ROUTINE = ['I went to the office in the morning', 'We had dinner and then I went home', 'He told me the news about the government', 'I met someone and we talked about business', 'I went by boat to the city', 'I wrote letters and went to bed', 'Someone came to see me', 'I walked to the shop and bought it']

const STOP = new Set('a an the and or but if so as at by for from in into of off on out over to up with without within than then that this these those there here it its he him his she her hers they them their we us our you your i me my myself is am are was were be been being do does did done have has had having will would shall should can could may might must not no nor yet very much more most all any some such own what which who whom when where how why too also only even still again now just upon about after before because while until though although one two well great good make made makes god mr think know say said says thing things someone find found go going goes went come comes came get got take took see saw let hope fear glad sorry pray doubt'.split(' '))
export const content = (s: string) => new Set((s.toLowerCase().match(/[a-z]{3,}/g) ?? []).filter(w => !STOP.has(w)))

const D = 384
const dot = (a: Float32Array, i: number, b: Float32Array, j: number) => {
  let p = 0, q = 0, r = 0, s = 0
  for (let x = i * D, y = j * D, e = x + D; x < e; x += 4, y += 4) { p += a[x] * b[y]; q += a[x + 1] * b[y + 1]; r += a[x + 2] * b[y + 2]; s += a[x + 3] * b[y + 3] }
  return p + q + r + s
}
const top3 = (E: Float32Array, i: number, P: Float32Array, n: number) => {
  let a = -1, b = -1, c = -1
  for (let j = 0; j < n; j++) { const s = dot(E, i, P, j); if (s > a) { c = b; b = a; a = s } else if (s > b) { c = b; b = s } else if (s > c) c = s }
  return (a + b + c) / 3
}

/** Is the writer the one speaking, or reporting what somebody else said? */
export function voice(s: string): number {
  if (/\b(tells?|told|says?|said) me\b/i.test(s) || /^(and |but |so |that )*(he|she|they|it is said)\b/i.test(s) || /\bI (hear|heard)\b/.test(s)) return -.25
  if (/\bI(?:['’](?:m|ve|d|ll))? (do |am |did |was |have |will |shall |must |can |could |don['’]t |didn['’]t |been )?(\w+ )?(resolv|vow|promis|swor|sworn|oath|regret|wish|love|loath|hate|cannot|can['’]t|need to|have to|meaning to|too lazy|must|never|always|afraid|asham|troubl|worr|proud|content|happy|sad|tired|guilt|bless|thank|sorry)/i.test(s) || /\bmy (vows?|oaths?|promises?|heart|mind|life|self|folly|fault|pain|health)\b/i.test(s)) return .08
  if (/["“”]|\d$/.test(s)) return -.1 // dialogue and list fragments
  return /\bI\b/.test(s) ? 0 : -.12
}

export interface Options { limit?: number; max?: number; threshold?: number }

/** Find the thoughts that keep coming back. E holds one 384-number vector per unit, P the INNER then ROUTINE vectors. */
export function refrains(U: Unit[], E: Float32Array, P: Float32Array, opt: Options = {}, tick?: (f: number) => void): Refrain[] {
  // A shorter or more varied text repeats itself less closely, so listen more loosely until enough is heard.
  const steps = opt.threshold ? [opt.threshold] : [.5, .45, .4, .36], enough = Math.min(16, Math.max(6, Math.round(U.length / 150)))
  let best: Refrain[] = []
  const pick = compare(U, E, P, opt, Math.min(...steps), tick)
  for (const T of steps) {
    const r = pick(T)
    if (r.length > best.length) best = r
    if (best.length >= enough) break
  }
  return best
}

/** Compare every sentence with every other once, then answer for any threshold from `loosest` up. */
function compare(U: Unit[], E: Float32Array, P: Float32Array, opt: Options, loosest: number, tick?: (f: number) => void): (T: number) => Refrain[] {
  const { limit = 5000, max = 24 } = opt
  const N = U.length
  const inner = new Float32Array(N), words = U.map(u => content(u.text))
  const In = P.subarray(0, INNER.length * D), Out = P.subarray(INNER.length * D)
  for (let i = 0; i < N; i++) inner[i] = top3(E, i, In, INNER.length) - top3(E, i, Out, ROUTINE.length) + voice(U[i].text)
  const ok = [...Array(N).keys()].filter(i => words[i].size >= 3).sort((a, b) => inner[b] - inner[a])
  const keep = ok.slice(0, Math.min(limit, Math.ceil(ok.length * (N > 1500 ? .5 : .8)))).sort((a, b) => a - b)
  const n = keep.length
  if (n < 5) return () => []

  const mu = new Float32Array(D)
  for (let i = 0; i < N; i++) for (let k = 0; k < D; k++) mu[k] += E[i * D + k] / N
  const X = new Float32Array(n * D)
  keep.forEach((u, i) => {
    let q = 0
    for (let k = 0; k < D; k++) { const v = E[u * D + k] - mu[k]; X[i * D + k] = v; q += v * v }
    q = Math.sqrt(q) || 1
    for (let k = 0; k < D; k++) X[i * D + k] /= q
  })

  const near: { j: number; s: number }[][] = Array.from({ length: n }, () => []), wide = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const s = dot(X, i, X, j)
      if (s > .3) { wide[i]++; wide[j]++ }
      if (s > loosest * .8) { near[i].push({ j, s }); near[j].push({ j: i, s }) }
    }
    if (tick && i % 200 === 0) tick(1 - (1 - i / n) ** 2)
  }

  const period = (i: number) => { const u = U[keep[i]]; return u.date ? u.date.slice(0, 7) : 'e' + u.seq }
  return T => {
  const cand = near.map((nb, i) => {
    const c = nb.filter(x => x.s > T).sort((a, b) => b.s - a.s)
    const seen = new Map<string, number>([[period(i), 1]]), pick: typeof c = [{ j: i, s: 1 }]
    for (const x of c) { const p = period(x.j); if (!seen.has(p)) { seen.set(p, 1); pick.push(x) } }
    if (pick.length < 4) return { i, score: 0, pick, day: '', ann: 0, kind: 'refrain' as const }
    const m = pick.reduce((a, x) => a + inner[keep[x.j]], 0) / pick.length
    // On the whole closer to routine than to a thought: "The train was late again" is not a refrain.
    if (m <= 0) return { i, score: 0, pick, day: '', ann: 0, kind: 'refrain' as const }
    const s = pick.reduce((a, x) => a + x.s, 0) / pick.length
    const best = pick.slice(0, 12)
    // the same calendar day, year after year
    const days = new Map<string, Set<string>>()
    for (const x of pick) { const d = U[keep[x.j]].date; if (d) { const k = d.slice(5); (days.get(k) ?? days.set(k, new Set()).get(k)!).add(d.slice(0, 4)) } }
    // count only sentences that are close to the centre and shown, so the claim can be checked on the page
    const [day, set] = [...days.entries()].sort((a, b) => b[1].size - a[1].size)[0] ?? ['', new Set()], ann = set.size
    return { i, pick, day, ann, kind: ann >= 3 ? 'anniversary' as const : 'refrain' as const,
      score: Math.log1p(pick.length) * s * (1 + 3 * m) * (1 + 5 * pick.reduce((a, x) => a + voice(U[keep[x.j]].text), 0) / pick.length) * (1 - 2.5 * Math.min(.3, wide[i] / n)) * (ann >= 3 ? 1.8 : 1) * (best.length >= 6 ? 1.1 : 1) }
  }).sort((a, b) => b.score - a.score)

  const used = new Uint8Array(n), out: Refrain[] = []
  for (const c of cand) {
    // Better a short list than a padded one.
    if (c.score <= 0 || out.length >= max || (c.score < .6 && out.length >= 3)) break
    if (used[c.i] || c.pick.filter(x => used[x.j]).length > c.pick.length / 3) continue
    used[c.i] = 1; for (const x of near[c.i]) if (x.s > T * .8) used[x.j] = 1
    const lines = c.pick.map(x => ({ date: U[keep[x.j]].date, text: U[keep[x.j]].text, sim: +x.s.toFixed(3), seq: U[keep[x.j]].seq }))
      .sort((a, b) => a.seq - b.seq)
    // the title is one of the writer's own sentences: a short one near the centre
    const t = c.pick.slice(0, 8).map(x => ({ t: U[keep[x.j]].text, v: x.s - Math.abs(U[keep[x.j]].text.split(' ').length - 13) * .015 + voice(U[keep[x.j]].text) + (/^[A-Z]/.test(U[keep[x.j]].text) ? .08 : 0) })).sort((a, b) => b.v - a.v)[0].t
    out.push({ id: out.length + 1, title: t, lines: lines.map(({ seq, ...l }) => l), periods: c.pick.length, first: lines.find(l => l.date)?.date ?? '', last: lines.findLast(l => l.date)?.date ?? '', kind: c.kind, score: +c.score.toFixed(3), ...(c.kind === 'anniversary' ? { day: c.day, years: c.ann } : {}) })
  }
  return out
  }
}
