import {gzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const size = files => files.reduce((sum,file)=>sum+gzipSync(readFileSync(file),{level:9}).length,0);
const core=size(['index.html','app.js','firebase-config.js',...['audio','projector','registry','room','timer'].map(id=>'src/core/'+id+'.js')]);
const css=size(['style.css']);
const game=size(['src/games/competition/buzzer.js','src/core/score.js']);
console.log({core,css,game,initial:core+css,total:core+css+game});
assert.ok(core<=200000 && css<=100000 && game<=100000 && core+css+game<=400000);
