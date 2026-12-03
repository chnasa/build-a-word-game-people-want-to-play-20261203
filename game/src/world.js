// WORDKEEPER world: falling letters, stacked columns, typed words,
// scoring, chains, levels and the danger line. Pure state + rules — no
// drawing and no sound here, so the same world can run live in the browser
// or frozen for a screenshot.

import { CONFIG, columnCenterX, stackTileTopY } from './config.js';
import { makeRng } from './random.js';
import { SPAWN_WEIGHTS, THEMES, isWord, letterValue, themeForLevel } from './words.js';

let nextTileId = 1;

function makeTile(letter, col, y, falling, golden = false) {
  return {
    id: nextTileId++,
    letter,
    value: letterValue(letter) * (golden ? CONFIG.goldenMultiplier : 1),
    col,
    y,
    falling,
    used: false,
    golden,
    // Settle animation: a settled tile eases from its landing y to its
    // stack slot over a few frames (visual only, never affects logic).
    animY: y,
  };
}

export function fallSpeedForLevel(level) {
  return CONFIG.fallSpeedBase * Math.pow(CONFIG.fallSpeedPerLevel, level - 1);
}

export function spawnIntervalForLevel(level) {
  return CONFIG.spawnIntervalBase * Math.pow(CONFIG.spawnIntervalPerLevel, level - 1);
}

// A fresh world. `seed` drives every letter the rain ever drops.
export function createWorld(seed = 1) {
  const rng = makeRng(seed);
  const world = {
    seed,
    rng,
    mode: 'title', // title | playing | saved | over
    time: 0,
    frame: 0,
    score: 0,
    level: 1,
    wordsDone: 0,
    chain: 0,
    chainBest: 0,
    lastEndLetter: '',
    bestWord: { word: '', points: 0 },
    bestScore: loadBestScore(),
    columns: Array.from({ length: CONFIG.columns }, () => []),
    falling: [],
    typed: [], // { letter, tile } in typed order
    feedback: { text: '', kind: 'hint', until: 0 },
    particles: [],
    popups: [],
    banner: null, // { text, sub, until }
    target: null, // { word, bonus } — one per level, from the level's theme
    theme: null, // { name, words } — the level's theme (see words.js THEMES)
    lastSubmit: null, // { word, points, chain, targetBonus } — last scored word
    trauma: 0,
    spawnTimer: 900,
    over: null, // { cause, tip }
    saved: null, // { level, score, wordsDone, bestWord, chainBest } — the last milestone
    savedCount: 0, // lanterns saved this session; survives a restart, like bestScore
    muted: loadMuted(),
    startedAt: 0,
  };
  return world;
}

export function startGame(world) {
  world.mode = 'playing';
  world.time = 0;
  world.score = 0;
  world.level = 1;
  world.wordsDone = 0;
  world.chain = 0;
  world.chainBest = 0;
  world.lastEndLetter = '';
  world.bestWord = { word: '', points: 0 };
  world.columns = Array.from({ length: CONFIG.columns }, () => []);
  world.falling = [];
  world.typed = [];
  world.particles = [];
  world.popups = [];
  world.banner = null;
  world.target = null;
  world.lastSubmit = null;
  world.trauma = 0;
  world.spawnTimer = 900;
  world.over = null;
  world.saved = null; // a new run starts unsaved; savedCount survives (session badge)
  world.startedAt = world.time;
  // The board starts half-full, so the first word is a decision, not a
  // wait: 1-2 settled letters in every column plus a few already falling.
  for (let col = 0; col < CONFIG.columns; col++) {
    const settled = world.rng.int(1, 2);
    for (let i = 0; i < settled; i++) {
      const letter = nextLetter(world);
      const y = stackTileTopY(i);
      world.columns[col].push(makeTile(letter, col, y, false));
      world.columns[col][i].animY = y;
    }
  }
  for (let i = 0; i < 4; i++) {
    const col = world.rng.int(0, CONFIG.columns - 1);
    const tile = makeTile(nextLetter(world), col, world.rng.range(120, 300), true);
    tile.speed = fallSpeedForLevel(1) * world.rng.range(0.9, 1.1);
    world.falling.push(tile);
  }
  pickTarget(world);
  setFeedback(world, 'Type a word from the falling letters — ENTER to send it.', 'hint', 6);
}

