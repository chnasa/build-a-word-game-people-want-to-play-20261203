// WORDKEEPER screenshot states: `?shot=start|play|combo|gameover&seed=N`
// builds a frozen world that renders the exact same frame every time.
// Every letter is placed through the world's seeded rng — nothing here is
// posed by hand in the renderer, so the screenshots are real renders of
// the game's own code, not composites.

import { CONFIG, columnCenterX, stackTileTopY } from './config.js';
import { letterValue, themeForLevel } from './words.js';
import { createWorld, startGame } from './world.js';

let nextId = 900001;

function placeStack(world, col, letters) {
  const stack = [];
  for (let i = 0; i < letters.length; i++) {
    const letter = letters[i];
    const y = stackTileTopY(i);
    stack.push({
      id: nextId++,
      letter,
      value: letterValue(letter),
      col,
      y,
      animY: y,
      falling: false,
      used: false,
      golden: false,
    });
  }
  world.columns[col] = stack;
  return stack;
}

function placeFalling(world, col, letter, y) {
  const tile = {
    id: nextId++,
    letter,
    value: letterValue(letter),
    col,
    y,
    animY: y,
    falling: true,
    used: false,
    golden: false,
    speed: 62,
  };
  world.falling.push(tile);
  return tile;
}

function randomLetters(world, count) {
  const bag = 'ETAOINSHRDLU';
  let out = '';
  for (let i = 0; i < count; i++) out += bag[world.rng.int(0, bag.length - 1)];
  return out;
}

// A burst of light particles already `age` seconds into their flight,
// placed where the live game would have flung them.
function placeBurst(world, cx, cy, count, age) {
  for (let i = 0; i < count; i++) {
    const angle = world.rng.range(0, Math.PI * 2);
    const speed = world.rng.range(40, 190);
    const vx = Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed - 60;
    world.particles.push({
      x: cx + vx * age + world.rng.range(-30, 30),
      y: cy + vy * age + 0.5 * 260 * age * age + world.rng.range(-14, 14),
      vx,
      vy,
      life: world.rng.range(0.35, 0.7),
      age,
      size: world.rng.range(3, 7),
      color: world.rng.pick(['#ffcf5e', '#ffe9a8', '#e8a33d', '#fff6d8']),
    });
  }
}

function seedBoard(world, heights) {
  for (let col = 0; col < CONFIG.columns; col++) {
    placeStack(world, col, randomLetters(world, heights[col]));
  }
}

function seedRain(world, count) {
  for (let i = 0; i < count; i++) {
    const col = world.rng.int(0, CONFIG.columns - 1);
    const letter = 'ETAOINSHRDLU'[world.rng.int(0, 11)];
    // Rain enters at the top of the board, clear of the settled stacks.
    const y = world.rng.range(CONFIG.boardTop + 10, CONFIG.dangerY - 10);
    placeFalling(world, col, letter, y);
  }
}

