# Changelog

## V6.0.5 Compact Game Setup Experience — candidate
- Game name and individual icon lead a compact, themed setup header.
- Mobile-first paired fields, visible required marker, native dropdown with clear indicator, and preview collapsed by default.
- Preserve existing room options, validation and creation flow; no Firebase Rules or game engine changes.
- Responsive setup regression for all six games; production approval pending.

## V6.0.4 Game Identity & Immersive Experience — candidate
- Distinct icons, accent colors and identity tags for all six competition modes.
- Game-specific create and live display themes, active turn, transfer and survival indicators, timer and category board styling.
- Buzzer bell icon on player and projector displays.
- Automated dashboard identity regression; candidate 71bd2ff passed CI run 50932278746.
- No database rules or game engine changes. Physical device smoke test and production approval pending.

## V6.0.1 Production Polish — unreleased
- Correct production version and six-game availability labels.
- Compact mobile homepage and hide arena scrollbar while retaining horizontal scrolling.
- Responsive label regression tests. No database rules changes.

## V6.0 Competition Suite
- Rename PakKom QuizBuzz to PakKom PlayArena; Electric Pearl visual identity.
- Six competition modes: Buzzer Battle, Round Robin, Throwing Question, Speed Quiz, Jeopardy and Elimination Quiz.
- Game selection, host controls, synchronized participant and projector displays, final leaderboard and podium.
- Revision-protected scoring and finalization; shared winners on score ties; elimination winner determined by survival.
- Speed Quiz server-timestamp submissions and private answers.
- Reconnect, PWA cache updates and GitHub Pages subpath validation.
- Expanded emulator security, concurrency, multiplayer and responsive browser regression coverage.
- Coordinated database rules update required; see docs/RULES-V6.md and docs/RELEASE_GATE.md.
- Physical device verification and production approval pending. No production deployment.

## V5.9 Modular Foundation
- Modular game registry, legacy buzzer lifecycle, room security and automated quality gates.
- Production baseline 56110913d8fa2016a6a974971a848139a3dbf894.
