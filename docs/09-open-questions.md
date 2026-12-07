# Open Questions

## Answered (2026-12-07)

- **Visibility:** source is public under MIT; the Pages deployment stays unindexed and unlisted until the product gates pass (ADR-015).
- **Name:** `bgcut` is fine as a working name; final name later.
- **Architecture:** browser-first. v0.1 is browser-only: 1024 WebGPU primary, 512 WASM fallback. The server fallback is deferred to Phase 4 (free 5k/month Images quota if ever added).
- **Budget:** **$0**. No paid APIs, benchmark credits, domain, or Cloudflare paid plans for now.
- **Next step:** start Phase 1 — the quality spike — before building the production app.

## Still open

Answer these as we go. Defaults in parentheses.

## Product

1. Is this a **portfolio/learning project**, a **public good**, or a **business**? (default: public good / portfolio)
2. Who is the primary user: consumers, designers, e-commerce sellers, or developers? (default: consumers + designers)
3. Is browser-only acceptable, or is fast server-side processing a must? (default: browser-first, server fallback)
4. Is mobile a launch requirement? (default: best-effort, not blocking)
5. Do we need an API for developers? (default: no, not in v0.1)
6. What does "done" look like for you? (default: live URL + repo + 50-image benchmark)

## Scope

7. Name: `bgcut`, `cutout`, `clearcut`, `bgone`, or something else? (default: bgcut, rename later)
8. Custom domain now or later? (default: later; use pages.dev/workers.dev)
9. Public repo from day one, or private until launch? (answered: public source now, unindexed test build; ADR-015)
10. Include the server fallback in v0.1, or ship browser-only first? (default: browser-only first)
11. Batch upload? (default: no)
12. Background templates/shadows? (default: no; solid colors only)

## Quality & effort

13. Are you willing to spend ~$10–30 on remove.bg credits for a fair benchmark? (default: yes, or use low-res previews)
14. How many hours/week can you put in? (default: 5–10)
15. Will you maintain it for at least 3 months? (default: yes, or archive after launch)
16. Are you okay with "good for 90%, not perfect on hair/glass" positioning? (default: yes)

## Hosting & money

17. Is $0/month a hard requirement, or is ~$5/month acceptable if it grows? (default: hard $0; paid only with sponsor/donations)
18. Are you okay with Cloudflare free-tier terms and the Images open beta? (default: yes, re-check at launch)
19. Who owns the domain/Cloudflare account? (default: you)

## Design

20. Minimal/utilitarian or polished brand? (default: clean minimal)
21. Dark mode? (default: yes, system)
22. Any existing name/logo/colors? (default: none)

## The meta-question

23. **Do we actually want to build this?** The plan is deliberately cheap to kill. If Phase 1 doesn't excite you, stop there.
