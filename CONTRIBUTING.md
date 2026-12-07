# Contributing

This repo is in the planning phase. There is no app code yet.

## Before opening a PR

- Open an issue first. The project may deliberately stay unbuilt; see [plan/go-no-go.md](plan/go-no-go.md).
- Keep changes small and focused. Plan/docs changes should explain the tradeoff, not just add words.
- By contributing, you agree your contribution is licensed under the repo's MIT license.

## Benchmark images

- Only submit images you have the right to use.
- Record source, author, and license in `benchmark/manifest.json`.
- Do not commit remove.bg outputs, scraped images, or model weights.

## Models and dependencies

- Permissive licenses only (MIT, Apache-2.0, BSD). No non-commercial or AGPL dependencies without an explicit decision in [docs/08-decisions.md](docs/08-decisions.md).
- Every model weight needs a pinned source, checksum, and license notice.

## Style

- Plain language, short paragraphs.
- State the date on research notes; free tiers and models change.
- Mark assumptions clearly.
