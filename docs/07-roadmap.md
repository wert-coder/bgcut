# Roadmap

## Phase 0 — Plan (this repo)

**Goal:** decide whether the project is worth starting.
**Deliverables:** docs, benchmark plan, go/no-go criteria, open questions.
**Time:** 1–2 days.
**Exit:** you answer the questions in [09-open-questions.md](09-open-questions.md) and accept the gates.

## Phase 1 — Quality spike (the important one)

**Goal:** answer "is it good enough?" with real images, not vibes.
**Deliverables:**
- 50-image licensed test set + manifest.
- Script/page to run BiRefNet-lite ONNX on them.
- remove.bg comparison (paid or low-res preview).
- Filled scorecard + failure gallery.
- Written verdict.

**Time:** 2–4 days.
**Gate:** G1 in [../plan/go-no-go.md](../plan/go-no-go.md).
**If fail:** stop. Publish the benchmark if useful.

## Phase 2 — Browser MVP

**Goal:** a usable one-page tool.
**Deliverables:**
- Astro/Vite app on Cloudflare Pages.
- Drag/drop, paste, preview, checkerboard, download.
- Web Worker inference, WebGPU/WASM fallback.
- Model loader with progress + cache.
- Error states.
- MIT license, README, privacy note.

**Time:** 1–2 weeks part-time.
**Gate:** works on 3 browsers; first cutout within budget.

## Phase 3 — Polish

**Goal:** make it feel like a product, not a demo.
**Deliverables:**
- Compare slider, background colors, output size options.
- Mobile layout and performance.
- Landing copy + examples.
- Cloudflare Web Analytics.
- Accessibility pass.
- PWA/offline (optional).

**Time:** 1 week.

## Phase 4 — Server fallback (optional)

**Goal:** help low-power devices and offer HD, without blowing the free quota.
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
