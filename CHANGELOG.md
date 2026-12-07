# Changelog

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
