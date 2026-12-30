import test from 'node:test'; import assert from 'node:assert/strict'
import { dateAtStart, dateInName, dayFirst, entries, units, hideNames, voice, refrains, INNER, ROUTINE, type Unit } from './src/engine.ts'; import { choose, tidy } from './src/text.ts'
test('dates', () => {
  for (const [s, d] of [['2024-03-09 Woke late', '2024-03-09'], ['## March 9, 2024', '2024-03-09'], ['Sat, 9 March 2024: x', '2024-03-09'], ['Saturday 9th of March, 2024', '2024-03-09'], ['3/9/2024', '2024-03-09'], ['25/12/2023', '2023-12-25'], ['[Sept 3, 2021] hi', '2021-09-03']]) assert.equal(dateAtStart(s)?.date, d, s)
  for (const s of ['I met 3 people', 'May I ask', '2024 was hard', '99/99/2024']) assert.equal(dateAtStart(s), null, s)
  assert.equal(dateInName('journal_20240309.txt'), '2024-03-09'); assert.equal(dateInName('notes.txt'), '')
})
test('entries keep text on the date line', () => assert.deepEqual(entries('2024-01-01 Hello there\nmore\n\n2024-01-02\nBye'), [{ date: '2024-01-01', text: 'Hello there\nmore' }, { date: '2024-01-02', text: 'Bye' }]))
test('units keep only first person', () => assert.deepEqual(units([{ date: '', text: 'I should really call my mother more often. The weather was cold and grey all day.' }]).map(u => u.text), ['I should really call my mother more often']))
test('names', () => { assert.equal(hideNames('I went with Sir W Batten and Mr Pepys to see them'), 'I went with someone to see them'); assert.match(hideNames('Then I prayed to God'), /God/) })
test('voice', () => { assert.ok(voice('He tells me I am right') < 0); assert.ok(voice('I resolve to do better') > 0) })
test('undated text splits into paragraphs', () => assert.equal(entries('one\n\ntwo\nstill two\n\nthree').length, 3))
test('year printed once', () => assert.deepEqual(entries('1910\nJanuary 10.\nBetter today\nMay 3 people came\n_February 2._ Cold').map(e => [e.date, e.text]), [['1910-01-10', 'Better today\nMay 3 people came'], ['1910-02-02', 'Cold']]))
test('voice hears contractions', () => { assert.ok(voice("I've always wanted this") > 0); assert.ok(voice('I\u2019m tired of the noise') > 0) })
test('titles are not thoughts', () => assert.equal(units([{ date: '', text: 'I Know You Want Someone To Round Up Some Games' }]).length, 0))
test('chosen lines cover the span and keep the anniversary', () => {
  const L = Array.from({ length: 30 }, (_, i) => ({ date: `${1990 + i}-${i % 10 ? '01-02' : '03-26'}`, text: '' + i, sim: 1 - i / 100 })), c = choose(L, 9, '03-26')
  assert.equal(c.length, 9); assert.equal(c.filter(l => l.date.endsWith('03-26')).length, 3); assert.ok(+c.at(-1)!.text > 20); assert.deepEqual([...c].sort((a, b) => a.date < b.date ? -1 : 1), c)
})
test('a repeated thought is found once, repeated routine is not', () => {
  // made-up vectors: axis 0 is an inner thought, axis 1 is routine, the rest is unrelated
  const D = 384, axis = (k: number) => { const v = new Float32Array(D); v[k] = 1; return v }, join = (L: Float32Array[]) => { const o = new Float32Array(L.length * D); L.forEach((v, i) => o.set(v, i * D)); return o }
  const U: Unit[] = [], E: Float32Array[] = [], add = (text: string, k: number) => { U.push({ date: `2024-${String(U.length % 12 + 1).padStart(2, '0')}-01`, text, seq: U.length }); E.push(axis(k)) }
  for (let i = 0; i < 6; i++) { add('I wanted paint canvas brushes', 0); add('I drove train station office', 1); for (let j = 0; j < 5; j++) add('I wandered meadow river bridge', 10 + i * 5 + j) }
  const R = refrains(U, join(E), join([...INNER.map(() => axis(0)), ...ROUTINE.map(() => axis(1))]))
  assert.equal(R.length, 1); assert.match(R[0].title, /paint/)
})
test('one 25/12 settles the order of day and month for the whole diary', () => {
  assert.deepEqual(entries('05/12/2023 a\n25/12/2023 b').map(e => e.date), ['2023-12-05', '2023-12-25'])
  assert.deepEqual(entries('05/12/2023 a\n05/25/2023 b').map(e => e.date), ['2023-05-12', '2023-05-25']); assert.deepEqual(entries('Tue, 05/12/2023 a\nMon, 25/12/2023 b').map(e => e.date), ['2023-12-05', '2023-12-25']); assert.equal(dayFirst('I ate 25/12/2023'), false)
})
test('things that only look like dates', () => {
  for (const s of ['1234-12-1234', '2024-03-100 items', '2024-02-30 x', '9912-01-05 x']) assert.equal(dateAtStart(s), null, s)
  assert.equal(dateInName('backup_9912010512.txt'), ''); assert.deepEqual(dateAtStart('2024-03-09T14:30:00 I felt it'), { date: '2024-03-09', rest: 'I felt it' }); assert.equal(dateAtStart('2024-03-09T14:30:00-05:00 I felt it')?.rest, 'I felt it')
  assert.equal(entries('1910\nJanuary 10.\nA\n1911\nB').at(-1)!.date, '')
})
test('quotes stay as written', () => {
  assert.equal(tidy('I got promoted to L5 at work'), 'I got promoted to L5 at work')
  assert.deepEqual(units([{ date: '', text: 'My anxiety is worse and Dr. Smith knows it. I met John Smith in New York.' }]).map(u => u.text), ['My anxiety is worse and Dr. Smith knows it', 'I met John Smith in New York'])
  assert.equal(hideNames('I went to see Dr. Smith today'), 'I went to see someone today')
})
