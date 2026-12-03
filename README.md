# WORDKEEPER — Keep the Lantern Lit

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/chnasa/build-a-word-game-people-want-to-play-20261203/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/chnasa/build-a-word-game-people-want-to-play-20261203/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

Letters rain from the sky and pile up at the bottom of the board. **WORDKEEPER** is a single-screen word game: type words from the letters on the board before any stack touches the danger line — and keep the lantern lit.

**Depth by the numbers: 1,868 hand-written words (3–8 letters) · 6 named themes, one per level (Meadow → Ocean → Forest → Ember → Storm → Starlight) · a target word per level with a growing bonus · golden 3× tiles · LANTERN SAVED at level 6 — finish one full tour of the 6 themes and the lantern is saved, then endless play continues.**

## The twist

- **Words come from a living rain**, not a static grid: the letters you need are falling and stacking under gravity, so every word is a race against the pile.
- **Chain-link:** a word that starts with the last letter of the previous word keeps a chain alive and pays a growing bonus.
- **Rare letters pay more:** Q, Z, X, J and K are worth 5–10 points each, and longer words multiply the score.
- **Escalation:** every 6 valid words the rain falls faster, spawns tighter, and rarer letters join it.
- **A themed ladder, not a faster treadmill:** each level is a named theme — Meadow, Ocean, Forest, Ember, Storm, Starlight, then cycling — and the level's target word always comes from that theme, shown in the HUD as `LEVEL 2 · OCEAN` with `★ TARGET: CORAL +250`.
- **A win to aim for:** finish one full tour of the 6 themes (level 6, 30 valid words) and the lantern is **SAVED** — a victory screen with your score, words, best word and best chain, a `★ SAVED` badge in the HUD, and endless play continuing on ENTER.
- **Depth you can count:** 1,868 words in the keeper's book (3× the 598-word R2 list), all written by hand for this game — no downloaded word list. The start screen shows the count and the theme trail.

## How to play

- **Type letters** — each letter must be on the board; used tiles light up · **ENTER** — send the word · **BACKSPACE** — erase a letter
- **Click a tile** to type its letter · **R** — instant restart · **ESC** — mute
- A word needs 3–8 letters and must be in the keeper's book; a rejected word tells you why ("not a word", "no X on the board", "too short").
- Lose when any column touches the danger line. The game over screen shows the cause, your best word, and one tip. Best score is kept locally.

## Run it

```sh
node serve.ts
# open http://localhost:8080/
```

Or open `game/index.html` directly in a desktop browser — no network, no build step, no libraries. Vanilla Canvas 2D + WebAudio synth, all code written for this entry.

## Layout

```
main.ts            # builds /output/dossier.json from game/ + screenshots/
serve.ts           # tiny static server for local play-testing
game/
  index.html       # page shell
  src/config.js    # tuning constants + palette
  src/words.js     # hand-written word list + letter values
  src/random.js    # seeded RNG (mulberry32)
  src/input.js     # keyboard + mouse, one intent per key/click
  src/world.js     # falling letters, columns, words, score, levels, chain
  src/render.js    # canvas drawing + HUD + overlays
  src/audio.js     # WebAudio synth SFX
  src/shots.js     # scripted states for the 4 screenshots
  src/main.js      # fixed-timestep loop + screen state machine
screenshots/       # 1-start, 2-play, 3-combo, 4-gameover (1280x720)
vendor/makefun-game.ts   # make.fun library, unmodified from the kit
```

Deterministic screenshots: `game/index.html?shot=start|play|combo|gameover&seed=7` — each renders one frozen frame, so capturing twice gives byte-identical files.

---

<sub>Entered on [make.fun](https://make.fun/?ref=gtbx7haj&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
