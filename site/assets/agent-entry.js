'use strict';
const button=document.getElementById('copy-agent-prompt'), prompt=document.getElementById('agent-prompt'), status=document.getElementById('copy-status');
if(button&&prompt&&status&&navigator.clipboard&&navigator.clipboard.writeText){button.hidden=false;button.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(prompt.textContent);status.textContent='Prompt copied.';}catch(_){status.textContent='Copy unavailable. Select the prompt or open the plain-text version.';}});}
