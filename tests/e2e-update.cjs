const { chromium } = require('playwright'); const { execSync } = require('child_process'); const S=process.env.UPD_DIR||'/tmp/claude-0/s/180771750532/scratchpad'; // needs builds A and B in S/updA, S/updB, served from S/serve on :4180
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({locale:'nl-NL'});const p=await ctx.newPage();
const ver=()=>p.evaluate(()=>document.body.innerText.match(/Versie van [^\n]*/)?.[0]);
await p.goto('http://localhost:4180/#/settings');await p.waitForFunction(()=>navigator.serviceWorker.controller,null,{timeout:15000}).catch(()=>{});
await p.reload();await p.waitForTimeout(1000);console.log('A:',await ver(),'controlled',await p.evaluate(()=>!!navigator.serviceWorker.controller));
execSync(`rm -rf ${S}/serve/* && cp -r ${S}/updB/* ${S}/serve/`);
// simulate coming back to the app
let reloaded=false;p.on('framenavigated',f=>{if(f===p.mainFrame())reloaded=true});
await p.evaluate(()=>{Object.defineProperty(document,'visibilityState',{value:'visible',configurable:true});document.dispatchEvent(new Event('visibilitychange'))});
await p.waitForTimeout(6000);console.log('reloaded',reloaded,'script now:',await p.evaluate(()=>[...document.scripts].map(s=>s.src).find(s=>s.includes('index-'))));
await b.close()})();
