import {reserveTeam} from "../src/core/room.js";
import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
import {claim} from "../src/games/competition/buzzer.js";

const endpoint = "http://127.0.0.1:9911/";
const rules = JSON.parse(await readFile(new URL("../docs/database.candidate.rules.json", import.meta.url)));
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
await check("owner", r, null);
const buzzer = {open:true, question:1, openedAt:20, countdown:0, blocked:{c:true}};
const room = {hostUid:"host",status:"lobby",locked:false,maxTeams:5,buzzer};
await check("host", r, room);
await check(null, r, undefined, 401, "GET");
await check("a", r, undefined, 200, "GET");
await check("a", r, null, 401);
await check("a", r + "/hostUid", "a", 401);
const team = {ownerUid:"a", online:true, name:"Alpha", score:0, stats:{buzzes:0, correct:0, wrong:0}};
await check("a", r + "/teams/a", {...team, score:1}, 401);
await check("a", r + "/teams/a", team, 401);
const join=(uid,name,slot,status=200)=>check(uid,r,reserveTeam(room,{...team,ownerUid:uid,name},slot),status,"PATCH");
await join("a","Alpha",0);
await join("b","alpha",1,401);
await join("b","Bravo",0,401);
await check("a", r+"/teams/a",{online:false,leftAt:1},200,"PATCH");
await check("a", r + "/teams/a/score", 50, 401);
await check("host", r + "/locked", true);
await join("b","Bravo",1,401);
await check("host", r + "/locked", false);
await join("c","C.hi",2);
const won = claim(buzzer,{teamId:"a",uid:"a",question:1,openedAt:20,now:40});
const b = r + "/buzzer";
await check("c", b, {...won, winnerUid:"c",winnerTeamId:"c"}, 401);
await check("a", b, {...won, question:2}, 401);
await check("a", b, {...won, blocked:null}, 401);
await check("a", b, won);
await check("a", b, won, 401);
await check("a", r + "/teams/a/stats", {buzzes:1}, 200, "PATCH");
await check("host", r + "/teams/a/score", 10);
await join("b","Beta",1);
await check("host", b, {...buzzer, blocked:null});
const statuses = await Promise.all(["a", "b"].map(uid =>
  check(uid, b, {...won, blocked:null, winnerUid:uid, winnerTeamId:uid}, [200,401])));
assert.deepEqual(statuses.sort(), [200,401]);
console.log("Candidate RTDB rules passed on local emulator.");
