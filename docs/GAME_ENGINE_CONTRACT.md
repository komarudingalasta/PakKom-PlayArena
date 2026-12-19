# Game engine contract (V5.9 foundation)

The registry is the single catalog of 30 games. Only Buzzer Battle is currently available. A catalog entry is not proof of a playable game.

## Existing adapter
Buzzer exports claim, judgeRoom and undoRoom. Preserve these methods until the host, player and projector adapters are migrated together.

## Proposed common lifecycle for V6 engines
- createState(config): validate configuration and create serializable state.
- transition(state, action, context): pure reducer; undefined rejects an action. Context supplies authenticated actor and authoritative time.
- publicState(state): explicitly allowlisted public projection; never publish answer keys.
- capabilities: supported individual, team, local and projector modes.
- Each action carries game/round/turn identity and an idempotency key. Host-only transitions require server-enforced permissions; client checks alone are not authorization.
- Shared scoring, timer and room lifecycle remain outside game-specific UI.
- Private answer keys and submissions use separate protected paths; publicState is not a substitute for database rules.

## Integration gate
Do not mark a game available until its engine, host/player/projector adapters as applicable, rules, recovery and tests are integrated. Lazy load only the selected game. Test stale and duplicate actions, unauthorized actors, timer boundaries, undo and reconnect. No new paid service or production deployment without approval.

This is a proposed contract, not an implemented common lifecycle. V5.9 continues to use the existing buzzer adapter.
