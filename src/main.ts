import '@fontsource/im-fell-dw-pica/400.css'
import '@fontsource/im-fell-dw-pica/400-italic.css'
import '@fontsource-variable/schibsted-grotesk'
import './style.css'
import reader from './worker?worker&url'
import { hire } from './hire'
import type { Refrain, Line } from './engine'
import { choose, nice, tidy } from './text'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const el = <K extends keyof HTMLElementTagNameMap>(t: K, cls = '', text = '') => { const e = document.createElement(t); if (cls) e.className = cls; if (text) e.textContent = text; return e }
let worker: Worker | null = null, example = 'pepys', who = '', turn = 0
const W = () => { if (!worker) { worker = hire(reader); worker.onmessage = onMsg; worker.onerror = () => { worker?.terminate(); worker = null; const s = 'The reader stopped working in this browser. Please try again.'; fail(s); if ($('ask-status').textContent) $('ask-status').textContent = s } } return worker }

const t = (d: string) => +new Date(d + 'T12:00:00Z')
let A = 0, B = 1

function stanza(lines: Line[]) {
  const ol = el('ol', 'stanza')
  for (const l of lines) { const li = el('li'); if (l.date) { const d = el('time', '', nice(l.date)); d.dateTime = l.date; li.append(d) } else li.className = 'plain'; li.append(el('q', '', tidy(l.text))); ol.append(li) }
  return ol
}

function show(R: Refrain[], years: string) {
  $('score-h').textContent = years
  const dated = R.flatMap(r => r.lines).filter(l => l.date).map(l => t(l.date))
  const y0 = dated.length ? new Date(Math.min(...dated)).getUTCFullYear() : 0, y1 = dated.length ? new Date(Math.max(...dated)).getUTCFullYear() + 1 : 1
  A = Date.UTC(y0, 0, 1); B = Date.UTC(y1, 0, 1)
  const ax = $('axis'); ax.replaceChildren()
  if (dated.length) { const step = Math.max(1, Math.ceil((y1 - y0) / 10)); for (let y = y0; y < y1; y += step) { const s = el('span', '', String(y)); s.style.left = (Date.UTC(y, 0, 1) - A) / (B - A) * 100 + '%'; ax.append(s) } }
  const list = $('score'); list.replaceChildren()
  R.forEach((r, i) => {
    const li = el('li'), det = el('details'), sum = el('summary'), staff = el('span', 'staff')
    if (r.kind === 'anniversary') li.className = 'ann'
    for (const l of r.lines) if (l.date) { const n = el('i'); n.style.left = (t(l.date) - A) / (B - A) * 100 + '%'; staff.append(n) }
    staff.setAttribute('role', 'img'); staff.setAttribute('aria-label', `Came back in ${r.periods} different ${r.first ? 'months' : 'entries'}${r.first ? `, from ${nice(r.first)} to ${nice(r.last)}` : ''}`)
    if (!staff.childElementCount) staff.hidden = true
    const count = el('span', 'count', `${r.periods} ${r.first ? 'months' : 'entries'}${r.kind === 'anniversary' ? `, ${r.years} times on ${new Date(`2024-${r.day}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' })}` : ''}`)
    sum.append(el('span', 'title', tidy(r.title)), count, staff)
    const b = el('button', 'quiet', 'Save as a poster'); b.type = 'button'
    b.onclick = async () => { const { poster } = await import('./poster'); const u = URL.createObjectURL(await poster(r, who)); const a = el('a'); a.href = u; a.download = `refrain-${r.id}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000) }
    const few = choose(r.lines, 9, r.day), said = stanza(few); det.append(sum, said, b)
    if (few.length < r.lines.length) { const all = el('button', 'quiet', `Show all ${r.lines.length}`); all.type = 'button'; all.onclick = () => { said.replaceChildren(...stanza(r.lines).children); all.remove(); b.focus() }; det.append(' ', all) }
    if (i === 0) det.open = true
    li.append(det); list.append(li)
  })
}

