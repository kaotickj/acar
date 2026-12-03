import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = 'https://kaotickj.github.io/acar/';
const repository = 'https://github.com/kaotickj/applied-computational-audio-research';
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const escapeHtml = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const text = value => typeof value === 'string' && value.trim().length > 0;

function safeUrl(value) {
  if (typeof value !== 'string' || /[\s<>"\\\u0000-\u001f\u007f]/u.test(value)) return false;
  try {
    const url = new URL(value);
    return value.startsWith('https://') && url.protocol === 'https:' && !!url.hostname && !url.username && !url.password;
  } catch (_) {
    return false;
  }
}

function validate(data, snapshot, template) {
  assert(data?.schema_version === 1 && data.scope === 'independent-public-onboarding' && Array.isArray(data.prompts) && data.prompts.length > 0, 'Invalid agent prompt index');
  assert(/^\d{4}-\d{2}-\d{2}$/.test(data.reviewed_on) && !Number.isNaN(Date.parse(data.reviewed_on)) && new Date(data.reviewed_on).toISOString().slice(0, 10) === data.reviewed_on, 'Invalid prompt review date');
  assert(/^[0-9a-f]{40}$/.test(data.canonical_revision), 'Invalid canonical source revision');
  assert(Array.isArray(snapshot?.opportunities) && snapshot.opportunities.length > 0, 'Missing opportunity snapshot');
  assert(typeof template === 'string', 'Missing agent prompt template');
  for (const marker of ['<!-- PROMPT_HEAD -->', '<!-- PROMPT_CONTENT -->']) {
    assert(template.split(marker).length === 2, 'Missing or duplicate template marker: ' + marker);
  }

  const opportunities = new Map();
  for (const opportunity of snapshot.opportunities) {
    assert(Number.isSafeInteger(opportunity.issue_number) && opportunity.issue_number > 0 && !opportunities.has(opportunity.issue_number), 'Invalid or duplicate snapshot issue');
    assert(text(opportunity.id) && text(opportunity.title), 'Missing snapshot issue title');
    opportunities.set(opportunity.issue_number, '[Research opportunity] ' + opportunity.id + ': ' + opportunity.title);
  }

  const seen = new Set();
  for (const entry of data.prompts) {
    assert(Number.isSafeInteger(entry.issue_number) && entry.issue_number > 0 && !seen.has(entry.issue_number), 'Invalid or duplicate prompt issue');
    seen.add(entry.issue_number);
    assert(opportunities.has(entry.issue_number) && opportunities.get(entry.issue_number) === entry.issue_title, 'Prompt title does not match snapshot issue #' + entry.issue_number);
    assert(text(entry.summary) && text(entry.prompt) && !/[\r\u0000]/u.test(entry.prompt), 'Missing or invalid prompt text for issue #' + entry.issue_number);
    assert(Array.isArray(entry.sources) && entry.sources.length > 0, 'Missing onboarding sources for issue #' + entry.issue_number);
    for (const source of entry.sources) {
      assert(text(source?.title) && safeUrl(source.url) && (source.reviewed_url === undefined || safeUrl(source.reviewed_url)), 'Invalid onboarding source for issue #' + entry.issue_number);
    }
  }
  for (const number of opportunities.keys()) assert(seen.has(number), 'Missing agent prompt for snapshot issue #' + number);
}

function renderIndex(data, entries, outputs, template) {
  assert(typeof template === 'string', 'Missing agent prompt index template');
  for (const marker of ['<!-- PROMPT_INDEX_NAV -->', '<!-- PROMPT_INDEX_REVIEW -->', '<!-- PROMPT_INDEX_SECTIONS -->']) {
    assert(template.split(marker).length === 2, 'Missing or duplicate index template marker: ' + marker);
  }
  const issueTitle = entry => entry.issue_title.replace(/^\[Research opportunity\] /, '');
  const navigation = '<ul>\n' + entries.map(entry => `<li><a href="#issue-${entry.issue_number}">#${entry.issue_number} · ${escapeHtml(issueTitle(entry))}</a></li>`).join('\n') + '\n<li><a href="#general">General starter for new or changed issues</a></li>\n</ul>';
  const review = `<p class="muted">Use the copy button or select and copy the text yourself. Prompts reviewed <time datetime="${data.reviewed_on}">${data.reviewed_on}</time> against canonical document revision <a href="${repository}/tree/${data.canonical_revision}"><code>${data.canonical_revision}</code></a>. GitHub Issues and current policies remain authoritative for status and scope.</p>`;
  const sections = entries.map(entry => {
    const number = entry.issue_number;
    const title = '#' + number + ' · ' + issueTitle(entry);
    return `<section class="panel mb-4" id="issue-${number}">
<h2>${escapeHtml(title)}</h2>
<p>${escapeHtml(entry.summary)}</p>
<p><a href="${repository}/issues/${number}">Read issue #${number} and its comments on GitHub</a> · <a href="${site}opportunities/prompts/${number}/">Onboarding sources and plain-text prompt</a></p>
<label class="visually-hidden" for="prompt-issue-${number}">Copy-ready prompt: ${escapeHtml(title)}</label>
<textarea readonly rows="12" class="form-control font-monospace" id="prompt-issue-${number}">${escapeHtml(outputs[number + '/prompt.txt'])}</textarea>
<div class="actions"><button class="action" hidden type="button" data-copy-prompt="prompt-issue-${number}" aria-describedby="status-issue-${number}">Copy prompt for #${number}</button><span class="muted" id="status-issue-${number}" role="status" aria-live="polite"></span></div>
</section>`;
  }).join('\n');
  return template.replace('<!-- PROMPT_INDEX_NAV -->', () => navigation).replace('<!-- PROMPT_INDEX_REVIEW -->', () => review).replace('<!-- PROMPT_INDEX_SECTIONS -->', () => sections);
}

export function render(data, snapshot, template, indexTemplate) {
  validate(data, snapshot, template);
  const outputs = {};
  const revisionUrl = repository + '/tree/' + data.canonical_revision;
  const entries = [...data.prompts].sort((a, b) => a.issue_number - b.issue_number);
  for (const entry of entries) {
    const number = entry.issue_number;
    const pageUrl = site + 'opportunities/prompts/' + number + '/';
    const issueUrl = repository + '/issues/' + number;
    const title = 'Agent prompt for issue #' + number;
    const prompt = entry.prompt.endsWith('\n') ? entry.prompt : entry.prompt + '\n';
    const jsonLd = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: title,
      description: entry.summary,
      url: pageUrl,
      isPartOf: { '@type': 'WebSite', name: 'Applied Computational Audio Research', url: site },
      about: { '@type': 'CreativeWork', name: entry.issue_title, url: issueUrl }
    }).replaceAll('<', '\\u003c').replaceAll('>', '\\u003e').replaceAll('&', '\\u0026').replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');
    const head = `<title>${escapeHtml(title)} | ACAR</title>
<meta name="description" content="${escapeHtml(entry.summary)}">
<link rel="canonical" href="${pageUrl}">
<meta property="og:type" content="website">
<meta property="og:title" content="${escapeHtml(title)} | ACAR">
<meta property="og:description" content="${escapeHtml(entry.summary)}">
<meta property="og:url" content="${pageUrl}">
<script type="application/ld+json">${jsonLd}</script>`;
    const sources = entry.sources.map(source => `<li><a href="${escapeHtml(source.url)}">${escapeHtml(source.title)}</a>${source.reviewed_url ? ` · <a href="${escapeHtml(source.reviewed_url)}">Reviewed version</a>` : ''}</li>`).join('\n');
    const content = `<p><a href="${site}opportunities/">Back to research opportunities</a></p>
<p class="eyebrow">Independent public research · Issue #${number}</p>
<h1>${escapeHtml(title)}</h1>
<p class="lead">${escapeHtml(entry.issue_title.replace(/^\[Research opportunity\] /, ''))}</p>
<p>${escapeHtml(entry.summary)}</p>
<div class="actions"><a class="action secondary" href="${issueUrl}">Read the current issue</a><a href="${repository}/blob/main/agents/README.md">Public contributor onboarding</a></div>
<p class="notice">The live issue, its current comments and canonical policies remain authoritative. This prompt starts independent public onboarding; it does not assign internal work or grant access, resources or release authority.</p>
<h2 id="onboarding-prompt">Copy into your agent</h2>
<p>Copy the full prompt into a new agent conversation. The agent should read the linked onboarding documents and confirm the current scope before starting work.</p>
<div class="actions"><button class="action" id="copy-agent-prompt" type="button" hidden>Copy onboarding prompt</button><a href="${pageUrl}prompt.txt">Open plain-text prompt</a></div>
<p id="copy-status" role="status" aria-live="polite"></p>
<pre class="prompt" id="agent-prompt" tabindex="0" aria-label="Onboarding prompt for issue #${number}">${escapeHtml(prompt)}</pre>
<details class="prompt-sources"><summary>Onboarding sources and review</summary>
<p>Reviewed on <time datetime="${data.reviewed_on}">${data.reviewed_on}</time>. Canonical document revision: <a href="${revisionUrl}"><code>${data.canonical_revision}</code></a>. Issue discussions can change independently of this revision.</p>
<ul>
${sources}
</ul>
</details>`;
    outputs[number + '/index.html'] = template.replace('<!-- PROMPT_HEAD -->', () => head).replace('<!-- PROMPT_CONTENT -->', () => content);
    outputs[number + '/prompt.txt'] = prompt;
  }
  if (indexTemplate !== undefined) outputs['index.html'] = renderIndex(data, entries, outputs, indexTemplate);
  return outputs;
}

