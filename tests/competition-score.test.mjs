import test from 'node:test';
import assert from 'node:assert/strict';
import {createCompetition,advanceCompetition,judgeCompetition} from '../src/core/competition.js';
test('turn scoring and board scoring share authorization and revision guard',async()=>{
 const h={uid:'h',hostUid:'h'};
 for(const id of ['round-robin','throwing-question','jeopardy']){
 let s=await createCompetition(id,{teams:['a','b'],cells:[{id:'q',category:'Math',points:100}]});
 s=await advanceCompetition(s,{game:id,sessionRevision:0,revision:0,turn:1,type:id==='jeopardy'?'select':'open',id:'q'},h);
 const a={game:id,sessionRevision:1,revision:1,turn:1,type:'judge',correct:true,team:'a'};
 const scores={a:0,b:0},round={correct:10,wrong:5,mode:'classic'};
 assert.equal(await judgeCompetition(s,a,{uid:'a',hostUid:'h'},scores,round),undefined);
 const result=await judgeCompetition(s,a,h,scores,round);
 assert.equal(result.scores.a,id==='jeopardy'?100:10);
 assert.equal(scores.a,0);
 assert.equal(await judgeCompetition(result.session,a,h,result.scores,round),undefined);
 }
});
