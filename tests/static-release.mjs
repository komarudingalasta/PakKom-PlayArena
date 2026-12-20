import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const html=readFileSync('index.html','utf8');
const manifest=JSON.parse(readFileSync('manifest.json'));
const base=new URL('https://komarudingalasta.github.io/PakKom-PlayArena/');
assert.equal(manifest.name,'PakKom PlayArena');
assert.equal(manifest.display,'standalone');
for(const key of ['start_url','scope','id']) assert.equal(new URL(manifest[key],base).href,base.href);
const files=[...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m=>m[1]);
const visited=new Set();
function visit(url){
 if(visited.has(url.href))return;
 visited.add(url.href);
 assert.ok(url.href.startsWith(base.href),url.href);
 const file=fileURLToPath(new URL('../'+url.href.slice(base.href.length),import.meta.url));
 assert.ok(existsSync(file),file);
 if(!file.endsWith('.js'))return;
 for(const match of readFileSync(file,'utf8').matchAll(/(?:from\s*|import\(\s*)["'](\.[^"']+\.js)["']/g))visit(new URL(match[1],url));
}
for(const file of [...files,'sw.js',...manifest.icons.map(icon=>icon.src)])visit(new URL(file,base));
assert.match(readFileSync('firebase-config.js','utf8'),/projectId:\s*"pakkom-quizbuzz"/);
assert.ok(visited.size>20);
console.log('Validated Pages subpath and',visited.size,'local assets');
