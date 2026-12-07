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

## Now (Phase 2 — browser MVP)

- [ ] Scaffold `app/` (Vite + TypeScript, no framework for now).
- [ ] Inference Web Worker: 1024 WebGPU primary, 512 WASM fallback.
- [ ] Model loader with progress, cache, pinned revisions.
- [ ] Drag/drop, paste, file picker.
- [ ] Checkerboard preview, background color, compare slider.
- [ ] Download transparent PNG / WebP.
- [ ] Error states, mobile layout, privacy copy.
- [ ] Build + local browser test.
- [ ] Expand benchmark to 50 images and run the full Gate 1.

## Later (only if Gate 1 passes)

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
- Public repo now?
- remove.bg benchmark budget.
