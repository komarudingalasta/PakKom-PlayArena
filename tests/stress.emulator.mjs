// Dedicated local RTDB emulator only. No production SDK, credentials or endpoints.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {reserveTeam} from "../src/core/room.js";
import {claim, judgeRoom} from "../src/games/competition/buzzer.js";

const endpoint = "http://127.0.0.1:9914/";
const encode = obj => Buffer.from(JSON.stringify(obj)).toString("base64url");
async function send(uid, path, method, data, expected = [200], etag) {
  const token = [encode({alg:"none",typ:"JWT"}), encode({sub:uid,user_id:uid,
    iat:1,exp:4102444800,aud:"demo-pq",iss:"https://securetoken.google.com/demo-pq"}), ""].join(".");
  const admin = uid === "owner";
  const headers = admin ? {Authorization:"Bearer owner"} : {};
  if (method === "GET") headers["X-Firebase-ETag"] = "true";
  if (etag) headers["if-match"] = etag;
  const response = await fetch(endpoint + path + ".json?ns=demo-pq" + (admin ? "" : "&auth=" + token), {
    method, headers, body:JSON.stringify(data), redirect:"error", signal:AbortSignal.timeout(30000)
  });
  const text = await response.text();
  assert.ok(expected.includes(response.status), [method,path,uid,response.status,text.slice(0,150)].join(" "));
  return {status:response.status, value:JSON.parse(text), tag:response.headers.get("etag")};
}

const rules = JSON.parse(await readFile(new URL("../database.rules.json", import.meta.url)));
await send("owner",".settings/rules","PUT",rules);
const path = "rooms/STRE50";
await send("owner",path,"DELETE");
const buzzer = {open:true, question:1, openedAt:20, countdown:0};
const room = {hostUid:"host", status:"lobby", locked:false, indexedJoin:true, maxTeams:50,
  round:{number:1, correct:10, wrong:5, mode:"classic"}, buzzer};
await send("host",path,"PUT",room);
const players = Array.from({length:50}, (_,i) => "p" + i);
function join(uid, slot, expected) {
  const patch = reserveTeam(room, {ownerUid:uid, online:true, name:uid, score:0,
    stats:{buzzes:0, correct:0, wrong:0}},slot);
  return send(uid,path,"PATCH",patch,expected);
}
// Preselect distinct slot seeds to isolate atomic reservation from collision retries.
await Promise.all(players.map((uid,i) => join(uid,i)));
await join("p0",0,[401]);
await join("overflow",0,[401]);
const snapshot = await send("host",path,"GET");
assert.equal(Object.keys(snapshot.value.teams).length,50);
assert.equal(Object.keys(snapshot.value.names).length,50);
assert.equal(Object.keys(snapshot.value.slots).length,50);

const bell = path + "/buzzer";
const {tag} = await send("host",bell,"GET");
assert.ok(tag);
function press(uid) {
  const result = claim(buzzer,{teamId:uid,uid,question:1,openedAt:20,now:40});
  delete result.winnerElapsed;
  result.wonAt = {".sv":"timestamp"};
  return send(uid,bell,"PUT",result,[200,401,412],tag);
}
const results = await Promise.all(players.map(press));
const winners = results.filter(r => r.status === 200);
assert.equal(winners.length,1);
const {value, tag:roomTag} = await send("host",path,"GET");
assert.ok(roomTag);
const teamId = value.buzzer.winnerTeamId;
assert.equal(teamId, players[results.indexOf(winners[0])]);
assert.notEqual((await press(teamId)).status,200);

const action = {uid:"host", teamId, question:1, wonAt:value.buzzer.wonAt, ok:true, now:Date.now()};
// Two host tabs submit against the exact same snapshot, then retry the losing action.
const decisions = await Promise.all(["left","right"].map(historyKey => {
  const next = judgeRoom(value,{...action,historyKey});
  assert.ok(next);
  return send("host",path,"PUT",next,[200,412],roomTag);
}));
assert.deepEqual(decisions.map(r=>r.status).sort(),[200,412]);
const {value:final} = await send("host",path,"GET");
assert.equal(judgeRoom(final,{...action,historyKey:"retry"}),undefined);
assert.equal(Object.keys(final.history).length,1);
assert.equal(final.teams[teamId].score,10);
assert.equal(final.teams[teamId].stats.correct,1);
assert.equal(Object.values(final.teams).reduce((sum,t)=>sum+t.score,0),10);
console.log("PASS RTDB emulator • 50 parallel reservations, 50 conditional claims, 1 winner, 2 host writes, 1 score");
