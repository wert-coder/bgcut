# Launch Checklist

Only relevant after G1–G4 pass.

## Product

- [ ] Final name, domain, favicon, OG image.
- [ ] Landing page explains: free, private, no signup, browser-side.
- [ ] Drag/drop, paste, file picker all work.
- [ ] Checkerboard, background color, compare slider.
- [ ] Transparent PNG + WebP download verified in Chrome/Safari/Firefox.
- [ ] Mobile: at least usable on one iPhone and one Android.
- [ ] Error states: unsupported file, too large, model fail, quota.
- [ ] Licenses page lists BiRefNet MIT + runtime licenses.
- [ ] Privacy page: browser vs server processing.

## Hosting

- [ ] Cloudflare Pages project connected to GitHub, deploy on push.
- [ ] Pinned Hugging Face model revisions verified reachable; no R2 bucket needed.
- [ ] Cache headers: app assets `immutable`, HTML short; confirm HF/jsDelivr caching.
- [ ] Custom domain DNS + TLS.
- [ ] `robots.txt` and sitemap.
- [ ] Cloudflare Web Analytics (or none).
- [ ] Uptime check (free) on the homepage and model URL.

## Server fallback (if enabled)

- [ ] Images binding configured.
- [ ] Turnstile site/secret keys.
- [ ] Per-IP rate limit + global monthly budget.
- [ ] Max upload size / pixel cap.
- [ ] Quota error UX.
- [ ] Confirm free-plan transformation count in dashboard.

## Legal / trust

- [ ] MIT LICENSE present; repo public.
- [ ] Third-party notices complete.
- [ ] No non-commercial/AGPL model in bundle.
- [ ] No remove.bg outputs or scraped images in repo.
- [ ] Name/domain trademark check.
- [ ] Contact email or GitHub issues link.

## Launch

- [ ] README with demo link, screenshots, benchmark summary.
- [ ] One honest Show HN post (what it is, what it isn't).
- [ ] One relevant subreddit/community post; no spam.
- [ ] Monitor errors + feedback for 48 hours.
- [ ] Postmortem after 30 days: keep / pause / archive.
