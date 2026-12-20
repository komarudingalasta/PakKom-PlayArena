import test from 'node:test';
import assert from 'node:assert/strict';
import {settleSpeedQuiz} from '../src/core/competition.js';
test('fastest correct ties share bonus, settlement is once per turn',()=>{
 const s={id:'speed-quiz',revision:4,state:{phase:'evaluated',turn:1,answers:{a:{answer:'42',at:100},b:{answer:' 42 ',at:100},c:{answer:'0',at:90}}}};
 const a={game:s.id,sessionRevision:4,turn:1,type:'settle'},h={uid:'h',hostUid:'h'},scores={a:0,b:0,c:0},round={correct:10,wrong:5,mode:'classic'};
 const r=settleSpeedQuiz(s,a,h,scores,round,'42');
 assert.deepEqual(r.scores,{a:15,b:15,c:-5});
 assert.equal(settleSpeedQuiz(r.session,{...a,sessionRevision:5},h,r.scores,round,'42'),undefined);
 assert.equal(settleSpeedQuiz(s,a,{uid:'a',hostUid:'h'},scores,round,'42'),undefined);
 assert.deepEqual(scores,{a:0,b:0,c:0});
});
