# Launch Checklist

The source is public (2026-12-07), but the product launch is still gated. Only
mark the product sections complete after G1–G4 pass.

## Product

- [x] OG image and link-preview metadata for the test URL (2026-12-07).
- [ ] Final name, domain, favicon.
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

- [x] MIT LICENSE present; repo public (2026-12-07).
- [x] Third-party notices complete (2026-12-07).
- [x] No non-commercial/AGPL model in bundle.
- [x] No remove.bg outputs or scraped images in repo.
- [ ] Name/domain trademark check.
- [x] Contact via GitHub issues and the security policy.

## Launch

- [x] README with demo link, screenshots, benchmark summary (2026-12-07).
- [ ] One honest Show HN post (what it is, what it isn't).
- [ ] One relevant subreddit/community post; no spam.
- [ ] Monitor errors + feedback for 48 hours.
- [ ] Postmortem after 30 days: keep / pause / archive.
