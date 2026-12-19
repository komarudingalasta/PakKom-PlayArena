import test from 'node:test';
import assert from 'node:assert/strict';
import {addTeam} from '../src/core/room.js';
import {claim,judgeRoom} from '../src/games/competition/buzzer.js';

test('50 teams and 200 rounds preserve capacity, single winner and cumulative scores',()=>{
  let room={hostUid:'host',status:'lobby',maxTeams:50,round:{number:1,correct:10,wrong:5,mode:'classic'}};
  for(let i=0;i<50;i++){
    room=addTeam(room,{ownerUid:'p'+i,name:'Team '+i,score:0});
    assert.ok(room);
  }
  assert.equal(addTeam(room,{ownerUid:'extra',name:'Extra'}),undefined);
  for(let q=1;q<=200;q++){
    let buzzer={open:true,question:q,openedAt:q*1000};
    let accepted=0;
    for(let j=0;j<50;j++){
      const id='p'+((q+j)%50);
      const next=claim(buzzer,{teamId:id,uid:id,question:q,openedAt:q*1000,now:q*1000+j});
      if(next){buzzer=next;accepted++;}
    }
    assert.equal(accepted,1);
    room=judgeRoom({...room,buzzer},{uid:'host',teamId:buzzer.winnerTeamId,question:q,wonAt:buzzer.wonAt,historyKey:'q'+q,ok:true,now:q*1000+100});
    assert.ok(room);
  }
  assert.equal(Object.keys(room.history).length,200);
  assert.equal(Object.values(room.teams).reduce((sum,t)=>sum+t.score,0),2000);
  assert.ok(Object.values(room.teams).every(t=>t.score===40));
});
