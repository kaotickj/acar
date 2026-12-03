'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const {eligible,joinLive,matches,loadLive}=require('../site/assets/opportunities.js');
const snapshot=require('../site/opportunities/snapshot.json'), records=snapshot.opportunities;
const all={query:'',track:'',kind:'',resource:'',capability:'',starter:false};
const issue=(r,extra={})=>({number:r.issue_number,state:'open',title:'[Research opportunity] '+r.id+': '+r.title,labels:[{name:'help wanted'},...(r.starter?[{name:'good first issue'}]:[])],...extra});
test('resource, starter, capability and combined filters',()=>{
 assert.equal(records.filter(r=>matches(r,{...all,resource:'cpu-only'})).length,4);
 assert.equal(records.filter(r=>matches(r,{...all,resource:'cpu-possible'})).length,11);
 assert.equal(records.filter(r=>matches(r,{...all,resource:'gpu-possible'})).length,7);
 assert.equal(records.filter(r=>matches(r,{...all,starter:true})).length,5);
 assert.equal(records.filter(r=>matches(r,{...all,track:'voice-studio',kind:'computational-experiment'})).length,2);
 assert.equal(records.filter(r=>matches(r,{...all,capability:'literature-methods'})).length,7);
 assert.deepEqual(records.filter(r=>matches(r,{...all,track:'cross-workstream'})).map(r=>r.issue_number),[49,51]);
 assert.equal(records.filter(r=>matches(r,{...all,query:'VOCAL separation'})).length,1);
 assert.equal(records.filter(r=>matches(r,{...all,query:'no matching task'})).length,0);
});
test('live issue authority, metadata match, changed titles, duplicates and new issues',()=>{
 const first=records[0], i=issue(first);
 const changed=issue(records[1],{title:'[Research opportunity] Changed scope'});
 const fresh={number:999,state:'open',title:'[Research opportunity] <script>new</script>',labels:[{name:'help wanted'}]};
 const merged=joinLive([i,i,changed,fresh,issue(records[2],{state:'closed'}),issue(records[3],{pull_request:{}}),issue(records[4],{labels:[]}),{...fresh,number:-1}],records);
 assert.equal(merged.length,3);assert.equal(merged[0].resource_class,first.resource_class);assert.equal(merged[1].resource_class,'unknown');assert.equal(merged[2].title,'<script>new</script>');assert.equal(merged[2].issue_number,999);
 assert.equal(merged[0].agent_prompt_url,first.agent_prompt_url);
 assert.equal(merged[1].agent_prompt_url,undefined,'Changed issue titles must not inherit a stale onboarding prompt');
 assert.equal(merged[2].agent_prompt_url,undefined,'New issues need a source-reviewed prompt');
 assert.equal(joinLive([],records).length,0);
 assert.equal(eligible({...i,labels:[{name:'help wanted'}]}),true);
 assert.equal(joinLive([{...i,labels:[{name:'help wanted'}]}],records)[0].starter,false);
});
test('pagination and API error handling',async()=>{
 let calls=0;const data=await loadLive(async(url,options)=>{calls++;assert.equal(options.credentials,'omit');assert.ok(url.endsWith('page='+calls));return {ok:true,json:async()=>calls===1?Array(100).fill({}):[{}]};});
 assert.equal(calls,2);assert.equal(data.length,101);
 await assert.rejects(loadLive(async()=>({ok:false})),/API unavailable/);
 await assert.rejects(loadLive(async()=>({ok:true,json:async()=>({})})),/Unexpected response/);
});

test('issue onboarding routes require an exact reviewed title',()=>{
 const {onboardingPromptHref}=require('../site/assets/opportunities.js');
 assert.equal(records.length,18);
 for(const record of records) assert.equal(onboardingPromptHref(record,records),record.agent_prompt_url);
 assert.match(onboardingPromptHref(records[0],records),/\/31\/$/);
 assert.match(onboardingPromptHref({issue_number:49,title:'ACAR-AGENT-001: Scientific prior-art and knowledge-gap discovery'},records),/\/49\/$/);
 assert.match(onboardingPromptHref({issue_number:51,title:'ACAR-ASR-01: Spoken-word recognition — SOTA benchmarking and resource-efficient multi-model verification'},records),/\/51\/$/);
 assert.match(onboardingPromptHref({...records[0],title:'Changed scope'},records),/#general$/);
 assert.match(onboardingPromptHref({issue_number:999,title:'New issue'},records),/#general$/);
});
test('copy prompt uses plain text and offers selection on clipboard failure',async()=>{
 const {copyPrompt}=require('../site/assets/issue-prompt-copy.js');
 let focused=false,selected=false,payload;
 const field={value:'Prompt\nSecond line',focus(){focused=true},select(){selected=true}};
 const status={};
 assert.equal(await copyPrompt(field,{async writeText(s){payload=s}},status),true);
 assert.equal(payload,field.value);
 assert.equal(await copyPrompt(field,{async writeText(){throw new Error('Denied')}},status),false);
 assert.ok(focused&&selected);
 assert.match(status.textContent,/Text selected/);
});
