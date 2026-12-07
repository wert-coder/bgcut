# Feasibility

_Research date: 2026-12-07. Free tiers and open-beta features change; re-check before launch._

## The four ways to run the model

### A. Browser-side (primary)

BiRefNet-lite exported to ONNX, run with onnxruntime-web or Transformers.js.

- **Pros:** $0 marginal cost, unlimited, private, no abuse surface, no repeat downloads after cache.
- **Cons:** 100–225 MB download (FP16/FP32; quantized smaller), WebGPU/WASM performance varies, mobile memory limits, first-run latency.
- **Verdict:** the only path that matches "free at any scale."

### B. Cloudflare Images `segment=foreground` (fallback)

Cloudflare's managed background removal. Docs: "This feature uses an open-source model called BiRefNet through Workers AI." Billed as a standard Images transformation; no separate Workers AI neuron charge.

- **Free plan:** 5,000 unique transformations/month. After that, new transformations return error `9422`; existing cached ones still serve; no charge.
- **Open beta:** available to Free and Paid plans as of the research date.
- **Pros:** no model hosting, ~1s inference, best quality (full BiRefNet), trivial Worker code.
- **Cons:** hard 5k/month cap, requires upload, open beta, not unlimited.
- **Verdict:** excellent MVP shortcut and fallback; not the primary architecture for a public free site.

### C. Workers AI standalone model

- Workers AI free allocation: 10,000 neurons/day; paid $0.011/1,000 neurons.
- The public Workers AI model catalog (76 models as of 2026-08) does **not** list a standalone background-removal model; background removal is exposed through Images.
- **Verdict:** don't build on a model that isn't in the catalog.

### D. Containers + rembg (not free)

- Cloudflare Containers require the Workers Paid plan ($5/mo) plus usage; no free plan.
- You could run rembg/BiRefNet in a container, but cold starts and GPU costs make it a paid product.
- **Verdict:** later, only if there's demand for an API/SLA.

## Free-tier limits (as of 2026-12-07)

| Product | Free allowance | Over limit |
|---|---|---|
| Cloudflare Pages | unlimited static requests/bandwidth; 500 builds/mo; 20k files; 25 MiB/file | builds stop; static serving continues |
| Workers | 100k requests/day; 10 ms CPU/request | 429 / errors |
| Cloudflare Images | 5,000 unique transformations/month | new transformations fail with 9422; no charge |
| R2 | 10 GB-month storage; 1M Class A; 10M Class B; free egress | pennies/GB; egress still free |
| Workers AI | 10,000 neurons/day | paid plan or fail |
| Containers | none | requires Workers Paid ($5/mo) + usage |

## The 5,000/month math

5,000 / 30 ≈ **166 images/day** ≈ 7/hour.

For a demo or a small tool, fine. For a public launch, it's gone in hours. That's why the default must be browser inference.

## What Cloudflare free can't do

- Run a 973 MB PyTorch model inside a Worker (CPU/memory limits).
- Give you unlimited server-side GPU inference for free.
- Store 100 MB model weights in Pages (25 MiB/file cap) — use the Hugging Face CDN (R2 needs billing setup).
- Guarantee the Images open beta or free quotas forever.

## Verdict

- **Technically feasible:** yes.
- **Quality feasible:** likely, pending the 50-image benchmark.
- **Free at scale:** only browser-side.
- **Server-side free:** yes, up to 5k/month, as a fallback/MVP.

## Sources

- Cloudflare Images pricing: https://developers.cloudflare.com/images/pricing/
- Images features / `segment`: https://developers.cloudflare.com/images/optimization/features/
- Background removal blog: https://blog.cloudflare.com/background-removal
- Workers AI pricing: https://developers.cloudflare.com/workers-ai/platform/pricing/
- Workers AI models: https://developers.cloudflare.com/workers-ai/models/
- Containers pricing: https://developers.cloudflare.com/containers/platform/pricing/
- Cloudflare Pages limits: https://developers.cloudflare.com/pages/platform/limits/
