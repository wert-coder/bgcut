# Phase 1 Spike

Throwaway browser/Node harness used to test BiRefNet-lite quality and speed. Not
the production app.

Results: [`../results-2026-12-07.md`](../results-2026-12-07.md).

## Setup

```sh
npm install

# 1024 fp32 reference for Node (224 MB)
curl -L -o models/model_fp32.onnx \
  https://huggingface.co/onnx-community/BiRefNet_lite-ONNX/resolve/main/onnx/model.onnx

# 512 fp32 fallback for Node (192 MB)
curl -L -o models/model_512_fp32.onnx \
  https://huggingface.co/shozebDev/birefnet-lite-512-onnx/resolve/main/onnx/model.onnx
```

Weights are gitignored. The browser loads pinned revisions from the Hugging Face
CDN; no local model files are needed for the browser path.

Sample images are also gitignored. The six local files and their license note are
described in `public/samples/manifest.json`; the exact Unsplash URLs still need to
be recovered before publishing.

## Run

```sh
npm run dev -- --port 5174 --strictPort   # separate terminal

node bench-node.mjs                        # 1024 Node reference
npm run bench:512                          # 512 Node reference
DEVICE=webgpu MODEL=1024 node run-browser.mjs
DEVICE=webgpu MODEL=512  node run-browser.mjs
DEVICE=wasm   MODEL=512  node run-browser.mjs
```

`ONLY=portrait-woman` limits a run to one sample. Browser runs use a persistent
Chromium profile under the session temp directory so the model download is cached
between runs. Outputs go to `out/` and are gitignored.

## Notes

- `src/main.ts` selects WebGPU 1024, WebGPU 512, or WASM 512 from `?device=` and
  `?model=`.
- The 1024 model is never loaded on WASM; it OOMs.
- The browser path uses the `wonfy` graph rewrite because the stock WebGPU export
  exceeds the storage-buffer limit.
