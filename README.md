# bgcut (working title)

> Free, private, MIT-licensed background removal that runs in your browser. Hosted on Cloudflare at zero marginal cost.

**Status: Phase 2 — browser MVP built, passing end-to-end tests, and live as a
test deployment at <https://bgcut-app.pages.dev>.** The Phase 1 spike passed
provisionally on six images; the full 50-image blind gate and real-device tests
are still required before launch. Results:
[`benchmark/results-2026-12-07.md`](benchmark/results-2026-12-07.md).

**Decisions so far:** private until launch · working name `bgcut` · browser-only
for v0.1 · **$0 budget** (no paid services or benchmark credits).

## What the spike showed

| Path | Warm inference (desktop test machine) | Quality |
|---|---|---|
| BiRefNet-lite 1024, WebGPU | 4.1–4.5 s | best; clean hair, fur, spokes |
| BiRefNet-lite 512, WebGPU | 2.4–3.4 s | close on portraits/fur, weaker on spokes |
| BiRefNet-lite 512, WASM | 5.6–6.6 s | universal fallback, same quality |
| BiRefNet-lite 1024, WASM | OOM | do not use |

The stock ONNX export can't run on WebGPU (storage-buffer limit). A graph
rewrite of the same MIT weights fixes it; browser masks match the Node fp32
reference within IoU 0.998 on portraits.

## The plan

1. **Default:** BiRefNet-lite 1024 on WebGPU. No upload, no per-image cost.
2. **Fallback:** BiRefNet-lite 512 on WebGPU (mobile/fast mode) or WASM
   (browser without WebGPU). The 1024 model is never loaded into WASM.
3. **Hosting:** static app on Cloudflare Pages; pinned weights from the Hugging
   Face CDN (Pages caps files at 25 MiB, and R2 needs billing setup). ONNX
   Runtime's WASM binary is also loaded from jsDelivr for the same reason.
4. **Server fallback:** deferred. The browser fallback removes the v0.1 need;
   Cloudflare Images `segment` remains a Phase 4 option.

## Run the app

```sh
cd app
npm install
npm run dev
```

Open http://127.0.0.1:5173, drop a JPG/PNG/WebP, and download the cutout.
`?mode=fast` forces the 512 px WebGPU model; `?mode=cpu` forces the WASM
fallback. Add `?preload=1` to start the model download immediately even on
mobile or a metered connection. On desktop the model starts downloading in the
background after the page loads, so it is often ready before the first image;
phones, Save-Data, slow connections, and the CPU-only path wait for a tap or
drag. Build, test, and deploy details are in [app/README.md](app/README.md).

## Read this first

- [app/README.md](app/README.md) — how to run, test, and deploy the app
- [docs/00-overview.md](docs/00-overview.md) — one-page summary and verdict
- [docs/03-architecture.md](docs/03-architecture.md) — the browser pipeline
- [plan/go-no-go.md](plan/go-no-go.md) — the gates that decide whether we build
- [benchmark/results-2026-12-07.md](benchmark/results-2026-12-07.md) — spike data

## Repo status

`app/` is the production browser MVP. `benchmark/spike/` is the throwaway
quality/perf harness; it is not the product. No model weights are committed.
The repo stays private. The Pages URL above is a test deployment, not a launch:
the 50-image gate and launch checklist are still open.

## License

Code: [MIT](LICENSE). Model weights have their own licenses; see [docs/05-licensing.md](docs/05-licensing.md). BiRefNet is MIT.

---

Working name only. Check trademark/domain before launch.
