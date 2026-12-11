# bgcut app

The production browser app: drop a photo, remove its background on your device,
download a transparent PNG or WebP. No upload endpoint, no accounts, no paid
services.

## Run it

Requires Node 20.19 or newer; Node 22 LTS is recommended.

```sh
cd app
npm install
npm run dev        # http://127.0.0.1:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server on `127.0.0.1:5173` |
| `npm run build` | Type-check, then build to `dist/` |
| `npm run preview` | Serve the production build on `127.0.0.1:4173` |
| `npm run smoke` | Playwright end-to-end check (needs a preview server) |
| `npm run deploy` | Build and upload `dist/` to Cloudflare Pages |

### URL overrides

- `?mode=fast` — force the 512 px WebGPU model (the default on mobile).
- `?mode=cpu` — force the 512 px WASM model, for testing the universal path.
- `?preload=1` — start the model download immediately, even on mobile, Save-Data,
  or a slow connection.

The choice is made once per session. Automatic selection: WebGPU and enough
memory → 1024, WebGPU on a small screen → 512, no WebGPU → 512 WASM. The 1024
model is never loaded into WASM; it runs out of memory there.

## How it works

1. `src/lib/image.ts` decodes the file with EXIF orientation, caps the long edge
   at 4096 px, and sends at most 2048 px of RGBA to the worker. The model input
   is only 512 or 1024, so larger payloads are wasted memory.
2. `src/inference/client.ts` starts a module Web Worker and retries with the
   next-best model if WebGPU is lost or allocation fails.
3. `src/inference/worker.ts` loads the pinned model with Transformers.js, runs
   it, sigmoids the logits, and posts a grayscale mask back.
4. `src/main.ts` resizes the mask over the original image, composites it onto a
   canvas, and drives the checkerboard, background colours, compare slider, and
   downloads. The mask is kept as a canvas so the Refine editor can paint into it
   directly with Canvas 2D compositing (`source-over` to keep,
   `destination-out` to erase) without re-running the model.
5. Refine strokes are stored as points, not pixels. Undo/redo replays the strokes
   from the last applied mask, so history stays small even for a 1024 px mask.
   Done rebuilds the full-resolution cutout from the edited mask.

Model repositories and revisions are pinned in `src/lib/model.ts`. The weights
come from the Hugging Face CDN on first use and are cached by the browser. ONNX
Runtime files come from jsDelivr, which is Transformers.js's
default. Pages limits a single file to 25 MiB and that binary is 25.6 MiB, so it
cannot ship in `dist/`; the build plugin removes the stray local copy. The
`dist/` upload is about 600 KB.

## Smoke test

Start a preview server in one terminal, then:

```sh
npm run preview
npm run smoke
```

Verified paths on the desktop test machine (Chromium): 1024 WebGPU, 512 WebGPU
(`?mode=fast`), 512 WASM (`?mode=cpu`), a 3000×4500 input, mobile emulation, an
invalid file, warm cache, compare slider, background swatches, refine brush
(erase, undo, apply), and download.

The benchmark sample images are not committed. Set `SAMPLE` to any JPG/PNG/WebP
with a clear subject before running; the default path only works in a checkout
that still has the Phase 1 samples. The default browser profile lives under the
OS temp directory and persists, so a second run tests the warm cache.

Useful environment variables:

| Variable | Default | Notes |
|---|---|---|
| `BASE_URL` | `http://127.0.0.1:4173` | Preview URL, including any `?mode=` |
| `SAMPLE` | `benchmark/spike/public/samples/portrait-woman.jpg` | Test image |
| `PROFILE` | temp profile | Reuse a directory to test the warm cache |
| `REPEAT` | `2` | Inference passes; `REPEAT=1` skips the warm second pass |
| `MOBILE` | off | `MOBILE=1` emulates a 390×844 phone |
| `HEADLESS` | `true` | `HEADLESS=false` to watch |
| `TIMEOUT` | `300000` | Total run timeout in ms |

Screenshots, the downloaded cutout, and a JSON summary are written to `out/`
(gitignored).

