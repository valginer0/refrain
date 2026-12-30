// One copy of the model. Several of these run side by side, which works without special server headers.
import { pipeline, env } from '@huggingface/transformers'
// The model comes from Refrain's own files. Full addresses, because this worker's own address is a blob.
const home = new URL('/', import.meta.url).href
env.allowLocalModels = false
env.remoteHost = home
env.remotePathTemplate = 'models/{model}/'
const wasm = (env.backends.onnx as any).wasm
wasm.wasmPaths = home + 'ort/'
wasm.numThreads = 1
const model = pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', { dtype: 'q8', device: 'wasm' })
self.onmessage = async ({ data: { id, texts } }: MessageEvent) => {
  try {
    // One sentence at a time. The small model rounds its numbers to fit the whole batch, so in a batch
    // a sentence would come out differently depending on its neighbours. This is just as fast.
    const f = await model as any, v = new Float32Array(texts.length * 384)
    for (let i = 0; i < texts.length; i++) v.set((await f(texts[i], { pooling: 'mean', normalize: true })).data, i * 384)
    ;(self as any).postMessage({ id, v }, [v.buffer])
  } catch (e) { postMessage({ id, error: String((e as Error)?.message ?? e) }) }
}
