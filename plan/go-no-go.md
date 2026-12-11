# Go / No-Go

The project is allowed to die cheaply. These gates decide.

## Gate 0 — Intent (before Phase 1)

- [ ] You answered the questions in `docs/09-open-questions.md`.
- [ ] You accept that the likely outcome is "browser-only, 90% quality, $0."
- [ ] You can spend 2–4 days on the quality spike.
- [ ] You're okay with killing it if the benchmark fails.

**No-go if:** you want a guaranteed remove.bg clone, an API business, or unlimited free server GPU.

## Gate 1a — Early spike (2026-12-07)

Six images, one reviewer, desktop only. See
[`benchmark/results-2026-12-07.md`](../benchmark/results-2026-12-07.md).

- [x] Browser inference works on WebGPU (1024) and WASM (512).
- [x] No catastrophic failures; all six acceptable, five scored 4–5.
- [x] Warm desktop inference 4.1–4.5 s (1024 WebGPU).
- [x] Universal fallback: 512 WASM, 5.6–6.6 s on the test machine.
- [ ] Full 50-image blind gate (below) — still required before launch.

**Result: provisional pass.** Enough to start Phase 2; not enough to launch.

## Gate 1 — Quality (after Phase 1)

- [ ] 50-image set scored by 2 reviewers, blind.
- [ ] Overall acceptable ≥ 90%.
- [ ] "Good" (4–5) ≥ 80%.
- [ ] Catastrophic (1) ≤ 1/50.
- [ ] Hair/fur subset acceptable ≥ 80%.
- [ ] Failure gallery reviewed; no fixable dealbreaker.

**Note:** the remove.bg reference may be low-res (free preview) because the budget is $0. Use Cloudflare Images `segment` or local full BiRefNet for the high-res comparison, and don't overclaim parity on fine edges.

**Go if:** all pass. **Marginal if:** 75–89% acceptable; narrow the promise or make server-side the default within quota. **No-go if:** < 75% or ≥ 2 catastrophic.

## Gate 2 — Performance (end of Phase 1 / early Phase 2)

- [ ] Desktop cold first cutout < 10 s; warm < 5 s.
- [ ] Mid-range phone < 30 s or fallback works.
- [ ] No OOM on target devices at 1024px.
- [ ] Model download completes on a 20 Mbps connection in < 2 min.

**Measured so far (2026-12-07):** desktop model preload takes 36.3 s cold and
3.1 s warm, then upload-to-result is 8.1–8.2 s in Playwright on a desktop test machine (inference
is ~7.5–8 s; the spike saw 4.1–4.5 s). The preload means the model is usually
ready before the first image on desktop, but the warm <5 s target is still not
met under test load, so Gate 2 stays open. A fresh profile takes ~42 s wall for
the 123 MB model, the runtime, and the first cutout. The 512 WASM path is 9–11 s
under load. A 3000×4500 input completes without OOM. Mobile is emulated, not
real.

**Measured 2026-12-10:** warm 1024 WebGPU steadied at 8.3–8.6 s over five runs
(median 8.4 s, min 8.3 s, max 8.6 s), so the <5 s desktop target is not close on
this desktop test machine. Browser matrix: Chromium desktop/mobile and the forced CPU path pass;
Firefox 159 passes on 512 CPU; WebKit 27.2 passes on 512 WebGPU after its 1024
WebGPU session fails at output-buffer download. Firefox WebGPU cannot run the
model under ONNX Runtime Web, so Firefox now skips the 221 MB of unusable WebGPU
downloads. Real Safari and real phones are still untested; see
`plan/browser-matrix-2026-12-10.md`.

**Adjust if:** mobile fails → 512 model, server fallback, or "desktop recommended."
**No-go if:** no target device can produce a usable result.

## Gate 3 — Cost & abuse (before Phase 4)

- [ ] Expected server fallback usage < 5k/month.
- [ ] Turnstile + rate limit + global budget designed.
- [ ] No credit card required; hard stop at quota.
- [ ] Browser path works without server.

**No-go for fallback if:** projection > 5k/month or Cloudflare changes the free quota.

## Gate 4 — Legal (before launch)

- [ ] Code MIT; weights/licenses documented.
- [ ] No non-commercial/AGPL model in the bundle.
- [ ] Benchmark images licensed; remove.bg outputs not committed.
- [ ] Name/domain trademark check.
- [ ] Privacy policy covers browser vs server modes.

**No-go if:** a required model's license is unclear.

## Gate 5 — Maintenance (30 days after launch)

- [ ] Errors/issues manageable (< 2h/week).
- [ ] Usage > 0 and feedback constructive.
- [ ] No quota/abuse surprises.
- [ ] You still want to maintain it.

**If not:** pause promotion, keep the repo, write a postmortem.

## Decision log

| Date | Gate | Result | Notes |
|---|---|---|---|
| 2026-12-07 | 0 | pending | plan created |
| 2026-12-07 | 1a (6 images) | provisional pass | 6/6 acceptable, 4–5/5; 1024 WebGPU 4.1–4.5 s; 512 WASM 5.6–6.6 s; no catastrophes |
| 2026-12-07 | 2 (desktop) | provisional pass | warm 4.1–4.5 s spike, 8.7–9.9 s app under Playwright; 123 MB download; 1024 WASM OOM avoided; fresh profile end-to-end 42 s |
| 2026-12-07 | 2 (other browsers/phones) | pending | Chromium desktop only; Firefox/Safari and real phones untested |
| 2026-12-07 | 2 (preload) | pass | desktop WebGPU: 3.1 s warm preload, 36.3 s cold to ready; upload-to-result 8.1 s warm / 8.2 s after cold preload; mobile and Save-Data wait for intent |
| 2026-12-07 | deploy (test) | live | <https://bgcut-app.pages.dev>; fresh-profile smoke pass; unlisted, not a launch |
| 2026-12-07 | source publish | public | MIT repo public at <https://github.com/wert-coder/bgcut>; Pages test build stays noindex; product launch still gated |
| 2026-12-07 | mobile preload fix | shipped | tap no longer starts the model before the picker; load starts after file selection; reload notice added |
| 2026-12-07 | 1 (full 50) | pending | needs 50 images, 2 blind reviewers, real phones |
| 2026-12-07 | 3 | pending | server fallback deferred; browser path works without it |
| 2026-12-10 | 2 (timing) | still open | warm 1024 WebGPU 8.3–8.6 s over five runs, median 8.4 s; <5 s not met on the desktop test machine |
| 2026-12-10 | 2 (browser matrix) | partial | Chromium desktop/mobile, Firefox 512 CPU, WebKit 512 WebGPU pass; Firefox WebGPU unsupported by ORT and now skipped; real Safari/phones pending |
| 2026-12-10 | 1 (full 50) | fail (reviewer 1) | Reviewer 1 scored all 50: 84% acceptable, 64% good, 4 catastrophic; thin-structure 1/6 acceptable (3 catastrophes), fur 5/7; full report in `app/out/benchmark/review/report-reviewer-1.json` |
| 2026-12-11 | 1b (scope) | draft only | possible people/portrait launch promise in `plan/gate-1b-draft.md`; rubric unchanged, reviewer 2 still required |
