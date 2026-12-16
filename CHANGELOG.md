# Changelog

## Unreleased

### Added

- Refine editor: a mask-based Keep/Erase brush with adjustable size, undo/redo,
  reset to the AI mask, a touch magnifier, and full-resolution export. It adds no
  model download, upload, or server work; the existing mask canvas is edited
  locally. The 50-image quality gate still scores the raw model output.

### Fixed

- The app now composites into the visible original and cutout canvases instead
  of keeping a second full-resolution copy of each. On a 12 MP photo that removes
  roughly 100 MB of canvas memory, the largest avoidable allocation on phones.
- Worker lifecycle hardening: late messages or crashes from a replaced worker
  cannot clear the current one, a ready model is only reused when the caller's
  fallback plan includes it, and a failed `postMessage` now rejects instead of
  leaving inference pending forever.
- Inference now validates the mask shape and tensor type, and disposes the input
  and logits tensors even when preprocessing or inference throws.
- A browser without a WebP encoder no longer downloads PNG bytes named `.webp`;
  the app points the user at the PNG button, and the download link is attached
  to the document for Safari/Firefox reliability.
- The review gate treats a dataset with no hair/fur images as not applicable
  instead of failing, rejects duplicate entries in a saved review order, and
  backs up corrupt or mismatched reviewer state before replacing it.
- The review navigation count uses the actual image total instead of a hardcoded
  50, and the benchmark/smoke scripts resolve their own paths with
  `fileURLToPath` so checkouts with spaces or non-ASCII characters work.
- Firefox now goes straight to the CPU model instead of downloading the 1024
  and 512 WebGPU models first. ONNX Runtime Web's WebGPU backend fails at
  inference on Firefox, so the old path wasted 221 MB before falling back. The
  device note explains the fallback; `?mode=fast` still forces WebGPU for testing.
- The refine loupe now keeps the point under the finger centred on photos that
  are not square, including near the image edges, and the brush outline matches
  its on-screen footprint.
- A model fallback is reused for later images instead of retrying the larger
  model that already failed, which wasted time and memory on phones. An idle
  worker crash now reloads cleanly instead of leaving the next run waiting.
- The progress panel no longer keeps a stale fallback explanation, and a
  rejected file's "Try again" opens the picker instead of re-running the image
  already on screen. Images whose file type is missing are accepted by their
  extension, and Reset cannot run while an export is being encoded.
- Mobile: tapping the dropzone no longer starts the 98–192 MB model download
  while the phone's photo picker is open. That could make the browser discard the
  tab and reload the page, losing the chosen photo. The model now starts only
  after a file is selected.
- Added a notice when the browser reloads during model loading, naming the model
  that was preparing, so a genuine low-memory crash is visible instead of silent.
- Added Open Graph and Twitter card metadata plus a 1200×630 preview image.
  Search crawlers remain blocked; link-preview crawlers are allowed.

- Every response now sends a Content-Security-Policy and HSTS. The policy allows
  the app's own origin plus the model hosts and the ONNX Runtime on jsDelivr,
  with `wasm-unsafe-eval` for the WASM backend and `blob:` for the runtime's
  dynamically imported module.

## 0.1.0 — 2026-12-07

Initial pre-release of the browser app.

- BiRefNet-lite inference in a Web Worker: 1024 WebGPU on desktop, 512 WebGPU on
  mobile/fast mode, 512 WASM when WebGPU is unavailable. The 1024 model is never
  loaded into WASM.
- Model loading with download progress, pinned revisions, recorded SHA-256
  hashes, and browser caching.
- Desktop model preload after page idle; mobile, Save-Data, slow-network, and
  WASM-only sessions wait for a tap or drag. `?preload=1` forces preload.
- Drag/drop, paste, and file picker; EXIF orientation; 4096 px output cap.
- Checkerboard preview, background colours, compare slider, transparent PNG and
  WebP downloads.
- Mobile layout, privacy page, 404 page, security headers.
- Playwright smoke coverage for all three inference paths, large inputs, mobile
  emulation, invalid files, warm cache, and downloads.
- Gate 1 batch benchmark runner.

### Known limitations

- The 50-image blind quality gate is not complete. Six images passed
  provisionally.
- Real mid-range and low-end phones are not tested yet.
- The warm 1024 WebGPU result is 7.5–10 s under Playwright, above the 5 s target.
- First visit downloads 98–192 MB of model weights plus the runtime.

This is a test build, not a public product launch.
