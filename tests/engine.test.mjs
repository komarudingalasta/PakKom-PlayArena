import test from "node:test";
import assert from "node:assert/strict";
import {claim, judgeRoom, undoRoom} from "../src/games/competition/buzzer.js";

const open = {open: true, question: 1, openedAt: 50};
const attempt = {uid: "player", teamId: "a", question: 1, openedAt: 50, now: 100};
const room = {
  hostUid: "host", status: "lobby", buzzer: claim(open, attempt),
  round: {number: 1, correct: 10, wrong: 5, mode: "classic"},
  teams: {a: {name: "Alpha", score: 5, stats: {buzzes: 0}}}
};
const action = {uid: "host", teamId: "a", question: 1, wonAt: 100,
  historyKey: "event", ok: true, now: 300};

test("only one claim survives transaction retries for the same opening", () => {
  let state = open;
  let accepted = 0;
  for (let i = 0; i < 50; i++) {
    const next = claim(state, {...attempt, teamId: String(i)});
    if (next) { state = next; accepted++; }
  }
  assert.equal(accepted, 1);
  assert.equal(state.winnerTeamId, "0");
  assert.equal(state.winnerElapsed, 50);
  assert.equal(open.open, true);
});

test("blocked and stale claims abort", () => {
  for (const patch of [{blocked: {a: true}}, {question: 2}, {openedAt: 80}, {open: false}])
    assert.equal(claim({...open, ...patch}, attempt), undefined);
});

test("judge and undo update score, stats and history exactly once", () => {
  for (const [mode, ok, points] of [
    ["classic", true, 10], ["classic", false, -5], ["nominus", false, 0],
    ["final", true, 20], ["final", false, -10]
  ]) {
    const next = judgeRoom({...room, round: {...room.round, mode}}, {...action, ok});
    const stat = ok ? "correct" : "wrong";
    assert.equal(next.teams.a.score, 5 + points);
    assert.equal(next.teams.a.stats[stat], 1);
    assert.equal(next.history.event.points, points);
    assert.equal(judgeRoom(next, {...action, historyKey: "other"}), undefined);
    assert.equal(undoRoom(next, {...action, historyKey: "other"}), undefined);
    const undone = undoRoom(next, action);
    assert.equal(undone.teams.a.score, 5);
    assert.equal(undone.teams.a.stats[stat], 0);
    assert.equal(undone.teams.a.stats.buzzes, 1);
    assert.equal(undone.history.event.undone, true);
    assert.equal(undoRoom(undone, action), undefined);
  }
  assert.equal(room.teams.a.score, 5);
});

test("rebuzz excludes the previous wrong team", () => {
  const next = judgeRoom(room, {...action, ok: false, rebuzz: true});
  assert.equal(claim({...next.buzzer,blocked:next.blocked}, {...attempt,openedAt:300}), undefined);
  assert.equal(claim(next.buzzer, {...attempt, openedAt:300, teamId: "b", uid: "p2"}).winnerTeamId, "b");
});

test("unauthorized, late and stale decisions abort", () => {
  for (const patch of [{uid: "other"}, {wonAt: 90}, {question: 2}, {teamId: "b"}])
    assert.equal(judgeRoom(room, {...action, ...patch}), undefined);
  assert.equal(judgeRoom({...room, status: "finished"}, action), undefined);
  const next = judgeRoom(room, action);
  assert.equal(undoRoom(next, {...action, uid: "player"}), undefined);
  assert.equal(undoRoom({...next, teams: {}}, action), undefined);
});

test("invalid scoring configuration cannot corrupt scores", () => {
  for (const correct of [-1, NaN, Infinity, "10", undefined]) {
    assert.equal(judgeRoom({...room, round:{...room.round,correct}}, action), undefined);
  }
  assert.equal(judgeRoom({...room,teams:{a:{...room.teams.a,score:"5"}}},action),undefined);
});
