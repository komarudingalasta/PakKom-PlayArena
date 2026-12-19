import test from 'node:test';
import assert from 'node:assert/strict';
import {createState,transition,publicState} from '../src/games/competition/round-robin.js';
test('round robin rotates fairly and rejects invalid actions',()=>{
 const host={uid:'h',hostUid:'h'};
 let state=createState({teams:['a','b','c']});
 for(const team of ['a','b','c','a']){
  assert.equal(publicState(state).activeTeam,team);
  const turn=state.turn;
  assert.equal(transition(state,{type:'open',turn},{uid:'a',hostUid:'h'}),undefined);
  state=transition(state,{type:'open',turn},host);
  assert.equal(transition(state,{type:'open',turn},host),undefined);
  state=transition(state,{type:'judge',turn,correct:true},host);
  state=transition(state,{type:'next',turn},host);
  assert.equal(transition(state,{type:'open',turn},host),undefined);
 }
 assert.equal(createState({teams:['a','a']}),undefined);
});
