# Benchmark

This folder is for the Phase 1 quality spike. Nothing here runs in production.

## What goes here

- `manifest.json` — image metadata + license + category. The Gate 1 set is
  committed as metadata only.
- `images/` — test images (gitignored; download or rebuild from the manifest).
- `scorecard.csv` — human scores, written by the review tool.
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

The Gate 1 set is 50 CC0 photos downloaded on 2026-12-10 from Wikimedia
Commons' Unsplash import. Every entry in `manifest.json` records the Commons
file page, the author, and the CC0 1.0 license. The image files themselves are
gitignored; the manifest is enough to re-fetch or verify each source.

Composition: hair-straight 6, hair-curly 6, fur 7, product 6, thin-structure 6,
glass 6, multi-subject 7, full-body 6.

Use only images with a recorded license and source.

## Scoring

1. Run the bench for the default 1024 WebGPU path (and `MODE=fast`/`MODE=cpu`
   for the fallbacks if needed).
2. Start the local blind review tool:

   ```sh
   npm run review -- --reviewer "reviewer-1"
   ```

   It shows cutouts and originals in a stable random order, without ids, model
   names, or categories. Scores autosave to
   `app/out/benchmark/review/<reviewer>.json`.
3. Score all 50 against `rubric.md`; the page shows the Gate 1 summary, and
   CSV/JSON exports land in `app/out/benchmark/review/`.
4. Run a second independent reviewer with a different neutral ID
   (`reviewer-2`); do not use real names or email addresses.
5. Review the failure gallery before deciding Gate 1.

## Rules

- Only use images you have rights to.
- Don't commit remove.bg outputs.
- Judge blind; randomize left/right.
- Score the intended use, not pixel perfection.
- Record failures, not just averages.
