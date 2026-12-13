# Task Board

## Phase 0 — plan (done)

- [x] Write feasibility notes.
- [x] Write architecture options.
- [x] Write cost + licensing notes.
- [x] Define quality rubric and gates.
- [x] Answer the Phase 0 questions that block work (privacy, name, budget, dual-mode).
- [x] Pick a working name (`bgcut`) — final name later.
- [x] Decide repo visibility (private at first; public source before product launch, ADR-015).
- [x] Commit and push to GitHub.
- [x] Research model files and ONNX variants.

## Phase 1 — quality spike (done enough to proceed)

- [x] Download BiRefNet-lite ONNX (FP16 + FP32) + checksum.
- [x] Build a throwaway inference page (no UI polish).
- [x] Collect the first test images (6; sources were not captured, so they are local-only and not committed).
- [x] Run browser BiRefNet-lite on the set (WebGPU 1024, WebGPU 512, WASM 512).
- [ ] Run Cloudflare Images `segment` on the set — blocked: no Images API scope.
- [ ] Run remove.bg comparison — not done; no credits, free preview not automated.
- [ ] Full blind scoring (2 reviewers, 50 images).
- [x] Write the early scorecard/verdict: `benchmark/results-2026-12-07.md`.
- [x] Gate 1a decision: provisional pass.

## Phase 2 — browser MVP (built, deployed, public source)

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
- [x] Assemble the 50-image licensed set with sources and categories: 50 CC0
      Unsplash photos via Wikimedia Commons, recorded in `benchmark/manifest.json`.
- [x] Build the local blind review tool (`npm run review`): randomized aliases,
      autosave, Gate 1 summary, CSV/JSON export, multiple reviewers.
- [x] Run the 50-image benchmark at 1024: 50/50 processed, median 7.9 s.
- [ ] Complete the blind review with two reviewers; reviewer 1 failed the gate
      (84% acceptable, 64% good, 4 catastrophes; thin structures are the weak spot).
- [x] Draft a scoped launch promise for people/portraits and honest limit wording
      (`plan/gate-1b-draft.md`); not adopted until reviewer 2 confirms.
- [ ] Run the second blind review on the full 50-image set.
- [ ] Real mid-range/low-end phone tests.
- [x] Deploy to Cloudflare Pages (test) and re-run the smoke test:
      <https://bgcut-app.pages.dev>.
- [x] Preload the model after load on desktop; on mobile, Save-Data, slow
      networks, and the WASM-only path, wait until a photo is chosen. Dedupe
      concurrent `prepare()` calls and show progress in `#deviceNote`.
- [x] Publish the GitHub repo under MIT with CI, contributor docs, security
      policy, issue templates, and a pre-release tag. The Pages deployment stays
      `noindex` until the product gates pass.

## Post-MVP — refine editor (built, device testing pending)

- [x] Keep/Erase brush over the existing mask, adjustable size.
- [x] Undo/redo, reset to the AI mask, and full-resolution export from the edited mask.
- [x] Touch-first dialog with a magnifier loupe; mouse and keyboard shortcuts.
- [x] Smoke coverage for erase, undo, apply, and refined export.
- [ ] Pinch zoom/pan for precise touch editing.
- [ ] Feather slider and edge-aware refinement.
- [ ] Test the editor on a real phone once the model-loading crash is understood.

## Next (before launch)

- [x] Assemble the 50-image licensed set (source, author, license per image).
- [ ] Run the 50-image blind gate with two reviewers (`npm run review`).
- [ ] Fix any quality failures the gate exposes.
- [x] Reuse the original and display canvases instead of keeping duplicate
      full-resolution copies (2026-12-13).
- [ ] Retest the phone that crashes in fast mode now that canvas duplication is
      gone.
- [ ] Browser matrix: Chrome/Edge/Firefox/Safari, desktop and phone. Desktop
      Chromium, Firefox, and WebKit are done; real Safari needs Allow Remote
      Automation enabled; real phones remain. See
      `plan/browser-matrix-2026-12-10.md`.
- [ ] Accessibility and Lighthouse pass.
- [ ] Name/domain/trademark decision.
- [ ] Launch checklist (repo is public; product launch still gated).

## Later (only after Gate 1 and the launch checklist pass)

- [ ] Server fallback (Gate 3) if real phones show a quality/speed gap.
- [ ] Custom domain and public product launch (Gate 4).
- [ ] Post-launch monitoring and maintenance.

## Not doing (v0.1)

- Accounts, payments, API, batch, 4K, plugins, native apps.
- Custom model training.
- Removing the browser-first architecture in favor of a free server.

## Blocked / questions

- Name/domain and trademark check.
- remove.bg comparison (no paid credits; not required for Gate 1a).
- Real-device testing (no mid-range/low-end phones available yet).
- Cloudflare Images `segment` benchmark (no Images API scope).
