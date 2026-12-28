export const nice = (d: string) => d ? new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : 'undated'
/** Diary clauses often begin mid-sentence. Show that honestly with an ellipsis. */
export const tidy = (s: string) => (/^[a-z]/.test(s) ? '… ' : '') + s.replace(/\bL(\d)/g, '£$1')

interface L { date: string; text: string; sim: number }
/** A few lines that show the whole span: the closest one from each stretch of time, and every line on the anniversary itself. */
export function choose<T extends L>(lines: T[], many: number, day = ''): T[] {
  if (lines.length <= many) return lines
  const must = day ? lines.filter(l => l.date.slice(5) === day).slice(0, many) : [], rest = lines.filter(l => !must.includes(l)), k = many - must.length, out = [...must]
  for (let i = 0; i < k; i++) { const part = rest.slice(Math.floor(i * rest.length / k), Math.floor((i + 1) * rest.length / k)); if (part.length) out.push(part.reduce((a, b) => b.sim > a.sim ? b : a)) }
  return lines.filter(l => out.includes(l))
}
