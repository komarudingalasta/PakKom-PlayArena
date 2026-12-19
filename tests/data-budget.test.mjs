import test from 'node:test';
import assert from 'node:assert/strict';
import {addTeam} from '../src/core/room.js';
import {claim,judgeRoom} from '../src/games/competition/buzzer.js';
const bytes=value=>Buffer.byteLength(JSON.stringify(value),'utf8');
test('measure room history growth for 50 teams and 200 decisions',()=>{
  let room={hostUid:'host',status:'lobby',maxTeams:50,round:{number:1,correct:10,wrong:5,mode:'classic'}};
  for(let i=0;i<50;i++) room=addTeam(room,{ownerUid:'team'+i,name:'Team '+i,score:0,avatar:'🦁',online:true});
  const initial=bytes(room);
  let cumulative=0;
  for(let q=1;q<=200;q++){
    const id='team'+(q%50),now=q*1000;
    const buzzer=claim({open:true,question:q,openedAt:now},{teamId:id,uid:id,question:q,openedAt:now,now});
    room=judgeRoom({...room,buzzer},{uid:'host',teamId:id,question:q,wonAt:now,historyKey:'q'+q,ok:true,now:now+1});
    cumulative+=bytes(room);
  }
  const final=bytes(room);
  console.log(JSON.stringify({initialBytes:initial,finalBytes:final,historyBytes:bytes(room.history),fullSnapshotScenarioBytes:cumulative*52}));
  assert.equal(Object.keys(room.history).length,200);
  assert.ok(final<128*1024,'Synthetic snapshot exceeds provisional 128 KiB budget');
});
