# Task Board

## Now (Phase 0 — plan)

- [x] Write feasibility notes.
- [x] Write architecture options.
- [x] Write cost + licensing notes.
- [x] Define quality rubric and gates.
- [x] Answer the Phase 0 questions that block work (private, name, budget, dual-mode).
- [x] Pick a working name (`bgcut`) — final name later.
- [x] Decide public/private repo (private until launch).
- [x] Commit and push to GitHub.
- [x] Research model files and ONNX variants.

## Phase 1 — quality spike (done enough to proceed)

- [x] Download BiRefNet-lite ONNX (FP16 + FP32) + checksum.
- [x] Build a throwaway inference page (no UI polish).
- [x] Collect the first test images (6; exact Unsplash URLs still to recover).
- [x] Run browser BiRefNet-lite on the set (WebGPU 1024, WebGPU 512, WASM 512).
- [ ] Run Cloudflare Images `segment` on the set — blocked: no Images API scope.
- [ ] Run remove.bg comparison — not done; no credits, free preview not automated.
- [ ] Full blind scoring (2 reviewers, 50 images).
- [x] Write the early scorecard/verdict: `benchmark/results-2026-12-07.md`.
- [x] Gate 1a decision: provisional pass.

## Phase 2 — browser MVP (built, not deployed)

- [x] Scaffold `app/` (Vite + TypeScript, no framework).
- [x] Inference Web Worker: 1024 WebGPU primary, 512 WebGPU fast path, 512 WASM fallback.
- [x] Model loader with progress, cache, pinned revisions and hashes.
- [x] Drag/drop, paste, file picker.
- [x] Checkerboard preview, background colors, compare slider.
- [x] Download transparent PNG / WebP.
- [x] Error states, mobile layout, privacy copy, 404 page.
- [x] Build + Playwright smoke test: WebGPU 1024, WebGPU 512, WASM 512,
      large input, mobile emulation, invalid file, warm cache, download.
- [x] Validate the static build and headers with `wrangler pages dev`.
- [x] App docs (`app/README.md`) and updated root/architecture/roadmap docs.
- [x] Batch Gate 1 runner (`npm run bench`) driving the production app.
- [ ] Assemble the 50-image licensed set with sources and categories.
- [ ] Expand benchmark to 50 images and run the full Gate 1.
- [ ] Real mid-range/low-end phone tests.
- [x] Deploy to Cloudflare Pages (test) and re-run the smoke test:
      <https://bgcut-app.pages.dev>.
- [x] Preload the model after load on desktop; wait for intent on mobile,
      Save-Data, slow networks, and the WASM-only path. Dedupe concurrent
      `prepare()` calls and show progress in `#deviceNote`.
- [x] Publish the GitHub repo under MIT with CI, contributor docs, security
      policy, issue templates, and a pre-release tag. The Pages deployment stays
      `noindex` until the product gates pass.

## Next (before launch)

- [ ] Assemble the 50-image licensed set (source, author, license per image).
- [ ] Run the 50-image blind gate with two reviewers.
- [ ] Fix any quality failures the gate exposes.
- [ ] Browser matrix: Chrome/Edge/Firefox/Safari, desktop and phone.
- [ ] Accessibility and Lighthouse pass.
- [ ] Name/domain/trademark decision.
- [ ] Public repo + launch checklist.

## Later (only if Gate 1 passes and the app ships)

- [ ] Scaffold app (Astro/React or Vite).
- [ ] Model loader + cache + progress.
- [ ] Web Worker + WebGPU/WASM.
- [ ] Composite/download UI.
- [ ] Deploy to Cloudflare Pages.
- [ ] Mobile pass.
- [ ] Server fallback (Gate 3).
- [ ] Launch (Gate 4).

## Not doing (v0.1)

- Accounts, payments, API, batch, 4K, plugins, native apps.
- Custom model training.
- Removing the browser-first architecture in favor of a free server.

## Blocked / questions

- Name/domain.
- Public repo timing (private until launch, by decision).
- remove.bg comparison (no paid credits; not required for Gate 1a).
- Real-device testing (no mid-range/low-end phones available yet).
- Cloudflare Images `segment` benchmark (no Images API scope).
