// WORDKEEPER — tuning constants. One place holds every number the world
// and the renderer agree on, so the board geometry never drifts between
// logic and drawing.

export const CONFIG = {
  // Canvas the game draws into (CSS scales it to the window).
  width: 1280,
  height: 720,

  // The board: 8 columns where letters fall and stack.
  columns: 8,
  boardLeft: 90,
  boardRight: 1190,
  boardTop: 104,
  boardFloor: 540,
  dangerY: 208,

  // One letter tile. Stack pitch is height + gap; a column dies at 7 tiles.
  tileWidth: 96,
  tileHeight: 46,
  tileGap: 6,

  // Typing bar at the bottom of the screen.
  typeBarY: 566,
  typeTileSize: 62,

  // Falling-letter pacing. Each level multiplies fall speed and tightens
  // the spawn gap; a level is earned every WORDS_PER_LEVEL valid words.
  fallSpeedBase: 58,
  fallSpeedPerLevel: 1.18,
  spawnIntervalBase: 1200,
  spawnIntervalPerLevel: 0.88,
  wordsPerLevel: 6,

  // Word rules.
  minWordLength: 3,
  maxWordLength: 8,

  // Score: letter values summed, then a length multiplier, then a chain
  // multiplier of 1 + 0.25 for every chain step past the first.
  lengthMultiplier: { 3: 1, 4: 1.25, 5: 1.5, 6: 2, 7: 2.5, 8: 3 },
  chainStepBonus: 0.25,

  // Target word: one per level, shown in the HUD; spelling it pays a
  // bonus that grows with the level (level 1: +200, level 2: +250, ...).
  targetBonusBase: 200,
  targetBonusPerLevel: 50,

  // Golden tile: a rare tile worth 3x its letter, drawn gold with a star.
  // At most one sits on the board at a time.
  goldenMultiplier: 3,
  goldenSpawnChance: 0.09,

  // Juice budgets (see game-feel-juice: small / medium / large tiers).
  traumaOnInvalid: 0.35,
  traumaOnWord: 0.25,
  traumaOnGameOver: 0.9,
  shakeDecay: 1.2,
};

// Column width and the x centre of a column, shared by world and render.
export function columnWidth() {
  return (CONFIG.boardRight - CONFIG.boardLeft) / CONFIG.columns;
}

export function columnCenterX(col) {
  return CONFIG.boardLeft + (col + 0.5) * columnWidth();
}

// Y of the top edge of a settled tile at stack position `index`
// (0 = bottom tile, sitting on the floor).
export function stackTileTopY(index) {
  const pitch = CONFIG.tileHeight + CONFIG.tileGap;
  return CONFIG.boardFloor - (index + 1) * pitch + CONFIG.tileGap;
}

// Palette: a bright parchment morning, so the frame is never a dark void.
export const PALETTE = {
  backgroundTop: '#f8ecd2',
  backgroundBottom: '#eed9ae',
  ink: '#2b2118',
  inkSoft: '#6b5636',
  hudPanel: '#fff8e6',
  hudLine: '#d9c08a',
  boardLine: '#cbb27f',
  danger: '#c0392b',
  dangerSoft: '#e8a49b',
  accent: '#e8a33d',
  accentDeep: '#b97a1e',
  lanternGlow: '#ffcf5e',
  tileCommon: '#fff3d6',
  tileCommonEdge: '#d9b96a',
  tileMid: '#ffd98a',
  tileMidEdge: '#c98f2b',
  tileRare: '#ff9d5c',
  tileRareEdge: '#c25e1e',
  tileUsed: '#ffe9a8',
  tileUsedEdge: '#e8a33d',
  tileGold: '#ffd94d',
  tileGoldEdge: '#a86f00',
  targetGold: '#8a6d00',
  typedEmpty: '#8a744a',
  feedbackGood: '#2e7d32',
  feedbackBad: '#c0392b',
  feedbackHint: '#6b5636',
  overlayPanel: '#fff8e6',
  overlayEdge: '#d9c08a',
};
