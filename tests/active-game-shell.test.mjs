import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const sourceIndex=new URL('../public/index.html',import.meta.url);
const deployedIndex=new URL('../dist/index.html',import.meta.url);
const game=new URL('../dist/game.js',import.meta.url);

test('active gameplay hides the guide and locks both scrolling roots',()=>{
  const source=readFileSync(sourceIndex,'utf8');
  const deployed=readFileSync(deployedIndex,'utf8');
  const runtime=readFileSync(game,'utf8');
  assert.equal(source,deployed);
  assert.match(source,/html\.playing,body\.playing\{overflow:hidden !important;height:100dvh !important\}/);
  assert.match(source,/body\.playing \.tonrace-seo-guide\{display:none\}/);
  assert.match(runtime,/function setGameActive\(active\)\{document\.documentElement\.classList\.toggle\('playing',active\);document\.body\.classList\.toggle\('playing',active\);\}/);
  assert.match(runtime,/setGameActive\(true\)/);
  assert.match(runtime,/setGameActive\(false\)/);
});
