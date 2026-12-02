import { readFileSync, writeFileSync } from 'node:fs';

function render(data,template){
 const base="https://kaotickj.github.io/acar/news/",name="Applied Computational Audio Research",description="Curated public research updates, opportunities, source evidence and limitations.";
 const esc=v=>String(v).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
 const assert=(v,m)=>{if(!v)throw new Error(m)};
 assert(data.schema_version===1&&data.scope==="curated-public-navigation"&&Array.isArray(data.entries)&&data.entries.length>0,"Invalid news index");
 assert(template.split("<!-- NEWS_ENTRIES -->").length===2,"Missing or duplicate template marker");
 const ids=new Set();
 const entries=[...data.entries].sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
 for(const e of entries){
  assert(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(e.id)&&!ids.has(e.id),"Invalid or duplicate entry ID");ids.add(e.id);
  assert(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(e.date)&&!Number.isNaN(Date.parse(e.date))&&new Date(e.date).toISOString().replace(".000Z","Z")===e.date,"Invalid date");
  for(const k of ["title","category","status","summary","limitation"])assert(typeof e[k]==="string"&&e[k].trim()===e[k]&&e[k].length>0,"Missing "+k);
  assert(Array.isArray(e.sources)&&e.sources.length>0,"Missing sources");
  for(const s of e.sources)assert(/^https:\/\/[a-zA-Z0-9.-]+(?:\/[^\s<>"\\]*)?$/.test(s.url)&&typeof s.label==="string"&&s.label.trim(),"Invalid source");
 }
 const anchor=e=>base+"#"+e.id;
 const sources=e=>e.sources.map(s=>`<a href="${esc(s.url)}">${esc(s.label)}</a>`).join(" · ");
 const detail=e=>`${e.status}. ${e.summary} Limitation: ${e.limitation} Sources: ${e.sources.map(s=>s.label+" ("+s.url+")").join("; ")}.`;
 const cards=entries.map(e=>`<article id="${e.id}" class="panel mb-3"><p class="eyebrow">${esc(e.category)} · <time datetime="${e.date}">${e.date.slice(0,10)}</time></p><h2>${esc(e.title)}</h2><p class="muted">${esc(e.status)}</p><p>${esc(e.summary)}</p><p><strong>Limitation:</strong> ${esc(e.limitation)}</p><p>${sources(e)}</p></article>`).join("\n");
 const rss=`<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${esc(name)} research news</title><link>${base}</link><description>${esc(description)}</description><language>en</language><lastBuildDate>${new Date(entries[0].date).toUTCString()}</lastBuildDate><atom:link href="${base}rss.xml" rel="self" type="application/rss+xml"/>\n${entries.map(e=>`<item><title>${esc(e.title)}</title><link>${anchor(e)}</link><guid isPermaLink="true">${anchor(e)}</guid><pubDate>${new Date(e.date).toUTCString()}</pubDate><category>${esc(e.category)}</category><description>${esc(detail(e))}</description></item>`).join("\n")}\n</channel></rss>\n`;
 const atom=`<?xml version="1.0" encoding="UTF-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom"><title>${esc(name)} research news</title><subtitle>${esc(description)}</subtitle><id>${base}</id><link href="${base}"/><link href="${base}atom.xml" rel="self" type="application/atom+xml"/><updated>${entries[0].date}</updated><author><name>${esc(name)}</name></author>\n${entries.map(e=>`<entry><title>${esc(e.title)}</title><id>${anchor(e)}</id><link href="${anchor(e)}"/><published>${e.date}</published><updated>${e.date}</updated><category term="${esc(e.category)}"/><summary type="text">${esc(detail(e))}</summary></entry>`).join("\n")}\n</feed>\n`;
 return {"index.html":template.replace("<!-- NEWS_ENTRIES -->",cards),"rss.xml":rss,"atom.xml":atom};
}

const read = path => readFileSync(new URL(path,import.meta.url),'utf8');
const outputs=render(JSON.parse(read('../site/news/entries.json')),read('./news-template.html'));
const check=process.argv.includes('--check');
for(const [name,content] of Object.entries(outputs)){
 const path=new URL('../site/news/'+name,import.meta.url);
 if(check){if(readFileSync(path,'utf8')!==content)throw new Error('Stale generated news file: '+name);}
 else writeFileSync(path,content);
}
console.log((check?'Verified':'Generated')+' news page, RSS and Atom from curated entries.');
