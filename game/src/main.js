// WORDKEEPER entry point: boot the canvas, run the fixed-timestep loop,
// and expose the diagnostics + test hooks the playtest bot uses. In shot
// mode (`?shot=...`) it renders one frozen frame and stops — that is what
// makes the screenshots byte-identical between captures.

import { CONFIG } from './config.js';
import { createAudio } from './audio.js';
import { applyKey, attachInput } from './input.js';
import { draw } from './render.js';
import { buildShot } from './shots.js';
import { createWorld, findTileForLetter, restart, startGame, typedWord, update } from './world.js';
import { WORDS, WORD_SET, isWord, letterValue, themeForLevel } from './words.js';
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CONFIG.width;
canvas.height = CONFIG.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

let world = createWorld(seed);

function snapshot() {
  let settled = 0;
  let golden = 0;
  for (const stack of world.columns) {
    settled += stack.length;
    for (const t of stack) if (t.golden) golden++;
  }
  for (const t of world.falling) if (t.golden) golden++;
  return {
    mode: world.mode,
    score: world.score,
    level: world.level,
    words: world.wordsDone,
    chain: world.chain,
    frame: world.frame,
    tilesOnBoard: settled + world.falling.length,
    typed: typedWord(world),
    feedback: world.feedback.text,
    bestScore: Math.max(world.bestScore, world.score),
    target: world.target ? { word: world.target.word, bonus: world.target.bonus } : null,
    theme: world.theme ? world.theme.name : null,
    themeProgress: world.theme ? ((world.level - 1) % 6) + 1 : null,
    saved: world.saved ? { ...world.saved, bestWord: { ...world.saved.bestWord } } : null,
    savedCount: world.savedCount,
    wordCount: WORD_SET.size,
    goldenTiles: golden,
    lastSubmit: world.lastSubmit ? { ...world.lastSubmit } : null,
    muted: world.muted,
  };
}

function refreshDiagnostics() {
  window.__GAME_DIAGNOSTICS__ = snapshot();
}

