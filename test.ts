import test from 'node:test'; import assert from 'node:assert/strict'
import { dateAtStart, dateInName, entries, units, hideNames, voice } from './src/engine.ts'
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
