# V6.0.4 Game Identity & Immersive Experience release gate
- [x] Code candidate 71bd2ff715e3a01a18990a134f0c481b91437e96 passed https://github.com/komarudingalasta/PakKom-PlayArena/actions/runs/50932278746.
- [x] Production baseline db7607fb5ae3d18e410b24382800c20e9758bab9 backed up as backup/v6.0.3-db7607f.
- [x] No database rules changes; candidate rules blob c6198935e8355f5e7bb0461cba5640e19e77ab4e.
- [ ] Final head CI and review.
- [ ] Owner approval before merge; confirm no active matches.
- [ ] Verify Pages deployment and physical iPhone/Android smoke tests across six modes, host/player/projector, reconnect and results.
- No Firebase rules publication or database migration required. Rollback app to verified V6.0.3 backup if needed; preserve data.

## Historical V6.0 migration gate (archived)
# V6.0 Competition Suite release gate
Status: candidate audit; NOT READY until remaining gates are verified.
Baseline production Git: 56110913d8fa2016a6a974971a848139a3dbf894.
Candidate tested: fef2a563358701a194907eed2a9fd2fe19bb3838.
Evidence: https://github.com/komarudingalasta/PakKom-PlayArena/actions/runs/50735194445 (successful).
 
## Release notes
Six competition modes: Buzzer Battle, Round Robin, Throwing Question, Speed Quiz, Jeopardy, Elimination Quiz. Electric Pearl branding, host controls, player and projector projections, finalization and leaderboard, PWA update and reconnect tests. See docs/RULES-V6.md for database contract and limitations.

## Gates
- [x] Previous candidate foundation, Chromium browser, security and live-browser CI passed.
- [ ] Verify all required jobs on final candidate SHA.
- [x] Reviewed six-mode live-browser scenarios and competition-release unit tests: selection, scoring, host reload, participant reconnect, projector, shared winners and locked finalization. Evidence: run 50678401913; physical device checks remain pending.
- [x] Automated Chromium, WebKit and Firefox jobs passed on the recorded candidate; physical devices remain pending.
- [ ] Physical iPhone Safari and Android smoke test, including audio and PWA.
- [ ] Verify actual Firebase Console project identity and export active rules and data securely outside Git.
- [x] Candidate database.rules.json Git blob SHA-1 c6198935e8355f5e7bb0461cba5640e19e77ab4e; V5.9 repository baseline blob 51491189e70c01e33b67aa46a89048310bf2a7cc. Generated rules consistency checked by successful foundation CI. Actual console rules still unverified.
- [ ] Repository backups verified: backup/v5.8-d65466a and backup/v5.9-5611091. Actual active app/rules pair and data export still require owner confirmation.
- [x] Draft PR #2 prepared; owner approval still required before merge, rules publication or deployment.

## Host and participant quick guide
Host creates a room, selects competition mode, shares room code, admits participants and locks room before starting. Use game-specific controls to open, judge, advance and finish; Speed Quiz requires settlement before finish. Elimination ends with the last remaining team. Participants join with room code and name; submit answers when the mode permits. Host opens projector for shared scoreboard. Refresh should recover the same session; verify this before use in a real event.

## Production migration decision
Owner chose existing Firebase project pakkom-quizbuzz; separate preview is optional and not a release prerequisite. Do not use the preview builder for production. Physical device smoke tests must be completed during an approved maintenance window after compatible rules and app deployment, before reopening access. Active rules and data backup remain mandatory before deployment.

## Deployment checklist
Follow docs/RULES-V6.md and FIREBASE_SETUP.md. No active matches; approved maintenance window; export active rules and data; verify project ID pakkom-quizbuzz. Publish approved generated database rules and compatible application in coordinated order. Verify Pages deployed SHA and cache update, then smoke-test all six modes, two participants and projector, scoring, finalization and reconnect. Reopen access only after verification. No paid services or data deletion.

## Rollback
Stop new rooms and isolate V6 sessions. Use maintenance rules only with approval. Restore verified compatible V5.9 app and previously exported active rules; verify access and session recovery. Never restore broad anonymous writes, force push, delete production data or expose V6 records to incompatible clients. Preserve both backup branches.
