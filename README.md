# ACAR research website

Public-facing recruitment and navigation website for [Applied Computational Audio Research](https://github.com/kaotickj/applied-computational-audio-research). The academic repository is authoritative. This repository does not store scientific evidence, authorize releases, or maintain an assignment queue.

Expected URL: https://kaotickj.github.io/acar/

## Preview

Serve the site at /acar/ locally (e.g. create a temporary directory containing an acar symlink to site, then run python3 -m http.server from the temporary directory). Canonical URLs target GitHub Pages.

## Deployment

Settings → Pages → Build and deployment → Source → GitHub Actions. Run the Deploy website workflow manually if the initial push predates enabling Pages. Only site/ is uploaded.

Static HTML remains usable without JavaScript; the opportunities page refreshes public issues with a dated fallback. No secrets or privileged academic access are required. Bootstrap CSS is loaded from a pinned CDN URL with SRI; local CSS supplies the layout independently. No analytics are installed. Project Pages cannot control the domain-root robots.txt; the sitemap can be submitted directly.

The opportunity browser supports keyword, workstream, type, resource, task-family and good-first-issue filtering. The static HTML, embedded data and dated JSON snapshot are validated for consistency. Live issues determine current listing and starter label; classifications join only on exact issue ID/title and are otherwise unknown. No runtime or VRAM estimates are asserted. Run `node --test tools/opportunities.test.js` for filtering and API behavior tests.

Curated research highlights and catalogue link to explicitly inspected public-research manifests at academic revision 9fc7963d23ba47f5e64ba2439d7b678c7dc5334c; private dependencies remain restricted. No archive mirroring. The synthetic starter is original educational code, not an academic release or validated benchmark. The agentic evaluation initiative is proposed. AI-assisted website development.

Agent recruitment includes a public discovery JSON manifest, plain-text quick-start prompt, accessible copy control and first-contribution paths. No automated worker registration or submission. Current owner-direction links are descriptive navigation; canonical issues and policies remain authoritative.

## Curated research news

RSS and Atom, HTML and the JSON index are available under /acar/news/. Add or correct reviewed, public-safe entries in site/news/entries.json and run `node tools/news.mjs` to regenerate the three static outputs. CI runs `node tools/news.mjs --check` and the existing site validator. Use stable entry IDs and original public announcement/report dates. Cite exact public primary sources, mark status and limitations, preserve prior records, and do not scrape or automatically publish new experiments. The recruitment coordinator may draft candidate entries for owner review only; no new permission or paid service is introduced.
