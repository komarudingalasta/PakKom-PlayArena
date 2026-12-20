import test from 'node:test';
import assert from 'node:assert/strict';
import {configurationFor,configureCompetition,hostActions} from '../src/core/competition-config.js';
test('configuration validates game limits and board identifiers',async()=>{
 const teams=['a','b'];
 assert.equal(configurationFor('speed-quiz',teams).duration,20);
 assert.throws(()=>configurationFor('speed-quiz',teams,{duration:121}));
 assert.throws(()=>configurationFor('round-robin',['a','a']));
 assert.throws(()=>configurationFor('jeopardy',teams,{categories:['A',' A']}));
 const s=await configureCompetition('jeopardy',teams);
 assert.equal(s.state.cells.length,12);
 assert.equal(new Set(s.state.cells.map(c=>c.id)).size,12);
 assert.deepEqual(hostActions(s),['select']);
});
test('host actions require speed settlement before next',()=>{
 const s={id:'speed-quiz',state:{phase:'evaluated',turn:1}};
 assert.deepEqual(hostActions(s),['settle']);
 assert.deepEqual(hostActions({...s,settledTurn:1}),['next']);
 assert.deepEqual(hostActions({id:'elimination-quiz',state:{phase:'finished'}}),[]);
});