## Batch benchmark

Gate 1 needs the same app, not the spike harness, to process a set of images.
`npm run bench` drives the production UI with Playwright and saves full-resolution
cutouts, timings, a scorecard skeleton, and a summary.

```sh
npm run preview   # separate terminal

MANIFEST=../benchmark/manifest.json npm run bench
MANIFEST=../benchmark/manifest.json MODE=fast npm run bench
```

The manifest is `{ "images": [{ "id", "file", "category", "source", "author",
"license" }] }`; `file` is relative to the manifest. Output goes to
`out/benchmark/`:

- `cutouts/<id>.png` — full-resolution transparent cutouts
- `results.json` — per-image dimensions, inference seconds, wall time, errors
- `scorecard.csv` — blank reviewer/score columns, ready for blind scoring
- `summary.json` — counts and median time

Set `ONLY=id1,id2` to process a subset, `SCREENSHOTS=1` to keep page screenshots,
and `TIMEOUT` to change the per-image limit. The runner exits non-zero if any
image fails. It never overwrites an existing `scorecard.csv`, so scores are safe
across reruns.

Score the cutouts blind with the local review tool:

```sh
npm run review -- --reviewer "reviewer-1"
```

It serves randomized aliases, autosaves scores to
`out/benchmark/review/<reviewer>.json`, and exports CSV/JSON scorecards plus the
Gate 1 summary. Use neutral IDs such as `reviewer-1` and `reviewer-2` — not real
names or email addresses. Use `--fresh` to discard that reviewer's earlier
scores.

The Gate 1 set is 50 CC0 photos from Wikimedia Commons' Unsplash import, recorded
with source, author, and license in `benchmark/manifest.json`. Image files stay
gitignored; re-fetch them from the recorded Commons pages. The six older Phase 1
spike images remain uncommitted because their exact Unsplash URLs were not
captured.

## Deploy

```sh
npm run build
npx wrangler pages deploy dist --project-name bgcut-app
```

The site is static: no Pages Functions, no bindings, no environment variables.
`public/_headers` sets caching and basic security headers. `npm run deploy` does
both build and upload; it needs a Cloudflare login with Pages access and a
project named `bgcut-app` (edit the name in `package.json` if yours differs).

**Test deployment (2026-12-07):** <https://bgcut-app.pages.dev>. The project is
named `bgcut-app`; Pages project names are globally unique, which is why the
short `bgcut` name was unavailable. A fresh-profile smoke test against this URL
passed, including the Hugging Face model and jsDelivr runtime downloads. This is
a test URL, not a launch; keep it unlisted until Gate 1 and the launch checklist
pass. It sends `X-Robots-Tag: noindex` and blocks search crawlers in
`robots.txt`; link-preview crawlers are allowed so shared links render a card. A
custom domain can be attached to the project later without changing the app.

## Known limits

- First visit downloads 123 MB (1024 WebGPU), 98 MB (fast/512 WebGPU), or 192 MB
  (512 WASM), plus the runtime. Later visits use the browser cache. On desktop,
  the download starts in the background after the page is idle, so the model is
  often ready before the first image; phones, Save-Data, slow connections, and
  the WASM-only path wait until a photo is chosen. `?preload=1` overrides that and
  starts immediately. Measured on a desktop Apple silicon machine under Playwright: 36.3 s cold to ready,
  3.1 s warm to ready, then 8.1–8.2 s upload-to-result.
- 1024 WebGPU takes roughly 4–10 s per image depending on the machine; the 512
  WASM fallback is slower.
- Output is capped at 4096 px on the long edge.
- The Refine editor has no pinch zoom or pan yet; on touch, precision relies on
  the magnifier loupe.
- Real mid-range and low-end phones are not tested yet; mobile has only been
  emulated.
- Quality has passed a six-image provisional gate, not the full 50-image blind
  gate.

## License

MIT for the app code. BiRefNet-lite weights are MIT; see
`../docs/05-licensing.md`. Model revisions and attribution are in
`src/lib/model.ts` and the privacy page.
