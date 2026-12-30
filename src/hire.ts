/** Start a worker that obeys the page's security policy.
 *  A worker loaded straight from its file ignores the policy written in index.html. One started from a
 *  blob inherits it, and so do the workers it starts. The blob only imports the real file. */
export function hire(url: string): Worker {
  const blob = URL.createObjectURL(new Blob([`import ${JSON.stringify(new URL(url, import.meta.url).href)}`], { type: 'text/javascript' }))
  return new Worker(blob, { type: 'module' })
}
