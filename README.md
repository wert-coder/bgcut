# bgcut (working title)

> Free, private, MIT-licensed background removal that runs in your browser. Hosted on Cloudflare at zero marginal cost.

**Status: planning / pre-code.** Nothing is built yet. This repo exists to decide *whether* to build it, and if so, how.

## The bet

remove.bg-class cutouts are now possible with open models — specifically **BiRefNet** (MIT). The expensive part is inference. Cloudflare's free tier can't run a 973 MB segmentation model for an unlimited public audience, but a user's browser can.

So the plan is:

1. **Default:** run BiRefNet-lite in the browser (WebGPU, WASM fallback). No upload, no per-image cost, no server quota.
2. **Fallback:** use Cloudflare Images' managed `segment=foreground` (also BiRefNet) for devices that can't run the model, capped at the free 5,000 transformations/month.
3. **Hosting:** Cloudflare Pages/Workers for the site, R2 for model weights. $0/month at hobby scale.

## Read this first

- [docs/00-overview.md](docs/00-overview.md) — one-page summary and verdict
- [docs/02-feasibility.md](docs/02-feasibility.md) — what Cloudflare can and can't do for free
- [plan/go-no-go.md](plan/go-no-go.md) — the gates that decide whether we build
- [docs/09-open-questions.md](docs/09-open-questions.md) — what we need to answer first

## Not built yet

No app code. No model weights. No deployment. The repo is docs + benchmark plan only.

## License

Code: [MIT](LICENSE). Model weights have their own licenses; see [docs/05-licensing.md](docs/05-licensing.md). BiRefNet is MIT.

---

Working name only. Check trademark/domain before launch.
