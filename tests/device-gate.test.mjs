import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';
const code=readFileSync(new URL('../dist/device-gate.js',import.meta.url),'utf8');
function gate(nav,w=390,h=844,orientation='portrait-primary'){
 const classes=new Set(),listeners={},shell={inert:false,setAttribute(){}},notice={setAttribute(){}};
 const document={documentElement:{classList:{contains:k=>classes.has(k),toggle:(k,on)=>on?classes.add(k):classes.delete(k)}},getElementById:id=>id==='game-shell'?shell:notice,addEventListener:(name,fn)=>listeners[name]=fn};
 const events=[];const c={navigator:nav,innerWidth:w,innerHeight:h,screen:{orientation:{type:orientation,addEventListener:(n,fn)=>listeners.orientation=fn}},document,CustomEvent:class{constructor(name,options){this.type=name;this.detail=options.detail;}},window:{addEventListener:(name,fn)=>listeners[name]=fn,dispatchEvent:e=>events.push(e)}};vm.runInNewContext(code,c);return{c,classes,shell,listeners,events};
}
test('phone portrait blocks page and keyboard access, landscape unlocks and re-rotation blocks again',()=>{
 const g=gate({userAgent:'Android Mobile',platform:'Linux arm',maxTouchPoints:5});assert.ok(g.classes.has('rotate-required'));assert.equal(g.shell.inert,true);
 Object.assign(g.c,{innerWidth:844,innerHeight:390});g.c.screen.orientation.type='landscape-primary';g.listeners.resize();assert.equal(g.classes.size,0);assert.equal(g.shell.inert,false);
 Object.assign(g.c,{innerWidth:390,innerHeight:844});g.c.screen.orientation.type='portrait-primary';g.listeners.orientation();assert.equal(g.shell.inert,true);assert.equal(g.events.at(-1).detail.blocked,true);
});
test('iPad desktop user agent still requires rotation',()=>{const g=gate({userAgent:'Mozilla Macintosh Safari',platform:'MacIntel',maxTouchPoints:5},768,1024);assert.equal(g.shell.inert,true);});
test('desktop and touch laptops remain exempt even with narrow windows',()=>{for(const platform of ['Win32','Linux x86_64','MacIntel']){const g=gate({userAgent:'Desktop Chrome',platform,maxTouchPoints:platform==='MacIntel'?0:10});assert.equal(g.shell.inert,false);assert.equal(g.classes.size,0);}});
test('mobile portrait keyboard cannot bypass rotation gate',()=>{const g=gate({userAgent:'iPhone',platform:'iPhone',maxTouchPoints:5},390,250);assert.equal(g.shell.inert,true);});