// Pick the target word for the current level: a fresh word from this
// level's theme (never the same one twice running) with a bonus that
// grows with the level. The theme itself changes with the level, so the
// goal — and the HUD label — changes every level, in the same mode.
function pickTarget(world) {
  world.theme = themeForLevel(world.level);
  let word = world.rng.pick(world.theme.words);
  for (let tries = 0; tries < 3 && world.target && word === world.target.word; tries++) {
    word = world.rng.pick(world.theme.words);
  }
  const bonus = CONFIG.targetBonusBase + CONFIG.targetBonusPerLevel * (world.level - 1);
  world.target = { word, bonus };
}

// Is there already a golden tile on the board? At most one at a time,
// so the 3x tile stays a treat, not the whole game.
function hasGoldenTile(world) {
  for (const stack of world.columns) for (const tile of stack) if (tile.golden) return true;
  for (const tile of world.falling) if (tile.golden) return true;
  return false;
}

// ---- letters ------------------------------------------------------------

// Pick the next falling letter. Rare letters get a little more common as
// the level rises, so higher levels pay better for the same risk.
function nextLetter(world) {
  const weights = SPAWN_WEIGHTS.map(([letter, weight]) => {
    const rare = letterValue(letter) >= 5;
    const boost = rare ? 1 + (world.level - 1) * 0.5 : 1;
    return [letter, weight * boost];
  });
  return world.rng.weighted(weights);
}

function spawnLetter(world) {
  const col = world.rng.int(0, CONFIG.columns - 1);
  const letter = nextLetter(world);
  const golden = !hasGoldenTile(world) && world.rng.chance(CONFIG.goldenSpawnChance);
  const tile = makeTile(letter, col, CONFIG.boardTop - CONFIG.tileHeight, true, golden);
  tile.speed = fallSpeedForLevel(world.level) * world.rng.range(0.9, 1.1);
  world.falling.push(tile);
}

// Where a falling tile lands in its column: on the floor, or on the top
// settled tile of that column.
function landingY(world, col) {
  const stack = world.columns[col];
  if (stack.length === 0) return CONFIG.boardFloor - CONFIG.tileHeight;
  return stackTileTopY(stack.length - 1) - CONFIG.tileHeight - CONFIG.tileGap;
}

function settleTile(world, tile) {
  tile.falling = false;
  tile.y = landingY(world, tile.col);
  tile.animY = tile.y;
  world.columns[tile.col].push(tile);
  // A column that reaches the danger line ends the run.
  if (stackTileTopY(world.columns[tile.col].length - 1) <= CONFIG.dangerY) {
    endGame(world, `Column ${tile.col + 1} reached the danger line`);
  }
}

// ---- typing --------------------------------------------------------------

// The first unused tile on the board carrying this letter: settled tiles
// first (lowest first, they are the ones about to kill you), then falling.
export function findTileForLetter(world, ch) {
  for (let col = 0; col < CONFIG.columns; col++) {
    const stack = world.columns[col];
    for (let i = 0; i < stack.length; i++) {
      const tile = stack[i];
      if (tile.letter === ch && !tile.used) return tile;
    }
  }
  let best = null;
  for (const tile of world.falling) {
    if (tile.letter === ch && !tile.used && (!best || tile.y > best.y)) best = tile;
  }
  return best;
}

export function typedWord(world) {
  return world.typed.map((t) => t.letter).join('');
}

export function typeLetter(world, ch) {
  if (world.mode !== 'playing') return false;
  if (world.typed.length >= CONFIG.maxWordLength) {
    setFeedback(world, `Words are at most ${CONFIG.maxWordLength} letters — press ENTER.`, 'bad', 2);
    world.trauma = Math.min(1, world.trauma + 0.15);
    return false;
  }
  const tile = findTileForLetter(world, ch);
  if (!tile) {
    setFeedback(world, `No “${ch}” on the board yet — wait for the rain.`, 'bad', 2);
    world.trauma = Math.min(1, world.trauma + CONFIG.traumaOnInvalid);
    return false;
  }
  tile.used = true;
  world.typed.push({ letter: ch, tile });
  return true;
}

export function eraseLetter(world) {
  const last = world.typed.pop();
  if (last) last.tile.used = false;
  return !!last;
}

function clearTyped(world) {
  for (const entry of world.typed) entry.tile.used = false;
  world.typed = [];
}

// ---- scoring -------------------------------------------------------------

// Score from the tiles actually used — a golden tile's value is already
// 3x its letter, so it pays triple here without a special case.
function scoreForWord(typed, chain) {
  let base = 0;
  for (const entry of typed) base += entry.tile.value;
  const word = typed.map((t) => t.letter).join('');
  const lengthMult = CONFIG.lengthMultiplier[word.length] ?? 1;
  const chainMult = 1 + CONFIG.chainStepBonus * Math.max(0, chain - 1);
  return Math.round(base * lengthMult * chainMult);
}

