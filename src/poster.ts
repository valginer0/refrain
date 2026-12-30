import type { Refrain } from './engine'
import { choose, nice, tidy } from './text'

/** Draws one refrain as a 1600 x 2000 print, entirely on this device. */
export async function poster(r: Refrain, who: string): Promise<Blob> {
  await Promise.all([document.fonts.load('80px "IM Fell DW Pica"'), document.fonts.load('italic 40px "IM Fell DW Pica"'), document.fonts.load('26px "Schibsted Grotesk Variable"')])
  const W = 1600, H = 2000, M = 130, c = document.createElement('canvas'); c.width = W; c.height = H
  const x = c.getContext('2d')!
  const wrap = (t: string, w: number) => { const L: string[] = []; let l = ''; for (const k of t.split(' ')) { const n = l ? l + ' ' + k : k; if (x.measureText(n).width > w && l) { L.push(l); l = k } else l = n } L.push(l); return L }
  x.fillStyle = '#203a63'; x.fillRect(0, 0, W, H); x.fillStyle = '#f3f4f0'; x.textBaseline = 'alphabetic'
  let size = 104, T: string[]
  for (;;) { x.font = `${size}px "IM Fell DW Pica"`; T = wrap(tidy(r.title), W - 2 * M); if (T.length <= 5 || size <= 50) break; size -= 4 }
  let y = M + size
  for (const l of T) { x.fillText(l, M, y); y += size * 1.12 }
  y += 30
  // As many lines as fit, still covering the whole span.
  x.font = '38px "IM Fell DW Pica"'
  const own = r.lines.findIndex(l => l.text === r.title), others = r.lines.filter((_, i) => i !== own || r.lines[i].date.slice(5) === (r.day ?? 'x'))
  const gap = r.first ? 300 : 0, tall = (L: typeof others) => L.reduce((h, l) => h + wrap(tidy(l.text), W - 2 * M - gap).length * 48 + 34, y)
  let many = Math.min(others.length, 16), lines = choose(others, many, r.day)
  while (many > 1 && tall(lines) > H - 330) lines = choose(others, --many, r.day)
  for (const l of lines) {
    x.globalAlpha = .75; x.font = '27px "Schibsted Grotesk Variable"'; if (l.date) x.fillText(nice(l.date), M, y + 34); x.globalAlpha = 1
    x.font = '38px "IM Fell DW Pica"'; for (const k of wrap(tidy(l.text), W - 2 * M - gap)) { x.fillText(k, M + gap, y + 36); y += 48 } y += 34
  }
  const ds = r.lines.filter(l => l.date).map(l => +new Date(l.date)), a = Math.min(...ds), b = Math.max(...ds), sy = H - 215
  if (ds.length) { x.strokeStyle = '#f3f4f0'; x.lineWidth = 2; x.globalAlpha = .5; x.beginPath(); x.moveTo(M, sy); x.lineTo(W - M, sy); x.stroke(); x.globalAlpha = 1 }
  x.fillStyle = '#f0b429'; if (b > a) for (const d of ds) { x.beginPath(); x.arc(M + 12 + (d - a) / (b - a) * (W - 2 * M - 24), sy, 12, 0, 7); x.fill() }
  x.fillStyle = '#f3f4f0'; x.font = '27px "Schibsted Grotesk Variable"'
  x.fillText([who, r.first && [...new Set([r.first.slice(0, 4), r.last.slice(0, 4)])].join(' to ')].filter(Boolean).join(', '), M, H - M)
  x.textAlign = 'right'; x.fillText('Refrain', W - M, H - M)
  return new Promise(ok => c.toBlob(b => ok(b!), 'image/png'))
}
