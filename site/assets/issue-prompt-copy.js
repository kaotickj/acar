'use strict';
async function copyPrompt(field, clipboard, status) {
 try {
   if(!clipboard || !clipboard.writeText) throw new Error('Clipboard unavailable');
   await clipboard.writeText(field.value);
   status.textContent = 'Prompt copied.';
   return true;
 } catch (_) {
   field.focus();
   field.select();
   status.textContent = 'Text selected. Use your device’s Copy command.';
   return false;
 }
}
if(typeof module !== 'undefined' && module.exports) module.exports = {copyPrompt};
if(typeof document !== 'undefined') {
 for (const button of document.querySelectorAll('button[data-copy-prompt]')) {
   const field = document.getElementById(button.dataset.copyPrompt);
   const status = document.getElementById(button.getAttribute('aria-describedby'));
   if (!field || !status) continue;
   button.hidden = false;
   button.addEventListener('click', () => copyPrompt(field, navigator.clipboard, status));
 }
}
