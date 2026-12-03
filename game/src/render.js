// WORDKEEPER renderer: one bright parchment screen — HUD, board, danger
// line, tiles, typed word, particles, and the title / game-over overlays.
// Everything is drawn from the world state, so a frozen world renders the
// exact same frame every time (what the screenshots rely on).

import { CONFIG, PALETTE, columnCenterX, columnWidth, stackTileTopY } from './config.js';
import { THEMES, WORD_SET } from './words.js';
import { boardFullness } from './world.js';

const FONT = "'Trebuchet MS', Verdana, sans-serif";

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Trauma shake: offset from layered sines of game time (deterministic),
// amplitude squared so small knocks barely move the frame.
function shakeOffset(world) {
  const s = world.trauma * world.trauma;
  if (s <= 0) return { x: 0, y: 0 };
  const t = world.time * 30;
  return {
    x: 12 * s * (0.6 * Math.sin(t * 1.1 + 1.7) + 0.4 * Math.sin(t * 2.3 + 3.4)),
    y: 8 * s * (0.6 * Math.sin(t * 1.3 + 2.3) + 0.4 * Math.sin(t * 1.9 + 4.6)),
  };
}

function tileColors(value) {
  if (value >= 5) return { fill: PALETTE.tileRare, edge: PALETTE.tileRareEdge };
  if (value >= 3) return { fill: PALETTE.tileMid, edge: PALETTE.tileMidEdge };
  return { fill: PALETTE.tileCommon, edge: PALETTE.tileCommonEdge };
}

function drawTile(ctx, x, y, letter, value, used, lift, golden) {
  const w = CONFIG.tileWidth;
  const h = CONFIG.tileHeight;
  const colors = tileColors(value);
  const yy = y - (lift || 0);
  ctx.save();
  // A golden tile glows gold and carries a star, so it reads as 3x at a
  // glance — never the same flat orange as a merely rare tile.
  ctx.shadowColor = golden ? 'rgba(200, 140, 0, 0.55)' : 'rgba(60, 35, 5, 0.25)';
  ctx.shadowBlur = golden ? 12 : 6;
  ctx.shadowOffsetY = 3;
  roundRectPath(ctx, x, yy, w, h, 9);
  ctx.fillStyle = golden ? PALETTE.tileGold : used ? PALETTE.tileUsed : colors.fill;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = golden ? 3.5 : used ? 3.5 : 2;
  ctx.strokeStyle = golden ? PALETTE.tileGoldEdge : used ? PALETTE.tileUsedEdge : colors.edge;
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 27px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, x + w / 2, yy + h / 2 + 1);
  if (golden) {
    ctx.fillStyle = PALETTE.tileGoldEdge;
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('★', x + 7, yy + 13);
  }
  ctx.font = `bold 11px ${FONT}`;
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.textAlign = 'right';
  ctx.fillText(String(value), x + w - 7, yy + h - 8);
  ctx.restore();
}

function drawLantern(ctx, x, y, scale, glow) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (glow > 0.02) {
    const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, 46);
    grad.addColorStop(0, `rgba(255, 207, 94, ${0.75 * glow})`);
    grad.addColorStop(1, 'rgba(255, 207, 94, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 46, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#8a5a1e';
  ctx.fillRect(-3, -26, 6, 8);
  roundRectPath(ctx, -16, -18, 32, 40, 8);
  ctx.fillStyle = `rgba(255, 214, 110, ${0.55 + 0.45 * glow})`;
  ctx.fill();
  ctx.strokeStyle = '#5d3c14';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-16, -6);
  ctx.lineTo(16, -6);
  ctx.moveTo(-16, 8);
  ctx.lineTo(16, 8);
  ctx.stroke();
  ctx.fillStyle = '#5d3c14';
  ctx.fillRect(-18, 22, 36, 5);
  ctx.restore();
}

