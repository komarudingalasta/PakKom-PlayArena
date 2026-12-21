# V6.0 Competition Suite release gate
Status: candidate audit; NOT READY until remaining gates are verified.
Baseline production Git: 56110913d8fa2016a6a974971a848139a3dbf894.
Candidate tested: cc4e705b5bccc125016db0ede2f729a0d2834fa5.
Evidence: https://github.com/komarudingalasta/PakKom-PlayArena/actions/runs/50678401913 (six jobs successful).
 
## Release notes
Six competition modes: Buzzer Battle, Round Robin, Throwing Question, Speed Quiz, Jeopardy, Elimination Quiz. Electric Pearl branding, host controls, player and projector projections, finalization and leaderboard, PWA update and reconnect tests. See docs/RULES-V6.md for database contract and limitations.

## Gates
- [x] Previous candidate foundation, Chromium browser, security and live-browser CI passed.
- [ ] Verify all required jobs on final candidate SHA.
- [x] Reviewed six-mode live-browser scenarios and competition-release unit tests: selection, scoring, host reload, participant reconnect, projector, shared winners and locked finalization. Evidence: run 50678401913; physical device checks remain pending.
- [x] Automated Chromium, WebKit and Firefox jobs passed on the recorded candidate; physical devices remain pending.
- [ ] Physical iPhone Safari and Android smoke test, including audio and PWA.
- [ ] Verify actual Firebase Console project identity and export active rules and data securely outside Git.
- [ ] Record exact candidate rules hash and confirm generated rules consistency.
- [ ] Confirm backup branches and compatible app/rules pair.
- [ ] Prepare PR; obtain explicit owner approval before merge, rules publication or deployment.

## Host and participant quick guide
Host creates a room, selects competition mode, shares room code, admits participants and locks room before starting. Use game-specific controls to open, judge, advance and finish; Speed Quiz requires settlement before finish. Elimination ends with the last remaining team. Participants join with room code and name; submit answers when the mode permits. Host opens projector for shared scoreboard. Refresh should recover the same session; verify this before use in a real event.

## Deployment checklist
Follow docs/RULES-V6.md and FIREBASE_SETUP.md. No active matches; approved maintenance window; export active rules and data; verify project ID pakkom-quizbuzz. Publish approved generated database rules and compatible application in coordinated order. Verify Pages deployed SHA and cache update, then smoke-test all six modes, two participants and projector, scoring, finalization and reconnect. Reopen access only after verification. No paid services or data deletion.

## Rollback
Stop new rooms and isolate V6 sessions. Use maintenance rules only with approval. Restore verified compatible V5.9 app and previously exported active rules; verify access and session recovery. Never restore broad anonymous writes, force push, delete production data or expose V6 records to incompatible clients. Preserve both backup branches.
