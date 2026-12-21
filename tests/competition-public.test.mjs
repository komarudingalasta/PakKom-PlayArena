import test from 'node:test';
import assert from 'node:assert/strict';
import {nextPublicRecord,displayModel} from '../src/core/competition-public.js';
test('public projection cannot regress or switch game accidentally',()=>{
 const p={game:'round-robin',revision:2,status:'active',scores:{a:10,b:0},view:{phase:'open',turn:2,activeTeam:'b'}};
 const r=nextPublicRecord(null,p);
 assert.equal(nextPublicRecord(r,{...p,revision:1}),undefined);
 assert.equal(nextPublicRecord(r,p),undefined);
 assert.equal(nextPublicRecord(r,{...p,game:'jeopardy',revision:3}),undefined);
 assert.equal(displayModel(r,'a').ownScore,10);
 assert.equal(displayModel(r,'b').activeTeam,'b');
 assert.equal(displayModel(r).ranking[0].id,'a');
 assert.equal(nextPublicRecord(r,{...p,revision:3}).revision,3);
});
