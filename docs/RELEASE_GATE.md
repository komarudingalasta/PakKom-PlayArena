# V5.9 release gate
Status: development, not approved for production.

- [ ] Latest candidate commit passes all CI jobs including capacity, concurrency, storage and data budget.
- [ ] Verify actual Firebase Console rules backup and project identity; repository archives are not proof of live configuration.
- [ ] Record candidate app commit and exact generated database.rules.json hash.
- [ ] Review real SDK browser regression, physical Safari/Android, audio, reconnect and projector behavior.
- [ ] Document outstanding lifecycle integration (standalone module), listener scope and production capacity limits.
- [ ] Obtain explicit approval for coordinated application and database rules release.
- [ ] Finish active V5.8 rooms and announce maintenance. Do not delete existing data.
- [ ] Follow FIREBASE_SETUP.md sections 6 and 7; old clients are incompatible with candidate rules.
- [ ] Storage publication requires separate approval and confirmation of no other bucket consumers.
- [ ] Verify GitHub Pages deployed commit, then smoke-test new room, two teams, projector, score and undo.
- [ ] Record outcome and reopen access only after verification.

Rollback: use approved maintenance rules if unsafe access occurs. Restore a verified safe compatible app/rules pair; never automatically restore broad anonymous write permissions. No force push or paid services. No production changes by CI.
