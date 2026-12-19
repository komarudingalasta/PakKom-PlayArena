// Pure scoring helpers; authorization remains in the engine and database rules.
export function pointsFor(round, correct) {
  if (!round || typeof correct !== "boolean") return;
  const base = correct ? round.correct : round.mode === "nominus" ? 0 : round.wrong;
  if (!Number.isFinite(base) || base < 0) return;
  const points = base * (round.mode === "final" ? 2 : 1) * (correct ? 1 : -1);
  return Number.isFinite(points) ? points || 0 : undefined;
}
export function scoreAfter(before, points) {
  if (!Number.isFinite(before) || !Number.isFinite(points)) return;
  const after = before + points;
  return Number.isFinite(after) ? after : undefined;
}
