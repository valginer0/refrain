import { fileURLToPath } from 'node:url'
// Use the plain WebAssembly runtime: half the download of the WebGPU build. It is served from public/ort.
export default {
  resolve: { alias: { 'onnxruntime-web/webgpu': fileURLToPath(new URL('./node_modules/onnxruntime-web/dist/ort.wasm.min.mjs', import.meta.url)) } },
  worker: { format: 'es' }, build: { target: 'es2022' },
}
