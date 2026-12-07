# Decisions

Format: short ADRs. Statuses: proposed / accepted / rejected / superseded.

## ADR-001 — Browser-first inference

**Status:** accepted (2026-12-07, early spike)
**Context:** Server-side GPU inference can't be free at unlimited scale. A 512 browser fallback now covers CPU-only browsers.
**Decision:** Default to BiRefNet-lite in the browser; server is optional and deferred.
**Consequences:** $0 marginal cost; large first download; mobile variability; privacy win.
**Alternatives:** server-only with Images (capped), Containers (paid), Workers AI (no model).

## ADR-002 — BiRefNet-lite as the default model

**Status:** accepted (2026-12-07, early spike; full 50-image gate still open)
**Context:** BiRefNet is MIT, high-res, and won Cloudflare's evaluation. Lite is ~123 MB fp16 ONNX vs ~973 MB full. The six-image spike showed clean hair, fur, product, and thin-structure edges.
**Decision:** Ship BiRefNet-lite; offer full BiRefNet only server-side, if ever.
**Consequences:** good quality/size tradeoff; may lose some hair edges vs full model.
**Alternatives:** U2Net (smaller, weaker), IS-Net, RMBG (non-commercial), @imgly (AGPL).

## ADR-003 — Cloudflare Pages + R2

**Status:** superseded by ADR-010
**Context:** Static hosting is free; Pages caps files at 25 MiB, model is bigger.
**Decision:** App on Pages; weights on R2 with a custom domain; long cache + checksum.
**Consequences:** two deploy targets; R2 config; free egress.
**Alternatives:** Workers static assets, Hugging Face model hosting, GitHub Releases (rejected: not a CDN).

## ADR-004 — No accounts or payments in v0.1

**Status:** accepted
**Context:** Adds complexity, PII, billing, support. The wedge is free/no-signup.
**Decision:** No auth, no DB, no payments.
**Consequences:** no history or quotas per user; server fallback needs IP/global limits only.
**Alternatives:** magic-link accounts, credits.

## ADR-005 — Server fallback uses Cloudflare Images, not Containers

**Status:** proposed (deferred to Phase 4)
**Context:** Images exposes `segment=foreground` (BiRefNet) and bills as a transformation; Containers require $5/mo + usage. The browser 512 fallback removes the v0.1 need.
**Decision:** If a server fallback is added, use Images; no containers in v0.1.
**Consequences:** 5k/month cap; no custom model; minimal ops.
**Alternatives:** Containers (paid), external Replicate/HF (paid, data transfer).

## ADR-006 — Benchmark before building the app

**Status:** accepted (amended 2026-12-07)
**Context:** The whole project hinges on quality/perf, not UI.
**Decision:** Run a quality spike before app code. A six-image provisional pass (Gate 1a) is enough to start the app scaffold; the full 50-image blind gate is still required before launch.
**Consequences:** de-risks the model first; the remaining gate can run in parallel without betting the launch.
**Alternatives:** build first, benchmark later (rejected: sunk-cost trap); wait for all 50 before any UI (slower, no quality benefit).

## ADR-007 — Private repo until launch

**Status:** superseded by ADR-015 (2026-12-07)
**Context:** The project may be killed after Gate 1. A private repo avoids publishing a half-plan and lets us rename/reposition cheaply.
**Decision:** Keep GitHub private until the launch checklist is done; then publish under MIT.
**Consequences:** no early contributors/visibility; easy to flip later.
**Alternatives:** public now (rejected at the time: premature).

## ADR-008 — Browser-first, with a capped server fallback

**Status:** accepted, narrowed 2026-12-07
**Context:** Browser inference is the only $0-at-scale path. The spike found a working 512/WASM fallback, so the server fallback is no longer needed for v0.1.
**Decision:** Ship browser inference as the default, with 1024 WebGPU and 512 WASM. Add the server fallback only if real-device testing shows a gap and Gate 3 passes.
**Consequences:** one code path for v0.1; the server path remains optional.
**Alternatives:** browser-only with no server plan (simpler, weaker on very old devices), server-only (capped, not free at scale).

## ADR-009 — $0 budget for Phase 1

**Status:** accepted
**Context:** No money to spend on APIs, credits, domains, or paid plans right now.
**Decision:** Use free tiers, free previews, local inference, and open models only. No paid remove.bg credits.
**Consequences:** remove.bg comparison may be low-res; Cloudflare Images/full BiRefNet becomes the high-res reference.
**Alternatives:** buy credits (revisit only if the project earns/sponsors money).