export function submitWord(world) {
  if (world.mode !== 'playing') return null;
  const word = typedWord(world);
  if (word.length < CONFIG.minWordLength) {
    setFeedback(world, `“${word || '…'}” is too short — words need ${CONFIG.minWordLength}+ letters.`, 'bad', 2.5);
    world.trauma = Math.min(1, world.trauma + CONFIG.traumaOnInvalid);
    return { ok: false, reason: 'too-short' };
  }
  if (!isWord(word)) {
    setFeedback(world, `“${word}” is not in the keeper's book — try another word.`, 'bad', 2.5);
    world.trauma = Math.min(1, world.trauma + CONFIG.traumaOnInvalid);
    return { ok: false, reason: 'not-a-word' };
  }

  // Chain-link: a word that starts with the last letter of the previous
  // word keeps the chain alive and pays a growing bonus.
  const chained = world.lastEndLetter !== '' && word[0] === world.lastEndLetter;
  world.chain = chained ? world.chain + 1 : 1;
  world.chainBest = Math.max(world.chainBest, world.chain);
  const points = scoreForWord(world.typed, world.chain);

  // Target word: spelling this level's target pays its bonus on top, then
  // a fresh target is drawn so the HUD always shows a live goal.
  let targetBonus = 0;
  let hitTarget = false;
  if (world.target && word === world.target.word) {
    targetBonus = world.target.bonus;
    hitTarget = true;
  }
  const total = points + targetBonus;
  world.score += total;
  world.wordsDone += 1;
  world.lastEndLetter = word[word.length - 1];
  if (total > world.bestWord.points) world.bestWord = { word, points: total };
  world.lastSubmit = { word, points: total, chain: world.chain, targetBonus };

  // The word's tiles burst into light and leave the board.
  const usedTiles = world.typed.map((t) => t.tile);
  for (const tile of usedTiles) burstTile(world, tile);
  removeTiles(world, usedTiles);
  world.typed = [];

  const chainText = world.chain >= 2 ? `  CHAIN x${world.chain}!` : '';
  // Score popup floats in the clear band between the danger line and the
  // tallest settled stack, nudged left of centre so it clears the falling
  // stream in column 4 too (R2: centred y 250 put "CHAIN" on a falling D
  // in shot 3 — probe-shot3.mjs measures the exact tile boxes).
  addPopup(world, CONFIG.width / 2 - 40, 270, `+${total}${chainText}${hitTarget ? '  TARGET!' : ''}`, '#b97a1e');
  setFeedback(
    world,
    `“${word}” scores ${total}${hitTarget ? ` — TARGET BONUS +${targetBonus}!` : ''}${world.chain >= 2 ? ` — chain x${world.chain}` : ''}. ${nextHint(world)}`,
    'good',
    3,
  );
  world.trauma = Math.min(1, world.trauma + CONFIG.traumaOnWord);

  // Every 6 valid words the rain gets faster and heavier — and the theme
  // changes, so the next level reads as a new place, not just a faster one.
  if (world.wordsDone % CONFIG.wordsPerLevel === 0) {
    world.level += 1;
    world.banner = {
      text: `LEVEL ${world.level}`,
      sub: `New theme: ${themeForLevel(world.level).name} — the rain falls faster.`,
      until: world.time + 2.2,
    };
    pickTarget(world);
    // Milestone: a level that is a multiple of the theme count completes
    // one full tour of the themes — the lantern is SAVED. The game pauses
    // on the victory screen; ENTER keeps playing endless from here.
    if (world.level % THEMES.length === 0) {
      world.saved = {
        level: world.level,
        score: world.score,
        wordsDone: world.wordsDone,
        bestWord: { ...world.bestWord },
        chainBest: world.chainBest,
      };
      world.savedCount += 1;
      world.mode = 'saved';
    }
  }
  if (hitTarget) pickTarget(world);
  return { ok: true, word, points: total, chain: world.chain, targetBonus };
}

function nextHint(world) {
  if (world.lastEndLetter === '') return 'Any word works.';
  return `Next word: start with “${world.lastEndLetter}” for a chain bonus.`;
}

function removeTiles(world, tiles) {
  const gone = new Set(tiles.map((t) => t.id));
  for (let col = 0; col < CONFIG.columns; col++) {
    world.columns[col] = world.columns[col].filter((t) => !gone.has(t.id));
  }
  world.falling = world.falling.filter((t) => !gone.has(t.id));
}

