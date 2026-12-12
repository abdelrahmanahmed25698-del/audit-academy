# Response headers: what the site serves and why

`ar/_headers` and `en/_headers` are the publish roots of the two Cloudflare Pages
projects, so each file is a complete header configuration for one language. The
two bodies are identical; only the first comment line differs.

Before this change the live sites served `X-Content-Type-Options`,
`Referrer-Policy`, `X-Frame-Options` and `Permissions-Policy`, and no
`Content-Security-Policy` and no `Strict-Transport-Security`. This change adds
both, and the additions are validated locally rather than assumed.

## Every directive, and the evidence behind it

| Directive | Value | Why this site needs exactly this |
| --- | --- | --- |
| `default-src` | `'none'` | Nothing loads unless a directive below allows it. The site has no fetch/XHR to any other origin, so a deny-by-default policy costs nothing and catches new third-party references by failing them. |
| `script-src` | `'self'` + 40 `'sha256-…'` | All JavaScript is same-origin (`/assets/*.js`). The site is prerendered, and each page carries inline scripts: a per-page "build-v5 route boot" block (30 distinct bodies), the shared `Academy.start()` call (60 pages), the language-switch snippet (30 pages per locale) and four page-specific blocks in `reference.html` and the glossary-style pages. 188 inline scripts, 40 distinct bodies. A strict policy therefore pins each body by hash instead of allowing `'unsafe-inline'`. |
| `script-src-attr` | `'unsafe-inline'` | 80 inline handler attributes (`68 onclick`, `6 oninput`, `4 onchange`, `2 onsubmit`) in `reference.html` and the standards/review/revenue/portal/quality modules. This keyword applies **only** to handler attributes: inline `<script>` elements still require a hash. |
| `style-src` | `'self'` `'unsafe-inline'` | Stylesheets are same-origin, but the tree has 608 inline `style=` attributes and 26 inline `<style>` blocks. Scoping the exception to `style-src` keeps `script-src` free of `'unsafe-inline'`. |
| `img-src` | `'self'` `data:` | All images are local (`/assets`, `/media`, favicons). `data:` covers the inline SVG data URIs already in the CSS and markup. |
| `font-src` | `'self'` | Fonts are self-hosted `.woff2` under `/media/`, preloaded from the document head. There is no Google Fonts or other font CDN, so no third-party origin is needed. |
| `media-src` | `'self'` | Audio/video files are served from the same origin. |
| `connect-src` | `'self'` | Search is a local index built from the content modules; there is no search API. Progress export/import uses a `blob:` object URL for a download, not a network request, so no extra source is required. |
| `frame-src` | `'self'` | The only iframe is `#legacy-frame` on `/library/`, whose `src` is the same-origin `/reference.html`. There are no YouTube/Vimeo embeds: YouTube appears in the content as ordinary links. |
| `frame-ancestors` | `'self'` | Replaces the framing protection of `X-Frame-Options` in modern browsers; `X-Frame-Options: SAMEORIGIN` is kept for older ones. |
| `form-action` | `'self'` | No form posts anywhere. The calculators, quizzes and search all run in the page. |
| `base-uri` | `'none'` | No page uses a `<base>` element, and none should: this blocks base-tag injection from rewriting every relative URL. |
| `object-src` | `'none'` | No `<object>`/`<embed>`/Flash content anywhere. |
| `manifest-src` | `'self'` | The site ships no web manifest today; the directive keeps a future same-origin manifest working without widening anything else. |
| `upgrade-insecure-requests` | — | Any stray `http://` reference is upgraded instead of blocked. |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` | One year, subdomains included. Deliberately **no** `preload`: the sites live on `pages.dev`, which is on the public suffix list, so a preload submission is not appropriate and would be rejected or misapplied. Add `preload` only after moving to your own domain. |
| `Cross-Origin-Opener-Policy` | `same-origin` | New. Nothing opens a cross-origin window (the language switch is a top-level navigation), so this isolates the browsing context at no cost. |
| `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options` | unchanged | Already correct and validated; kept as-is so the change is additive. |
| `Permissions-Policy` | extended with `payment=()`, `usb=()`, `interest-cohort=()` | No payment, USB or FLoC/Topics use. `camera`, `microphone`, `geolocation` were already denied and stay denied. |

`Cache-Control` rules are untouched: HTML revalidates (`max-age=0, must-revalidate`),
`/assets/*` caches a week, `/media/*` a day.

## If a real dependency is added later

The policy names no third-party origin at all, and a test fails if one appears
without justification. When you add something, change the policy deliberately:

- **Cloudflare Web Analytics** — add `https://static.cloudflareinsights.com` to
  `script-src` and `https://cloudflareinsights.com` to `connect-src`. It is not
  enabled on the live sites today: the served HTML contains no
  `cloudflareinsights` beacon.
- **YouTube embed** — prefer `https://www.youtube-nocookie.com` in `frame-src`
  and `https://i.ytimg.com` in `img-src`. Today video links are plain anchors, so
  nothing is needed.
- **Google Fonts** — not used. Prefer self-hosting, as the site already does.

## Keeping the hashes honest

The hash list is derived from the tree, never hand-edited:

```bash
node tests/generate-csp.js          # rewrite the CSP line in both _headers files
node tests/generate-csp.js --check  # exit 1 if the committed policy is stale
```

Any edit to a page's inline script changes its hash. The generator rewrites the
policy, and `tests/suite-headers.js` fails when the committed policy no longer
matches the tree, so a stale policy cannot reach production silently.

## How this is validated locally

`tests/suite-headers.js` parses the real `_headers` files, serves each locale
tree from a local server that applies exactly those headers the way Pages does
(patterns in order, later block wins), and then loads the real pages in Chromium
while listening for `securitypolicyviolation`. It asserts 61 checks, including:

- both locales serve a byte-identical policy;
- the policy's hashes match every executable inline script in the tree;
- `script-src` has no `'unsafe-inline'` and no third-party origin;
- 9 routes per locale return 200, render, boot the app, and raise **zero**
  violations, zero CSP console errors and zero page errors;
- the load-bearing exceptions actually work: an inline `onclick` fires on
  `/reference.html`, an inline style attribute is applied, self-hosted woff2
  fonts load, the search palette opens and returns results, the same-origin
  `#legacy-frame` iframe renders, and the progress export still downloads.

```bash
node tests/suite-headers.js     # 61 checks
node tests/run-all.js           # whole suite
```

Nothing here is deployed: these files take effect on the next Pages deployment.