## ADR-010 — Hugging Face CDN for weights in v0.1

**Status:** accepted (supersedes ADR-003)
**Context:** Pages caps individual files at 25 MiB, so the 98–123 MB model cannot be served from Pages. R2's free tier still requires billing setup; the budget forbids that.
**Decision:** Load pinned model revisions from the Hugging Face CDN via Transformers.js for v0.1. Record revisions and SHA-256 in `app/src/model.ts`.
**Consequences:** no billing; HF availability/latency is a dependency; no custom domain needed. Revisit R2 if the project can accept billing or gets a sponsor.
**Alternatives:** R2 (needs card), GitHub Releases (not a CDN), quantized <25 MB model (quality/speed unproven).

## ADR-011 — Patched WebGPU graph

**Status:** accepted
**Context:** The stock 1024 BiRefNet-lite export needs 11 storage buffers per shader; WebGPU allows 10, so it fails at runtime.
**Decision:** Use `wonfy/BiRefNet_lite-ONNX-webgpu` @ `c40eaa22…`, which rewrites Concat/Split/Sum/GatherND and folds constants without changing weights. Use fp16 weights with fp32 I/O.
**Consequences:** same quality (IoU 0.998 on portraits vs Node fp32), runs on WebGPU; one more third-party repo to pin/audit. MIT.
**Alternatives:** patch the graph ourselves (more work), use the stock model on WASM (OOM), use a weaker model.

## ADR-012 — Browser fallback: 512 WASM

**Status:** accepted
**Context:** 1024 WASM OOMs at 4 GB even with fp16 weights. A 512 export runs in 5.6–6.6 s on the test machine and fits memory.
**Decision:** If WebGPU is unavailable, load the 512 fp32 model with WASM. For low-memory/mobile WebGPU, prefer 512. Never load 1024 into WASM.
**Consequences:** universal browser support; lower quality on thin structures (bicycle IoU 0.82 vs 1024); 192 MB download for the WASM path.
**Alternatives:** server fallback (deferred), 512 quantized (future), tell old devices to use another tool (worse UX).

## ADR-013 — Defer the server fallback

**Status:** accepted
**Context:** The 512 WASM path removes the requirement for a server fallback. Cloudflare Images `segment` is untested here (no Images API scope), capped at 5k/month, and adds upload/privacy/abuse surface.
**Decision:** v0.1 is browser-only. Keep the Worker/Images design in the architecture doc for Phase 4; do not build it now.
**Consequences:** simpler launch, no quota, no upload; very old devices get slower/lower-quality 512 results.
**Alternatives:** build Images fallback now (unvalidated quality, scope/auth work), require WebGPU (excludes users).

## ADR-014 — ONNX Runtime from jsDelivr, not self-hosted

**Status:** accepted (2026-12-07, supersedes the short-lived self-hosted setup)
**Context:** We first bundled ONNX Runtime's WebAssembly so the only third-party request was the model. That file (`ort-wasm-simd-threaded.asyncify.wasm`) is 25.6 MiB, and Cloudflare Pages rejects any file over 25 MiB. R2 would lift the cap but requires billing setup, which the $0 budget forbids. Transformers.js 4.3.2 already pins and loads `onnxruntime-web@1.31.0-dev.20260914-8d85527a0` from jsDelivr by default.
**Decision:** Let Transformers.js load the runtime from jsDelivr; remove the local 26.9 MB asset with a Vite build plugin. Pin `@huggingface/transformers` exactly so the transitive ORT version stays fixed.
**Consequences:** the deploy is ~600 KB and fits the free plan; a second CDN is disclosed in the privacy page; jsDelivr availability is a dependency; the browser caches the runtime after first use.
**Alternatives:** R2 (needs a card), quantize/trim the runtime (not supported), drop WASM fallback and require WebGPU (excludes users), pay for a Pages limit increase (not free).

## ADR-015 — Publish the source before the product launch

**Status:** accepted (2026-12-07, supersedes ADR-007)
**Context:** The app, tests, and docs are stable enough to share. The remaining gates are real-device quality and performance, not secret implementation. Keeping the source private adds no protection now.
**Decision:** Publish the GitHub repository under MIT while keeping the Pages deployment unindexed and unlisted. Do not call it a product launch until Gate 1 (50 images), real-phone testing, and the launch checklist pass.
**Consequences:** earlier visibility and contributions; the test URL is reachable by anyone with the repo link but stays out of search; public docs must stay honest about open gates.
**Alternatives:** keep private until every gate passes (slower feedback, no benefit); full product launch now (rejected: quality and phone evidence are incomplete).