const EXAMPLES: Record<string, { who: string; lede: string; ask: string }> = {
  pepys: { who: 'Samuel Pepys', lede: 'Samuel Pepys kept a diary for nine years in the 1660s.', ask: 'I should spend less money' },
  barbellion: { who: 'W. N. P. Barbellion', lede: 'W. N. P. Barbellion, a young naturalist, kept a journal from 1903 to 1917 while an illness closed in on him.', ask: 'My illness spoils my ambitions' },
}
async function showExample(name = 'pepys') {
  const x = EXAMPLES[name]; example = name; who = x.who; turn++
  $('lede').textContent = `${x.lede} These are the thoughts that kept coming back, found by meaning, not by matching words. Each dot is a month when he wrote one again.`
  $('ask-l').textContent = 'Did he ever say this? Write a thought in your own words.'
  ;($('q') as HTMLInputElement).placeholder = x.ask; ($('q') as HTMLInputElement).value = ''
  $('back').hidden = true; $('hits').replaceChildren(); $('ask-status').textContent = ''
  $('pick').hidden = false
  for (const b of $('pick').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.x === name))
  const R = await fetch(`/examples/${name}/refrains.json`).then(r => r.ok ? r.json() : null).catch(() => null)
  if (example !== name) return
  if (!R) $('lede').textContent = 'The example could not be loaded. Please reload the page.'
  else show(R, `What ${x.who} kept saying`)
}
for (const [k, x] of Object.entries(EXAMPLES)) { const b = el('button', 'quiet', x.who); b.type = 'button'; b.dataset.x = k; b.onclick = () => showExample(k); $('pick').append(b) }

const say = (s: string) => { $('status').textContent = s }
const busy = (on: boolean) => { for (const id of ['go', 'files']) ($(id) as HTMLButtonElement).disabled = on }
const fail = (s: string) => { say(s); ($('bar') as HTMLProgressElement).hidden = true; busy(false) }

function onMsg({ data: m }: MessageEvent) {
  const bar = $('bar') as HTMLProgressElement
  if (m.type === 'progress') {
    bar.hidden = false
    if (m.step === 'load') { bar.removeAttribute('value'); say('Getting the model ready. This is a download of up to 39 MB the first time.') }
    if (m.step === 'read') { bar.value = m.f * .9; say(`Reading ${m.n.toLocaleString('en-US')} sentences about yourself.`) }
    if (m.step === 'find') { bar.value = .9 + m.f * .1; say('Listening for what repeats.') }
  } else if (m.type === 'few') fail(`That has only ${m.total} ${m.total === 1 ? 'sentence' : 'sentences'} where you speak about yourself. Refrain needs at least 40, and works best with a year or more.`)
  else if (m.type === 'found') {
    bar.hidden = true; busy(false)
    if (!m.refrains.length) return say('Nothing in this text came back often enough. Try adding more of your writing.')
    say(`Read ${m.sentences.toLocaleString('en-US')} sentences in ${Math.round(m.seconds)} seconds, all on this device.${m.sentences < 600 ? ' This is a short text, so the matches are looser. More writing gives better ones.' : ''}`)
    example = ''; who = ''; turn++; $('pick').hidden = true; ($('q') as HTMLInputElement).value = ''
    $('lede').textContent = 'These are the thoughts that kept coming back in your writing.' + (m.refrains.some((r: Refrain) => r.first) ? ' Each dot is a month when you wrote one again.' : ' Add dates to see them on a timeline.')
    $('ask-l').textContent = 'Have I said this before? Write a thought in your own words.'
    ;($('q') as HTMLInputElement).placeholder = ''
    $('back').hidden = false; $('hits').replaceChildren(); $('ask-status').textContent = ''
    show(m.refrains, 'What you kept saying'); $('score-h').scrollIntoView({ block: 'start' })
  } else if (m.type === 'hits') {
    if (m.turn !== turn) return // an answer about writing that is no longer on the page
    $('ask-status').textContent = m.hits.length ? '' : example ? 'He never wrote anything close to that.' : 'Nothing close to that.'
    $('hits').replaceChildren(...stanza(m.hits).children)
  } else if (m.type === 'error') {
    const s = `Something went wrong: ${m.message}`
    if (m.of !== 'ask') fail(s); else if (m.turn === turn) $('ask-status').textContent = s
  }
}

const find = (docs: { name: string; text: string }[]) => { busy(true); W().postMessage({ type: 'find', docs }) }
$('open-own').onclick = () => { const o = $('own'); o.hidden = false; o.scrollIntoView({ block: 'start' }); $('paste').focus() }
$('go').onclick = () => { const v = ($('paste') as HTMLTextAreaElement).value; v.trim() ? find([{ name: '', text: v }]) : say('Paste some text first, or choose files.') }
$('files').onchange = async e => { const box = e.target as HTMLInputElement, f = [...box.files ?? []]; box.value = ''; if (f.length) find(await Promise.all(f.map(async x => ({ name: x.name, text: await x.text() })))) }
$('back').onclick = () => { say(''); showExample() }
const ask = () => { const q = ($('q') as HTMLInputElement).value.trim() || ($('q') as HTMLInputElement).placeholder; if (!q) return; ($('q') as HTMLInputElement).value = q; $('ask-status').textContent = 'Looking.'; W().postMessage({ type: 'ask', q, example, turn: ++turn }) }
$('ask').onclick = ask; $('q').onkeydown = e => { if ((e as KeyboardEvent).key === 'Enter') ask() }
showExample()
