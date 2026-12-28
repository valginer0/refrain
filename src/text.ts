export const nice = (d: string) => d ? new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : 'undated'
/** Diary clauses often begin mid-sentence. Show that honestly with an ellipsis. */
export const tidy = (s: string) => (/^[a-z]/.test(s) ? '… ' : '') + s.replace(/\bL(\d)/g, '£$1')