// ---- effects --------------------------------------------------------------

function burstTile(world, tile) {
  const cx = columnCenterX(tile.col);
  const cy = tile.y + CONFIG.tileHeight / 2;
  for (let i = 0; i < 10; i++) {
    const angle = world.rng.range(0, Math.PI * 2);
    const speed = world.rng.range(40, 190);
    world.particles.push({
      x: cx + world.rng.range(-30, 30),
      y: cy + world.rng.range(-14, 14),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      life: world.rng.range(0.35, 0.7),
      age: 0,
      size: world.rng.range(3, 7),
      color: world.rng.pick(['#ffcf5e', '#ffe9a8', '#e8a33d', '#fff6d8']),
    });
  }
}

function addPopup(world, x, y, text, color) {
  world.popups.push({ x, y, text, color, age: 0, life: 1.4 });
}

// ---- game over ------------------------------------------------------------

function endGame(world, cause) {
  if (world.mode === 'over') return;
  world.mode = 'over';
  world.trauma = CONFIG.traumaOnGameOver;
  clearTyped(world);
  const tip = world.score < 200
    ? 'Tip: short words clear tiles fast — send a 3-letter word early.'
    : 'Tip: chain words by their last letter to outrun the rain.';
  world.over = { cause, tip };
  if (world.score > world.bestScore) {
    world.bestScore = world.score;
    saveBestScore(world.bestScore);
  }
}

export function restart(world) {
  startGame(world);
}

// ---- update ---------------------------------------------------------------

export function update(world, dt) {
  world.time += dt;
  world.frame += 1;
  world.trauma = Math.max(0, world.trauma - CONFIG.shakeDecay * dt);

  // Feedback and banners expire on their own clock.
  if (world.feedback.until > 0 && world.time > world.feedback.until) {
    world.feedback = { text: '', kind: 'hint', until: 0 };
  }
  if (world.banner && world.time > world.banner.until) world.banner = null;

  // Particles and popups age out.
  for (const p of world.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
  }
  world.particles = world.particles.filter((p) => p.age < p.life);
  for (const p of world.popups) p.age += dt;
  world.popups = world.popups.filter((p) => p.age < p.life);

  // The world is frozen in 'saved' and 'over' alike: the rain stops, no
  // new letters spawn, the score stands — only the overlay speaks.
  if (world.mode !== 'playing') return;

  // Spawn the rain.
  world.spawnTimer -= dt * 1000;
  if (world.spawnTimer <= 0) {
    spawnLetter(world);
    world.spawnTimer = spawnIntervalForLevel(world.level) * world.rng.range(0.85, 1.15);
  }

  // Falling letters drop and settle on their column.
  for (const tile of [...world.falling]) {
    tile.y += tile.speed * dt;
    if (tile.y >= landingY(world, tile.col)) {
      world.falling.splice(world.falling.indexOf(tile), 1);
      settleTile(world, tile);
      if (world.mode === 'over') return;
    }
  }

  // Settled tiles ease into their stack slots after a word clears tiles
  // below them (visual only).
  for (let col = 0; col < CONFIG.columns; col++) {
    const stack = world.columns[col];
    for (let i = 0; i < stack.length; i++) {
      const tile = stack[i];
      const target = stackTileTopY(i);
      tile.animY += (target - tile.animY) * Math.min(1, dt * 14);
      tile.y = tile.animY;
    }
  }
}

export function setFeedback(world, text, kind, seconds) {
  world.feedback = { text, kind, until: world.time + seconds };
}

// ---- persistence (guarded: the game must run even without storage) --------

function loadBestScore() {
  try {
    const raw = localStorage.getItem('wordkeeper-best');
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(score) {
  try {
    localStorage.setItem('wordkeeper-best', String(score));
  } catch {
    // No storage available — the run still counts, it just is not kept.
  }
}

function loadMuted() {
  try {
    return localStorage.getItem('wordkeeper-muted') === '1';
  } catch {
    return false;
  }
}

export function saveMuted(muted) {
  try {
    localStorage.setItem('wordkeeper-muted', muted ? '1' : '0');
  } catch {
    // Ignore: mute still applies for this session.
  }
}

// How full the board is (0..1) — the lantern dims as the stacks rise.
export function boardFullness(world) {
  let tiles = 0;
  for (const stack of world.columns) tiles += stack.length;
  const capacity = CONFIG.columns * 6;
  return Math.min(1, tiles / capacity);
}
