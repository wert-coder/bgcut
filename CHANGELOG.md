# Changelog

## Unreleased

### Added

- Refine editor: a mask-based Keep/Erase brush with adjustable size, undo/redo,
  reset to the AI mask, a touch magnifier, and full-resolution export. It adds no
  model download, upload, or server work; the existing mask canvas is edited
  locally. The 50-image quality gate still scores the raw model output.

### Fixed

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

## 0.1.0 — 2026-12-07

Initial pre-release of the browser app.

- BiRefNet-lite inference in a Web Worker: 1024 WebGPU on desktop, 512 WebGPU on
  mobile/fast mode, 512 WASM when WebGPU is unavailable. The 1024 model is never
  loaded into WASM.
- Model loading with download progress, pinned revisions, SHA-256 checks, and
  browser caching.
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
