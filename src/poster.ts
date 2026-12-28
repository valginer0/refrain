import type { Refrain } from './engine'
import { nice, tidy } from './text'

/** Draws one refrain as a 1600 x 2000 print, entirely on this device. */
export async function poster(r: Refrain, who: string): Promise<Blob> {
  await Promise.all([document.fonts.load('80px "IM Fell DW Pica"'), document.fonts.load('italic 40px "IM Fell DW Pica"'), document.fonts.load('26px "Schibsted Grotesk Variable"')])
  const W = 1600, H = 2000, M = 130, c = document.createElement('canvas'); c.width = W; c.height = H
  const x = c.getContext('2d')!
  const wrap = (t: string, w: number) => { const L: string[] = []; let l = ''; for (const k of t.split(' ')) { const n = l ? l + ' ' + k : k; if (x.measureText(n).width > w && l) { L.push(l); l = k } else l = n } L.push(l); return L }
  x.fillStyle = '#203a63'; x.fillRect(0, 0, W, H); x.fillStyle = '#f3f4f0'; x.textBaseline = 'alphabetic'
  let size = 104, T: string[]
  do { x.font = `${size}px "IM Fell DW Pica"`; T = wrap(tidy(r.title), W - 2 * M); size -= 4 } while (T.length > 5 && size > 50)
  let y = M + size
  for (const l of T) { x.fillText(l, M, y); y += size * 1.12 }
  y += 30
  const best = [...r.lines].sort((a, b) => b.sim - a.sim).filter(l => l.text !== r.title)
  const lines: typeof best = []
  let used = y
  for (const l of best) { x.font = '38px "IM Fell DW Pica"'; const h = wrap(tidy(l.text), W - 2 * M - 300).length * 48 + 34; if (used + h > H - 330) break; used += h; lines.push(l) }
  lines.sort((a, b) => a.date < b.date ? -1 : 1)
  for (const l of lines) {
    x.globalAlpha = .75; x.font = '27px "Schibsted Grotesk Variable"'; if (l.date) x.fillText(nice(l.date), M, y + 34); x.globalAlpha = 1
    x.font = '38px "IM Fell DW Pica"'; for (const k of wrap(tidy(l.text), W - 2 * M - 300)) { x.fillText(k, M + 300, y + 36); y += 48 } y += 34
  }
  const ds = r.lines.filter(l => l.date).map(l => +new Date(l.date)), a = Math.min(...ds), b = Math.max(...ds), sy = H - 215
  if (ds.length) { x.strokeStyle = '#f3f4f0'; x.lineWidth = 2; x.globalAlpha = .5; x.beginPath(); x.moveTo(M, sy); x.lineTo(W - M, sy); x.stroke(); x.globalAlpha = 1 }
  x.fillStyle = '#f0b429'; if (b > a) for (const d of ds) { x.beginPath(); x.arc(M + 12 + (d - a) / (b - a) * (W - 2 * M - 24), sy, 12, 0, 7); x.fill() }
  x.fillStyle = '#f3f4f0'; x.font = '27px "Schibsted Grotesk Variable"'
  x.fillText([who, r.first && `${r.first.slice(0, 4)} to ${r.last.slice(0, 4)}`].filter(Boolean).join(', '), M, H - M)
  x.textAlign = 'right'; x.fillText('Refrain', W - M, H - M)
  return new Promise(ok => c.toBlob(b => ok(b!), 'image/png'))
}
