// WORDKEEPER input: keyboard and mouse both drive the same intents, so a
// player who clicks a tile types exactly the same letter as one who
// presses its key. `applyKey` is the single pure entry point; the DOM
// listeners below only translate events into it.

import { CONFIG, columnWidth } from './config.js';
import { eraseLetter, restart, startGame, submitWord, typeLetter } from './world.js';

// One key press, one intent. Returns a short name of what happened, so the
// playtest bot and the sound layer can react without re-reading the world.
export function applyKey(world, key, audio) {
  // Mute is Escape, NOT M: every letter key must reach typeLetter, and M
  // is a letter (MIND, GAME, MUSIC…). Muting on M made every M-word
  // untypeable by keyboard — the typed buffer filled with the word minus
  // its M and every later submit was rejected (probe-full, 3 Des 2026).
  if (key === 'Escape') {
    audio?.toggleMute();
    return 'mute';
  }
  if (world.mode === 'title') {
    if (key === 'Enter' || key === ' ') {
      startGame(world);
      audio?.startJingle();
      return 'start';
    }
    return 'none';
  }
  if (world.mode === 'over') {
    if (key === 'r' || key === 'R' || key === 'Enter') {
      restart(world);
      audio?.startJingle();
      return 'restart';
    }
    return 'none';
  }
  if (world.mode === 'saved') {
    // The lantern is saved: ENTER keeps playing endless from this exact
    // board, R starts a fresh run. Anything else waits on the victory
    // screen — the world is frozen until the player chooses.
    if (key === 'Enter' || key === ' ') {
      world.mode = 'playing';
      audio?.startJingle();
      return 'continue';
    }
    if (key === 'r' || key === 'R') {
      restart(world);
      audio?.startJingle();
      return 'restart';
    }
    return 'none';
  }
  // Playing.
  if (key === 'Enter') {
    const result = submitWord(world);
    if (result?.ok) audio?.goodWord(result.chain);
    else if (result) audio?.badWord();
    return result?.ok ? 'word' : 'reject';
  }
  if (key === 'Backspace') {
    eraseLetter(world);
    audio?.tick(0.7);
    return 'erase';
  }
  if (/^[a-zA-Z]$/.test(key)) {
    const ok = typeLetter(world, key.toUpperCase());
    if (ok) audio?.tick(1);
    else audio?.badWord();
    return ok ? 'type' : 'reject';
  }
  return 'none';
}

// Clicking a tile types its letter; clicking the start / restart panels
// and the mute corner does what those buttons say.
export function applyClick(world, x, y, audio) {
  const W = CONFIG.width;
  const H = CONFIG.height;
  // Mute corner, top right.
  if (x >= W - 64 && x <= W - 16 && y >= 12 && y <= 60) {
    audio?.toggleMute();
    return 'mute';
  }
  if (world.mode === 'title') {
    if (x >= W / 2 - 190 && x <= W / 2 + 190 && y >= H / 2 + 96 && y <= H / 2 + 156) {
      startGame(world);
      audio?.startJingle();
      return 'start';
    }
    return 'none';
  }
  if (world.mode === 'over') {
    restart(world);
    audio?.startJingle();
    return 'restart';
  }
  if (world.mode === 'saved') {
    // A click on the victory screen keeps playing endless.
    world.mode = 'playing';
    audio?.startJingle();
    return 'continue';
  }
  // Playing: hit-test the board for a tile under the click.
  const col = Math.floor((x - CONFIG.boardLeft) / columnWidth());
  if (col < 0 || col >= CONFIG.columns || y < CONFIG.boardTop || y > CONFIG.boardFloor) return 'none';
  const stack = world.columns[col];
  for (let i = 0; i < stack.length; i++) {
    const tile = stack[i];
    if (y >= tile.y && y <= tile.y + CONFIG.tileHeight) {
      if (!tile.used) {
        const ok = typeLetter(world, tile.letter);
        if (ok) audio?.tick(1);
        return ok ? 'type' : 'reject';
      }
      return 'none';
    }
  }
  for (const tile of world.falling) {
    if (tile.col === col && y >= tile.y && y <= tile.y + CONFIG.tileHeight) {
      if (!tile.used) {
        const ok = typeLetter(world, tile.letter);
        if (ok) audio?.tick(1);
        return ok ? 'type' : 'reject';
      }
      return 'none';
    }
  }
  return 'none';
}

export function attachInput(canvas, world, audio) {
  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const action = applyKey(world, event.key, audio);
    if (action !== 'none') event.preventDefault();
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * CONFIG.width;
    const y = ((event.clientY - rect.top) / rect.height) * CONFIG.height;
    applyClick(world, x, y, audio);
  });
}
