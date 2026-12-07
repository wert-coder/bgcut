# Roadmap

## Phase 0 — Plan (this repo)

**Goal:** decide whether the project is worth starting.
**Deliverables:** docs, benchmark plan, go/no-go criteria, open questions.
**Time:** 1–2 days.
**Exit:** you answer the questions in [09-open-questions.md](09-open-questions.md) and accept the gates.

## Phase 1 — Quality spike (provisional pass, 2026-12-07)

**Goal:** answer "is it good enough?" with real images, not vibes.
**Deliverables:**
- 50-image licensed test set + manifest (6 done; expand to 50).
- Script/page to run BiRefNet-lite ONNX on them (done).
- remove.bg comparison (free low-res preview; no paid credits) (not done).
- Filled scorecard + failure gallery (early six-image scorecard done).
- Written verdict (done: provisional pass).

**Time:** 2–4 days.
**Gate:** G1 in [../plan/go-no-go.md](../plan/go-no-go.md). Full gate still open;
Gate 1a (six images) passed.
**If fail:** stop. Publish the benchmark if useful.

## Phase 2 — Browser MVP (built, test deployment live)

**Goal:** a usable one-page tool.
**Deliverables:**
- Vite + TypeScript app on Cloudflare Pages (test deployment live at
  <https://bgcut-app.pages.dev>).
- Drag/drop, paste, preview, checkerboard, download.
- Web Worker inference: 1024 WebGPU primary, 512 WebGPU fast path, 512 WASM fallback.
- Model loader with progress + browser cache, pinned revisions and hashes.
- Error states, mobile layout, privacy page, 404 page, security headers.
- Playwright smoke test covering all three inference paths and a large input.
- MIT license, app README, privacy note.

**Status (2026-12-07):** built, locally tested, and deployed as an unlisted test
URL. The source is public under MIT at
<https://github.com/wert-coder/bgcut>, but the product launch is still gated.
`npm run build` is 596 KB with no file over the Pages 25 MiB cap. Smoke tests
pass for 1024 WebGPU, 512 WebGPU, 512 WASM, a 3000×4500 image, mobile emulation,
invalid files, warm cache, and download. The Cloudflare URL also passed a
fresh-profile end-to-end run. Not launched; Gate 1 is still open.

**Time:** 1–2 weeks part-time.
**Gate:** works on 3 browsers; first cutout within budget. Desktop Chromium
passes; Firefox/Safari and real phones still open.

## Phase 3 — Polish

**Goal:** make it feel like a product, not a demo.
**Deliverables:**
- Browser matrix and real-device testing.
- Accessibility pass + Lighthouse.
- Landing copy + examples/OG image.
- Cloudflare Web Analytics (optional).
- PWA/offline (optional).
- CSP and other launch hardening.

**Time:** 1 week.
**Status:** compare slider, background colours, mobile layout, and privacy copy
already shipped in Phase 2.

## Phase 4 — Server fallback (optional, deferred)

**Goal:** help very old devices and offer HD, without blowing the free quota.
**Status:** not needed for v0.1; the 512 WASM path covers CPU-only browsers.
**Deliverables:**
- Worker + Images binding + Turnstile.
- Per-IP rate limit + global monthly budget.
- "HD (limited)" UI with honest quota messaging.
- Error mapping and monitoring.

**Time:** 2–3 days.
**Gate:** G3 (cost/abuse) and Cloudflare Images open beta still available.

## Phase 5 — Launch

**Goal:** put it in front of real users.
**Deliverables:**
- Domain, OG image, favicon.
- README with demo link + screenshots.
- Show HN / Reddit / designer communities (one honest post each).
- Privacy policy + licenses page.
- Monitor errors, usage, feedback.

**Time:** 2–3 days.

## Phase 6 — Decide

After 30 days:

- **Keep:** usage > 0, feedback positive, maintenance < 2h/week.
- **Pause:** usage low but useful; keep the repo, stop promoting.
- **Archive:** maintenance > value; write a postmortem and leave the MIT repo.

## Total estimate

- Minimum viable: **2–3 weekends** if the quality spike passes.
- Polished: **3–5 weeks part-time**.
- Ongoing: **1–3 hours/week** for model/browser/dependency updates.

## What we deliberately defer

- API, accounts, payments, batch, plugins, mobile apps.
- Custom training/fine-tuning.
- Multi-model ensembles.
- 4K/print workflows.
