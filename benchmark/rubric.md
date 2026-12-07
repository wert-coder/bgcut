# Scoring Rubric

Score each output 1–5, blind, at 100% zoom and fit-to-screen, on checkerboard and white.

| Score | Label | Definition |
|---|---|---|
| 5 | Indistinguishable | No visible difference from the reference at a glance. |
| 4 | Good | Minor edge softness/halo; usable without touch-up. |
| 3 | Usable with touch-up | Visible holes/halo/extra bits; 1–2 min fix. |
| 2 | Poor | Major missing/extra regions; not usable as-is. |
| 1 | Unusable | Wrong subject, catastrophic mask. |

Also record binary `acceptable` for the intended use.

## Failure tags

- `halo` — light/dark fringe around edges.
- `holes` — background visible through subject.
- `missing` — part of subject cut off.
- `extra` — background kept.
- `hair` — fine strands lost/merged.
- `glass` — transparency/reflection handled poorly.
- `multi` — wrong subject selected.

## Reference

Compare against remove.bg at the same resolution. If using the free preview (low-res), mark `reference=low-res` and don't overclaim.
