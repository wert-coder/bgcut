# Go / No-Go

The project is allowed to die cheaply. These gates decide.

## Gate 0 — Intent (before Phase 1)

- [ ] You answered the questions in `docs/09-open-questions.md`.
- [ ] You accept that the likely outcome is "browser-only, 90% quality, $0."
- [ ] You can spend 2–4 days on the quality spike.
- [ ] You're okay with killing it if the benchmark fails.

**No-go if:** you want a guaranteed remove.bg clone, an API business, or unlimited free server GPU.

## Gate 1 — Quality (after Phase 1)

- [ ] 50-image set scored by 2 reviewers, blind.
- [ ] Overall acceptable ≥ 90%.
- [ ] "Good" (4–5) ≥ 80%.
- [ ] Catastrophic (1) ≤ 1/50.
- [ ] Hair/fur subset acceptable ≥ 80%.
- [ ] Failure gallery reviewed; no fixable dealbreaker.

**Go if:** all pass. **Marginal if:** 75–89% acceptable; narrow the promise or make server-side the default within quota. **No-go if:** < 75% or ≥ 2 catastrophic.

## Gate 2 — Performance (end of Phase 1 / early Phase 2)

- [ ] Desktop cold first cutout < 10 s; warm < 5 s.
- [ ] Mid-range phone < 30 s or fallback works.
- [ ] No OOM on target devices at 1024px.
- [ ] Model download completes on a 20 Mbps connection in < 2 min.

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
