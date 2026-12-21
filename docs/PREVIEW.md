# V6.0 isolated preview

Do not use the production Firebase project or deploy this package to production Pages. Create a separate Firebase Spark project (suggested ID pakkom-playarena-preview, subject to availability). Enable anonymous Authentication and create Realtime Database in locked mode. Publish the candidate database.rules.json only to that separate project. Register a web app and save its public web config as JSON outside the repository. Never use a service account key.

From the candidate checkout run `node scripts/build-preview.mjs /path/to/preview-config.json ../playarena-preview`. Host only the generated directory on a separate HTTPS static site. Add the preview hostname to Firebase Authentication authorized domains if required. Do not enable billing. Verify project identity and network requests before joining a room. No real student data.

## Physical device smoke test
- Android Chrome and iPhone Safari: create room, join two test participants, open projector, lock room.
- Exercise each of the six modes, correct/wrong scores, timers, sound after user interaction, reconnect, finish and podium.
- Check portrait and landscape, PWA installation and refresh. Record device/browser versions and failures.
- Confirm no requests to pakkom-quizbuzz production database or auth project.

Preview hosting and Firebase project provisioning are pending; builder checks are not a live deployment. Keep production V5.9 and its active rules unchanged.
