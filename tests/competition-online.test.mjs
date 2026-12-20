import test from 'node:test';
import assert from 'node:assert/strict';
import {createCompetition} from '../src/core/competition.js';
import {commitHostAction,submissionPath,encodePrivateRecord,decodePrivateRecord} from '../src/core/competition-online.js';
test('host transaction commits once and returns only public state',async()=>{
 const game='round-robin',code='ABC123';
 let record={hostUid:'h',session:await createCompetition(game,{teams:['a','b']}),scores:{a:0,b:0},round:{correct:10,wrong:5,mode:'classic'},status:'active'};
 record=encodePrivateRecord(record);
 const transaction=async(path,reduce)=>{assert.equal(path,'privateGames/ABC123/competition');const next=reduce(record);if(!next)return {committed:false};record=next;return {committed:true,snapshot:{val:()=>record}}};
 const args={transaction,code,game,action:{game,type:'open',turn:1,sessionRevision:0},uid:'h',now:1000};
 assert.equal(await commitHostAction({...args,uid:'a'}),undefined);
 const result=await commitHostAction(args);
 assert.equal(result.view.phase,'open');
 assert.equal(result.session,undefined);
 assert.equal(await commitHostAction(args),undefined);
});
test('submission address rejects invalid path',()=>{
 assert.equal(submissionPath('ABC123','speed-quiz',1,'a'),'submissions/ABC123/speed-quiz/1/a');
 assert.throws(()=>submissionPath('ABC123','speed-quiz',1,'a/b'));
});

test('private codec preserves empty collections and rejects malformed values',()=>{
 const record={session:{state:{answers:{},used:[],active:null}},scores:{a:0},round:{correct:10}};
 assert.deepEqual(decodePrivateRecord(encodePrivateRecord(record)),record);
 assert.equal(decodePrivateRecord('{'),undefined);
});
