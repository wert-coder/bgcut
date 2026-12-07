# Benchmark

This folder is for the Phase 1 quality spike. Nothing here runs in production.

## What goes here

- `manifest.json` — image metadata + license + category. The committed file is
  an empty starter; add licensed images before running.
- `images/` — test images (gitignored if large).
- `scorecard.csv` — human scores.
- `out/` — model outputs (gitignored).
- `rubric.md` — scoring guide.

## Quick start

The app has a Gate 1 batch runner that drives the production UI:

```sh
cd ../app
npm install
npm run preview          # separate terminal

MANIFEST=../benchmark/manifest.json npm run bench
```

It writes full-resolution cutouts, `results.json`, `summary.json`, and a blank
`scorecard.csv` to `app/out/benchmark/`. See
[`../app/README.md`](../app/README.md#batch-benchmark). The old spike harness in
`spike/` stays for reference; it is not the product path.

## Manifest format

```json
{
  "images": [
    {
      "id": "p01",
      "file": "images/p01.jpg",
      "category": "hair-straight",
      "source": "https://unsplash.com/photos/...",
      "author": "Name",
      "license": "Unsplash License",
      "notes": "studio portrait, dark background"
    }
  ]
}
```

`file` is resolved relative to the manifest. The spike's `samples` key with bare
filenames also works. Categories should cover hair-straight, hair-curly, fur,
product, thin-structure, glass, multi-subject, and full-body.

## Assembling the 50-image set

The full Gate 1 set is not assembled yet. `manifest.json` is an empty starter so
the repository never ships unlicensed or missing image files. The six Phase 1
images exist only on the maintainer's machine; their exact Unsplash pages and
authors were not captured, so they are not committed and cannot be republished.
Expand the manifest to 50 entries with a recorded source, author, and license
for every image, then run the gate.

Use only images with a recorded license and source.

## Scoring

1. Run the bench for the default 1024 WebGPU path (and `MODE=fast`/`MODE=cpu`
   for the fallbacks if needed).
2. Randomize output order and score blind with `rubric.md`; two reviewers.
3. Fill `scorecard.csv`; summarize acceptable rate, 4–5 rate, catastrophes, and
   per-category results.
4. Review the failure gallery before deciding Gate 1.

## Rules

- Only use images you have rights to.
- Don't commit remove.bg outputs.
- Judge blind; randomize left/right.
- Score the intended use, not pixel perfection.
- Record failures, not just averages.
