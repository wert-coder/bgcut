# Task Board

## Now (Phase 0 — plan)

- [x] Write feasibility notes.
- [x] Write architecture options.
- [x] Write cost + licensing notes.
- [x] Define quality rubric and gates.
- [ ] Answer open questions.
- [ ] Pick a working name.
- [ ] Decide public/private repo.
- [ ] Commit and (optionally) push to GitHub.

## Next (Phase 1 — quality spike)

- [ ] Collect 50 licensed test images + manifest.
- [ ] Export/obtain BiRefNet-lite ONNX (FP16) + checksum.
- [ ] Build a throwaway inference page (no UI polish).
- [ ] Run browser BiRefNet-lite on the set.
- [ ] Run Cloudflare Images `segment` on the set.
- [ ] Run remove.bg comparison (paid or low-res).
- [ ] Blind scoring (2 reviewers).
- [ ] Fill scorecard; write verdict.
- [ ] Gate 1 decision.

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
