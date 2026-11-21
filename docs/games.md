# Heartlink games: first release

This implementation follows the five-game Release 1 recommendation in the supplied HeartLink Game Catalog AI Build Guide. The full catalog has fifteen entries. Only the first five are labelled playable. Later concepts are clearly labelled Planned, rather than opening fake game screens.

## Playable

- Tap Battle: one shared phone, best of five or seven, simultaneous pointer input, shape targets and decoys, early-tap penalties, near-simultaneous ties, progressively shorter rounds, accessible mode and visibility/pointer-cancel pause. Winners may suggest a song or the next game; either person can pass. No purchases, affection or other pressured rewards.
- Don’t Laugh: one shared phone, private handoff, curated performance deck, seated quiet mode, 30/45/60-second rounds, timer hides the prompt, laugh button, role rotation, best-of-three results, skip/report and pause/resume. Backgrounding pauses the local timer. Leaving/reloading a local game resets that local session.
- Secret Mission: linked-phone sessions, individual concealed assignments, mutual readiness, mission acceptance, 1/4/8-hour window, complete/got-caught reveal, optional reactions and skip/report. Skipped or expired missions remain private to their recipient.
- Who Knows Who?: linked-phone sessions, six preference/habit/memory/dream rounds, self-answer versus partner prediction, locked answers, reveal after both submit, alternating roles, session-only match count and an optional private custom multiple-choice question.
- Same Brain: linked-phone sessions, eight either-or rounds, three themes, server-based 20-second deadlines, private locks, shared reveal, neutral wording for differences/missing choices and a session summary.

Three in a row is retained as an optional quick classic. The earlier Same wavelength classic remains accessible inside that legacy screen.

## Shared platform

Both partners connect through the existing real couple/device identity. Each online game has one resumable session per couple, so a Secret Mission can continue while the couple plays another game. Both people choose Ready before the session starts. There is no subscription, streak penalty, relationship score, compatibility rating or AI-generated evaluation.

The API derives the actor from the authenticated member, not a client-supplied role. Guesses are hidden on the server until reveal; private mission content is only returned to its owner until an authorized completion/caught reveal. Concurrent lock-ins merge using version checks and bounded retries. Round IDs prevent two Next actions from advancing twice. Either member can delete a session and its raw private state.

Unused waiting sessions expire after 24 hours. Once both people are ready, raw session state expires 24 hours after start. The scheduled cleanup and normal state reads enforce expiry. Only session outcomes, not historical answer text or choices, appear in the summary. First-release answers are multiple-choice, not free-text sensitive disclosures.

First-party session events record start, ready, lock, skip, completion, rematch and abandon/delete, with member/session IDs and timestamps. They do not contain answers and are removed after 30 days. Local one-phone scores stay on the device and are not uploaded. No third-party analytics is added. Retention/cohort dashboards and Our Place progression remain future work.

Versioned decks include categories, locale and audience/sensitivity labels. Curated seed content is gentle and does not require humiliation, spending, dangerous movement or pressured affection. Custom questions are explicitly marked custom, not presented as reviewed content. Skip and stop are available without requiring an explanation. Reports save content IDs and versions for manual review; there is no live support or automatic moderation service. Review the seed decks yourself before sharing beyond your trial couple. Custom prompt context may no longer be available after a session expires.

## Preview and deployment

Open Heartlink.html → Games. One-phone games work directly. For linked-phone games in the local preview, use the player switch inside the session to ready each person and test private turns. This is explicitly a one-device simulation. On the deployed app, the role switch does not exist and each phone has its own authenticated identity.

Deploy with the existing npm run deploy command. It applies pending production migrations under supabase/migrations before publishing. Configure the server-only Supabase connection using SUPABASE-SETUP.md; no external AI service is required. Synthetic DOM tests cover pointer timing, pause/resume, handoffs, custom setup and preview reveals; actual iPhone touch behaviour still needs an on-device check after deployment.

## Edit locations

- src/app/play/catalog.ts: playable/planned catalog
- src/app/play/choices.json: discovery/either-or packs
- src/app/play/missions.json: secret missions
- src/app/play/performances.json: performance challenges
- src/app/play/engine.ts: common private-session rules
- src/app/play/RemotePlay.tsx: linked-phone UI
- src/app/play/TapBattle.tsx and localRules.ts: reaction game
- src/app/play/DontLaugh.tsx: local performance game
- src/app/play/copy.ts: shared interface strings
- server/play.ts: persistence, access checks, reporting and events

Future games: Hold the Heart, Our Place, Who’s More Likely?, Would You Rather?, Finish My Sentence, Heart Cards, Draw and Guess, Act It Out, Couple Race and Hidden Objectives. Heart Cards needs its own original rules/artwork and review before release; no copied card game assets or rules are included here.
