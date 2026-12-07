# Benchmark

This folder is for the Phase 1 quality spike. Nothing here runs in production.

## What goes here

- `manifest.json` — image metadata + license + category.
- `images/` — test images (gitignored if large).
- `scorecard.csv` — human scores.
- `out/` — model outputs (gitignored).
- `rubric.md` — scoring guide.

## Quick start (once the spike script exists)

1. Put images in `images/`.
2. Fill `manifest.json`.
3. Run the inference page/script for each model.
4. Score blind in `scorecard.csv`.
5. Summarize by category.

## Rules

- Only use images you have rights to.
- Don't commit remove.bg outputs.
- Judge blind; randomize left/right.
- Score the intended use, not pixel perfection.
- Record failures, not just averages.
