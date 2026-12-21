import test from "node:test";
import assert from "node:assert/strict";
import {createCompetition,loadCompetition} from "../src/core/competition.js";
import {reduceCompetitionRoom,projectCompetitionRoom} from "../src/core/competition-room.js";
import {encodePrivateRecord,decodePrivateRecord,syncPublicCompetition,publishFinal} from "../src/core/competition-online.js";
import {standings} from "../src/core/results.js";

const host={uid:"host",now:1000};
const create=async id=>({hostUid:host.uid,status:"active",scores:{a:0,b:0},round:{correct:10,wrong:5},
 session:await createCompetition(id,{teams:["a","b"],duration:10})});
const act=(engine,room,type,extra={},context=host)=>reduceCompetitionRoom(engine,room,{
 game:room.session.id,sessionRevision:room.session.revision,turn:room.session.state.turn,type,...extra
},context);

test("interrupted finish republishes one locked result without rescoring",async()=>{
 const game="round-robin",engine=await loadCompetition(game),room=await create(game);
 assert.equal(act(engine,room,"finish",{},{uid:"player"}),undefined);
 assert.equal(act(engine,room,"finish",{turn:99}),undefined);
 assert.equal(act(engine,act(engine,room,"open"),"finish"),undefined);
 const final=act(engine,room,"finish"),projection=projectCompetitionRoom(engine,final);
 assert.deepEqual(projection.view.winners,["a","b"]);
 assert.equal(act(engine,final,"open"),undefined);
 const encoded=encodePrivateRecord(final);
 assert.equal(decodePrivateRecord({...encoded,revision:0}),undefined);
 let current={hostUid:host.uid,game,locked:true,status:"lobby",buzzer:{open:false}};
 assert.equal(publishFinal(current,projection,"player",42),undefined);
 const args={uid:host.uid,code:"ABC123",read:async()=>encoded,serverTimestamp:()=>42,
   transaction:async(path,fn)=>{
     assert.equal(path,"rooms/ABC123");
     const next=fn(current);
     if(next)current=next;
     return {committed:Boolean(next)};
   }};
 const outcomes=await Promise.all([syncPublicCompetition(args),syncPublicCompetition(args)]);
 assert.equal(outcomes.filter(x=>x.committed).length,1);
 assert.equal(current.finishedAt,42);
 assert.equal(current.status,"finished");
 assert.equal(current.competition.revision,1);
 assert.equal(current.locked,true);
 assert.deepEqual(JSON.parse(current.competition.payload).scores,{a:0,b:0});
});
test("speed quiz cannot end with unsettled answers or score a second time",async()=>{
 const id="speed-quiz",engine=await loadCompetition(id);
 const open=act(engine,await create(id),"open");
 assert.equal(act(engine,open,"finish"),undefined);
 const closed=act(engine,open,"close");
 assert.equal(act(engine,closed,"finish"),undefined);
 const scored=act(engine,closed,"settle",{acceptedAnswer:"answer"});
 assert.equal(act(engine,scored,"settle",{acceptedAnswer:"answer"}),undefined);
 const final=act(engine,scored,"finish");
 assert.equal(final.status,"finished");
 assert.ok(!JSON.stringify(projectCompetitionRoom(engine,final)).includes('"answer"'));
});
test("survival outranks points and equal scores share first place",async()=>{
 const id="elimination-quiz",engine=await loadCompetition(id),room=await create(id);
 assert.equal(act(engine,room,"finish"),undefined);
 const final=act(engine,act(engine,room,"open"),"eliminate",{team:"a"});
 assert.equal(projectCompetitionRoom(engine,final).view.winner,"b");
 assert.deepEqual(standings({a:100,b:0},["b","a"]).map(x=>x.id),["b","a"]);
 assert.deepEqual(standings({a:10,b:10,c:5}).map(x=>x.rank),[1,1,3]);
});
