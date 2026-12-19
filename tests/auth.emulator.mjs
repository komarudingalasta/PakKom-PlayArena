/*
Run from repository root with Node 24 and Java 21 in a disposable directory.
repo="$PWD"
tmp=$(mktemp -d)
cp database.rules.json "$tmp/"
cd "$tmp" || exit 1
echo '{"database":{"rules":"database.rules.json"},"emulators":{"auth":{"host":"127.0.0.1","port":9909},"database":{"host":"127.0.0.1","port":9913},"ui":{"enabled":false}}}' > firebase.json
npx --yes firebase-tools@14.27.0 emulators:exec --project demo-pq --only auth,database "node \"$repo/tests/auth.emulator.mjs\""
*/
import assert from 'node:assert/strict';
import {reserveTeam} from '../src/core/room.js';

async function signUp() {
  const response = await fetch(
    'http://127.0.0.1:9909/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-only',
    {method:'POST', redirect:'error', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({returnSecureToken:true})}
  );
  assert.equal(response.status, 200, 'Anonymous sign-up');
  const {localId, idToken} = await response.json();
  assert.ok(localId && idToken);
  return {uid:localId, idToken};
}

async function request(actor, path, expected, data, method = data === undefined ? 'GET' : 'PUT') {
  const url = new URL('http://127.0.0.1:9913/' + path + '.json');
  url.searchParams.set('ns', 'demo-pq-default-rtdb');
  if (actor) url.searchParams.set('auth', actor.idToken);
  const response = await fetch(url, {method, redirect:'error', body:JSON.stringify(data)});
  assert.equal(response.status, expected, method + ' ' + path + ' returned ' + response.status);
  return response.json();
}

const users = await Promise.all(Array.from({length:4}, signUp));
assert.equal(new Set(users.map(user => user.uid)).size, 4);
const [host, player, projector, outsider] = users;
const path = 'rooms/AUTH01';
const room = {
  hostUid:host.uid, status:'lobby', locked:false, maxTeams:4, indexedJoin:true,
  round:{number:1}, buzzer:{open:false, question:0, countdown:0}
};
await request(host, path, 200, room);
assert.equal((await request(host, path, 200)).hostUid, host.uid);
for (const user of [null, player, projector, outsider]) await request(user, path, 401);
const team = {ownerUid:player.uid, name:'Alpha', score:0, online:true,
  stats:{correct:0, wrong:0, buzzes:0}};
await request(player, path, 200, reserveTeam(room, team), 'PATCH');
assert.equal((await request(player, path, 200)).teams[player.uid].name, team.name);
const grant = 'viewers/AUTH01/' + projector.uid;
await request(projector, grant, 401, true);
await request(host, grant, 200, true);
assert.equal((await request(projector, path, 200)).hostUid, host.uid);
for (const user of [player, projector, outsider]) await request(user, path + '/locked', 401, true);
await request(host, path + '/locked', 200, true);
assert.equal((await request(player, path, 200)).locked, true);
await request(outsider, path, 401);
console.log('Auth to RTDB passed for four distinct anonymous accounts and unsigned reads');
