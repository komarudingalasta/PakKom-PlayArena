// Future game adapters use this reducer; existing room schema is unchanged.
const transitions = Object.freeze({
  lobby: Object.freeze({ready:"ready",finish:"finished"}),
  ready: Object.freeze({start:"playing",finish:"finished"}),
  playing: Object.freeze({evaluate:"evaluation",finish:"finished"}),
  evaluation: Object.freeze({publish:"leaderboard",finish:"finished"}),
  leaderboard: Object.freeze({next:"ready",finish:"finished"}),
  finished: Object.freeze({})
});
export function advanceLifecycle(state, action, hostUid) {
  if (!state || !action || !hostUid || action.uid !== hostUid ||
      !Number.isSafeInteger(state.revision) || state.revision < 0 ||
      state.revision >= Number.MAX_SAFE_INTEGER || action.revision !== state.revision ||
      !Number.isSafeInteger(state.round) || state.round < 1 ||
      !Object.hasOwn(transitions,state.phase)) return;
  const allowed = transitions[state.phase];
  if (!Object.hasOwn(allowed,action.type)) return;
  const round = state.round + (action.type === "next" ? 1 : 0);
  if (!Number.isSafeInteger(round)) return;
  return {...state, phase:allowed[action.type], revision:state.revision+1, round};
}

 // Adapter for existing V5.9 room schema; no new persisted fields.
export function nextLegacyRound(data, uid, expected, round) {
  if (!data || !uid || data.hostUid!==uid || data.status==="finished" ||
      !Number.isSafeInteger(expected) || expected<1 || data.round?.number!==expected ||
      round?.number!==expected+1 || !Number.isSafeInteger(round.number) ||
      typeof round.name!=="string" || !round.name.trim() || round.name.length>30 ||
      ![round.correct,round.wrong].every(n=>Number.isFinite(n)&&n>=0) ||
      !["classic","nominus","elimination","final"].includes(round.mode)) return;
  return {...data,feedback:null,round,rounds:{...data.rounds,["r"+round.number]:round},
    buzzer:{open:false,winnerTeamId:null,countdown:0,question:0},blocked:null};
}

export function finishLegacyGame(data, uid, timestamp) {
  if (!data || !uid || data.hostUid!==uid || data.status==="finished" || timestamp==null) return;
  return {...data,locked:true,status:"finished",finishedAt:timestamp,buzzer:{...data.buzzer,countdown:0,open:false,winnerTeamId:null,winnerUid:null,wonAt:null,winnerElapsed:null}};
}
