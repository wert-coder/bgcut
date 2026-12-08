# bgcut

[![CI](https://github.com/wert-coder/bgcut/actions/workflows/ci.yml/badge.svg)](https://github.com/wert-coder/bgcut/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-c7f464.svg)](LICENSE)

Free, private background removal that runs entirely in your browser. No upload,
no account, no watermark, no per-image cost.

**[Try the test build](https://bgcut-app.pages.dev)** ·
[How it works](docs/03-architecture.md) ·
[Benchmark](benchmark/results-2026-12-07.md)

![bgcut landing page with a dropzone](docs/assets/landing.jpg)

![bgcut removing the background from a dog photo, shown with a before/after slider](docs/assets/result.jpg)

*Demo photo: [Karen Arnold](https://commons.wikimedia.org/wiki/File:Dog-portrait-1367008135LpJ.jpg),
CC0, via Wikimedia Commons.*

## What it does

- Removes the background from JPG, PNG, and WebP images up to 20 MB.
- Runs BiRefNet-lite locally: 1024 px on WebGPU, 512 px on WebGPU for
  mobile/fast mode, or 512 px on WASM when WebGPU is unavailable.
- Previews the cutout on a checkerboard, a solid colour, or the original image
  with a compare slider.
- Refines the automatic cutout with a Keep/Erase brush, undo/redo, and reset to
  the AI mask. Edits stay on-device and are used by the export.
- Downloads a transparent PNG or WebP. Background colours are baked into the
  export.
- Keeps the image on your device. There is no upload endpoint, account,
  tracking cookie, analytics script, or watermark.
- MIT licensed.

## Why browser-side

Server-side background removal costs money per image. Browser inference is the
only path here that stays free at any volume, and it has a better privacy story:
the photo never leaves the machine.

The tradeoff is the first visit. The browser downloads a pinned model (123 MB
for the 1024 WebGPU path, 98 MB for 512 WebGPU, or 192 MB for 512 WASM) plus
about 27 MB of ONNX Runtime. Those files are cached by the browser. On desktop,
the model starts loading in the background after the page is idle; phones,
Save-Data, slow connections, and the WASM-only path wait until you choose a
photo.

The model revisions and SHA-256 hashes are pinned in
[`app/src/lib/model.ts`](app/src/lib/model.ts). The weights come from the Hugging
Face CDN and the runtime from jsDelivr because Cloudflare Pages caps a single
file at 25 MiB.

## Performance

These are measured numbers, not marketing. The app runs end-to-end in Chromium
on a desktop Apple silicon machine under Playwright; real phones and other browsers are still being tested.

| Path | Default on | Measured result | Notes |
|---|---|---|---|
| BiRefNet-lite 1024, WebGPU | desktop | 7.5–10 s per image | Best quality; clean hair and fur |
| BiRefNet-lite 512, WebGPU | phones, `?mode=fast` | ~4–6 s | Close on portraits and fur |
| BiRefNet-lite 512, WASM | browsers without WebGPU | ~9–11 s under load | Universal fallback; same quality as 512 |
| BiRefNet-lite 1024, WASM | not offered | out of memory | Never loaded into WASM |

The Phase 1 spike measured 4.1–4.5 s for the 1024 model; the production app is
currently slower under Playwright and the gap is still being investigated. The
warm <5 s target is not consistently met yet, so it is an open gate, not a
claim.

## Run it locally

Requires Node 20.19 or newer; Node 22 LTS is recommended.

```sh
cd app
npm ci
npm run dev
```

Open <http://127.0.0.1:5173>, drop an image, and download the cutout.

Useful overrides:

- `?mode=fast` — force the 512 px WebGPU model.
- `?mode=cpu` — force the 512 px WASM model.
- `?preload=1` — start loading the model immediately, including on mobile or a
  metered connection.

Build, test, deploy, and troubleshooting details are in
[`app/README.md`](app/README.md).

## Test and benchmark

```sh
cd app
npm run build
npm run preview   # in another terminal
npm run smoke
```

The smoke test needs a JPG/PNG/WebP with a clear subject. Set `SAMPLE` to your
own file. It covers the 1024 WebGPU, 512 WebGPU, and 512 WASM paths, a large
input, mobile emulation, invalid files, warm cache, controls, and download.

CI builds the app on every push and pull request. It does not run the smoke test:
the model download and WebGPU are too heavy for a standard runner.

The Gate 1 benchmark runner is `npm run bench`; see
[`app/README.md#batch-benchmark`](app/README.md#batch-benchmark) and
[`benchmark/README.md`](benchmark/README.md). The 50-image blind set is not
assembled yet. Six local-only images passed provisionally; their exact sources
were not captured, so they are not committed and cannot be republished.

## Status

This is a **pre-release test build**, not a public product launch.

- [x] Browser MVP: inference, fallback, preview, export, mobile layout, privacy
      page, security headers.
- [x] Model preload policy, pinned weights, smoke suite, benchmark runner.
- [x] Public MIT source, CI, contributor docs.
- [ ] 50-image blind quality gate with two reviewers.
- [ ] Real mid-range and low-end phone testing.
- [ ] Warm 1024 result under 5 s.
- [ ] Browser matrix: Chrome/Edge, Firefox, Safari, desktop and phone.
- [ ] Final name/domain/trademark check and a custom domain.

The Pages deployment is deliberately unindexed (`X-Robots-Tag: noindex` and
search crawlers blocked in `robots.txt`) until the quality and device gates
pass. Link-preview crawlers are allowed so shared links render a card. `bgcut` is
a working name.

## Privacy

Images are decoded and processed in the page or a Web Worker. They are not sent
to Cloudflare, Hugging Face, jsDelivr, or anyone else. The model, processor
config, and runtime are downloaded from those hosts, so those requests reveal
normal request metadata (IP address, user agent, time) but never image data.

Read the full [privacy page](https://bgcut-app.pages.dev/privacy) or the source
in [`app/public/privacy.html`](app/public/privacy.html).

## Project docs

- [`app/README.md`](app/README.md) — run, test, benchmark, deploy.
- [`docs/00-overview.md`](docs/00-overview.md) — what this is and the verdict.
- [`docs/03-architecture.md`](docs/03-architecture.md) — the browser pipeline.
- [`docs/05-licensing.md`](docs/05-licensing.md) — model and code licenses.
- [`docs/06-quality-plan.md`](docs/06-quality-plan.md) — the 50-image gate.
- [`docs/10-launch-checklist.md`](docs/10-launch-checklist.md) — what is still
  open before a product launch.
- [`plan/go-no-go.md`](plan/go-no-go.md) — gate results and decision log.

The `docs/` and `plan/` folders are working notes. They are public for context,
not a promise of every roadmap item.

## License

Code: [MIT](LICENSE). Model weights have their own licenses; the app only
downloads them at runtime. See [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)
and [`docs/05-licensing.md`](docs/05-licensing.md). BiRefNet is MIT.

## Contributing and security

- [Contributing](CONTRIBUTING.md)
- [Code of conduct](CODE_OF_CONDUCT.md)
- [Security policy](SECURITY.md) — report vulnerabilities privately, never in a
  public issue.
- [Issues](https://github.com/wert-coder/bgcut/issues)
