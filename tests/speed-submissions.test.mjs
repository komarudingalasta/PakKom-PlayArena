import test from 'node:test';
import assert from 'node:assert/strict';
import {sendSpeedAnswer,collectSpeedAnswers} from '../src/core/speed-submissions.js';
test('submission uses injected server timestamp',async()=>{
 const stamp={'.sv':'timestamp'};
 await sendSpeedAnswer({write:async(p,v)=>{assert.equal(p,'submissions/ABC123/speed-quiz/1/a');assert.deepEqual(v,{answer:'42',at:stamp})},serverTimestamp:()=>stamp,code:'ABC123',turn:1,uid:'a',answer:'42'});
});
test('collection excludes unknown teams and out of window answers',()=>{
 const state={phase:'evaluated',teams:['a','b','c','d'],openedAt:100,closedAt:180,until:200};
 const result=collectSpeedAnswers(state,{a:{answer:'42',at:120},b:{answer:'42',at:99},c:{answer:'42',at:181},d:{answer:'42',at:180},x:{answer:'42',at:130}});
 assert.deepEqual(Object.keys(result.answers),['a','d']);
 assert.throws(()=>collectSpeedAnswers({...state,phase:'open'},{}));
});
