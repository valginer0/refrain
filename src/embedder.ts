// One copy of the model. Several of these run side by side, which works without special server headers.
import { pipeline, env } from '@huggingface/transformers'
env.allowRemoteModels = false
env.allowLocalModels = true
env.localModelPath = '/models/'
const wasm = (env.backends.onnx as any).wasm
wasm.wasmPaths = '/ort/'
wasm.numThreads = 1
const model = pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', { dtype: 'q8', device: 'wasm' })
self.onmessage = async ({ data: { id, texts } }: MessageEvent) => {
  try {
    const r = await (await model as any)(texts, { pooling: 'mean', normalize: true }), v = new Float32Array(r.data)
    ;(self as any).postMessage({ id, v }, [v.buffer])
  } catch (e) { postMessage({ id, error: String((e as Error)?.message ?? e) }) }
}
