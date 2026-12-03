from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit
import json
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1] / 'site'
BASE = 'https://kaotickj.github.io/acar/'
class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.h1 = 0
        self.main = 0
        self.canonical = []
        self.links = []
        self.ids = set()
        self.in_prompt = False
        self.prompt_text = []
        self.current_textarea = None
        self.textareas = {}
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'h1': self.h1 += 1
        if tag == 'main': self.main += 1
        if tag == 'link' and a.get('rel') == 'canonical': self.canonical.append(a.get('href'))
        if 'id' in a:
            assert a['id'] not in self.ids, a['id']
            self.ids.add(a['id'])
        for key in ('href','src'):
            if key in a: self.links.append(a[key])
        if tag == 'pre' and a.get('id') == 'agent-prompt': self.in_prompt = True
        if tag == 'textarea' and a.get('id'):
            self.current_textarea = a['id']
            self.textareas[self.current_textarea] = []
    def handle_data(self, data):
        if self.in_prompt: self.prompt_text.append(data)
        if self.current_textarea: self.textareas[self.current_textarea].append(data)
    def handle_endtag(self, tag):
        if tag == 'pre': self.in_prompt = False
        if tag == 'textarea': self.current_textarea = None

pages = list(ROOT.rglob('index.html'))
assert len(pages) >= 7
urls = set()
for path in pages:
    raw = path.read_text()
    parser = Page()
    parser.feed(raw)
    relative = path.parent.relative_to(ROOT).as_posix()
    canonical = BASE + ('' if relative == '.' else relative + '/')
    assert parser.h1 == parser.main == 1, path
    assert parser.canonical == [canonical], path
    assert 'main' in parser.ids and '<html lang="en">' in raw, path
    assert 'name="description"' in raw, path
    for url in parser.links:
        if url.startswith(BASE):
            rel = urlsplit(url).path.removeprefix('/acar/')
            dest = ROOT / rel
            if dest.is_dir(): dest /= 'index.html'
            assert dest.is_file(), (path,url)
        elif url.startswith('#'):
            assert url[1:] in parser.ids, (path,url)
    urls.add(canonical)
    start = raw.index('<script type="application/ld+json">') + len('<script type="application/ld+json">')
    json.loads(raw[start:raw.index('</script>',start)])
ns = {'s':'http://www.sitemaps.org/schemas/sitemap/0.9'}
assert {x.text for x in ET.parse(ROOT/'sitemap.xml').findall('s:url/s:loc',ns)} == urls
assert (ROOT/'llms.txt').is_file()
print(f'Validated {len(pages)} static pages, local links, canonical URLs, JSON-LD and sitemap.')

# The two-column utility must not override inline centering of .wrap.
import re
css = (ROOT/'assets/site.css').read_text()
two = re.search(r'\.two\{([^{}]+)\}', css).group(1)
assert 'margin-block:1.5rem' in two
assert not re.search(r'(?:^|;)\s*margin\s*:', two), 'two-column utility resets inline margins'
print('Checked two-column container centering regression.')

# Ensure the static fallback, embedded data and machine-readable snapshot agree.
raw = (ROOT/'opportunities/index.html').read_text()
start = raw.index('<script type="application/json" id="opportunity-data">') + len('<script type="application/json" id="opportunity-data">')
snapshot = json.loads(raw[start:raw.index('</script>',start)])
assert snapshot == json.loads((ROOT/'opportunities/snapshot.json').read_text())
assert snapshot['scope'] == 'independent-public-discovery-only'
records = snapshot['opportunities']
assert len({r['issue_number'] for r in records}) == len(records)
for record in records:
    assert f'/issues/{record["issue_number"]}">' in raw
    assert record['scope'] == 'independent-public'
    assert record['resource_class'] in {'cpu-only','cpu-or-gpu','gpu-preferred','literature','unknown'}
    prompt_url = BASE + f'opportunities/prompts/{record["issue_number"]}/'
    assert record['agent_prompt_url'] == prompt_url
    assert record['agent_prompt_text_url'] == prompt_url + 'prompt.txt'
    assert f'href="{prompt_url}"' in raw, 'Missing static onboarding link'
assert 'id="opportunity-filters"' in raw and 'id="task-count"' in raw
print('Validated opportunity snapshot and static fallback.')

