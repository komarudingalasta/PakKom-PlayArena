export const validCode = code => typeof code === "string" && /^[A-Z0-9]{6}$/.test(code);

export function readSession(key) {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    if (!validCode(data?.room)) return null;
    if (key === "pq_team" && !/^[\w-]{1,128}$/.test(data.teamId || "")) return null;
    return data;
  } catch { return null; }
}

export function addTeam(data, team) {
  if (!data || data.locked || data.status === "finished" ||
      !Number.isInteger(data.maxTeams) || data.maxTeams < 2 || data.maxTeams > 50 ||
      typeof team?.ownerUid !== "string" || !/^[\w-]{1,128}$/.test(team.ownerUid) ||
      typeof team.name !== "string" || !team.name.trim() || team.name.length > 30) return;
  const list = Object.values(data.teams || {});
  if (list.length >= data.maxTeams || list.some(t => t.ownerUid === team.ownerUid ||
      t.name.trim().toLowerCase() === team.name.trim().toLowerCase())) return;
  return {...data, teams: {...data.teams, [team.ownerUid]: team}};
}

export function secondsLeft(start, now) {
  return Math.max(0, Math.min(3, Math.ceil((start + 3000 - now) / 1000)));
}

export function openBell(b, start, timestamp) {
  if (b?.countdown && b.startedAt === start && !b.open && !b.winnerTeamId)
    return {...b, open:true, countdown:0, openedAt:timestamp};
}

// V5.9 lobby exposes slot occupancy without disclosing owner UIDs.
// A single multi-path update either reserves both indexes or writes nothing.
export function reserveTeam(data, team, seed = 0) {
  if (!addTeam(data,team)) return;
  if (!Number.isSafeInteger(seed)) return;
  seed = ((seed % data.maxTeams) + data.maxTeams) % data.maxTeams;
  const nameKey = team.name.toLowerCase().replace(/[.#$\[\]\/]/g, "_");
  if (data.names?.[nameKey]) return;
  for (let i=0; i<data.maxTeams; i++) {
    const slot = (i + seed) % data.maxTeams;
    if (!data.slots?.[slot]) return {
      ["slots/"+slot]: true,
      ["names/"+nameKey]: team.ownerUid,
      ["teams/"+team.ownerUid]: {...team,slot,nameKey}
    };
  }
}
