'use strict';
function matches(text,track,access,q,t,a){return (!t||track===t)&&(!a||access===a)&&q.toLowerCase().trim().split(/\s+/).every(w=>text.toLowerCase().includes(w));}
if(typeof module!=='undefined')module.exports={matches};
if(typeof document!=='undefined'){
const form=document.getElementById('catalogue-filter'), count=document.getElementById('catalogue-count');
if(form&&count){const cards=[...document.querySelectorAll('.catalogue-record')], get=id=>document.getElementById(id).value;function render(){let n=0;for(const card of cards){const ok=matches(card.textContent,card.dataset.track,card.dataset.access,get('catalogue-query'),get('catalogue-track'),get('catalogue-access'));card.hidden=!ok;n+=Number(ok);}count.textContent=n+' of '+cards.length+' records shown'+(n?'':'. Reset filters to see records.');}form.hidden=false;form.addEventListener('input',render);form.addEventListener('submit',e=>e.preventDefault());form.addEventListener('reset',()=>setTimeout(render,0));render();}}
