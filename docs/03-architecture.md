# Architecture

## Shape

```mermaid
flowchart LR
  U[User] -->|drop image| UI[Static app<br/>Cloudflare Pages]
  UI -->|load model once| R2[(R2<br/>BiRefNet ONNX)]
  UI --> W[Web Worker]
  W -->|WebGPU / WASM| ORT[onnxruntime-web]
  ORT --> M[Mask]
  M --> C[Canvas composite]
  C --> D[Download PNG/WebP]
```

Optional fallback:

```mermaid
flowchart LR
  UI -->|POST image| WK[Worker]
  WK -->|Turnstile + quota| IMG[Cloudflare Images<br/>segment=foreground]
  IMG -->|PNG| UI
```

## Why a static app

- No server to scale.
- Cloudflare Pages free static bandwidth.
- The model does the work; UI is thin.
- Easy to fork/self-host (aligns with MIT).

## Stack (proposed)

| Layer | Choice | Why |
|---|---|---|
| Site | Astro + React islands (or Svelte) | static output, small JS, easy islands |
| Styling | Tailwind CSS | speed |
| Inference | onnxruntime-web (or Transformers.js) | WebGPU + WASM fallback, mature |
| Worker | Web Worker | keep UI at 60fps |
| Model | BiRefNet-lite ONNX, FP16 primary | MIT, best open quality/size tradeoff |
| Weights hosting | Cloudflare R2 + custom domain | free egress, no 25 MiB Pages cap |
| Server fallback | Worker + Images binding | no GPU ops, free 5k/month |
| Analytics | Cloudflare Web Analytics (optional) | privacy-friendly, free |
| Tests | Vitest + Playwright | unit + e2e |

Framework is a detail. If we want the absolute smallest surface, Vite + vanilla TS is fine. Pick one before Phase 2; don't bikeshed in Phase 0.

## Browser pipeline

1. **Input:** File/Blob → `createImageBitmap` (respect EXIF orientation; cap max dimension at 2048 for output, 1024 for inference).
2. **Preprocess:** letterbox to model input (e.g., 1024×1024), normalize, CHW tensor.
3. **Inference:** Web Worker, `onnxruntime-web` with `webgpu` EP; fallback `wasm` (SIMD, threads if available).
4. **Postprocess:** sigmoid/soft mask → resize to original dimensions → optional feather/guided filter → alpha.
5. **Composite:** canvas: original RGB + alpha; preview on checkerboard; export PNG/WebP.
6. **Cache:** model in Cache API/IndexedDB; versioned by SHA-256. Show download progress from `Content-Length`.

### Model variants

| Variant | Size | Use |
|---|---|---|
| BiRefNet-lite FP16 ONNX | ~115 MB | default desktop |
| BiRefNet-lite quantized | ~50–70 MB (verify) | low-bandwidth / mobile |
| BiRefNet 512 | smaller | low-end fallback |
| Full BiRefNet | ~973 MB | server-side only (Images) |

Pin the exact model revision and checksum in `app/src/model.ts`. Include the license file next to the weights. Do not commit weights to git.

## Server fallback

Worker endpoint: `POST /api/remove`

- Require `multipart/form-data` with one `image` field.
- Validate content type, max 10–20 MB, max pixels.
- Verify Turnstile token.
- Enforce per-IP rate limit and a global monthly budget (KV or Durable Object).
- Call `env.IMAGES.input(stream).transform({ segment: "foreground" }).output({ format: "image/png" })`.
- Return PNG with `Cache-Control: no-store`; don't persist.
- Map errors: 400 bad input, 429 quota/rate limit, 503 fallback unavailable.

UX: only show the server option when browser inference is unavailable, or behind an "HD" toggle. Show remaining quota honestly (or a soft "limited availability").

## Performance budgets

| Metric | Budget |
|---|---|
| Initial HTML+CSS+JS (gz) | < 150 KB |
| Model download (first visit) | ≤ 115 MB FP16; show progress |
| Time to first cutout, desktop | < 10 s cold, < 5 s warm |
| Time to first cutout, phone | < 30 s or fallback |
| Server fallback p50 | < 3 s |
| Memory peak (desktop) | < 2 GB |
| Lighthouse performance | ≥ 90 on landing page |

## Security & privacy

- Browser mode: no image bytes leave the device. Say so plainly.
- Server mode: transient processing, no storage, no logs with image data.
- CSP: no third-party scripts by default.
- Validate uploads; decode with a size cap; reject SVG (XSS vector).
- Strip EXIF in output (privacy).
- Turnstile on server endpoint; rate limits; global budget.
- No accounts → no PII to protect.

## Failure modes

| Failure | Response |
|---|---|
| WebGPU unavailable | WASM fallback; warn on speed |
| Model fetch fails | retry + server fallback link |
| OOM on mobile | downscale to 512; suggest server fallback |
| Server quota exhausted | hide fallback; browser-only message |
| Unsupported format | clear error + accepted formats |
| Huge image | downscale; explain output cap |

## Repo layout (target)

```
app/                 # static site (Phase 2)
  src/
    components/
    lib/inference/
    workers/inference.worker.ts
  public/
worker/              # optional server fallback (Phase 4)
benchmark/           # quality harness + manifest
docs/                # this plan
plan/                # gates + task board
```
