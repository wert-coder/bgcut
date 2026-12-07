# Cloudflare research — 2026-12-07

Primary sources, with the numbers we rely on. Re-check before launch.

## Background removal

- Cloudflare Images supports `segment=foreground`.
  - Docs: "Automatically isolates the subject of an image by replacing the background with transparent pixels."
  - "This feature uses an open-source model called BiRefNet through Workers AI."
  - "Parameters that use AI inference are billed as standard Images transformations. Each unique request counts toward your Images Transformed usage. There is no additional charge from Workers AI or separate Neuron billing."
  - Available on Free and Paid plans (open beta per the launch blog).
- Launch blog: https://blog.cloudflare.com/background-removal
  - Evaluated U2Net, IS-Net, BiRefNet, SAM.
  - BiRefNet-general: IoU 0.87, Dice 0.92 across Humans + DIS5K.
  - U2Net: 0.89/0.94 on Humans, but 0.39/0.52 on DIS5K.
  - IS-Net: 0.82/0.89 average.
  - BiRefNet ~973 MB; ~821 ms on a 23 GB GPU.
  - Chose BiRefNet for the beta.

## Limits

- Images Free: 5,000 unique transformations/month; after that new transformations fail with `9422`; cached ones still serve; no charge.
  - Source: https://developers.cloudflare.com/images/pricing/
- Pages Free: unlimited static requests/bandwidth; 500 builds/month; 20,000 files; 25 MiB/file; 100 custom domains; 100 projects.
  - Source: https://developers.cloudflare.com/pages/platform/limits/
- Workers Free: 100,000 requests/day; 10 ms CPU/request.
  - Source: https://developers.cloudflare.com/workers/platform/limits/
- R2 Free: 10 GB-month; 1M Class A; 10M Class B; free egress.
  - Source: https://developers.cloudflare.com/r2/pricing/
- Workers AI Free: 10,000 neurons/day; $0.011/1,000 neurons paid.
  - Source: https://developers.cloudflare.com/workers-ai/platform/pricing/
- Containers: no free plan; Workers Paid $5/month + usage.
  - Source: https://developers.cloudflare.com/containers/platform/pricing/

## Model catalog

- Workers AI public catalog: 76 models as of 2026-08; no standalone background-removal model listed.
  - Source: https://developers.cloudflare.com/workers-ai/models/
- The Images `segment` feature is the managed route to BiRefNet.
- `@cf/bria/remove-background` appeared in search results but the docs page returned 404 on 2026-12-07; treat as unavailable/unstable and verify before relying on it.

## Open beta caveats

- `segment` is open beta; quota, pricing, and availability can change.
- Free-tier limits are account-wide and can change.
- Don't resell the endpoint as an API on the free plan.

## Code sketch

```js
const out = await env.IMAGES
  .input(file.stream())
  .transform({ segment: "foreground" })
  .output({ format: "image/png" });
return out.response();
```

Binding config (Wrangler):

```jsonc
{
  "images": { "binding": "IMAGES" }
}
```
