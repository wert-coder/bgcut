# Costs

## Assumptions

- Hobby/public-good project, no paid marketing.
- Browser inference is the default.
- The server fallback is deferred; if added, it is capped by the free Images quota.
- Custom domain is optional.

## Fixed costs

| Item | Cost |
|---|---|
| GitHub repo | $0 |
| Cloudflare account | $0 |
| Pages hosting | $0 |
| Model + runtime delivery (Hugging Face CDN, jsDelivr) | $0 |
| Domain | ~$10–15/year (optional) |
| TLS | $0 |
| **Total** | **$0/month + optional domain** |

## Marginal cost per cutout

| Mode | Cost |
|---|---|
| Browser | $0 (user's CPU/GPU/electricity) |
| Server fallback, first 5,000/month | $0 |
| Server fallback, beyond 5,000 | not possible on free plan; would need Images Paid |

## Traffic scenarios

| Monthly cutouts | Browser mode | Server fallback |
|---|---|---|
| 100 | $0 | $0 |
| 1,000 | $0 | $0 |
| 5,000 | $0 | $0 (at cap) |
| 10,000 | $0 | fails after 5k |
| 100,000 | $0 | not viable free |

Bandwidth: the model is ~98–123 MB per new user, plus ~7 MB gzipped of ONNX Runtime. Hugging Face and jsDelivr serve those files on their free CDNs; Pages serves only the ~600 KB app. A viral launch shifts bandwidth to those CDNs, so respect their fair-use policies and keep revisions pinned so caches stay warm.

## If it grows

Options, in order:

1. **Stay browser-only.** Costs stay $0; server fallback is a demo.
2. **Images Paid.** 5,000 included + $0.50/1,000 transformations (verify current base plan). At 50k/month: ~$22.50 + base. Cheap, but no longer $0.
3. **Workers Paid + Containers.** $5/mo + usage; gives control, custom models, API.
4. **Sponsors/donations.** GitHub Sponsors, Open Collective; don't gate the core.
5. **Paid HD/API tier.** Ethical open-core: free browser cutouts; paid server/API for volume. Keep the MIT repo complete and useful.

## Hidden costs

- **Time:** 3–5 weeks part-time for MVP + polish; ongoing maintenance.
- **Benchmark:** $0 budget. Use remove.bg's free low-res preview manually, Cloudflare Images' free tier as a full-BiRefNet reference, and local inference. No paid credits; note the low-res limitation.
- **Design:** logo/domain if polished; can launch plain.
- **Support:** issues, abuse reports, model updates.

## What we will not do

- Put a credit card behind a "free" tier without saying so.
- Use GitHub Releases as a model CDN at scale.
- Promise an SLA or API uptime on a hobby budget.
- Pay for server GPU inference out of pocket without a cap.

## Sustainability note

MIT + free hosting is a gift, not a business. If the site gets popular, the honest options are donations, a paid API/HD tier, or handing the hosted instance to a sponsor. The repo remains forkable either way.
