import {reserveTeam} from "../src/core/room.js";
import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
import {claim} from "../src/games/competition/buzzer.js";

const endpoint = "http://127.0.0.1:9911/";
const rules = JSON.parse(await readFile(new URL("../database.rules.json", import.meta.url)));
const base64 = value => Buffer.from(JSON.stringify(value)).toString("base64url");
async function check(uid, path, data, expected = 200, method = "PUT") {
  const token = uid === "owner" ? "owner" :
    [base64({alg:"none",typ:"JWT"}), base64({sub:uid,user_id:uid,iat:1,exp:4102444800,aud:"demo-pq",iss:"https://securetoken.google.com/demo-pq"}), ""].join(".");
  const headers = uid === "owner" ? {Authorization:"Bearer " + token} : {};
  const response = await fetch(endpoint + path + ".json?ns=demo-pq" + (uid && uid !== "owner" ? "&auth=" + token : ""), {
    method, headers, body: JSON.stringify(data), redirect:"error"
  });
  const message = await response.text();
  // Each response is checked before concurrent results are counted.
  assert.ok([expected].flat().includes(response.status), [uid,path,message].join(" "));
  return response.status;
}
await check("owner", ".settings/rules", rules);
const r = "rooms/ABC123";
for(const branch of ["rooms","viewers","windows","submissions","privateGames"])
  await check("owner",branch+"/ABC123",null);
const buzzer={open:true, question:1, openedAt:20, countdown:0};
const room={hostUid:"host",status:"lobby",locked:false,maxTeams:5,indexedJoin:true,
  round:{number:1},blocked:{c:true,d:true},buzzer};
// V5.8 creates a room one child at a time. Explicitly reject this unsafe shape.
await check("host",r+"/hostUid","host",401);
await check("host",r,room);
const read=(uid,path,status=200)=>check(uid,path,undefined,status,"GET");
await read(null,r,401);
await read("a",r,401);
await read("a",r+"/locked");
await read("a","rooms",401);
await check("host",r+"/hostUid","other",401);
await check("host",r+"/hostUid",null,401);
await check("host",r+"/answerKey","secret",401);
const grant="viewers/ABC123/display";
await check("display",grant,true,401);
await check("host",grant,true);
await read("display",r);
const team = {ownerUid:"a", online:true, name:"Alpha", score:0, stats:{buzzes:0, correct:0, wrong:0}};
await check("a", r + "/teams/a", {...team, score:1}, 401);
await check("a", r + "/teams/a", team, 401);
const join=(uid,name,slot,status=200)=>check(uid,r,reserveTeam(room,{...team,ownerUid:uid,name},slot),status,"PATCH");
await join("display","Screen",4,401);
await join("host","Host",4,401);
await check("a",r+"/slots/1",true,401);
await check("a",r+"/names/alpha","a",401);
await check("a",r,reserveTeam(room,{...team,score:5}),401,"PATCH");
await check("a",r,reserveTeam(room,{...team,avatarPhoto:"data:image/jpeg;base64,x"}),401,"PATCH");
await join("a","Alpha",0);
await read("a",r);
await check("host","viewers/ABC123/a",true,401);
for(const actor of ["a","display","outside"]){
  await check(actor,r,null,401);
  for(const [path,value] of Object.entries({hostUid:actor,locked:true,"round/number":2,
    "teams/a/ownerUid":actor,"teams/a/score":50,"teams/a/stats/buzzes":1,
    "blocked/c":null,"teams/a/avatarPhoto":"data:image/png;base64,x",status:"finished"}))
    await check(actor,r+"/"+path,value,401);
}
await check("display",r+"/teams/a/online",false,401);
await check("host","privateGames/ABC123/buzzer/q1/key","B");
await read("host","privateGames/ABC123");
for(const uid of ["a","display","guest"])await read(uid,"privateGames/ABC123/buzzer/q1/key",401);
const windowPath="windows/ABC123", answer="submissions/ABC123/quiz/q1/";
const gate={game:"quiz",turn:"q1",until:Date.now()+60000};
await check("a",windowPath,gate,401);
await check("host",windowPath,gate);
await check("a",answer+"c","X",401);
await check("display",answer+"display","X",401);
await check("a",answer+"a","x".repeat(513),401);
await check("a",answer+"a","B");
await check("a",answer+"a","B",401);
await check("a",answer+"a",null,401);
await read("host",answer+"a");
await read("display",answer+"a",401);
await join("b","alpha",1,401);
await join("b","Bravo",0,401);
const forged=reserveTeam(room,{...team,ownerUid:"b",name:"Bravo"},0);
delete forged["slots/0"];
await check("b",r,forged,401,"PATCH");
await read("outside",r+"/names",401);
await read("outside",r+"/teams/a",401);
await read("outside",r+"/slots");
await check("host",r+"/expelled/removed",true);
await join("removed","Removed",3,401);
await check("a", r+"/teams/a",{online:false,leftAt:1},200,"PATCH");
await check("a", r + "/teams/a/score", 50, 401);
await check("host", r + "/locked", true);
await join("b","Bravo",1,401);
await check("host", r + "/locked", false);
await join("c","C.hi",2);
const won = claim(buzzer,{teamId:"a",uid:"a",question:1,openedAt:20,now:40});
delete won.winnerElapsed;
won.wonAt={".sv":"timestamp"};
const b = r + "/buzzer";
await read("c",answer+"a",401);
await check("host",windowPath,{...gate,until:1});
await check("c",answer+"c","C",401);
await check("a",b,{...won,wonAt:1},401);
await check("display",b,{...won,winnerUid:"display",winnerTeamId:"display"},401);
await check("c", b, {...won, winnerUid:"c",winnerTeamId:"c"}, 401);
await check("a", b, {...won, question:2}, 401);
await check("a", b, {...won, blocked:{d:true}}, 401);
await check("a", b, won);
await check("a", b, won, 401);
await check("a", r + "/teams/a/stats", {buzzes:1}, 401, "PATCH");
await check("host", r + "/teams/a/score", 10);
await join("b","Beta",1);
await check("host", b, {...buzzer, blocked:null});
const statuses = await Promise.all(["a", "b"].map(uid =>
  check(uid, b, {...won, blocked:null, winnerUid:uid, winnerTeamId:uid}, [200,401])));
