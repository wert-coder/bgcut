# Gate 1b draft — scoped launch promise

Status: **draft, not adopted.** This records a possible response to the first
reviewer's result. Nothing here changes the shipped product, the existing
rubric, or the noindex status. Reviewer 2 must still score the full 50-image set
blind before any launch decision.

## What reviewer 1 found

The first reviewer scored all 50 images on 2026-12-10.

| Metric | Result | Gate 1 target |
|---|---:|---:|
| Acceptable | 84% (42/50) | ≥ 90% |
| Score 4–5 | 64% (32/50) | ≥ 80% |
| Catastrophic (1) | 4 | ≤ 1 |
| Hair/fur acceptable | 89.5% (17/19) | ≥ 80% |

Category detail:

| Category | n | Acceptable | Good (4–5) | Catastrophic |
|---|---:|---:|---:|---:|
| hair-straight | 6 | 100% | 100% | 0 |
| hair-curly | 6 | 100% | 33% | 0 |
| multi-subject | 7 | 100% | 100% | 0 |
| full-body | 6 | 100% | 83% | 0 |
| glass | 6 | 100% | 67% | 0 |
| product | 6 | 83% | 67% | 1 |
| fur | 7 | 71% | 43% | 0 |
| thin-structure | 6 | 17% | 17% | 3 |

The four catastrophic scores were a pile of overlapping ceramic bottles, a
shattered/frozen glass scene, a spiderweb, and a chain-link fence. The model
drops thin foreground structures and sometimes loses parts of fur or dense
objects.

## Proposed scope

**Promise:** automatic cutouts for **people and portraits**.

The person-focused subset — hair-straight, hair-curly, multi-subject, and
full-body, 25 images — scored **100% acceptable, 80% good, 0 catastrophic**.
That meets the current Gate 1 thresholds without changing them.

**Best-effort, not part of the launch promise:** pets, products, glass, and
simple objects. They often work, but fur, overlapping objects, thin structures,
and transparent edges may need the touch-up brush.

**Not promised:** fences, wires, spiderwebs, foliage screens, shattered glass,
and scenes where the "subject" is a thin structure or is ambiguous. These are
reasonable stress tests, but not the launch use case.

## Proposed launch copy

> **Remove the background from people photos — privately.**
>
> Free, no upload. The full-quality model runs in your browser.
>
> Built for portraits, headshots, and full-body shots. Pets, products, and
> simple objects usually work too. Fine fur, wires, fences, webs, and
> transparent glass may need the touch-up brush.

Avoid "any photo," "perfect edges," or remove.bg parity claims.

## What stays the same

- The 50-image set and the blind review tool stay as they are.
- Reviewer 2 still scores all 50; the full-set numbers are reported, including
  the out-of-scope failures.
- The existing Gate 1 rubric is not edited by this draft. If the scope is
  adopted, add a short "supported use" section that points here rather than
  silently lowering thresholds.
- The site stays `noindex`; no deploy until reviewer 2 and the launch checklist.
