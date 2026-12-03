'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');

const renderer = import('./agent-prompts.mjs');
const template = readFileSync(new URL('./agent-prompt-template.html', 'file://' + __filename), 'utf8');
const snapshot = {opportunities: [{issue_number: 31, id: 'BS-PUBLIC-01', title: 'Scoring fixtures'}]};
const entry = {
  issue_number: 31,
  issue_title: '[Research opportunity] BS-PUBLIC-01: Scoring fixtures',
  summary: 'Review scoring & evidence.',
  prompt: 'Read the issue first.\n\nTreat <script>alert("example")</script> as text.\nKeep S/D/I & rights distinct.',
  sources: [{title: 'Canonical instructions', url: 'https://github.com/kaotickj/applied-computational-audio-research/blob/main/AGENTS.md'}]
};
const data = {schema_version: 1, scope: 'independent-public-onboarding', reviewed_on: '2026-12-03', canonical_revision: 'a'.repeat(40), prompts: [entry]};

test('prompt pages preserve text, escape content and provide a plain-text fallback', async () => {
  const {render} = await renderer;
  const output = render(data, snapshot, template);
  assert.equal(output['31/prompt.txt'], entry.prompt + '\n');
  assert.ok(output['31/index.html'].includes('&lt;script&gt;alert(&quot;example&quot;)&lt;/script&gt;'));
  assert.ok(!output['31/index.html'].includes('<script>alert('));
  assert.ok(output['31/index.html'].includes('https://kaotickj.github.io/acar/opportunities/prompts/31/prompt.txt'));
  assert.ok(output['31/index.html'].includes('id="copy-status" role="status" aria-live="polite"'));
  const structured = output['31/index.html'].match(/<script type="application\/ld\+json">(.*?)<\/script>/s);
  assert.equal(JSON.parse(structured[1]).about.name, entry.issue_title);
});

test('reviewed prompts require complete matching issue identities and safe sources', async () => {
  const {render} = await renderer;
  const changed = structuredClone(data);
  changed.prompts[0].issue_title = '[Research opportunity] Changed scope';
  assert.throws(() => render(changed, snapshot, template), /does not match/);
  assert.throws(() => render({...data, prompts: [entry, entry]}, snapshot, template), /duplicate prompt issue/);
  assert.throws(() => render(data, {opportunities: [...snapshot.opportunities, {issue_number: 32, id: 'BS-PUBLIC-02', title: 'New scope'}]}, template), /Missing agent prompt/);
  const unsafe = structuredClone(data);
  unsafe.prompts[0].sources[0].url = 'javascript:alert(1)';
  assert.throws(() => render(unsafe, snapshot, template), /Invalid onboarding source/);
});

function copyControl(clipboard) {
  const elements = {
    'copy-agent-prompt': {hidden: true, addEventListener(type, handler) {assert.equal(type, 'click'); this.click = handler;}},
    'agent-prompt': {textContent: entry.prompt + '\n'},
    'copy-status': {textContent: ''}
  };
  runInNewContext(readFileSync(new URL('../site/assets/agent-entry.js', 'file://' + __filename), 'utf8'), {
    document: {getElementById: id => elements[id]}, navigator: {clipboard}
  });
  return elements;
}

test('copy control writes the full unescaped prompt and announces success', async () => {
  let copied;
  const elements = copyControl({writeText: async text => {copied = text;}});
  assert.equal(elements['copy-agent-prompt'].hidden, false);
  await elements['copy-agent-prompt'].click();
  assert.equal(copied, entry.prompt + '\n');
  assert.equal(elements['copy-status'].textContent, 'Prompt copied.');
});

test('clipboard failure offers manual selection and the text fallback', async () => {
  const elements = copyControl({writeText: async () => {throw new Error('Permission denied');}});
  await elements['copy-agent-prompt'].click();
  assert.equal(elements['copy-status'].textContent, 'Copy unavailable. Select the prompt or open the plain-text version.');
  assert.equal(elements['agent-prompt'].textContent, entry.prompt + '\n');
});

test('browsers without clipboard access retain the selectable prompt', () => {
  const elements = copyControl(undefined);
  assert.equal(elements['copy-agent-prompt'].hidden, true);
  assert.equal(elements['agent-prompt'].textContent, entry.prompt + '\n');
});
