import test from 'node:test';
import assert from 'node:assert/strict';
import {loadCompetition,createCompetition,advanceCompetitionSync,judgeCompetitionSync} from '../src/core/competition.js';
const ctx={uid:'host',hostUid:'host',now:1000};
test('synchronous scoring rejects stale retries',async()=>{
 const id='round-robin', engine=await loadCompetition(id), s=await createCompetition(id,{teams:['a','b']});
 const open=advanceCompetitionSync(engine,s,{game:id,sessionRevision:0,turn:1,type:'open'},ctx);
 const action={game:id,sessionRevision:1,turn:1,type:'judge',correct:true};
 const result=judgeCompetitionSync(engine,open,action,ctx,{a:0,b:0},{correct:10,wrong:5,mode:'classic'});
 assert.equal(result.scores.a,10);
 assert.equal(judgeCompetitionSync(engine,result.session,action,ctx,result.scores,{correct:10,wrong:5,mode:'classic'}),undefined);
});
test('speed next requires settlement',async()=>{
 const id='speed-quiz',engine=await loadCompetition(id),s=await createCompetition(id,{teams:['a','b'],duration:20});
 const open=advanceCompetitionSync(engine,s,{game:id,sessionRevision:0,turn:1,type:'open'},ctx);
 const closed=advanceCompetitionSync(engine,open,{game:id,sessionRevision:1,turn:1,type:'close'},ctx);
 const next={game:id,sessionRevision:2,turn:1,type:'next'};
 assert.equal(advanceCompetitionSync(engine,closed,next,ctx),undefined);
 assert.equal(advanceCompetitionSync(engine,{...closed,settledTurn:1},next,ctx).state.turn,2);
});
