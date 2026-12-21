import {advanceLifecycle, nextLegacyRound, finishLegacyGame} from '../src/core/lifecycle.js';
import {remainingSeconds} from '../src/core/timer.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {addTeam, reserveTeam, secondsLeft, openBell, readSession} from '../src/core/room.js';
import {loadGame, catalog, listGames} from '../src/core/registry.js';

test('default engine and unknown module', async () => {
  assert.equal(typeof (await loadGame()).claim, 'function');
  await assert.rejects(loadGame('../app'));
});
test('join retries enforce name, identity, lock and capacity', () => {
  const team = {name:'Red',ownerUid:'a'};
  const data = addTeam({maxTeams:2},team);
  const other = {name:'Blue',ownerUid:'b'};
  assert.ok(addTeam(data,other));
  for (const invalid of [team,{...other,name:' RED '},{...team,name:'Blue'}])
    assert.equal(addTeam(data,invalid),undefined);
  for (const changes of [{maxTeams:1},{locked:true},{status:'finished'}])
    assert.equal(addTeam({...data,...changes},other),undefined);
});
test('clock recovery and stale timer protection', () => {
  assert.deepEqual([0,1000,2500,3100].map(t=>secondsLeft(100,t+100)),[3,2,1,0]);
  const b = {countdown:3,startedAt:100};
  assert.ok(openBell(b,100,3100).open);
  assert.equal(openBell(b,99,3100),undefined);
  assert.equal(openBell({...b,countdown:0},100,3100),undefined);
});
test('invalid storage and paths', () => {
  for(const value of ['{','{"room":"ABC123","teamId":"a/b"}','{"room":".."}']) {
    globalThis.localStorage = {getItem:()=>value};
    assert.equal(readSession('pq_team'),null);
  }
});

test('catalog contains 30 unique games across five families, only implemented games load', async () => {
  assert.equal(catalog.length, 30);
  assert.equal(new Set(catalog.map(g => g.id)).size, 30);
  assert.equal(new Set(catalog.map(g => g.family)).size, 5);
  for (const family of new Set(catalog.map(g => g.family))) assert.equal(listGames({family}).length, 6);
  assert.deepEqual(listGames({availableOnly:true}).map(g => g.id), ['buzzer','round-robin','throwing-question','speed-quiz','jeopardy','elimination-quiz']);
  for(const game of listGames({availableOnly:true}))assert.ok(await loadGame(game.id));
  for (const game of catalog.filter(g => !g.available)) await assert.rejects(loadGame(game.id));
});

test('invalid lobby data and reservation seeds cannot create malformed paths', () => {
  const room = {maxTeams: 3};
  const team = {name: 'Blue', ownerUid: 'player'};
  for (const maxTeams of [undefined, NaN, 2.5, 51, '3'])
    assert.equal(addTeam({maxTeams}, team), undefined);
  for (const invalid of [null, {...team,name:null}, {...team,ownerUid:'a/b'}])
    assert.equal(addTeam(room, invalid), undefined);
  for (const seed of [NaN, Infinity, 0.5])
    assert.equal(reserveTeam(room, team, seed), undefined);
  assert.equal(reserveTeam(room, team, -1)['teams/player'].slot, 2);
});

test('shared timer handles custom durations, reconnect and invalid inputs', () => {
  assert.deepEqual([0,1000,9500,10000,20000].map(now=>remainingSeconds(0,10000,now)),[10,9,1,0,0]);
  assert.equal(remainingSeconds(1000,5000,0),5);
  assert.equal(remainingSeconds(0,-1,0),0);
  assert.equal(remainingSeconds(0,5000,NaN),0);
});

test('lifecycle permits only host, current revision and legal transitions', () => {
  let state = {phase:'lobby',round:1,revision:0};
  assert.equal(advanceLifecycle(state,{uid:'player',revision:0,type:'ready'},'host'),undefined);
  assert.equal(advanceLifecycle(state,{uid:'host',revision:0,type:'start'},'host'),undefined);
  for (const [type,phase] of [['ready','ready'],['start','playing'],['evaluate','evaluation'],['publish','leaderboard'],['next','ready'],['finish','finished']]) {
    const action = {uid:'host',revision:state.revision,type};
    state = advanceLifecycle(state,action,'host');
    assert.equal(state.phase,phase);
    assert.equal(advanceLifecycle(state,action,'host'),undefined);
  }
  assert.equal(state.round,2);
  assert.equal(advanceLifecycle(state,{uid:'host',revision:state.revision,type:'start'},'host'),undefined);
});

test('atomic legacy round transition rejects stale and unauthorized actions',()=>{
 const data={hostUid:'host',status:'lobby',round:{number:1},teams:{a:{score:20}},history:{q1:{points:20}},buzzer:{open:true},blocked:{a:true}};
 const round={number:2,name:'Babak 2',correct:10,wrong:5,mode:'classic'};
 const next=nextLegacyRound(data,'host',1,round);
 assert.equal(next.round.number,2);
 assert.deepEqual(next.teams,data.teams);
 assert.deepEqual(next.history,data.history);
 assert.equal(next.buzzer.open,false);
 assert.equal(next.blocked,null);
 assert.equal(nextLegacyRound(next,'host',1,round),undefined);
 assert.equal(nextLegacyRound(data,'player',1,round),undefined);
 assert.equal(nextLegacyRound({...data,status:'finished'},'host',1,round),undefined);
 assert.equal(nextLegacyRound(data,'host',1,{...round,correct:-1}),undefined);
});

test('finish is host-only, terminal and preserves final scores',()=>{
 const data={hostUid:'host',status:'lobby',round:{number:1},teams:{a:{score:20}},history:{q1:{points:20}},buzzer:{open:true,countdown:2,winnerTeamId:'a',winnerUid:'a',wonAt:100}};
 const next=finishLegacyGame(data,'host',200);
 assert.equal(next.status,'finished');
 assert.equal(next.finishedAt,200);
 assert.deepEqual(next.teams,data.teams);
 assert.deepEqual(next.history,data.history);
 assert.equal(next.buzzer.open,false);
 assert.equal(next.buzzer.countdown,0);
 assert.equal(next.buzzer.winnerUid,null);
 assert.equal(finishLegacyGame(next,'host',300),undefined);
 assert.equal(finishLegacyGame(data,'player',200),undefined);
 assert.equal(data.status,'lobby');
});
