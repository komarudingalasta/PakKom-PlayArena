import test from 'node:test';
import assert from 'node:assert/strict';
import {initializeOnlineCompetition,loadHostCompetition} from '../src/core/competition-host.js';
test('locked room initializes once from authoritative roster',async()=>{
 const db=new Map([['rooms/ABC123',{hostUid:'h',locked:true,status:'lobby',round:{number:1,correct:10,wrong:5},teams:{a:{ownerUid:'a'},b:{ownerUid:'b'},c:{ownerUid:'c'}},expelled:{c:true}}]]);
 const read=async p=>db.get(p);
 const transaction=async(p,fn)=>{const v=fn(db.get(p));if(v===undefined)return {committed:false};db.set(p,v);return {committed:true}};
 const args={read,transaction,code:'ABC123',uid:'h',game:'round-robin'};
 assert.equal(await initializeOnlineCompetition({...args,uid:'a'}),undefined);
 assert.equal((await initializeOnlineCompetition(args)).initialized,true);
 assert.equal(await initializeOnlineCompetition(args),undefined);
 const record=await loadHostCompetition(args);
 assert.deepEqual(record.session.state.teams,['a','b']);
 assert.deepEqual(record.scores,{a:0,b:0});
 assert.equal(db.get('rooms/ABC123/competition').revision,0);
 assert.equal(await loadHostCompetition({...args,uid:'a'}),undefined);
});