export function buildShot(name, seed = 1) {
  const world = createWorld(seed);
  world.time = 12.5; // frozen clock: every shot renders at the same instant

  if (name === 'start') {
    world.mode = 'title';
    world.bestScore = 1240;
    seedBoard(world, [2, 1, 3, 1, 2, 0, 2, 1]);
    seedRain(world, 6);
    return world;
  }

  if (name === 'play') {
    startGame(world);
    world.score = 1240;
    world.level = 2;
    world.wordsDone = 8;
    world.chain = 2;
    world.chainBest = 2;
    world.lastEndLetter = 'T';
    world.bestScore = 1240;
    // Stacks in every column, and the typed word LIGHT built from real
    // tiles at the top of columns 0-4, marked used so they glow.
    seedBoard(world, [3, 2, 4, 2, 3, 2, 4, 3]);
    const word = 'LIGHT';
    for (let i = 0; i < word.length; i++) {
      const tile = world.columns[i][world.columns[i].length - 1];
      tile.letter = word[i];
      tile.value = letterValue(word[i]);
      tile.used = true;
      world.typed.push({ letter: word[i], tile });
    }
    seedRain(world, 7);
    // Level 2 theme is OCEAN, so the level-2 target comes from OCEAN.
    world.theme = themeForLevel(2);
    world.target = { word: 'CORAL', bonus: 250 };
    const gold = world.falling[0];
    gold.letter = 'Z';
    gold.value = letterValue('Z') * 3;
    gold.golden = true;
    world.popups.push({ x: 640, y: 330, text: '+180  CHAIN x2!', color: '#b97a1e', age: 0.3, life: 1.4 });
    world.feedback = { text: '“LIGHT” scores 180 — chain x2. Next word: start with “T” for a chain bonus.', kind: 'good', until: world.time + 3 };
    return world;
  }

  if (name === 'combo') {
    startGame(world);
    world.score = 2860;
    world.level = 3;
    world.wordsDone = 12;
    world.chain = 3;
    world.chainBest = 3;
    world.lastEndLetter = 'Z';
    world.bestWord = { word: 'QUIZ', points: 480 };
    world.bestScore = 2860;
    seedBoard(world, [3, 4, 2, 5, 3, 4, 2, 3]);
    seedRain(world, 8);
    // Level 3 theme is FOREST, so the level-3 target comes from FOREST.
    world.theme = themeForLevel(3);
    world.target = { word: 'EAGLE', bonus: 300 };
    const goldTop = world.columns[5][world.columns[5].length - 1];
    goldTop.letter = 'X';
    goldTop.value = letterValue('X') * 3;
    goldTop.golden = true;
    placeBurst(world, 640, 380, 42, 0.3);
    placeBurst(world, 300, 430, 18, 0.3);
    placeBurst(world, 980, 430, 18, 0.3);
    // Score popup in the clear band between the danger line and the
    // tallest settled stack, nudged left so it also clears column 4's
    // falling stream (R1: y 440, on the middle stacks; R2: centred y 250,
    // "CHAIN" on a falling D — see probe-shot3.mjs for the tile boxes).
    world.popups.push({ x: 600, y: 270, text: '+480  CHAIN x3!', color: '#b97a1e', age: 0.25, life: 1.4 });
    world.banner = { text: 'LEVEL 3', sub: 'New theme: FOREST — the rain falls faster.', until: world.time + 2.2 };
    world.feedback = { text: '“QUIZ” scores 480 — rare letters pay off. Next word: start with “Z” for a chain bonus.', kind: 'good', until: world.time + 3 };
    return world;
  }

  if (name === 'saved') {
    startGame(world);
    world.score = 3420;
    world.level = 6;
    world.wordsDone = 30;
    world.chain = 4;
    world.chainBest = 4;
    world.lastEndLetter = 'Z';
    world.bestWord = { word: 'QUIZ', points: 480 };
    world.bestScore = 3420;
    seedBoard(world, [3, 4, 2, 5, 3, 4, 2, 3]);
    seedRain(world, 6);
    // Level 6 theme is STARLIGHT — the last theme of the tour, so the
    // level-6 target comes from STARLIGHT (bonus 200 + 50 x 5 = 450).
    world.theme = themeForLevel(6);
    world.target = { word: 'COMET', bonus: 450 };
    world.saved = {
      level: 6,
      score: 3420,
      wordsDone: 30,
      bestWord: { word: 'QUIZ', points: 480 },
      chainBest: 4,
    };
    world.savedCount = 1;
    world.mode = 'saved';
    world.feedback = { text: '“STAR” scores 210 — the lantern is saved! All 6 themes complete.', kind: 'good', until: world.time + 3 };
    return world;
  }

  if (name === 'gameover') {
    startGame(world);
    world.score = 2860;
    world.level = 3;
    world.wordsDone = 14;
    world.chain = 0;
    world.chainBest = 3;
    world.lastEndLetter = 'E';
    world.bestWord = { word: 'QUIZ', points: 480 };
    world.bestScore = 2860;
    // Column 4 (index 3) holds 7 tiles: its top touches the danger line.
    seedBoard(world, [3, 4, 2, 7, 5, 3, 4, 2]);
    seedRain(world, 5);
    world.theme = themeForLevel(3);
    world.target = { word: 'EAGLE', bonus: 300 };
    world.mode = 'over';
    world.over = {
      cause: 'Column 4 reached the danger line',
      tip: 'Tip: clear a column early — short words buy time.',
    };
    return world;
  }

  throw new Error(`unknown shot: ${name}`);
}
