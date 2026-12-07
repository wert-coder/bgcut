# Licensing

## Our code

MIT. See [../LICENSE](../LICENSE). Anyone can fork, self-host, modify, sell, or redistribute the code with attribution.

MIT does **not** automatically cover:

- model weights (separate licenses),
- third-party assets/fonts/images,
- the hosted service or domain.

## Model & library choices

| Component | License | Use? | Notes |
|---|---|---|---|
| BiRefNet (code + weights) | MIT | **yes** | primary model; include LICENSE + attribution |
| U2Net | Apache-2.0 | yes (fallback) | lower quality on complex scenes |
| ONNX Runtime / onnxruntime-web | MIT | yes | inference runtime |
| Transformers.js | Apache-2.0 | yes | optional wrapper |
| RMBG-1.4 / RMBG-2.0 (BRIA) | non-commercial | **no** | can't use in a free commercial-ish site; check terms |
| @imgly/background-removal | AGPL-3.0 | avoid | copyleft; fine only if you accept AGPL obligations |
| rembg | MIT | code yes | model zoo has mixed licenses; audit each model |
| SAM | Apache-2.0 | optional | prompt-based, not automatic saliency |

**Rule:** every model weight file must have a `LICENSE` and a pinned source URL/revision in the repo. If the license is unclear, don't ship it.

## Model weights in the repo

- Don't commit 100 MB+ weights to git.
- Don't use GitHub Releases as a production CDN.
- Host on R2 (or Hugging Face) with a versioned path: `/models/birefnet-lite/<sha256>/model.onnx`.
- Record SHA-256 in the app config; verify on load if feasible.
- Keep the BiRefNet MIT notice in the app's licenses page.

## Benchmark images

- Use images you have rights to: Unsplash/Pexels (check license), CC0, or your own.
- Keep a `manifest.json` with source URL, author, license, and category.
- Don't commit remove.bg outputs or scrape their site.
- If you buy remove.bg credits for comparison, follow their terms; don't republish their results as your own.

## Trademark / naming

- Don't use "remove.bg" in the product name, logo, or domain.
- "remove.bg-level" is fine in internal planning; avoid implying endorsement in marketing.
- Check the chosen name/domain for trademarks before launch.

## Cloudflare terms

- Free tiers are subject to fair use and can change.
- Don't resell the Images endpoint as a standalone API on the free plan.
- The `segment` feature is open beta; behavior/quota may change.
- Add a privacy policy: browser mode processes locally; server mode processes transiently and doesn't store images.

## Output ownership

- Users own their input and output.
- Don't train on user images.
- Don't add watermarks or license restrictions to the output.
- This is a tool, not a rights-clearing service; users are responsible for the images they upload.