function drawBackground(ctx, world) {
  const grad = ctx.createLinearGradient(0, 0, 0, CONFIG.height);
  grad.addColorStop(0, PALETTE.backgroundTop);
  grad.addColorStop(1, PALETTE.backgroundBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
  // Faint ruled-paper dots so the frame feels full, not empty.
  ctx.fillStyle = 'rgba(180, 140, 70, 0.10)';
  for (let x = 40; x < CONFIG.width; x += 56) {
    for (let y = 120; y < CONFIG.height; y += 56) {
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawHud(ctx, world) {
  const W = CONFIG.width;
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fillRect(0, 0, W, 92);
  ctx.fillStyle = PALETTE.hudLine;
  ctx.fillRect(0, 92, W, 3);

  const fullness = boardFullness(world);
  drawLantern(ctx, 62, 48, 1.05, 1 - fullness * 0.75);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillText('WORDKEEPER', 96, 40);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = `italic 15px ${FONT}`;
  ctx.fillText('Keep the lantern lit — type words from the falling letters', 98, 70);

  // Score, big and central.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('SCORE', 640, 24);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText(String(world.score), 640, 58);

  // This level's target word, right under the score: the live goal.
  if (world.target) {
    ctx.fillStyle = PALETTE.targetGold;
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText(`★ TARGET: ${world.target.word}  +${world.target.bonus}`, 640, 84);
  }

  // Level, theme, chain and best on the right. The theme rides with the
  // level, so the HUD names the place this level is set in; the n/6 shows
  // how far through this tour of themes the run is (6/6 = lantern saved).
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = `bold 14px ${FONT}`;
  const themeProgress = ((world.level - 1) % THEMES.length) + 1;
  ctx.fillText(
    world.theme ? `LEVEL ${world.level} · ${world.theme.name} · ${themeProgress}/${THEMES.length}` : `LEVEL ${world.level}`,
    1080,
    30,
  );
  const chainText = world.chain >= 2 ? `CHAIN x${world.chain}` : world.chain === 1 ? 'CHAIN x1' : 'CHAIN —';
  ctx.fillStyle = world.chain >= 2 ? PALETTE.accentDeep : PALETTE.inkSoft;
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillText(chainText, 1080, 56);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillText(`BEST ${Math.max(world.bestScore, world.score)}`, 1080, 80);

  // Mute corner.
  ctx.textAlign = 'center';
  roundRectPath(ctx, W - 64, 12, 48, 48, 10);
  ctx.fillStyle = '#fff8e6';
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudLine;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(world.muted ? '✕' : '♪', W - 40, 38);

  // Saved badge: once the lantern has been saved this session, a gold
  // pill under the mute corner says so for the rest of the session.
  if (world.savedCount > 0) {
    roundRectPath(ctx, W - 122, 66, 106, 24, 12);
    ctx.fillStyle = PALETTE.tileGold;
    ctx.fill();
    ctx.strokeStyle = PALETTE.tileGoldEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#5d3c14';
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText('★ SAVED', W - 69, 79);
  }
}

function drawBoard(ctx, world) {
  const { boardLeft, boardRight, boardTop, boardFloor, dangerY } = CONFIG;
  // Board panel.
  roundRectPath(ctx, boardLeft - 14, boardTop - 12, boardRight - boardLeft + 28, boardFloor - boardTop + 24, 14);
  ctx.fillStyle = 'rgba(255, 248, 230, 0.55)';
  ctx.fill();
  ctx.strokeStyle = PALETTE.boardLine;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Column guides.
  ctx.strokeStyle = 'rgba(180, 140, 70, 0.18)';
  ctx.lineWidth = 1;
  for (let c = 1; c < CONFIG.columns; c++) {
    const x = boardLeft + c * columnWidth();
    ctx.beginPath();
    ctx.moveTo(x, boardTop);
    ctx.lineTo(x, boardFloor);
    ctx.stroke();
  }

  // Danger line.
  ctx.save();
  ctx.strokeStyle = PALETTE.danger;
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.moveTo(boardLeft, dangerY);
  ctx.lineTo(boardRight, dangerY);
  ctx.stroke();
  ctx.restore();

  // Settled stacks.
  for (let col = 0; col < CONFIG.columns; col++) {
    const stack = world.columns[col];
    for (let i = 0; i < stack.length; i++) {
      const tile = stack[i];
      const x = columnCenterX(col) - CONFIG.tileWidth / 2;
      drawTile(ctx, x, tile.y, tile.letter, tile.value, tile.used, tile.used ? 5 : 0, tile.golden);
    }
  }
  // Falling letters.
  for (const tile of world.falling) {
    const x = columnCenterX(tile.col) - CONFIG.tileWidth / 2;
    drawTile(ctx, x, tile.y, tile.letter, tile.value, tile.used, tile.used ? 5 : 0, tile.golden);
  }

  // Danger-line label last, so a falling tile never hides the warning.
  ctx.fillStyle = PALETTE.danger;
  ctx.font = `bold 14px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('⚠  DANGER LINE — a stack that touches it ends the run', boardLeft + 4, dangerY - 14);
}

function drawTypedWord(ctx, world) {
  const cx = CONFIG.width / 2;
  const size = CONFIG.typeTileSize;
  const gap = 8;
  const word = world.typed.map((t) => t.letter);
  const total = Math.max(word.length, 1) * (size + gap) - gap;
  let x = cx - total / 2;
  const y = CONFIG.typeBarY;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (word.length === 0 && world.mode === 'playing') {
    ctx.fillStyle = PALETTE.typedEmpty;
    ctx.font = `italic 24px ${FONT}`;
    ctx.fillText('type a word from the board…  (ENTER to send it)', cx, y + size / 2);
  } else if (word.length > 0) {
    for (const letter of word) {
      roundRectPath(ctx, x, y, size, size, 10);
      ctx.fillStyle = PALETTE.tileUsed;
      ctx.fill();
      ctx.strokeStyle = PALETTE.tileUsedEdge;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `bold 38px ${FONT}`;
      ctx.fillText(letter, x + size / 2, y + size / 2 + 2);
      x += size + gap;
    }
  }

  // Chain hint: what the next word should start with.
  if (world.mode === 'playing' && world.lastEndLetter) {
    ctx.fillStyle = PALETTE.accentDeep;
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillText(
      world.chain >= 2
        ? `Chain x${world.chain} — start the next word with “${world.lastEndLetter}” to keep it alive`
        : `Start the next word with “${world.lastEndLetter}” for a chain bonus`,
      cx,
      y + size + 24,
    );
  }

  // Feedback line under the typed word — only while playing; the title
  // and game-over overlays speak for themselves.
  if (world.mode === 'playing' && world.feedback.text) {
    ctx.fillStyle =
      world.feedback.kind === 'good'
        ? PALETTE.feedbackGood
        : world.feedback.kind === 'bad'
          ? PALETTE.feedbackBad
          : PALETTE.feedbackHint;
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText(world.feedback.text, cx, 692);
  }
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = `15px ${FONT}`;
  ctx.fillText('Type letters  •  ENTER sends the word  •  BACKSPACE erases  •  R restarts  •  ESC mutes  •  click a tile to type it  •  any column, each tile once per word', cx, 712);
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    const a = Math.max(0, 1 - p.age / p.life);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (0.5 + 0.5 * a), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPopups(ctx, world) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const p of world.popups) {
    const k = p.age / p.life;
    const a = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
    ctx.globalAlpha = Math.max(0, a);
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y - k * 46);
  }
  ctx.globalAlpha = 1;
}

function drawBanner(ctx, world) {
  if (!world.banner) return;
  const cx = CONFIG.width / 2;
  const k = Math.min(1, (world.banner.until - world.time) / 0.5);
  ctx.save();
  ctx.globalAlpha = Math.min(1, k * 2);
  // Solid pill at the top of the board, above every settled stack (a stack
  // tops out at y 182 only on its dying 7th tile), so the banner never
  // covers a letter. Falling tiles pass behind the pill, not through text.
  roundRectPath(ctx, cx - 250, 106, 500, 58, 14);
  ctx.fillStyle = PALETTE.overlayPanel;
  ctx.fill();
  ctx.strokeStyle = PALETTE.overlayEdge;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 32px ${FONT}`;
  ctx.fillText(world.banner.text, cx, 128);
  ctx.fillStyle = PALETTE.accentDeep;
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(world.banner.sub, cx, 152);
  ctx.restore();
}

// Decorative rain on the title screen: ghost letters drifting down in a
// loop, placed by a hash of their index and the frozen game time.
function drawTitleRain(ctx, world) {
  const letters = 'WORDKEEPERLIGHTCHAIN';
  for (let i = 0; i < 14; i++) {
    const h1 = Math.abs(Math.sin(i * 127.1 + 311.7)) % 1;
    const h2 = Math.abs(Math.sin(i * 269.5 + 183.3)) % 1;
    const col = Math.floor(h1 * CONFIG.columns);
    const speed = 26 + h2 * 30;
    const span = CONFIG.boardFloor - CONFIG.boardTop;
    const y = CONFIG.boardTop + (((world.time * speed + h2 * span) % span) + span) % span;
    const letter = letters[i % letters.length];
    ctx.globalAlpha = 0.35;
    drawTile(ctx, columnCenterX(col) - CONFIG.tileWidth / 2, y, letter, 1, false, 0);
  }
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(248, 236, 210, 0.82)';
  ctx.fillRect(0, 92, CONFIG.width, CONFIG.height - 92);
  const cx = CONFIG.width / 2;
  roundRectPath(ctx, cx - 330, 110, 660, 530, 18);
  ctx.fillStyle = PALETTE.overlayPanel;
  ctx.fill();
  ctx.strokeStyle = PALETTE.overlayEdge;
  ctx.lineWidth = 3;
  ctx.stroke();

  drawLantern(ctx, cx, 196, 1.5, 1);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 56px ${FONT}`;
  ctx.fillText('WORDKEEPER', cx, 268);
  ctx.fillStyle = PALETTE.accentDeep;
  ctx.font = `italic bold 20px ${FONT}`;
  ctx.fillText('Keep the lantern lit.', cx, 300);

  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText('Type words from the falling letters before the stacks reach the danger line.', cx, 344);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = `17px ${FONT}`;
  ctx.fillText('Chain words by their last letter for a bonus  •  rare letters (Q Z X J K) pay more', cx, 374);
  ctx.fillText('Every 6 words the rain falls faster  •  best score is kept on this machine', cx, 400);
  // The letter-picking rule, stated plainly: any column, any order, each
  // tile once per word — exactly what world.js findTileForLetter does.
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillText('Pick letters from any column, in any order — each tile once per word.', cx, 426);

  // Start button — its box matches input.js's click region.
  roundRectPath(ctx, cx - 190, 456, 380, 60, 14);
  ctx.fillStyle = PALETTE.accent;
  ctx.fill();
  ctx.strokeStyle = PALETTE.accentDeep;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fff8e6';
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText('▶  START  —  press ENTER', cx, 487);

  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = `bold 18px ${FONT}`;
  // The goal of the run, stated on the start screen: finish one full
  // tour of the 6 themes and the lantern is saved (level 6), then
  // endless play continues.
  ctx.fillStyle = PALETTE.accentDeep;
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillText('Save the lantern — complete all 6 themes.', cx, 540);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillText(`${WORD_SET.size.toLocaleString('en-US')} words • ${THEMES.length} themes — a new theme every level`, cx, 566);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = `15px ${FONT}`;
  ctx.fillText(`Themes: ${THEMES.map((t) => t.name).join('  ·  ')}`, cx, 590);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillText(world.bestScore > 0 ? `BEST SCORE  ${world.bestScore}` : 'No best score yet — light the lantern!', cx, 614);
}

function drawGameOver(ctx, world) {
  ctx.fillStyle = 'rgba(43, 33, 24, 0.45)';
  ctx.fillRect(0, 92, CONFIG.width, CONFIG.height - 92);
  const cx = CONFIG.width / 2;
  roundRectPath(ctx, cx - 360, 128, 720, 440, 18);
  ctx.fillStyle = PALETTE.overlayPanel;
  ctx.fill();
  ctx.strokeStyle = PALETTE.overlayEdge;
  ctx.lineWidth = 3;
  ctx.stroke();

  drawLantern(ctx, cx, 190, 1.2, 0.08);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.danger;
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText('THE LANTERN GOES OUT', cx, 262);

  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillText('FINAL SCORE', cx, 300);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText(String(world.score), cx, 348);

  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 20px ${FONT}`;
  const best = world.bestWord.word
    ? `Best word: “${world.bestWord.word}”  (+${world.bestWord.points})`
    : 'No word scored yet.';
  ctx.fillText(best, cx, 402);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = `18px ${FONT}`;
  ctx.fillText(
    `${world.wordsDone} word${world.wordsDone === 1 ? '' : 's'}  •  best chain x${Math.max(1, world.chainBest)}  •  best score ${Math.max(world.bestScore, world.score)}`,
    cx,
    432,
  );
  if (world.over) {
    ctx.fillStyle = PALETTE.danger;
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText(world.over.cause, cx, 466);
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = `17px ${FONT}`;
    ctx.fillText(world.over.tip, cx, 492);
  }
  ctx.fillStyle = PALETTE.accentDeep;
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText('PRESS R TO PLAY AGAIN', cx, 540);
}

function drawSaved(ctx, world) {
  // The victory screen: bright gold, not the dark red of game over — the
  // lantern is saved, the run is a win, and endless play waits one key
  // press away. Every number comes from the saved snapshot, real state,
  // not a placeholder.
  const saved = world.saved || {
    level: world.level,
    score: world.score,
    wordsDone: world.wordsDone,
    bestWord: world.bestWord,
    chainBest: world.chainBest,
  };
  ctx.fillStyle = 'rgba(255, 205, 92, 0.38)';
  ctx.fillRect(0, 92, CONFIG.width, CONFIG.height - 92);
  const cx = CONFIG.width / 2;
  roundRectPath(ctx, cx - 360, 128, 720, 440, 18);
  ctx.fillStyle = '#ffedb0';
  ctx.fill();
  ctx.strokeStyle = PALETTE.tileGoldEdge;
  ctx.lineWidth = 3;
  ctx.stroke();

  drawLantern(ctx, cx, 190, 1.2, 1);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.targetGold;
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText('LANTERN SAVED', cx, 262);

  ctx.fillStyle = PALETTE.accentDeep;
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillText('All 6 themes complete — the lantern burns bright', cx, 296);

  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillText('SCORE', cx, 326);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText(String(saved.score), cx, 372);

  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 20px ${FONT}`;
  const best = saved.bestWord.word
    ? `Best word: “${saved.bestWord.word}”  (+${saved.bestWord.points})`
    : 'No word scored yet.';
  ctx.fillText(best, cx, 424);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = `18px ${FONT}`;
  ctx.fillText(
    `${saved.wordsDone} words  •  best chain x${Math.max(1, saved.chainBest)}  •  level ${saved.level}  •  ${world.savedCount} lantern${world.savedCount === 1 ? '' : 's'} saved`,
    cx,
    452,
  );
  ctx.fillStyle = PALETTE.accentDeep;
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText('PRESS ENTER TO KEEP PLAYING — endless continues', cx, 512);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = `17px ${FONT}`;
  ctx.fillText('or press R to start a fresh run', cx, 540);
}

export function draw(ctx, world) {
  ctx.save();
  const shake = shakeOffset(world);
  ctx.translate(shake.x, shake.y);
  drawBackground(ctx, world);
  drawHud(ctx, world);
  if (world.mode === 'title') drawTitleRain(ctx, world);
  drawBoard(ctx, world);
  drawParticles(ctx, world);
  drawPopups(ctx, world);
  drawBanner(ctx, world);
  drawTypedWord(ctx, world);
  if (world.mode === 'title') drawTitle(ctx, world);
  if (world.mode === 'over') drawGameOver(ctx, world);
  if (world.mode === 'saved') drawSaved(ctx, world);
  ctx.restore();
}