assert.deepEqual(statuses.sort(), [200,401]);
await check("host",grant,null);
await read("display",r,401);
// V6 public projection and timestamped submissions.
const publicPath=r+"/competition";
const projection={game:"speed-quiz",revision:0,payload:JSON.stringify({status:"active",scores:{a:0},view:{turn:1,phase:"open"}})};
await check("a",publicPath,projection,401);
await check("host",publicPath,projection);
await read("a",publicPath);
await read("outside",publicPath,401);
await check("host",publicPath,projection,401);
await check("host",publicPath,{...projection,revision:1,secret:"key"},401);
await check("host",publicPath,{...projection,revision:1});
await check("host",windowPath,{game:"speed-quiz",turn:"1",until:Date.now()+60000});
const speed="submissions/ABC123/speed-quiz/1/";
await check("a",speed+"a",{answer:"42",at:1},401);
await check("a",speed+"a","42",401);
await check("a",speed+"a",{answer:"42",at:{".sv":"timestamp"},extra:true},401);
await check("a",speed+"a",{answer:"42",at:{".sv":"timestamp"}});
await check("a",speed+"a",{answer:"43",at:{".sv":"timestamp"}},401);
await read("b",speed+"a",401);
await read("host",speed+"a");
await check("host",r+"/status","finished");
await join("end","End",3,401);
const maintenance=JSON.parse(await readFile(new URL("../docs/backup/maintenance.rules.json",import.meta.url)));
try {
  await check("owner",".settings/rules",maintenance);
  await read("host",r,401);
  await check("host",r+"/locked",true,401);
} finally {
  await check("owner",".settings/rules",rules);
}
await read("host",r);
console.log("V5.9 RTDB rules, maintenance and restore passed on local emulator.");

 // Concurrent requests against an isolated 50-team room.
const capacityPath="rooms/LOAD50";
const capacityRoom={hostUid:"loadhost",status:"lobby",locked:false,maxTeams:50,indexedJoin:true,round:{number:1},buzzer:{open:false,question:0,countdown:0}};
await check("owner",capacityPath,null);
await check("loadhost",capacityPath,capacityRoom);
const actors=Array.from({length:50},(_,i)=>"load"+i);
await Promise.all(actors.map((uid,i)=>check(uid,capacityPath,reserveTeam(capacityRoom,{...team,ownerUid:uid,name:"Load "+i},i),200,"PATCH")));
await check("overflow",capacityPath,reserveTeam(capacityRoom,{...team,ownerUid:"overflow",name:"Overflow"},0),401,"PATCH");
for(let question=1;question<=3;question++){
  const opening={open:true,question,openedAt:Date.now(),countdown:0};
  await check("loadhost",capacityPath+"/buzzer",opening);
  const outcomes=await Promise.all(actors.map(uid=>check(uid,capacityPath+"/buzzer",{...opening,open:false,winnerUid:uid,winnerTeamId:uid,wonAt:{".sv":"timestamp"}},[200,401])));
  assert.equal(outcomes.filter(status=>status===200).length,1);
}
await check("owner",capacityPath,null);
console.log("50 concurrent joins and 150 concurrent buzzer requests passed.");
