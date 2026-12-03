'use strict';
function eligible(i) {
 return i && !i.pull_request && i.state === 'open' && Number.isSafeInteger(i.number) && i.number > 0 && typeof i.title === 'string' && i.title.startsWith('[Research opportunity] ') && Array.isArray(i.labels) && i.labels.some(l=>l && l.name==='help wanted');
}
function joinLive(issues, metadata) {
 const known = new Map(metadata.map(x=>[x.issue_number,x]));
 const seen = new Set();
 return issues.filter(eligible).filter(i=>{if(seen.has(i.number))return false;seen.add(i.number);return true;}).map(i=>{
   const m=known.get(i.number);
   const exact=m && i.title==='[Research opportunity] '+m.id+': '+m.title;
   return {...(exact?m:{issue_number:i.number,id:null,title:i.title.slice('[Research opportunity] '.length),workstream:'unknown',kind:'unknown',resources:'Check issue for requirements',resource_class:'unknown',capability:'unknown'}),starter:i.labels.some(l=>l && l.name==='good first issue')};
 }).sort((a,b)=>a.issue_number-b.issue_number);
}
function matches(r,f) {
 const q=f.query.trim().toLowerCase();
 const hay=[r.title,r.id,r.issue_number,r.workstream,r.kind,r.resources,r.capability].join(' ').toLowerCase();
 return (!q||q.split(/\s+/).every(t=>hay.includes(t))) &&
 (!f.track||r.workstream===f.track) && (!f.kind||r.kind===f.kind) &&
 (!f.resource||(f.resource==='cpu-possible'?['cpu-only','cpu-or-gpu','gpu-preferred'].includes(r.resource_class):f.resource==='gpu-possible'?['cpu-or-gpu','gpu-preferred'].includes(r.resource_class):r.resource_class===f.resource)) &&
 (!f.capability||r.capability===f.capability) && (!f.starter||r.starter);
}

const tracks={"broadcast-station":"Broadcast Station","voice-studio":"Voice Studio","music-studio":"Music Studio","cross-workstream":"Cross-workstream","unknown":"Unclassified workstream"}, kinds={"metric-verification":"Metric verification","literature-review":"Literature review","protocol-design":"Protocol design","computational-experiment":"Computational experiment","unknown":"Unclassified research type"}, caps={"python-metrics":"Python / metrics","literature-methods":"Literature / methods","local-audio-inference":"Local audio experiments","unknown":"Check issue"};
const issueBase='https://github.com/kaotickj/applied-computational-audio-research/issues/';
function onboardingPromptHref(record, metadata) {
 const reviewed=metadata.find(item=>item.issue_number===record.issue_number);
 const title=record.id ? record.id+': '+record.title : record.title;
 const url='https://kaotickj.github.io/acar/opportunities/prompts/'+record.issue_number+'/';
 return reviewed && title===reviewed.id+': '+reviewed.title && reviewed.agent_prompt_url===url
   ? url : 'https://kaotickj.github.io/acar/opportunities/prompts/#general';
}
const api='https://api.github.com/repos/kaotickj/applied-computational-audio-research/issues';
async function loadLive(fetcher) {
  const records=[];
  for(let page=1;page<=20;page++){
    const response=await fetcher(api+'?state=open&labels=help%20wanted&per_page=100&page='+page,{headers:{Accept:'application/vnd.github+json'},credentials:'omit'});
    if(!response.ok)throw new Error('API unavailable');
    const batch=await response.json();
    if(!Array.isArray(batch))throw new Error('Unexpected response');
    records.push(...batch);
    if(batch.length<100)return records;
  }
  throw new Error('Pagination limit');
}
if(typeof module!=='undefined'&&module.exports)module.exports={eligible,joinLive,matches,loadLive,onboardingPromptHref};
if(typeof document!=='undefined')(async()=>{
 const target=document.getElementById('opportunities'), status=document.getElementById('opportunity-status'), form=document.getElementById('opportunity-filters'), count=document.getElementById('task-count'), data=document.getElementById('opportunity-data');
 if(!target||!status||!form||!count||!data)return;
 const snapshot=JSON.parse(data.textContent);
 const metadata=snapshot.opportunities;
 let records=metadata;
 const field=id=>document.getElementById(id);
 const filter=()=>({query:field('task-query').value,track:field('task-track').value,kind:field('task-kind').value,resource:field('task-resource').value,capability:field('task-capability').value,starter:field('task-starter').checked});
 const make=(tag,cls,txt)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(txt!==undefined)el.textContent=txt;return el;};
 function render(){
   const filtered=records.filter(r=>matches(r,filter()));
   const fragment=document.createDocumentFragment();
   for(const r of filtered){
     const card=make('article','panel opportunity');
     card.id='opportunity-'+r.issue_number;
     const heading=make('h3'), a=make('a','',r.title);
     a.href=issueBase+r.issue_number;heading.append(a);
     card.append(make('span','tag',tracks[r.workstream]||tracks.unknown),heading,make('p','',r.resources),make('p','task-meta',(kinds[r.kind]||kinds.unknown)+' · '+(caps[r.capability]||caps.unknown)+(r.starter?' · Good first issue':'')),make('span','muted',(r.id||'Issue #'+r.issue_number)+' · Verify scope on GitHub'));
     if(r.agent_prompt_url){
       const action=make('p','opportunity-action'), link=make('a','action secondary','View & copy agent prompt');
       link.href=onboardingPromptHref(r,metadata);
       link.setAttribute('aria-label','View and copy the agent onboarding prompt for issue #'+r.issue_number);
       action.append(link);card.append(action);
     }else{
       const pending=make('p','muted opportunity-action','An issue-specific prompt is pending review. '), link=make('a','','Use the general onboarding starter');
       link.href=onboardingPromptHref(r,metadata);pending.append(link);card.append(pending);
     }
     fragment.append(card);
   }
   if(!filtered.length)fragment.append(make('p','notice','No opportunities match these filters. Reset filters or check the live GitHub issue list.'));
   target.replaceChildren(fragment);
   count.textContent=filtered.length+' of '+records.length+' opportunities shown';
 }
 form.hidden=false;form.addEventListener('input',render);form.addEventListener('submit',e=>e.preventDefault());form.addEventListener('reset',()=>setTimeout(render,0));render();
 try{
   const response=await loadLive(fetch);
   records=joinLive(response,metadata);
   status.textContent='Live open issues checked '+new Date().toLocaleString()+'. Task classifications use the dated '+snapshot.snapshot_date+' discovery snapshot; new or changed issues may be unclassified. Check current scope and comments.';
   render();
 }catch(_){status.textContent='Live refresh unavailable. Showing the '+snapshot.snapshot_date+' discovery snapshot; verify current status on GitHub.';}
})();
