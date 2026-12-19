import test from 'node:test';
import assert from 'node:assert/strict';
import * as j from '../src/games/competition/jeopardy.js';
import * as e from '../src/games/competition/elimination-quiz.js';
const h={uid:'h',hostUid:'h'};
test('jeopardy hides answers and consumes each cell once',()=>{
 let s=j.createState({cells:[{id:'a',category:'Math',points:100,answer:'secret'},{id:'b',category:'Math',points:200}]});
 assert.equal(JSON.stringify(j.publicState(s)).includes('secret'),false);
 for(const id of ['a','b']){
 const turn=s.turn;
 assert.equal(j.transition(s,{type:'select',id,turn},{uid:'p',hostUid:'h'}),undefined);
 s=j.transition(s,{type:'select',id,turn},h);
 s=j.transition(s,{type:'judge',turn,correct:true},h);
 s=j.transition(s,{type:'next',turn},h);
 assert.equal(j.transition(s,{type:'select',id,turn:s.turn},h),undefined);
 }
 assert.equal(s.phase,'finished');
});
test('elimination ends with one winner and rejects stale or unauthorized actions',()=>{
 let s=e.createState({teams:['a','b','c']});
 for(const team of ['a','b']){
 const turn=s.turn;
 s=e.transition(s,{type:'open',turn},h);
 assert.equal(e.transition(s,{type:'eliminate',turn,team},{uid:'p',hostUid:'h'}),undefined);
 s=e.transition(s,{type:'eliminate',turn,team},h);
 assert.equal(e.transition(s,{type:'eliminate',turn,team},h),undefined);
 if(s.phase!=='finished')s=e.transition(s,{type:'next',turn},h);
 }
 assert.equal(e.publicState(s).winner,'c');
 assert.equal(e.transition(s,{type:'open',turn:s.turn},h),undefined);
});