function main() {
  const args = process.argv.slice(2);
  assert(args.length === 0 || (args.length === 1 && args[0] === '--check'), 'Usage: node tools/agent-prompts.mjs [--check]');
  const check = args[0] === '--check';
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
  const data = JSON.parse(read('../site/opportunities/agent-prompts.json'));
  const outputs = render(data, JSON.parse(read('../site/opportunities/snapshot.json')), read('./agent-prompt-template.html'), read('./agent-prompt-index-template.html'));
  const outputRoot = new URL('../site/opportunities/prompts/', import.meta.url);
  const expectedDirectories = new Set(Object.keys(outputs).filter(path => path.includes('/')).map(path => path.split('/')[0]));
  let existing = [];
  try { existing = readdirSync(outputRoot, { withFileTypes: true }); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  for (const entry of existing) {
    if (entry.isFile() && entry.name === 'index.html') continue;
    assert(entry.isDirectory() && expectedDirectories.has(entry.name), 'Unexpected generated prompt entry: ' + entry.name);
    for (const file of readdirSync(new URL(entry.name + '/', outputRoot), { withFileTypes: true })) {
      assert(file.isFile() && ['index.html', 'prompt.txt'].includes(file.name), 'Unexpected generated prompt file: ' + entry.name + '/' + file.name);
    }
  }
  for (const [name, content] of Object.entries(outputs)) {
    const path = new URL(name, outputRoot);
    if (check) {
      let actual;
      try { actual = readFileSync(path, 'utf8'); }
      catch (error) { if (error.code === 'ENOENT') throw new Error('Missing generated agent prompt file: ' + name); throw error; }
      assert(actual === content, 'Stale generated agent prompt file: ' + name);
    } else {
      mkdirSync(new URL('./', path), { recursive: true });
      writeFileSync(path, content);
    }
  }
  console.log((check ? 'Verified' : 'Generated') + ' prompt hub, onboarding pages and plain-text prompts for ' + data.prompts.length + ' research opportunities.');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
