# Overview

## The question

Can we ship a remove.bg-quality background remover that is:

- free for users,
- MIT-licensed on GitHub,
- hosted entirely on Cloudflare,
- and costs us $0 to run?

## Short answer

**Yes for the site and for most images. No for unlimited server-side inference.**

The only architecture that scales to $0 is browser-side inference. The Phase 1
spike showed that a 1024 model runs on WebGPU and a 512 model runs on WASM as a
universal fallback. A server-side path is no longer required for v0.1.

**State (2026-12-07):** the Phase 2 browser MVP is built, passes local
end-to-end tests, and is live as a test deployment at
<https://bgcut-app.pages.dev>. The source is public under MIT at
<https://github.com/wert-coder/bgcut>. The 50-image blind gate and real-phone
tests are still open; the test URL is not a launch.

| Path | Quality | Cost | Scale | Verdict |
|---|---|---|---|---|
| Browser + BiRefNet-lite 1024 (WebGPU) | close to remove.bg | $0 | unlimited | **primary** |
| Browser + BiRefNet-lite 512 (WebGPU fast/mobile) | close on portraits; slightly weaker | $0 | unlimited | **fast path** |
| Browser + BiRefNet-lite 512 (WASM) | good; weaker on thin structures | $0 | unlimited | **fallback** |
| Cloudflare Images `segment` | BiRefNet, server-side | $0 up to 5k/month | capped | deferred (Phase 4) |
| Workers AI standalone model | n/a | 10k neurons/day | no public bg model | not viable today |
| Containers + rembg | high | $5/mo + usage | paid | later, if ever |

## Why now

- BiRefNet is MIT-licensed, high-resolution, and beat U2Net/IS-Net/SAM in Cloudflare's own background-removal evaluation.
- Cloudflare Images now exposes `segment=foreground` powered by BiRefNet on the free plan (5,000 unique transformations/month, open beta).
- Browsers have WebGPU and mature ONNX runtimes; a 100–225 MB model is cacheable.
- Removing a background is a commodity task with clear demand and no lock-in.

## What "remove.bg-level" means

Not "identical on every image." It means:

- 90%+ of normal portraits, products, pets, and objects pass a blind quality check;
- no catastrophic failures on common photos;
- fine hair/fur, glass, and very high-res edges may still lose to remove.bg;
- speed and UX are good enough that people use it twice.

The benchmark in [06-quality-plan.md](06-quality-plan.md) turns this into a pass/fail gate.

## The experience

1. Drop / paste an image.
2. Model runs locally in the browser.
3. Preview cutout on checkerboard; toggle background color.
4. Download transparent PNG/WebP.
5. No account, no watermark, no upload.

## Top risks

1. **Quality on hard edges.** If BiRefNet-lite visibly loses on hair/fur, the promise weakens. Mitigation: use full BiRefNet server-side for HD; matting refinement.
2. **Model download / mobile performance.** 100 MB+ first load and mobile memory limits. Mitigation: cache, 512 WASM fallback, low-memory 512 WebGPU, clear progress UI.
3. **Free-tier changes.** Cloudflare can change quotas or end the open beta. Mitigation: browser-first, no hard dependency on Images.
4. **Abuse of the server fallback.** 5k/month is easy to burn. Mitigation: server fallback deferred; if added, Turnstile, per-IP limits, global budget.
5. **Maintenance.** Models, browsers, and Cloudflare APIs move. Mitigation: pin versions, small surface area, documented exit.

## What would make us stop

- Benchmark shows <70% acceptable cutouts on the 50-image set.
- First cutout takes >30s on a mid-range phone with no acceptable fallback.
- Licensing can't be made clean with MIT/permissive components.
- We don't want to maintain it for at least 3 months after launch.

See [../plan/go-no-go.md](../plan/go-no-go.md).
