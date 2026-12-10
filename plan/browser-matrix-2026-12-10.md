# Browser matrix — 2026-12-10

Environment: desktop browser matrix on Apple silicon. The app was the production
build served locally. Model files were served from a local mirror so Hugging
Face throughput did not affect the compatibility result; the shipped bundle and
inference code were unchanged.

| Engine | Version | WebGPU adapter | Result |
|---|---|---|---|
| Chromium / Playwright | 145 | yes | 1024 WebGPU pass; mobile 512 WebGPU pass; forced CPU pass |
| Firefox, headed | 159 | yes | 1024 WebGPU fails at inference (WGSL `Pad` shader rejected); 512 WebGPU fails too; 512 CPU pass |
| Firefox, headless | 159 | no | 512 CPU pass |
| WebKit / Playwright, headed | 27.2 | yes | 1024 WebGPU fails at buffer download; 512 WebGPU pass; 512 CPU pass |
| WebKit / Playwright, headless | 27.2 | yes | 1024 fails, 512 fails without model present, CPU pass |
| Safari, system | 27.2 | not tested | blocked: "Allow Remote Automation" is off in Safari settings |

Full-flow checks in Firefox and WebKit included upload, transparent cutout,
refine open, erase, undo, apply, and PNG download.

## Findings

1. **Firefox cannot run the WebGPU models with ORT today.** ONNX Runtime Web's
   own compatibility table lists Firefox as unsupported for WebGPU. The app
   used to try 1024 then 512 WebGPU before the CPU model: 221 MB of downloads
   and two failed initializations. It now selects 512 CPU immediately for
   Firefox. Measured full flow dropped from 74.9 s to 34.3 s on the local
   mirror. `?mode=fast` remains an explicit override.
2. **WebKit/Safari-engine 1024 WebGPU fails in Playwright.** The 1024 session
   initializes, then output buffer download fails in ORT. The app falls back to
   512 WebGPU, which works (6.6 s inference, 55.4 s full flow). This may be
   specific to Playwright's WebKit build rather than Safari 27.2, so real Safari
   still needs a run before changing the Safari path.
3. **An interrupted model download can poison Chromium's HTTP cache.** The same
   profile failed the 512 download twice with "network error"; deleting only
   `Default/Cache` fixed it. The app's Cache API entry was not corrupted. A
   follow-up could set `env.fetch` to `cache: "no-store"` for model files so the
   HTTP cache does not keep a second copy (the profile held a 94 MB HTTP cache
   entry alongside the app cache). Not shipped without a focused reproduction.
4. **A cold model download dominates wall time** when the browser profile is
   fresh. Desktop smoke took 332 s including the 123 MB model at today's
   throttled Hugging Face throughput; a fresh-profile mobile run took 101.7 s.

## Remaining

- Real Safari (enable Safari Settings → Developer → Allow Remote Automation).
- Real mid-range/low-end phones, including the phone that crashes in fast mode.
- Edge and Brave: both Chromium-based; not run separately.
- Phone Safari and phone Chrome on real hardware.
