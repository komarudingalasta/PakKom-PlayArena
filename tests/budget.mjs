import {gzipSync} from 'node:zlib';
import {readFileSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const size = files => files.reduce((sum,file)=>sum+gzipSync(readFileSync(file),{level:9}).length,0);
const coreFiles=readdirSync('src/core').filter(f=>f.endsWith('.js')).map(f=>'src/core/'+f);
const core=size(['index.html','app.js','firebase-config.js','sw.js','manifest.json',...coreFiles]);
const css=size(['style.css','assets/playarena.svg','assets/icon-192.png','assets/icon-512.png']);
const games=Object.fromEntries(readdirSync('src/games/competition').filter(f=>f.endsWith('.js'))
 .map(f=>[f,size(['src/games/competition/'+f])]));
const game=Math.max(...Object.values(games));
console.log({core,css,games,worstCase:core+css+game});
assert.ok(core<=200000 && css<=100000 && game<=100000 && core+css+game<=400000);