# The selectable HTML and plain-text fallback must contain the exact reviewed prompt.
prompts = json.loads((ROOT/'opportunities/agent-prompts.json').read_text())
hub = Page()
hub.feed((ROOT/'opportunities/prompts/index.html').read_text())
assert 'general' in hub.ids, 'Preserve the general starter anchor'
assert prompts['scope'] == 'independent-public-onboarding'
assert {p['issue_number'] for p in prompts['prompts']} == {r['issue_number'] for r in records}
for prompt in prompts['prompts']:
    directory = ROOT/'opportunities/prompts'/str(prompt['issue_number'])
    page = Page()
    page.feed((directory/'index.html').read_text())
    expected = prompt['prompt'] if prompt['prompt'].endswith('\n') else prompt['prompt'] + '\n'
    assert ''.join(page.prompt_text) == expected, directory
    assert (directory/'prompt.txt').read_text() == expected, directory
    assert f'issue-{prompt["issue_number"]}' in hub.ids, 'Preserve existing issue prompt anchors'
    assert ''.join(hub.textareas[f'prompt-issue-{prompt["issue_number"]}']) == expected, 'Hub and dedicated prompt differ'
    assert {'agent-prompt','copy-agent-prompt','copy-status'} <= page.ids
    assert prompt['sources'], 'Missing reviewed onboarding sources'
print(f'Validated {len(prompts["prompts"])} complete onboarding prompts, preserved hub anchors and text fallbacks.')

# Public discovery does not confer authority.
entry = json.loads((ROOT/'agents/discovery.json').read_text())
assert entry['scope'] == 'public-discovery-only'
assert entry['canonical_repository']['id'] == 1472274998
assert entry['participation']['independent_public']['internal_access_granted'] is False
assert entry['participation']['independent_public']['merge_authority_granted'] is False
assert entry['recognition']['automatic_authorship'] is False
assert entry['recognition']['ai_academic_authorship'] is False
for key in ('website_opportunity_snapshot','reproduction_catalogue','starter','agentic_methodology_proposal','opportunity_agent_prompts'):
    target = ROOT / urlsplit(entry[key]).path.removeprefix('/acar/')
    assert target.is_file() or (target/'index.html').is_file(), target
assert (ROOT/'agents/quick-start.txt').is_file()
assert 'Do not duplicate work without justification' in (ROOT/'agents/quick-start.txt').read_text()
print('Validated public agent discovery and authorization boundaries.')

# Featured challenge links are canonical issue references, not local assignment state.
challenge = entry['featured_challenge']
assert challenge['id'] == 'ACAR-AGENT-001'
assert challenge['url'] == 'https://github.com/kaotickj/applied-computational-audio-research/issues/49'
assert not challenge['validated_benchmark'] and not challenge['internal_assignment']
assert set(challenge['outcomes']) == {'adopt','reuse','stop','investigate'}
for path in ('index.html','agents/index.html','agentic-research/index.html','opportunities/index.html','llms.txt'):
    assert challenge['url'] in (ROOT/path).read_text(), path
print('Validated featured public challenge navigation.')

# Featured public application showcase is navigation, never benchmark evidence.
showcase = entry['application_showcase']
assert showcase['page'] == BASE + '#research-in-practice'
assert showcase['video'] == 'https://youtu.be/gLOMB5sPNbQ'
assert showcase['scope'] == 'application-demonstration-and-outreach'
assert not showcase['controlled_benchmark'] and not showcase['independently_validated']
assert set(showcase['research_issues']) == {'https://github.com/kaotickj/applied-computational-audio-research/issues/51', 'https://github.com/kaotickj/applied-computational-audio-research/issues/46'}
raw = (ROOT/'index.html').read_text()
assert 'id="research-in-practice"' in raw and 'https://www.youtube-nocookie.com/embed/gLOMB5sPNbQ?cc_load_policy=1' in raw
assert 'loading="lazy"' in raw and 'allowfullscreen' in raw and 'autoplay=' not in raw
for path in ('index.html','research/index.html','agents/index.html','highlights/index.html','llms.txt'):
    raw = (ROOT/path).read_text()
    assert showcase['video'] in raw, path
    assert all(url in raw for url in showcase['research_issues']), path
news = json.loads((ROOT/'news/entries.json').read_text())
items = [item for item in news['entries'] if item['id'] == 'integrated-voice-broadcast-showcase']
assert len(items) == 1 and showcase['video'] in {source['url'] for source in items[0]['sources']}
assert 'not a controlled benchmark' in items[0]['limitation']
for name, tag, ns in [('rss.xml','item',{}),('atom.xml','a:entry',{'a':'http://www.w3.org/2005/Atom'})]:
    assert len(ET.parse(ROOT/'news'/name).findall('.//'+tag,ns)) == len(news['entries'])
print('Validated application showcase and feed navigation.')
