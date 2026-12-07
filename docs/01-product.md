# Product

## One-liner

**Remove the background from any photo, free and private, right in your browser.**

## Audience

| Segment | Need | Why us |
|---|---|---|
| Casual users | quick cutout for a profile, listing, meme | free, no signup, no watermark |
| Designers / marketers | transparent PNG for a deck or ad | fast, no upload, full-res |
| E-commerce sellers | product photos on white/transparent | repeat use, no per-image credits |
| Privacy-sensitive users | medical, legal, personal photos | image never leaves the device (browser mode) |
| Developers | a self-hostable MIT tool | forkable, no vendor lock-in |

## Jobs to be done

- "I have a photo and need the subject on a transparent background."
- "I need it on a white/colored background for a marketplace."
- "I need to check the cutout closely before downloading."
- "I don't want to create an account or pay per image."

## MVP scope (v0.1)

- Drag/drop, file picker, clipboard paste.
- JPG/PNG/WebP input, max 20 MB / 4096 px (downscale larger).
- Browser inference with BiRefNet-lite.
- Optional server fallback (Cloudflare Images `segment`) for low-power devices or HD, behind an honest quota. Only if Gate 3 passes.
- Checkerboard preview + background color picker.
- Compare original/cutout slider.
- Download transparent PNG or WebP.
- Progress UI: model download %, inference spinner.
- Works on desktop Chrome/Edge/Firefox/Safari; mobile best-effort.
- No account, no upload, no watermark.

## Explicit non-goals (v0.1)

- Public API for third parties.
- Batch upload / ZIP export.
- 4K output, print-ready CMYK.
- Background templates, shadows, AI-generated scenes.
- Photoshop/Figma plugins.
- Native apps.
- User accounts, billing, history.
- Guaranteed SLA.

## UX principles

- **One screen, one action.** Drop → result. No wizard.
- **Honest performance.** Show model download and inference progress; don't fake instant.
- **Privacy visible.** "Runs on your device" badge in browser mode; explicit notice when server fallback is used.
- **No dark patterns.** Full-res download free; no email gate.
- **Graceful degradation.** If WebGPU/WASM fails, offer server fallback (when quota allows) or a clear error.

## Success metrics

| Metric | Target |
|---|---|
| Blind quality pass rate (50-image set) | ≥ 90% acceptable, ≥ 80% good |
| Catastrophic failures | 0 in 50 |
| Time to first cutout, desktop | < 10 s (after model cached: < 5 s) |
| Time to first cutout, mid-range phone | < 30 s, or fallback works |
| Model download completion | > 80% on desktop |
| Repeat use in session | > 20% (soft) |
| Marginal cost per 1,000 cutouts | $0 (browser mode) |
| Server fallback usage | < 5,000/month |

## Positioning

- Against remove.bg: "Same quality for the 90% case. Free, no signup, no upload."
- Against other free tools: "Not a 5-images-per-day funnel. No watermark. Open source."
- Don't copy remove.bg's name, logo, or visual identity. Don't use their outputs in marketing without permission.

## Name

Working name: **bgcut**. Alternatives: cutout, clearcut, bgone, nobg. Check domain and trademark before launch. The repo can be renamed cheaply now.
