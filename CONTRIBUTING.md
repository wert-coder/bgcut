# Contributing

Thanks for helping. bgcut is deliberately small: a free, private, browser-only
background remover. Keep changes focused and keep the privacy story intact.

## Setup

Requires Node 20.19 or newer; Node 22 LTS is recommended.

```sh
cd app
npm ci
npm run dev
```

Before opening a pull request, run the production build:

```sh
npm run build
```

If your change affects loading, inference, the editor, or downloads, also run
the smoke test. It needs a preview server and a sample image:

```sh
npm run preview   # separate terminal
SAMPLE=/path/to/photo.jpg npm run smoke
```

See [`app/README.md`](app/README.md) for the full test and benchmark commands.

## Before opening a PR

- Open an issue first for anything beyond a typo or a small, obvious fix.
- Keep PRs small. Explain the user-visible problem and the tradeoff.
- Update public docs, privacy copy, and screenshots when behavior changes.
- Match the existing TypeScript and CSS style. No new dependencies without a
  clear reason and a permissive license.

## Non-negotiable constraints

- No image upload endpoint or server-side image storage.
- No accounts, tracking, analytics, cookies, or ad scripts.
- No watermarks or paid gating.
- No remote background templates or assets that leak image data.
- The 1024 model must never be loaded into WASM.

If a feature needs to break one of these, open a discussion before writing code.

## Models and dependencies

- Permissive licenses only: MIT, Apache-2.0, or BSD. No non-commercial or AGPL
  dependencies without an explicit decision in
  [`docs/08-decisions.md`](docs/08-decisions.md).
- Every model weight needs a pinned repository, revision, SHA-256 hash, and
  license notice.
- Update [`docs/05-licensing.md`](docs/05-licensing.md) and
  [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) when dependencies or
  weights change.

## Benchmark images

- Only submit images you have the right to use.
- Record source, author, license, and category in the manifest.
- Do not commit remove.bg outputs, scraped images, private photos, or large
  benchmark originals.
- Never attach someone else's photo to an issue.

## Style

- Plain language, short paragraphs.
- Imperative commit subjects, for example `fix: keep the worker alive on retry`.
- State the date on research notes; free tiers and models change.
- Mark assumptions clearly.

By contributing, you agree that your contribution is licensed under the
repository's [MIT license](LICENSE). Be decent; see the
[code of conduct](CODE_OF_CONDUCT.md).
