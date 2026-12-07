# Decisions

Format: short ADRs. Statuses: proposed / accepted / rejected / superseded.

## ADR-001 — Browser-first inference

**Status:** proposed (accept after G1/G2)
**Context:** Server-side GPU inference can't be free at unlimited scale. Cloudflare Images gives 5k/month; Containers are paid.
**Decision:** Default to BiRefNet-lite in the browser; server is a capped fallback.
**Consequences:** $0 marginal cost; large first download; mobile variability; privacy win.
**Alternatives:** server-only with Images (capped), Containers (paid), Workers AI (no model).

## ADR-002 — BiRefNet-lite as the default model

**Status:** proposed (validate in G1)
**Context:** BiRefNet is MIT, high-res, and won Cloudflare's evaluation. Lite is ~115 MB FP16 ONNX vs ~973 MB full.
**Decision:** Ship BiRefNet-lite; offer full BiRefNet only server-side.
**Consequences:** good quality/size tradeoff; may lose some hair edges vs full model.
**Alternatives:** U2Net (smaller, weaker), IS-Net, RMBG (non-commercial), @imgly (AGPL).

## ADR-003 — Cloudflare Pages + R2

**Status:** accepted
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

**Status:** proposed (depends on open beta)
**Context:** Images exposes `segment=foreground` (BiRefNet) and bills as a transformation; Containers require $5/mo + usage.
**Decision:** Use Images for the optional fallback; no containers in v0.1.
**Consequences:** 5k/month cap; no custom model; minimal ops.
**Alternatives:** Containers (paid), external Replicate/HF (paid, data transfer).

## ADR-006 — Benchmark before building the app

**Status:** accepted
**Context:** The whole project hinges on quality/perf, not UI.
**Decision:** Phase 1 is a 50-image spike; no app code until G1 passes.
**Consequences:** might "waste" a few days and kill the idea; that's the point.
**Alternatives:** build first, benchmark later (rejected: sunk-cost trap).
