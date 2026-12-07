# Quality Plan

## Goal

Decide, with evidence, whether BiRefNet-lite in the browser is "remove.bg-level" for our target users — before building the full app.

## Test set

50 images, licensed, balanced across:

| Category | Count | Why |
|---|---|---|
| Portraits, straight hair | 5 | baseline |
| Portraits, curly/flyaway hair | 8 | hardest common case |
| Pets/fur | 5 | fur edges |
| Products, hard edges | 5 | e-commerce |
| Products, reflective/glass | 5 | transparency |
| Thin structures (bike, chair, branches) | 5 | holes/spokes |
| Multi-subject | 4 | saliency ambiguity |
| Low contrast / busy background | 5 | segmentation |
| Motion blur / low light | 4 | real photos |
| Text/logos/graphics | 4 | non-photo inputs |

Store in `benchmark/images/` (gitignored if large) + `benchmark/manifest.json` with source/license. Start with 20 for the first spike; expand to 50 for the gate.

## Models to compare

1. **BiRefNet-lite FP16 ONNX** (browser default).
2. **BiRefNet full** via Cloudflare Images `segment` (server reference).
3. **remove.bg** (free low-res preview, manual; no paid credits).
4. Optional: U2Net / IS-Net as sanity baselines.

We have a **$0 budget**. Use remove.bg's free preview at the same resolution, mark the comparison `reference=low-res`, and don't overclaim. Use Cloudflare Images `segment` or local full BiRefNet as the high-resolution reference.

## Method

### Objective (where masks exist)

- Use DIS5K / Humans samples with ground-truth masks.
- Metrics: IoU, Dice, boundary F-score (or a simple edge-distance metric).
- Report mean and per-category.

### Subjective (real-world images)

- Blind A/B: hide labels, randomize left/right.
- Two reviewers (you + one other) score 1–5:
  - **5:** indistinguishable from remove.bg at a glance.
  - **4:** minor edge issues, usable as-is.
  - **3:** visible halo/holes, needs touch-up.
  - **2:** major missing/extra regions.
  - **1:** unusable.
- Also record binary "acceptable for the intended use" (yes/no).
- Capture failures: hair, holes, ghost limbs, background remnants.

### Speed

- Desktop: Apple silicon / mid-range Windows.
- Mobile: one recent iPhone, one mid-range Android.
- Measure: model download, cold inference, warm inference, peak memory (Chrome DevTools).
- Record browser/OS/GPU.

## Pass/fail gates

| Gate | Pass | Marginal | Fail |
|---|---|---|---|
| Overall acceptable | ≥ 90% | 75–89% | < 75% |
| "Good" (4–5) | ≥ 80% | 60–79% | < 60% |
| Catastrophic (1) | 0/50 | 1/50 | ≥ 2/50 |
| Desktop cold cutout | < 10 s | 10–20 s | > 20 s |
| Phone cutout | < 30 s or fallback | 30–60 s | > 60 s / OOM |
| Hair/fur subset acceptable | ≥ 80% | 60–79% | < 60% |

Decision rules in [../plan/go-no-go.md](../plan/go-no-go.md).

## Scorecard format

`benchmark/scorecard.csv`:

```csv
image_id,category,model,resolution,acceptable,score,halo,holes,missing,extra,notes
p01,hair-straight,birefnet-lite,1024,yes,4,minor,none,none,none,
p01,hair-straight,removebg,1024,yes,5,none,none,none,none,
```

Keep raw outputs in `benchmark/out/<model>/<image_id>.png` (gitignored). Commit only the scorecard + a few illustrative failure crops (with rights).

## What we do with the results

- **Pass:** build the browser MVP.
- **Marginal:** narrow the promise (e.g., "great for products and portraits, not hair"), or make server-side the default with a quota.
- **Fail:** stop or wait for a better open model; publish the benchmark as a useful artifact.

## Reviewer bias

- Don't know which model produced which image.
- Judge at 100% zoom and at fit-to-screen.
- Judge on a neutral checkerboard and on white.
- Score the intended use, not pixel perfection.
