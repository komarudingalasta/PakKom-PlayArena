// Pure reducers. Firebase may rerun each transaction against a newer snapshot.
// Returning undefined aborts the transaction without changing shared state.
export function claim(b, {teamId, uid, question, openedAt, now}) {
  if (!teamId || !uid || b?.open !== true || b.winnerTeamId || b.blocked?.[teamId] ||
      b.question !== question || b.openedAt !== openedAt || !Number.isFinite(now)) return;
  return {
    ...b, open: false, winnerTeamId: teamId, winnerUid: uid, wonAt: now,
    winnerElapsed: Math.max(0, now - (openedAt ?? now))
  };
}

function hostMayScore(data, uid) {
  return uid && data?.hostUid === uid && data.status !== "finished";
}

export function judgeRoom(data, {uid, teamId, question, wonAt, historyKey, ok, rebuzz = false, now}) {
  if (!hostMayScore(data, uid) || !historyKey || data.history?.[historyKey] ||
      typeof ok !== "boolean" || !Number.isFinite(now)) return;
  const {buzzer, round, teams} = data;
  const team = teams?.[teamId];
  if (!team || !round || buzzer?.winnerTeamId !== teamId ||
      buzzer.question !== question || buzzer.wonAt !== wonAt) return;

  const multiplier = round.mode === "final" ? 2 : 1;
  const points = ok ? round.correct * multiplier :
    round.mode === "nominus" ? 0 : -round.wrong * multiplier;
  const before = team.score ?? 0;
  const after = before + points;
  if (!Number.isFinite(after)) return;
  const stat = ok ? "correct" : "wrong";
  const stats = {...team.stats, buzzes:(team.stats?.buzzes ?? 0)+1, [stat]: (team.stats?.[stat] ?? 0) + 1};
  const result = {teamId, teamName: team.name, ok, points, at: now};
  const entry = {...result, type: "judge", before, after, round: round.number, question};
  return {
    ...data,
    teams: {...teams, [teamId]: {...team, score: after, stats}},
    history: {...data.history, [historyKey]: entry},
    lastAction: {historyKey, teamId, before, after, at: now},
    feedback: {...result, avatar: team.avatar || "🦁"},
    blocked: rebuzz && !ok ? {...data.blocked, [teamId]:true} : null,
    buzzer: {
      ...buzzer, winnerTeamId: null, winnerUid: null, wonAt: null, winnerElapsed: null,
      countdown: 0, open: rebuzz,
      openedAt: rebuzz ? now : buzzer.openedAt
    }
  };
}

export function undoRoom(data, {uid, historyKey}) {
  if (!hostMayScore(data, uid) || !historyKey || data.lastAction?.historyKey !== historyKey) return;
  const entry = data.history?.[historyKey];
  if (entry?.type !== "judge" || entry.undone) return;
  const {teamId, before, after, ok} = entry;
  const team = data.teams?.[teamId];
  if (!team || team.score !== after || !Number.isFinite(before)) return;
  const stat = ok ? "correct" : "wrong";
  const stats = {...team.stats, [stat]: Math.max(0, (team.stats?.[stat] ?? 0) - 1)};
  return {
    ...data,
    teams: {...data.teams, [teamId]: {...team, score: before, stats}},
    history: {...data.history, [historyKey]: {...entry, undone: true}},
    lastAction: null, feedback: null
  };
}
