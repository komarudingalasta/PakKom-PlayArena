// Pure timer helpers; no network writes or intervals.
export function remainingSeconds(start, duration, now) {
  if (![start,duration,now].every(Number.isFinite) || duration < 0) return 0;
  return Math.max(0, Math.min(Math.ceil(duration / 1000), Math.ceil((start + duration - now) / 1000)));
}
export function secondsLeft(start, now) {
  return remainingSeconds(start, 3000, now);
}
