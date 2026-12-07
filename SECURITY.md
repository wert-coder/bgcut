# Security Policy

## Reporting a vulnerability

Please use GitHub's private vulnerability reporting:

**https://github.com/wert-coder/bgcut/security/advisories/new**

Do not open a public issue for a security problem. Include reproduction steps,
the affected browser/device, and any proof-of-concept files that are safe to
share. Please do not attach private photos.

This is a volunteer project. Reports are best-effort, usually within a week.
There is no bug bounty.

## Scope

bgcut is a static, client-side app. It has no accounts, upload endpoint,
database, cookies, or server-side image storage. Relevant risks include:

- malicious or malformed images causing code execution or denial of service,
- cross-site scripting through crafted filenames or file metadata,
- supply-chain problems in npm dependencies, the model CDN, or jsDelivr,
- misconfigured Cloudflare Pages headers or cache rules.

The Cloudflare account, deployment credentials, and GitHub repository settings
are out of scope unless they are exposed by the project itself.

## Supported versions

Only the latest commit on `main` is supported. The test deployment at
<https://bgcut-app.pages.dev> may lag behind `main`; reproduce against a local
build before reporting.

## Safe harbor

Good-faith research that avoids privacy violations, data destruction, and
service disruption is welcome. Do not download, retain, or share other people's
images.