// --- shot mode: one frozen frame, no loop, no sound -----------------------
if (shotName) {
  world = buildShot(shotName, seed);
  draw(ctx, world);
  refreshDiagnostics();
} else {
  // --- live mode ----------------------------------------------------------
  const audio = createAudio(world);
  attachInput(canvas, world, audio);
  window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
  window.addEventListener('keydown', () => audio.unlock(), { once: true });

  let lastLevel = world.level;
  let lastMode = world.mode;
  let lastTime = performance.now();
  let accumulator = 0;
  const STEP = 1 / 60;

  function frame(now) {
    const dt = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;
    accumulator += dt;
    while (accumulator >= STEP) {
      update(world, STEP);
      accumulator -= STEP;
    }
    // Sound follows state changes, not the world itself.
    if (world.level > lastLevel) {
      audio.levelUp();
      lastLevel = world.level;
    }
    if (world.mode === 'over' && lastMode !== 'over') audio.gameOver();
    if (world.mode === 'playing' && lastMode !== 'playing') lastLevel = world.level;
    lastMode = world.mode;
    draw(ctx, world);
    refreshDiagnostics();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // --- test hooks (used by the scripted playtest, never by players) ------
  window.__GAME_TEST_HOOKS__ = {
    seed(s) {
      const fresh = createWorld(s);
      replaceWorld(world, fresh);
      lastLevel = 1;
      lastMode = world.mode;
    },
    setState(name) {
      if (name === 'title') {
        const fresh = createWorld(world.seed);
        replaceWorld(world, fresh);
      } else if (name === 'playing') {
        startGame(world);
      } else if (name === 'over') {
        const over = buildShot('gameover', world.seed);
        replaceWorld(world, over);
      } else {
        throw new Error(`unknown state: ${name}`);
      }
      lastLevel = world.level;
      lastMode = world.mode;
      refreshDiagnostics();
    },
    state: snapshot,
    // Letters currently on the board (settled + falling, unused only).
    letters() {
      const out = [];
      for (const stack of world.columns) for (const t of stack) if (!t.used) out.push(t.letter);
      for (const t of world.falling) if (!t.used) out.push(t.letter);
      return out;
    },
    // Type a word through the real keyboard path, letter by letter.
    typeWord(str) {
      for (const ch of str) applyKey(world, ch, audio);
      return typedWord(world);
    },
    press(key) {
      return applyKey(world, key, audio);
    },
    restart() {
      restart(world);
    },
    // First short word whose letters are all on the board right now.
    isWord(w) {
      return isWord(w);
    },
    // Mark the tile the next typed letter would take as golden (3x value).
    markGolden(letter) {
      const tile = findTileForLetter(world, letter);
      if (!tile) return false;
      tile.golden = true;
      tile.value = letterValue(letter) * CONFIG.goldenMultiplier;
      return true;
    },
    // Un-mark every golden tile (test isolation between checks).
    clearGolden() {
      let n = 0;
      const fix = (t) => {
        if (t.golden) { t.golden = false; t.value = letterValue(t.letter); n++; }
      };
      for (const stack of world.columns) for (const t of stack) fix(t);
      for (const t of world.falling) fix(t);
      return n;
    },
    // Override the level's target word (test only).
    setTarget(word, bonus) {
      world.target = { word, bonus };
      return world.target;
    },
    // Jump the run to a level/word count (test only): the milestone check
    // needs level 5 + 29 words without playing 29 words by hand.
    setProgress(level, wordsDone) {
      world.level = level;
      world.wordsDone = wordsDone;
      world.theme = themeForLevel(level);
      return { level: world.level, words: world.wordsDone, theme: world.theme.name };
    },
    // First playable word whose letters are all different, so one golden
    // tile's 3x can be predicted exactly in the score check.
    findDistinctWord() {
      const counts = new Map();
      const add = (letter) => counts.set(letter, (counts.get(letter) || 0) + 1);
      for (const stack of world.columns) for (const t of stack) if (!t.used) add(t.letter);
      for (const t of world.falling) if (!t.used) add(t.letter);
      for (const word of WORDS) {
        if (word.length < 3 || word.length > 5) continue;
        if (new Set(word).size !== word.length) continue;
        const need = new Map();
        for (const ch of word) need.set(ch, (need.get(ch) || 0) + 1);
        let ok = true;
        for (const [ch, n] of need) if ((counts.get(ch) || 0) < n) { ok = false; break; }
        if (ok) return word;
      }
      return null;
    },
    findPlayableWord() {
      const counts = new Map();
      const add = (letter) => counts.set(letter, (counts.get(letter) || 0) + 1);
      for (const stack of world.columns) for (const t of stack) if (!t.used) add(t.letter);
      for (const t of world.falling) if (!t.used) add(t.letter);
      for (const word of WORDS) {
        if (word.length < 3 || word.length > 5) continue;
        const need = new Map();
        for (const ch of word) need.set(ch, (need.get(ch) || 0) + 1);
        let ok = true;
        for (const [ch, n] of need) if ((counts.get(ch) || 0) < n) { ok = false; break; }
        if (ok) return word;
      }
      return null;
    },
    // Force the losing state: fill column 4 to the danger line.
    forceGameOver() {
      const col = 3;
      const letters = 'ETAOINS';
      while (world.columns[col].length < 7) {
        const i = world.columns[col].length;
        world.columns[col].push({
          id: 990000 + i,
          letter: letters[i % letters.length],
          value: 1,
          col,
          y: 0,
          animY: 0,
          falling: false,
          used: false,
        });
      }
      world.mode = 'over';
      world.over = {
        cause: 'Column 4 reached the danger line',
        tip: 'Tip: clear a column early — short words buy time.',
      };
      if (world.score > world.bestScore) world.bestScore = world.score;
      try {
        localStorage.setItem('wordkeeper-best', String(world.bestScore));
      } catch {
        // Storage unavailable — the run still counts.
      }
      refreshDiagnostics();
    },
  };
}

// Swap every field of `target` for `source`'s, keeping the same object
// identity so input handlers and the loop keep working.
function replaceWorld(target, source) {
  for (const key of Object.keys(target)) delete target[key];
  Object.assign(target, source);
}
