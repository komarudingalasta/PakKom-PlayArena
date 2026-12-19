import test from 'node:test';
import assert from 'node:assert/strict';
import {addTeam, secondsLeft, openBell, readSession} from '../src/core/room.js';
import {loadGame} from '../src/core/registry.js';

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
