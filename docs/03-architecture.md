# Architecture

## Shape

```mermaid
flowchart LR
  U[User] -->|drop image| UI[Static app<br/>Cloudflare Pages]
  UI -->|first use| HF[(Hugging Face CDN<br/>BiRefNet ONNX)]
  UI --> W[Web Worker]
  W -->|first use| J[(jsDelivr<br/>ORT WASM)]
  W -->|WebGPU 1024/512 / WASM 512| ORT[onnxruntime-web]
  ORT --> M[Mask]
  M --> C[Canvas composite]
  C --> D[Download PNG/WebP]
```

Optional future fallback (not in v0.1):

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

## Stack (shipped for v0.1)

| Layer | Choice | Why |
|---|---|---|
| Site | Vite + vanilla TypeScript | smallest surface; no framework tax |
| Styling | plain CSS | one page; no build step needed |
| Inference | Transformers.js + onnxruntime-web | WebGPU + WASM, progress callbacks, cache |
| Worker | module Web Worker | keeps UI responsive during 4–9 s inference |
| Model | BiRefNet-lite 1024 (WebGPU) / 512 (WebGPU fast, WASM) | MIT, proven in the spike |
| Weights hosting | Hugging Face CDN, pinned revision | $0, no card; Pages has a 25 MiB/file cap |
| ORT runtime | jsDelivr, version pinned by Transformers.js | the 25.6 MiB wasm exceeds the Pages file cap |
| Server fallback | deferred to Phase 4 | browser 512 fallback covers CPU-only devices |
| Analytics | Cloudflare Web Analytics (optional, not added) | privacy-friendly, free |
| Tests | Playwright smoke test | one real-browser path beats a unit-test stack here |

## Browser pipeline

1. **Input:** File/Blob → `createImageBitmap` with EXIF orientation; cap the
   long edge at 4096 px for output. Reject SVG and unsupported types with a
   friendly message.
2. **Preprocess:** draw to a canvas and hand at most 2048 px of RGBA to the
   worker. The Transformers.js processor resizes to 1024×1024 (default WebGPU),
   512×512 (fast/mobile WebGPU or WASM) and normalizes to CHW. The 2048 cap
   saves memory and transfer time without changing the model input.
3. **Inference:** Web Worker, `onnxruntime-web` with the `webgpu` EP; if WebGPU
   is missing, load the 512 fp32 model with `wasm`. Never load 1024 into WASM.
   Tensors are disposed after each run.
4. **Postprocess:** sigmoid → 8-bit mask → resize to the original dimensions.
5. **Composite:** canvas: original RGB + alpha; preview on checkerboard; export
   PNG/WebP. Composite/download at full resolution, not the preview size.
6. **Refine (optional):** the mask stays as a canvas. Keep paints white with
   `source-over`; Erase paints with `destination-out`. Strokes are replayed on
   undo/redo, then the full-resolution cutout is rebuilt from the edited mask.
   No extra model, upload, or worker round-trip.
7. **Cache:** Transformers.js caches model files in the browser (Cache API).
   Show download progress from the progress callback; pin model revisions.

### Model variants

Choose once per session, at first image:

| Condition | Model | Runtime | Warm inference (desktop test machine) |
|---|---|---|---|
| WebGPU, desktop | BiRefNet-lite 1024, fp16 weights | WebGPU | 4.1–4.5 s |
| WebGPU, small screen or `?mode=fast` | BiRefNet-lite 512, fp16 weights | WebGPU | 2.4–3.4 s |
| No WebGPU or `?mode=cpu` | BiRefNet-lite 512, fp32 weights | WASM | 5.6–6.6 s |
| Never | BiRefNet-lite 1024 | WASM | OOM (`bad_alloc`) |

Pin the model revisions and record checksums in `app/src/lib/model.ts`:

- `wonfy/BiRefNet_lite-ONNX-webgpu` @ `c40eaa22fb1af9edcf75c7b79d25ed8a8e901140`
- `shozebDev/birefnet-lite-512-onnx` @ `a1ef059c89d8982b4b5f801915024d8e2d55ea87`
- `onnx-community/BiRefNet_lite-ONNX` @ `de15b22ba131738a16dff04aab8bdf8dc32e3ac1` (processor)

Do not commit weights to git. Include the MIT license texts in the app credits.

## Server fallback (deferred)

Not part of v0.1. The browser 512/WASM path works on CPU-only browsers, so a
server fallback is an optimization, not a requirement. Keep the design below for
Phase 4 if real-device testing shows a gap.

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

| Metric | Budget | Measured |
|---|---|---|
| Initial HTML+CSS+JS | < 150 KB gz | ~12 KB gz (13.5 KB JS + 12 KB CSS) |
| Worker bundle | — | 547 KB raw (mostly Transformers.js) |
| Model download (first visit) | show progress | 123 MB (1024 WebGPU), 98 MB (fast), 192 MB (WASM 512), plus ~6.8 MB gz ORT wasm |
| Time to first cutout, desktop | < 10 s cold, < 5 s warm | 8.7–9.9 s in Playwright on the desktop test machine; spike 4.1–4.5 s |
| Time to first cutout, phone | < 30 s or 512 fallback | not measured on a real phone |
| 512 WASM fallback | usable | 5.6–6.6 s spike, 9–11 s under load |
| Huge input (3000×4500) | no OOM | 8.4 s, 2731×4096 output |
| Memory peak (desktop) | < 2 GB | not profiled; 1024 WASM OOM avoided |
| Lighthouse performance | ≥ 90 on landing page | not measured |

## Security & privacy

- Browser mode: no image bytes leave the device. Say so plainly.
- Server mode: transient processing, no storage, no logs with image data.
- The shipped headers (`app/public/_headers`): `X-Content-Type-Options: nosniff`,
  `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`,
  `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- No CSP yet. Adding one means allowing the Hugging Face CDN and jsDelivr, so
  it is a launch-checklist item rather than a default.
- Validate uploads; decode with a size cap; reject SVG (XSS vector).
- Strip EXIF in output (privacy): the output is re-encoded from canvas pixels.
- Turnstile only applies to the deferred server endpoint.
- No accounts → no PII to protect.

## Failure modes

| Failure | Response |
|---|---|
| WebGPU unavailable | 512 WASM fallback; warn on speed |
| WebGPU device lost / OOM | retry at 512 WebGPU, then 512 WASM |
| Model fetch fails | error with a retry action; cache makes later runs cheap |
| OOM on mobile | 512 WebGPU or 512 WASM; never 1024 WASM |
| Unsupported format | friendly error naming JPG/PNG/WebP; cleared on next valid file |
| Huge image | downscale to 4096 px long edge; mask input capped at 2048 px |

## Repo layout (actual)

```
app/
  src/
    main.ts
    style.css
    inference/         # worker.ts, client.ts, protocol.ts
    lib/               # image.ts, model.ts
  public/              # privacy.html, 404.html, _headers, favicon.svg
  scripts/smoke.mjs    # Playwright end-to-end check
benchmark/             # quality harness + manifest + results
docs/                  # this plan
plan/                  # gates + task board
```
