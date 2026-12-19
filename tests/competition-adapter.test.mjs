import test from 'node:test';
import assert from 'node:assert/strict';
import {competitionIds,loadCompetition,createCompetition,advanceCompetition,competitionView} from '../src/core/competition.js';
test('all five new engines satisfy shared contract',async()=>{
 assert.equal(competitionIds.length,5);
 for(const id of competitionIds){
  const s=await createCompetition(id,{teams:['a','b'],duration:10,cells:[{id:'q',category:'Math',points:100}]});
  const view=await competitionView(s);
  assert.equal(view.id,id);
  assert.equal(view.revision,0);
  const action={game:id,sessionRevision:0,revision:0,turn:1,type:id==='jeopardy'?'select':'open',id:'q'};
  const h={uid:'h',hostUid:'h',now:1000};
  const next=await advanceCompetition(s,action,h);
  assert.equal(next.revision,1);
  assert.equal(await advanceCompetition(next,action,h),undefined);
  assert.equal(await advanceCompetition(s,{...action,game:'other'},h),undefined);
  assert.equal(s.revision,0);
 }
 await assert.rejects(loadCompetition('unknown'));
 await assert.rejects(createCompetition('round-robin',{teams:[]}));
});
