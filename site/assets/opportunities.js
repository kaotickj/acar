'use strict';
(async () => {
  const target = document.getElementById('opportunities'), status = document.getElementById('opportunity-status');
  if (!target || !status) return;
  try {
    const records = [];
    for (let page = 1; page <= 20; page++) {
      const response = await fetch('https://api.github.com/repos/kaotickj/applied-computational-audio-research/issues?state=open&labels=help%20wanted&per_page=100&page=' + page, {headers:{Accept:'application/vnd.github+json'},credentials:'omit'});
      if (!response.ok) throw new Error('API unavailable');
      const batch = await response.json();
      if (!Array.isArray(batch)) throw new Error('Unexpected response');
      records.push(...batch.filter(i => !i.pull_request && typeof i.title === 'string' && i.title.startsWith('[Research opportunity] ') && Number.isSafeInteger(i.number) && i.number > 0));
      if (batch.length < 100) break;
      if (page === 20) throw new Error('Pagination limit');
    }
    const fragment = document.createDocumentFragment();
    for (const issue of records.sort((a,b)=>a.number-b.number)) {
      const card = document.createElement('article'); card.className='panel opportunity';
      const heading = document.createElement('h3'), a = document.createElement('a');
      a.href='https://github.com/kaotickj/applied-computational-audio-research/issues/'+issue.number; a.textContent=issue.title.replace('[Research opportunity] ','');
      heading.append(a); card.append(heading);
      const p=document.createElement('p'); p.textContent='Issue #'+issue.number+' · Read scope and current comments on GitHub'; card.append(p);
      fragment.append(card);
    }
    if (!records.length) { const p=document.createElement('p'); p.textContent='No matching open opportunities returned. Visit the canonical issue list for updates.'; fragment.append(p); }
    target.replaceChildren(fragment);
    status.textContent='Live GitHub Issues snapshot retrieved '+new Date().toLocaleString()+'. Check each issue for scope and coordination.';
  } catch (_) { status.textContent='Live refresh unavailable. Showing the December 2, 2026 discovery snapshot; verify status on GitHub.'; }
})();