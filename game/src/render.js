// Canvas rendering v2: the room fills the whole frame, the way the
// category reads at thumbnail size — one searchable room, big furniture,
// inventory as a thin strip along the bottom. The order decision lives
// in a thin capsule bar on top (ORDER chips + shift consequence badge),
// clue evidence is pinned to the wall as paper notes, and the code dial
// is embedded in the selected lock's furniture instead of a bottom panel.
// Mochi pink stays reserved for the guide, the selected lock and clues.

import { ROOMS, SHIFT_RULES, TOTALS, lockById } from "./rooms.js";
import { currentRoom, demandedOrder, formatTime, rating } from "./state.js";

export const W = 1280;
export const H = 720;

const TOP = 54; // capsule bar height (<8% of frame)
const FLOOR_Y = 648; // room bottom; inventory strip below

// Per-theme furniture layout: lock spots (badge + padlock centre),
// clue-note wall positions and searchable-object labels. Layouts differ
// per room so the six rooms never read as one template recoloured.
const LAYOUTS = {
  study: {
    spots: { cabinet: { x: 318, y: 408 }, safe: { x: 668, y: 462 }, door: { x: 1046, y: 392 } },
    notes: [{ x: 238, y: 128 }, { x: 560, y: 112 }, { x: 872, y: 128 }],
    labels: [["BOOKS", 92, 104], ["CLOCK", 372, 96], ["DESK", 150, 560]],
  },
  plants: {
    spots: { cabinet: { x: 252, y: 446 }, safe: { x: 1036, y: 458 }, door: { x: 640, y: 386 } },
    notes: [{ x: 210, y: 140 }, { x: 640, y: 104 }, { x: 1052, y: 140 }],
    labels: [["FERNS", 120, 300], ["FOUNTAIN", 428, 606], ["VINES", 1160, 300], ["WATERING CAN", 830, 606]],
  },
  gears: {
    spots: { cabinet: { x: 262, y: 438 }, safe: { x: 1024, y: 452 }, door: { x: 640, y: 440 } },
    notes: [{ x: 236, y: 132 }, { x: 1046, y: 132 }, { x: 438, y: 252 }],
    labels: [["GEARS", 120, 300], ["PENDULUM", 452, 470], ["BELL", 1152, 250], ["ROPE", 862, 606]],
  },
  kitchen: {
    spots: { cabinet: { x: 282, y: 438 }, safe: { x: 1022, y: 456 }, door: { x: 656, y: 396 } },
    notes: [{ x: 240, y: 130 }, { x: 580, y: 112 }, { x: 950, y: 130 }],
    labels: [["STOVE", 452, 520], ["POTS", 120, 300], ["HERBS", 1160, 300]],
  },
  stars: {
    spots: { cabinet: { x: 272, y: 438 }, safe: { x: 1014, y: 456 }, door: { x: 650, y: 396 } },
    notes: [{ x: 236, y: 130 }, { x: 560, y: 112 }, { x: 940, y: 130 }],
    labels: [["TELESCOPE", 452, 540], ["CHARTS", 120, 300], ["DOME", 650, 96]],
  },
  toys: {
    spots: { cabinet: { x: 286, y: 438 }, safe: { x: 1016, y: 462 }, door: { x: 652, y: 396 } },
    notes: [{ x: 244, y: 130 }, { x: 570, y: 112 }, { x: 944, y: 130 }],
    labels: [["BLOCKS", 452, 580], ["BALL", 862, 580], ["MUSIC BOX", 120, 320]],
  },
};

export const LAYOUT = {
  top: TOP,
  hintButton: { x: 596, y: 668, w: 86, h: 36 },
  nextButton: { x: 540, y: 470, w: 200, h: 52 },
};

const INK = "#fff7e8";
const DIM = "#cdbfa8";
const PINK = "#ff9ec4";
const PINK_DEEP = "#e85d92";
const CORAL = "#ff7a59";
const BRASS = "#e8b04b";
const PANEL = "#1d1626";
const PANEL_EDGE = "#4a3a5e";

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color = INK, align = "left", weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
}

function layoutOf(room) {
  return LAYOUTS[room.theme] ?? LAYOUTS.study;
}

export function drawGame(ctx, game, t) {
  const room = currentRoom(game);
  ctx.fillStyle = "#120d1a";
  ctx.fillRect(0, 0, W, H);
  drawRoom(ctx, game, room, t);
  drawTopBar(ctx, game, room);
  drawBottomStrip(ctx, game, room, t);
  if (game.shiftFlash > 0.02) drawShiftStamp(ctx, game);
  if (game.phase === "room-clear") drawRoomClear(ctx, game, room);
  if (game.phase === "escaped") drawEscaped(ctx, game);
}

// ---- top capsule bar: room, ORDER chips, consequence badge, clock ----

function drawTopBar(ctx, game, room) {
  const grad = ctx.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, "#241533");
  grad.addColorStop(0.5, "#38204d");
  grad.addColorStop(1, "#241533");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, TOP);
  ctx.fillStyle = BRASS;
  ctx.fillRect(0, TOP - 2, W, 2);

  text(ctx, room.name.toUpperCase(), 20, 19, 20, INK, "left", 900);
  text(ctx, `ROOM ${game.roomIndex + 1} / ${TOTALS.rooms} · OPEN THEM IN ORDER`,
    20, 41, 11, DIM, "left", 700);

  // ORDER chips: the full demanded sequence, opened ticked, next lit,
  // the lock just tried out of order ringed coral while the room shifts.
  const opened = game.opened;
  const remaining = demandedOrder(game);
  const sequence = [...opened, ...remaining];
  const wrongTry = game.shiftFlash > 0.02 && game.lastEvent?.kind === "shifted"
    ? game.lastEvent.lockId : null;
  text(ctx, "ORDER", 470, TOP / 2, 15, BRASS, "right", 900);
  sequence.forEach((id, i) => {
    const x = 500 + i * 62;
    const isOpen = opened.includes(id);
    const isNext = remaining[0] === id;
    ctx.fillStyle = isOpen ? "#4da63d" : isNext ? PINK_DEEP : "#2c1e42";
    ctx.beginPath();
    ctx.arc(x, TOP / 2, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = id === wrongTry ? CORAL : isNext ? "#ffd3e4" : PANEL_EDGE;
    ctx.lineWidth = id === wrongTry ? 5 : 2.5;
    ctx.stroke();
    text(ctx, isOpen ? "✓" : String(id), x, TOP / 2 + 1, 20, "#fff", "center", 900);
    if (i < sequence.length - 1) text(ctx, "→", x + 31, TOP / 2, 17, DIM, "center", 900);
  });

  // consequence badge
  const rule = SHIFT_RULES[room.shiftRule];
  const shiftActive = game.ghostClues || game.codeOffset > 0 || game.orderFlip;
  const badge = shiftActive
    ? `SHIFT ×${game.shifts} · ${rule.name}`
    : game.shifts
      ? `SHIFTED ×${game.shifts} SO FAR`
      : "WRONG ORDER = ROOM SHIFTS";
  ctx.font = "900 16px system-ui, sans-serif";
  const bw = ctx.measureText(badge).width + 34;
  ctx.fillStyle = shiftActive ? CORAL : "#2c1e42";
  rr(ctx, 1052 - bw, 10, bw, 34, 17);
  ctx.fill();
  ctx.strokeStyle = shiftActive ? "#fff7e8" : PANEL_EDGE;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, badge, 1052 - bw / 2, TOP / 2 + 1, 16, "#fff", "center", 900);

  text(ctx, `⏱ ${formatTime(game.elapsed)}`, 1260, 19, 19, INK, "right", 800);
  text(ctx, `Mistakes ${game.mistakes}`, 1260, 41, 12,
    game.mistakes ? CORAL : DIM, "right", 700);
}

// ---- the room, full frame ---------------------------------------------

function drawRoom(ctx, game, room, t) {
  const p = room.palette;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, TOP, W, FLOOR_Y - TOP);
  ctx.clip();

  const shake = game.shiftFlash > 0.02 ? Math.sin(t * 60) * 6 * game.shiftFlash : 0;
  ctx.translate(shake, 0);

  // back wall: wallpaper diamonds over a vertical light falloff
  const wallGrad = ctx.createLinearGradient(0, TOP, 0, 500);
  wallGrad.addColorStop(0, p.wall);
  wallGrad.addColorStop(1, p.wallDark);
  ctx.fillStyle = wallGrad;
  ctx.fillRect(-12, TOP, W + 24, 446);
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  for (let x = 26; x < W; x += 52) {
    for (let y = TOP + 26; y < 490; y += 52) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-6, -6, 12, 12);
      ctx.restore();
    }
  }
  // side walls in shadow (one light source per room)
  for (const side of [0, 1]) {
    const g = ctx.createLinearGradient(side ? W : 0, 0, side ? W - 190 : 190, 0);
    g.addColorStop(0, "rgba(0,0,0,0.5)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(side ? W - 190 : 0, TOP, 190, FLOOR_Y - TOP);
  }
  // wainscot rail
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fillRect(-12, 492, W + 24, 10);
  ctx.fillStyle = p.trim;
  ctx.fillRect(-12, 490, W + 24, 3);

  drawThemeBackdrop(ctx, game, room, t);

  // floor: planks converging, rug in the middle
  const floorGrad = ctx.createLinearGradient(0, 500, 0, FLOOR_Y);
  floorGrad.addColorStop(0, p.floorDark);
  floorGrad.addColorStop(0.35, p.floor);
  floorGrad.addColorStop(1, p.floorDark);
  ctx.fillStyle = floorGrad;
  ctx.fillRect(-12, 500, W + 24, FLOOR_Y - 500);
  ctx.strokeStyle = "rgba(0,0,0,0.4)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const y = 518 + i * 24;
    ctx.beginPath();
    ctx.moveTo(-12, y);
    ctx.lineTo(W + 12, y);
    ctx.stroke();
  }
  for (let i = -6; i <= 6; i++) {
    ctx.beginPath();
    ctx.moveTo(640 + i * 92, 500);
    ctx.lineTo(640 + i * 150, FLOOR_Y);
    ctx.stroke();
  }
  ctx.fillStyle = p.rug;
  ctx.beginPath();
  ctx.ellipse(640, 596, 340, 46, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p.trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(640, 596, 300, 37, 0, 0, Math.PI * 2);
  ctx.stroke();

  drawThemeProps(ctx, game, room, t);
  drawDoor(ctx, game, room);
  drawCabinet(ctx, game, room);
  drawSafe(ctx, game, room);
  if (room.theme === "study") drawStudyLight(ctx, room);
  drawLabels(ctx, room);
  drawClueNotes(ctx, game, room, t);
  drawLockBadges(ctx, game, room, t);
  if (game.phase === "playing") drawDialPanel(ctx, game, room);

  // vignette
  const vig = ctx.createRadialGradient(640, 340, 380, 640, 340, 820);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.45)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, TOP, W, FLOOR_Y - TOP);
  ctx.restore();
}

// Theme backdrops: the big silhouette that names the room at a glance.
function drawThemeBackdrop(ctx, game, room, t) {
  const p = room.palette;
  if (room.theme === "study") {
    // bookshelf wall, far left, floor to ceiling
    ctx.fillStyle = "#33200f";
    ctx.fillRect(0, TOP, 168, 570);
    const bookColors = ["#a63d4d", "#3d6ea6", "#4da63d", "#a68a3d", "#7a3da6", "#3da69a"];
    for (let shelf = 0; shelf < 6; shelf++) {
      const y = 92 + shelf * 88;
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = bookColors[(i * 2 + shelf * 3) % bookColors.length];
        const bh = 52 + ((i + shelf) % 3) * 8;
        ctx.fillRect(14 + i * 19, y + 68 - bh, 15, bh);
      }
      ctx.fillStyle = "#241708";
      ctx.fillRect(6, y + 68, 156, 8);
    }
    drawWindow(ctx, 452, 92, 150, 216, p);
    // wall clock over the desk
    ctx.fillStyle = "#f3e6c8";
    ctx.beginPath();
    ctx.arc(452, 356, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.strokeStyle = "#5a3d1d";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(452, 356);
    ctx.lineTo(452, 330);
    ctx.moveTo(452, 356);
    ctx.lineTo(472, 364);
    ctx.stroke();
  } else if (room.theme === "plants") {
    // glass dome arcs + hanging planters (kept faint so the one pink
    // evidence line never visually chains into the dome ribs)
    ctx.strokeStyle = "rgba(183,226,107,0.3)";
    ctx.lineWidth = 5;
    for (const r of [330, 470, 610]) {
      ctx.beginPath();
      ctx.arc(640, 560, r, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    }
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(640, 560);
      ctx.lineTo(640 + Math.sin(i * 0.42) * 640, 560 - Math.cos(i * 0.42) * 640);
      ctx.stroke();
    }
    const sky = ctx.createLinearGradient(0, TOP, 0, 420);
    sky.addColorStop(0, "rgba(191,230,255,0.28)");
    sky.addColorStop(1, "rgba(191,230,255,0)");
    ctx.fillStyle = sky;
    ctx.fillRect(0, TOP, W, 380);
    for (const [x, y] of [[150, 150], [1130, 150], [330, 110], [950, 110]]) {
      ctx.strokeStyle = "#2e6b57";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, TOP);
      ctx.lineTo(x, y);
      ctx.stroke();
      drawPlant(ctx, x, y + 34, 0.8);
    }
  } else if (room.theme === "gears") {
    // great clock face over the tower door
    ctx.fillStyle = "#f3e6c8";
    ctx.beginPath();
    ctx.arc(640, 196, 104, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 10;
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      ctx.fillStyle = "#5a3d1d";
      ctx.beginPath();
      ctx.arc(640 + Math.cos(a) * 86, 196 + Math.sin(a) * 86, i % 3 ? 4 : 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "#5a3d1d";
    ctx.lineWidth = 8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(640, 196);
    ctx.lineTo(640, 138);
    ctx.moveTo(640, 196);
    ctx.lineTo(686, 222);
    ctx.stroke();
    drawGear(ctx, 130, 210, 62, t * 0.15, p);
    drawGear(ctx, 1150, 330, 48, -t * 0.2, p);
    drawGear(ctx, 1086, 150, 34, t * 0.25, p);
  } else if (room.theme === "stars") {
    ctx.fillStyle = "#fff3c4";
    for (let i = 0; i < 60; i++) {
      const x = (i * 173) % W;
      const y = TOP + 16 + ((i * 89) % 300);
      ctx.beginPath();
      ctx.arc(x, y, i % 4 === 0 ? 2.8 : 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "rgba(159,216,255,0.55)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(650, 560, 470, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else if (room.theme === "kitchen") {
    drawWindow(ctx, 560, 92, 190, 200, p);
    // hanging pans
    for (const [x, r] of [[180, 34], [262, 26], [1060, 30], [1140, 24]]) {
      ctx.strokeStyle = "#39434f";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x, TOP);
      ctx.lineTo(x, 150);
      ctx.stroke();
      ctx.fillStyle = "#57657a";
      ctx.beginPath();
      ctx.arc(x, 150 + r, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#39434f";
      ctx.beginPath();
      ctx.arc(x, 150 + r, r * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (room.theme === "toys") {
    // bunting across the top
    const cols = ["#ff7a59", "#ffd166", "#6ec6ff", "#b7e26b", "#ff9ec4"];
    ctx.strokeStyle = "rgba(255,247,232,0.6)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 84);
    ctx.quadraticCurveTo(640, 170, W, 84);
    ctx.stroke();
    for (let i = 0; i < 14; i++) {
      const x = 46 + i * 90;
      const y = 84 + Math.sin((i / 13) * Math.PI) * 44;
      ctx.fillStyle = cols[i % cols.length];
      ctx.beginPath();
      ctx.moveTo(x - 22, y);
      ctx.lineTo(x + 22, y);
      ctx.lineTo(x, y + 42);
      ctx.closePath();
      ctx.fill();
    }
    drawWindow(ctx, 560, 120, 180, 200, p);
  }
}

function drawWindow(ctx, x, y, w, h, p) {
  ctx.fillStyle = "#0e2233";
  rr(ctx, x, y, w, h, w / 2);
  ctx.fill();
  const sky = ctx.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, "#cfeaff");
  sky.addColorStop(1, "#5e93b8");
  ctx.fillStyle = sky;
  rr(ctx, x + 9, y + 9, w - 18, h - 18, w / 2 - 9);
  ctx.fill();
  ctx.fillStyle = "#fff3c4";
  ctx.beginPath();
  ctx.arc(x + w * 0.68, y + 52, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p.trim;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y + 8);
  ctx.lineTo(x + w / 2, y + h - 8);
  ctx.moveTo(x + 8, y + h * 0.48);
  ctx.lineTo(x + w - 8, y + h * 0.48);
  ctx.stroke();
  // light shaft onto the floor
  ctx.fillStyle = "rgba(255,240,190,0.12)";
  ctx.beginPath();
  ctx.moveTo(x + 16, y + h);
  ctx.lineTo(x + w - 16, y + h);
  ctx.lineTo(x + w + 260, FLOOR_Y);
  ctx.lineTo(x + 60, FLOOR_Y);
  ctx.closePath();
  ctx.fill();
}

function drawGear(ctx, x, y, r, rot, p) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = "#8a6a2e";
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 4);
    ctx.fillRect(-r * 0.16, -r * 1.18, r * 0.32, r * 0.42);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.wallDark;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = BRASS;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlant(ctx, x, y, s) {
  ctx.fillStyle = "#8a4a2e";
  ctx.beginPath();
  ctx.moveTo(x - 26 * s, y + 34 * s);
  ctx.lineTo(x + 26 * s, y + 34 * s);
  ctx.lineTo(x + 18 * s, y);
  ctx.lineTo(x - 18 * s, y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#4da63d";
  ctx.lineWidth = 6 * s;
  ctx.lineCap = "round";
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x, y + 4 * s);
    ctx.quadraticCurveTo(x + i * 20 * s, y - 46 * s, x + i * 30 * s, y - 84 * s + Math.abs(i) * 14 * s);
    ctx.stroke();
  }
  ctx.fillStyle = "#b7e26b";
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.ellipse(x + i * 28 * s, y - 78 * s + Math.abs(i) * 12 * s, 11 * s, 6 * s, i * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Foreground props: searchable clutter that sells "a room you can search".
function drawThemeProps(ctx, game, room, t) {
  if (room.theme === "study") {
    // desk with lamp, foreground left
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(268, 640, 170, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#4a2f1d";
    rr(ctx, 108, 556, 320, 26, 6);
    ctx.fill();
    ctx.fillRect(128, 582, 24, 58);
    ctx.fillRect(384, 582, 24, 58);
    ctx.fillStyle = "#5d3b24";
    rr(ctx, 170, 588, 196, 34, 5);
    ctx.fill();
    ctx.fillStyle = BRASS;
    ctx.beginPath();
    ctx.arc(268, 605, 7, 0, Math.PI * 2);
    ctx.fill();
    // lamp glow
    const glow = ctx.createRadialGradient(190, 500, 8, 190, 500, 150);
    glow.addColorStop(0, "rgba(255,233,168,0.55)");
    glow.addColorStop(1, "rgba(255,233,168,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(30, 350, 320, 300);
    ctx.strokeStyle = "#2c3440";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(190, 556);
    ctx.lineTo(190, 506);
    ctx.stroke();
    ctx.fillStyle = "#2e6b57";
    ctx.beginPath();
    ctx.moveTo(152, 508);
    ctx.lineTo(228, 508);
    ctx.lineTo(210, 466);
    ctx.lineTo(170, 466);
    ctx.closePath();
    ctx.fill();
    // stacked books + globe, foreground right
    const cols = ["#a63d4d", "#3d6ea6", "#a68a3d"];
    cols.forEach((c, i) => {
      ctx.fillStyle = c;
      rr(ctx, 300 + i * 7, 528 - i * 17, 92 - i * 12, 16, 3);
      ctx.fill();
    });
    ctx.fillStyle = "#3d6ea6";
    ctx.beginPath();
    ctx.arc(884, 516, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#4da63d";
    ctx.beginPath();
    ctx.ellipse(868, 502, 20, 12, 0.5, 0, Math.PI * 2);
    ctx.ellipse(902, 534, 16, 10, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(884, 560);
    ctx.lineTo(884, 604);
    ctx.moveTo(848, 608);
    ctx.lineTo(920, 608);
    ctx.stroke();
  } else if (room.theme === "plants") {
    drawPlant(ctx, 96, 560, 1.5);
    drawPlant(ctx, 1184, 560, 1.5);
    drawPlant(ctx, 452, 596, 0.9);
    drawPlant(ctx, 828, 596, 0.9);
    // fountain, foreground centre-left
    ctx.fillStyle = "#57657a";
    ctx.beginPath();
    ctx.ellipse(428, 612, 96, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#9fd8ff";
    ctx.beginPath();
    ctx.ellipse(428, 604, 82, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#39434f";
    ctx.fillRect(418, 540, 20, 66);
    ctx.beginPath();
    ctx.ellipse(428, 540, 44, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(159,216,255,0.85)";
    ctx.lineWidth = 4;
    for (const dx of [-52, -26, 0, 26, 52]) {
      ctx.beginPath();
      ctx.moveTo(428, 516);
      ctx.quadraticCurveTo(428 + dx, 552, 428 + dx * 1.25, 602);
      ctx.stroke();
    }
    // watering can
    ctx.fillStyle = "#3da69a";
    rr(ctx, 796, 580, 58, 40, 8);
    ctx.fill();
    ctx.strokeStyle = "#3da69a";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(796, 592);
    ctx.lineTo(762, 568);
    ctx.stroke();
  } else if (room.theme === "gears") {
    drawGear(ctx, 452, 560, 40, t * 0.3, room.palette);
    drawGear(ctx, 862, 580, 30, -t * 0.35, room.palette);
    // pendulum
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 5;
    const swing = Math.sin(t * 1.6) * 0.22;
    ctx.beginPath();
    ctx.moveTo(452, 300);
    ctx.lineTo(452 + Math.sin(swing) * 170, 300 + Math.cos(swing) * 170);
    ctx.stroke();
    ctx.fillStyle = BRASS;
    ctx.beginPath();
    ctx.arc(452 + Math.sin(swing) * 170, 300 + Math.cos(swing) * 170, 24, 0, Math.PI * 2);
    ctx.fill();
    // great bell, upper right
    ctx.fillStyle = "#c9973f";
    ctx.beginPath();
    ctx.arc(1152, 196, 44, Math.PI, 0);
    ctx.lineTo(1204, 252);
    ctx.lineTo(1100, 252);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#8a6a2e";
    ctx.fillRect(1094, 248, 116, 12);
    ctx.beginPath();
    ctx.arc(1152, 272, 11, 0, Math.PI * 2);
    ctx.fill();
  } else if (room.theme === "kitchen") {
    ctx.fillStyle = "#39434f";
    rr(ctx, 396, 500, 120, 118, 10);
    ctx.fill();
    ctx.fillStyle = "#151a20";
    for (const [x, y] of [[428, 532], [484, 532], [428, 580], [484, 580]]) {
      ctx.beginPath();
      ctx.arc(x, y, 19, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = CORAL;
    ctx.beginPath();
    ctx.arc(428, 532, 9, 0, Math.PI * 2);
    ctx.fill();
    drawPlant(ctx, 1160, 566, 1.1);
    drawPlant(ctx, 110, 566, 1.1);
  } else if (room.theme === "stars") {
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 13;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(452, 580);
    ctx.lineTo(536, 436);
    ctx.stroke();
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(452, 580);
    ctx.lineTo(408, 630);
    ctx.moveTo(452, 580);
    ctx.lineTo(500, 630);
    ctx.stroke();
    drawGear(ctx, 862, 580, 28, t * 0.2, room.palette);
  } else if (room.theme === "toys") {
    const blocks = ["#ff7a59", "#ffd166", "#6ec6ff", "#b7e26b"];
    blocks.forEach((c, i) => {
      ctx.fillStyle = c;
      rr(ctx, 420 + (i % 2) * 54, 586 - Math.floor(i / 2) * 54, 52, 52, 7);
      ctx.fill();
      text(ctx, "ABCD"[i], 446 + (i % 2) * 54, 613 - Math.floor(i / 2) * 54, 27, "#2a1a3d", "center", 900);
    });
    ctx.fillStyle = PINK;
    ctx.beginPath();
    ctx.arc(862, 592, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(848, 578, 12, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---- the three lock objects, big and edge to edge ----------------------

function shadow(ctx, x, w) {
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.beginPath();
  ctx.ellipse(x, 634, w / 2, 15, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawDoor(ctx, game, room) {
  const p = room.palette;
  const spot = layoutOf(room).spots.door;
  const open = game.opened.includes(3) || game.phase === "escaped";
  const w = 238, top = room.theme === "gears" ? 300 : 168, base = 632;
  shadow(ctx, spot.x, w + 30);
  ctx.fillStyle = p.wallDark;
  rr(ctx, spot.x - w / 2 - 14, top - 14, w + 28, base - top + 14, 14);
  ctx.fill();
  ctx.strokeStyle = p.trim;
  ctx.lineWidth = 4;
  ctx.stroke();
  if (open) {
    const light = ctx.createLinearGradient(0, top, 0, base);
    light.addColorStop(0, "#fff7d6");
    light.addColorStop(1, "#ffc46e");
    ctx.fillStyle = light;
    rr(ctx, spot.x - w / 2, top, w, base - top, 10);
    ctx.fill();
    ctx.fillStyle = "#7a4a21";
    ctx.beginPath();
    ctx.moveTo(spot.x - w / 2, top);
    ctx.lineTo(spot.x - w / 6, top + 34);
    ctx.lineTo(spot.x - w / 6, base);
    ctx.lineTo(spot.x - w / 2, base);
    ctx.closePath();
    ctx.fill();
    // light spilling out
    ctx.fillStyle = "rgba(255,220,140,0.2)";
    ctx.beginPath();
    ctx.moveTo(spot.x - w / 2, base);
    ctx.lineTo(spot.x + w / 2, base);
    ctx.lineTo(spot.x + w / 2 + 90, FLOOR_Y);
    ctx.lineTo(spot.x - w / 2 - 90, FLOOR_Y);
    ctx.closePath();
    ctx.fill();
  } else {
    const wood = ctx.createLinearGradient(spot.x - w / 2, 0, spot.x + w / 2, 0);
    wood.addColorStop(0, "#5d3b24");
    wood.addColorStop(0.5, "#4a2f1d");
    wood.addColorStop(1, "#3a2415");
    ctx.fillStyle = wood;
    rr(ctx, spot.x - w / 2, top, w, base - top, 10);
    ctx.fill();
    ctx.strokeStyle = "#2e1c10";
    ctx.lineWidth = 5;
    const ph = (base - top - 90) / 2;
    rr(ctx, spot.x - w / 2 + 26, top + 30, w - 52, ph, 8);
    ctx.stroke();
    rr(ctx, spot.x - w / 2 + 26, top + 60 + ph, w - 52, ph, 8);
    ctx.stroke();
    if (room.theme === "plants") {
      // glass panes with muntins and daylight behind them
      const glass = ctx.createLinearGradient(0, top, 0, base);
      glass.addColorStop(0, "rgba(207,234,255,0.75)");
      glass.addColorStop(1, "rgba(94,147,184,0.55)");
      ctx.fillStyle = glass;
      rr(ctx, spot.x - w / 2 + 32, top + 36, w - 64, ph - 12, 6);
      ctx.fill();
      rr(ctx, spot.x - w / 2 + 32, top + 66 + ph, w - 64, ph - 12, 6);
      ctx.fill();
      ctx.strokeStyle = "#2e1c10";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(spot.x, top + 36);
      ctx.lineTo(spot.x, base - 36);
      ctx.stroke();
    }
    ctx.fillStyle = BRASS;
    ctx.beginPath();
    ctx.arc(spot.x + w / 2 - 34, spot.y + 26, 11, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCabinet(ctx, game, room) {
  const spot = layoutOf(room).spots.cabinet;
  const open = game.opened.includes(1);
  const w = 252, top = 252, base = 632;
  shadow(ctx, spot.x, w + 24);
  ctx.fillStyle = "#3a2415";
  rr(ctx, spot.x - w / 2 - 8, top - 16, w + 16, 22, 8);
  ctx.fill();
  const wood = ctx.createLinearGradient(spot.x - w / 2, 0, spot.x + w / 2, 0);
  wood.addColorStop(0, "#5d3b24");
  wood.addColorStop(1, "#402a18");
  ctx.fillStyle = wood;
  rr(ctx, spot.x - w / 2, top, w, base - top, 10);
  ctx.fill();
  if (open) {
    ctx.fillStyle = "#ffe9a8";
    rr(ctx, spot.x - w / 2 + 16, top + 22, w / 2 - 24, base - top - 110, 7);
    ctx.fill();
    ctx.strokeStyle = "#c9973f";
    ctx.lineWidth = 4;
    for (let i = 1; i <= 2; i++) {
      const y = top + 22 + ((base - top - 110) / 3) * i;
      ctx.beginPath();
      ctx.moveTo(spot.x - w / 2 + 20, y);
      ctx.lineTo(spot.x - 12, y);
      ctx.stroke();
    }
    ctx.fillStyle = "#7a3da6";
    rr(ctx, spot.x - w / 2 + 34, top + 44, 18, 30, 4);
    ctx.fill();
    ctx.fillStyle = "#4da63d";
    ctx.beginPath();
    ctx.arc(spot.x - 44, top + 150, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#5d3b24";
    ctx.beginPath();
    ctx.moveTo(spot.x + 4, top + 16);
    ctx.lineTo(spot.x + 74, top + 52);
    ctx.lineTo(spot.x + 74, base - 70);
    ctx.lineTo(spot.x + 4, base - 46);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.strokeStyle = "#2e1c10";
    ctx.lineWidth = 5;
    rr(ctx, spot.x - w / 2 + 18, top + 22, w / 2 - 26, base - top - 110, 7);
    ctx.stroke();
    rr(ctx, spot.x + 8, top + 22, w / 2 - 26, base - top - 110, 7);
    ctx.stroke();
  }
  // drawers along the bottom
  ctx.fillStyle = "#4a2f1d";
  rr(ctx, spot.x - w / 2 + 16, base - 74, w - 32, 56, 7);
  ctx.fill();
  ctx.strokeStyle = "#2e1c10";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = BRASS;
  ctx.beginPath();
  ctx.arc(spot.x - 14, spot.y + 8, 8, 0, Math.PI * 2);
  ctx.arc(spot.x + 14, spot.y + 8, 8, 0, Math.PI * 2);
  ctx.arc(spot.x, base - 46, 8, 0, Math.PI * 2);
  ctx.fill();
}

function drawSafe(ctx, game, room) {
  const spot = layoutOf(room).spots.safe;
  const open = game.opened.includes(2);
  const w = 244, top = 356, base = 632;
  shadow(ctx, spot.x, w + 24);
  // plinth
  ctx.fillStyle = "#33200f";
  rr(ctx, spot.x - w / 2 - 10, base - 34, w + 20, 34, 6);
  ctx.fill();
  const steel = ctx.createLinearGradient(spot.x - w / 2, 0, spot.x + w / 2, 0);
  steel.addColorStop(0, "#39434f");
  steel.addColorStop(0.5, "#2c3440");
  steel.addColorStop(1, "#20262f");
  ctx.fillStyle = steel;
  rr(ctx, spot.x - w / 2, top, w, base - 34 - top, 18);
  ctx.fill();
  ctx.strokeStyle = "#57657a";
  ctx.lineWidth = 5;
  rr(ctx, spot.x - w / 2 + 16, top + 16, w - 32, base - 66 - top, 13);
  ctx.stroke();
  if (open) {
    ctx.fillStyle = "#ffe9a8";
    rr(ctx, spot.x - w / 2 + 30, top + 34, w / 2 - 16, base - 110 - top, 9);
    ctx.fill();
    ctx.strokeStyle = "#c9973f";
    ctx.lineWidth = 4;
    for (let i = 1; i <= 2; i++) {
      const y = top + 34 + ((base - 110 - top) / 3) * i;
      ctx.beginPath();
      ctx.moveTo(spot.x - w / 2 + 36, y);
      ctx.lineTo(spot.x - 22, y);
      ctx.stroke();
    }
    ctx.fillStyle = "#a63d4d";
    ctx.beginPath();
    ctx.arc(spot.x - w / 2 + 62, top + 74, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3d6ea6";
    rr(ctx, spot.x - 66, top + 130, 26, 32, 5);
    ctx.fill();
    ctx.fillStyle = "#39434f";
    ctx.beginPath();
    ctx.moveTo(spot.x + 6, top + 20);
    ctx.lineTo(spot.x + 86, top + 58);
    ctx.lineTo(spot.x + 86, base - 92);
    ctx.lineTo(spot.x + 6, base - 70);
    ctx.closePath();
    ctx.fill();
  } else {
    // wheel handle
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(spot.x, spot.y + 34, 40, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(spot.x, spot.y + 34);
      ctx.lineTo(spot.x + Math.cos(a) * 40, spot.y + 34 + Math.sin(a) * 40);
      ctx.stroke();
    }
    ctx.fillStyle = BRASS;
    ctx.beginPath();
    ctx.arc(spot.x, spot.y + 34, 11, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Cover-frame polish: warm light falling from the study's arched window
// across the floor, with deeper contact shadows under the furniture.
function drawStudyLight(ctx, room) {
  const layout = layoutOf(room);
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  for (const spot of Object.values(layout.spots)) {
    ctx.beginPath();
    ctx.ellipse(spot.x + 14, 634, 150, 17, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const beam = ctx.createLinearGradient(452, 120, 900, 640);
  beam.addColorStop(0, "rgba(255,222,150,0.20)");
  beam.addColorStop(0.55, "rgba(255,214,140,0.10)");
  beam.addColorStop(1, "rgba(255,214,140,0)");
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(392, 130);
  ctx.lineTo(512, 130);
  ctx.lineTo(980, 640);
  ctx.lineTo(560, 640);
  ctx.closePath();
  ctx.fill();
  const pool = ctx.createRadialGradient(760, 612, 20, 760, 612, 300);
  pool.addColorStop(0, "rgba(255,222,150,0.18)");
  pool.addColorStop(1, "rgba(255,222,150,0)");
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.ellipse(760, 612, 300, 42, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawLabels(ctx, room) {
  ctx.font = "800 12px system-ui, sans-serif";
  for (const [label, x, y] of layoutOf(room).labels) {
    const w = ctx.measureText(label).width + 20;
    ctx.fillStyle = "rgba(18,13,26,0.72)";
    rr(ctx, x - w / 2, y - 12, w, 24, 12);
    ctx.fill();
    ctx.strokeStyle = "rgba(232,176,75,0.6)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, label, x, y + 1, 12, BRASS, "center", 800);
  }
}

// Clue evidence as paper notes pinned to the wall — not floating panels.
function drawClueNotes(ctx, game, room, t) {
  const order = demandedOrder(game);
  const layout = layoutOf(room);
  const w = 176, h = 76;

  // Exactly one evidence line in the whole frame: the selected lock's
  // clue note -> its badge, trimmed at both ends so it can never read
  // as a chain through other notes or badges.
  const selIdx = game.clueOrder.indexOf(game.selectedLock);
  if (selIdx >= 0 && !game.opened.includes(game.selectedLock)) {
    const slot = layout.notes[selIdx];
    const spot = layout.spots[lockById(room, game.selectedLock).spot];
    const from = { x: slot.x, y: slot.y + h / 2 + 6 };
    const to = { x: spot.x, y: spot.y - 58 };
    const dx = to.x - from.x, dy = to.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    const end = { x: to.x - (dx / len) * 44, y: to.y - (dy / len) * 44 };
    ctx.strokeStyle = PINK;
    ctx.lineWidth = 6;
    ctx.setLineDash([13, 9]);
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.quadraticCurveTo((from.x + end.x) / 2, (from.y + end.y) / 2 + 18, end.x, end.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  layout.notes.forEach((slot, i) => {
    const lockId = game.clueOrder[i];
    const lock = lockById(room, lockId);
    const clue = lock.clues[0];
    const selected = game.selectedLock === lockId && !game.opened.includes(lockId);
    const x = slot.x - w / 2, y = slot.y - h / 2;
    // ghost outline where the note sat before the room shifted
    if (game.ghostClues && game.shiftFlash > 0.02) {
      ctx.strokeStyle = "rgba(255,122,89,0.8)";
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 7]);
      rr(ctx, x + 26, y + 18, w, h, 8);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.save();
    ctx.translate(slot.x, slot.y);
    ctx.rotate((i - 1) * 0.035 + (game.shiftFlash > 0.02 ? Math.sin(t * 40 + i) * 0.02 * game.shiftFlash : 0));
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    rr(ctx, -w / 2 + 5, -h / 2 + 7, w, h, 8);
    ctx.fill();
    ctx.fillStyle = selected ? "#fff3d6" : "#f3e6c8";
    rr(ctx, -w / 2, -h / 2, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? PINK_DEEP : BRASS;
    ctx.lineWidth = selected ? 5 : 3;
    ctx.stroke();
    // pin
    ctx.fillStyle = PINK_DEEP;
    ctx.beginPath();
    ctx.arc(0, -h / 2 + 2, 7, 0, Math.PI * 2);
    ctx.fill();
    drawClueIcon(ctx, clue.icon, -w / 2 + 34, 2, 34, "#5a3d1d");
    text(ctx, clue.title, -w / 2 + 62, -15, 13.5, "#5a3d1d", "left", 800);
    text(ctx, `LOCK ${lockId}`, -w / 2 + 62, 12, 14, PINK_DEEP, "left", 900);
    // big ordinal badge: where this lock sits in the demanded order
    const pos = order.indexOf(lockId);
    ctx.fillStyle = pos === 0 ? PINK_DEEP : "#8a6a2e";
    ctx.beginPath();
    ctx.arc(w / 2 - 26, 14, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fff7e8";
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, pos === 0 ? "1st" : pos === 1 ? "2nd" : pos === 2 ? "3rd" : "✓",
      w / 2 - 26, 15, 15, "#fff", "center", 900);
    ctx.restore();
  });
}

function drawLockBadges(ctx, game, room, t) {
  const layout = layoutOf(room);
  // no dependency arrows: the cover keeps exactly one line (clue -> lock)
  for (const lock of room.locks) {
    const spot = layout.spots[lock.spot];
    const open = game.opened.includes(lock.id);
    const selected = game.selectedLock === lock.id && !open;
    const pulse = selected ? 1 + Math.sin(t * 5) * 0.06 : 1;
    ctx.save();
    ctx.translate(spot.x, spot.y - 58);
    ctx.scale(pulse, pulse);
    if (selected) {
      ctx.fillStyle = "rgba(255,158,196,0.35)";
      ctx.beginPath();
      ctx.arc(0, 0, 46, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = open ? "#4da63d" : selected ? PINK_DEEP : BRASS;
    ctx.beginPath();
    ctx.arc(0, 0, 31, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fff7e8";
    ctx.lineWidth = 4;
    ctx.stroke();
    text(ctx, open ? "✓" : String(lock.id), 0, 1, 32, "#fff", "center", 900);
    ctx.restore();
    if (!open) drawPadlock(ctx, spot.x, spot.y + 4, selected ? PINK : BRASS);
    text(ctx, lock.name.toUpperCase(), spot.x, 618, 14, room.palette.accent, "center", 800);
  }
}

function drawPadlock(ctx, x, y, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(x, y - 10, 15, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = color;
  rr(ctx, x - 21, y - 10, 42, 35, 7);
  ctx.fill();
  ctx.fillStyle = "#2a1a3d";
  ctx.beginPath();
  ctx.arc(x, y + 6, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x - 2.5, y + 6, 5, 10);
}

// The code dial, embedded in the selected lock's furniture.
export function dialPanelRect(game, room) {
  const lock = lockById(room, game.selectedLock);
  const spot = layoutOf(room).spots[lock.spot];
  const w = 292, h = 98;
  const x = Math.max(16, Math.min(W - w - 16, spot.x - w / 2));
  const y = Math.min(spot.y + 44, FLOOR_Y - h - 8);
  return { x, y, w, h, spot };
}

function drawDialPanel(ctx, game, room) {
  const lock = lockById(room, game.selectedLock);
  const r = dialPanelRect(game, room);
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  rr(ctx, r.x + 4, r.y + 6, r.w, r.h, 14);
  ctx.fill();
  ctx.fillStyle = "#241a33";
  rr(ctx, r.x, r.y, r.w, r.h, 14);
  ctx.fill();
  ctx.strokeStyle = PINK;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, `LOCK ${lock.id} · ${lock.name.toUpperCase()} CODE`, r.x + 16, r.y + 17, 12, BRASS, "left", 800);
  for (let i = 0; i < 3; i++) {
    const dx = r.x + 16 + i * 58;
    ctx.fillStyle = "#fff3d6";
    rr(ctx, dx, r.y + 30, 50, 56, 8);
    ctx.fill();
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, String(game.dial[i]), dx + 25, r.y + 59, 38, "#2a1a3d", "center", 900);
    text(ctx, "▲", dx + 41, r.y + 40, 10, "#a68a5a", "center", 800);
    text(ctx, "▼", dx + 41, r.y + 78, 10, "#a68a5a", "center", 800);
  }
  const ob = { x: r.x + 192, y: r.y + 30, w: 86, h: 56 };
  ctx.fillStyle = PINK_DEEP;
  rr(ctx, ob.x, ob.y, ob.w, ob.h, 11);
  ctx.fill();
  ctx.strokeStyle = "#ffd3e4";
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, "OPEN ▸", ob.x + ob.w / 2, ob.y + ob.h / 2 + 1, 21, "#fff", "center", 900);
}

// ---- bottom strip: mochi, message, hint, inventory ---------------------

function drawBottomStrip(ctx, game, room, t) {
  ctx.fillStyle = PANEL;
  ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
  ctx.fillStyle = PANEL_EDGE;
  ctx.fillRect(0, FLOOR_Y, W, 2);

  drawMochi(ctx, 52, 682, t, 0.62);

  // message, wrapped to two lines
  ctx.font = "600 16px system-ui, sans-serif";
  const words = game.message.split(" ");
  const lines = [""];
  for (const word of words) {
    const trial = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word;
    if (ctx.measureText(trial).width > 470 && lines.length < 2) lines.push(word);
    else lines[lines.length - 1] = trial;
  }
  lines.forEach((line, i) => text(ctx, line, 104, 672 + i * 24, 16, INK, "left", 600));

  const hb = LAYOUT.hintButton;
  ctx.fillStyle = "#261c36";
  rr(ctx, hb.x, hb.y, hb.w, hb.h, 9);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, `HINT (${game.hintsUsed})`, hb.x + hb.w / 2, hb.y + hb.h / 2, 13, DIM, "center", 800);

  // inventory: latest finds, six slots and the running count
  text(ctx, `INVENTORY ${game.inventory.length} / ${TOTALS.items}`, 706, 664, 12, BRASS, "left", 800);
  const shown = game.inventory.slice(-6);
  for (let i = 0; i < 6; i++) {
    const x = 706 + i * 66;
    const item = shown[i];
    ctx.fillStyle = item ? "#3d2150" : "#211830";
    rr(ctx, x, 674, 58, 40, 9);
    ctx.fill();
    ctx.strokeStyle = item ? BRASS : PANEL_EDGE;
    ctx.lineWidth = 2;
    ctx.stroke();
    if (item) drawItemGlyph(ctx, item, x + 29, 694);
    // empty inventory reads as "36 finds still hidden", not as a void
    else if (game.inventory.length === 0) text(ctx, "?", x + 29, 694, 20, "rgba(232,176,75,0.55)", "center", 900);
    else text(ctx, "·", x + 29, 694, 20, "#4a3a5e", "center", 900);
  }
}

function drawItemGlyph(ctx, item, x, y) {
  const icons = ["key", "star", "gear", "moon", "leaf", "bell", "drop", "flower"];
  let hash = 0;
  for (const ch of item) hash = (hash * 31 + ch.charCodeAt(0)) % 997;
  drawClueIcon(ctx, icons[hash % icons.length], x, y, 28, BRASS);
}

function drawMochi(ctx, x, y, t, s = 1) {
  const bob = Math.sin(t * 2.4) * 3 * s;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(s, s);
  ctx.fillStyle = "#ffd3e4";
  ctx.beginPath();
  ctx.ellipse(0, 8, 46, 42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff0f6";
  ctx.beginPath();
  ctx.ellipse(-12, -12, 22, 15, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffd3e4";
  ctx.beginPath();
  ctx.ellipse(-34, -30, 13, 17, -0.4, 0, Math.PI * 2);
  ctx.ellipse(34, -30, 13, 17, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PINK;
  ctx.beginPath();
  ctx.ellipse(-34, -29, 7, 10, -0.4, 0, Math.PI * 2);
  ctx.ellipse(34, -29, 7, 10, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2a1a3d";
  ctx.beginPath();
  ctx.arc(-15, 2, 4.5, 0, Math.PI * 2);
  ctx.arc(15, 2, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#2a1a3d";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 10, 8, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,120,170,0.65)";
  ctx.beginPath();
  ctx.ellipse(-27, 12, 9, 6, 0, 0, Math.PI * 2);
  ctx.ellipse(27, 12, 9, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---- clue icons ---------------------------------------------------------

export function drawClueIcon(ctx, icon, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 3.5;
  const u = s / 30;
  if (icon === "clock") {
    ctx.beginPath(); ctx.arc(0, 0, 14 * u, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -10 * u); ctx.moveTo(0, 0); ctx.lineTo(7 * u, 4 * u); ctx.stroke();
  } else if (icon === "arrow") {
    ctx.beginPath(); ctx.moveTo(-13 * u, 0); ctx.lineTo(9 * u, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4 * u, -8 * u); ctx.lineTo(14 * u, 0); ctx.lineTo(4 * u, 8 * u); ctx.closePath(); ctx.fill();
  } else if (icon === "dots") {
    [[-10, -6], [0, 4], [10, -6], [-5, 10], [7, 10]].forEach(([dx, dy]) => {
      ctx.beginPath(); ctx.arc(dx * u, dy * u, 3.4 * u, 0, Math.PI * 2); ctx.fill();
    });
  } else if (icon === "key") {
    ctx.beginPath(); ctx.arc(-7 * u, 0, 7 * u, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(14 * u, 0); ctx.moveTo(9 * u, 0); ctx.lineTo(9 * u, 7 * u); ctx.moveTo(14 * u, 0); ctx.lineTo(14 * u, 8 * u); ctx.stroke();
  } else if (icon === "moon") {
    ctx.beginPath(); ctx.arc(0, 0, 13 * u, Math.PI * 0.35, Math.PI * 1.65); ctx.stroke();
    ctx.beginPath(); ctx.arc(6 * u, 0, 10 * u, Math.PI * 1.5, Math.PI * 0.5, true); ctx.stroke();
  } else if (icon === "star" || icon === "sun") {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const r = (i % 2 ? 6 : 14) * u;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  } else if (icon === "leaf" || icon === "flower") {
    ctx.beginPath(); ctx.ellipse(0, 0, 8 * u, 14 * u, 0.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#f3e6c8";
    ctx.beginPath(); ctx.moveTo(-7 * u, 10 * u); ctx.lineTo(7 * u, -10 * u); ctx.stroke();
  } else if (icon === "gear") {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 7 * u, Math.sin(a) * 7 * u);
      ctx.lineTo(Math.cos(a) * 14 * u, Math.sin(a) * 14 * u);
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 0, 8 * u, 0, Math.PI * 2); ctx.fill();
  } else if (icon === "bell") {
    ctx.beginPath(); ctx.arc(0, -2 * u, 11 * u, Math.PI, 0); ctx.lineTo(13 * u, 9 * u); ctx.lineTo(-13 * u, 9 * u); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 13 * u, 3.5 * u, 0, Math.PI * 2); ctx.fill();
  } else if (icon === "flame" || icon === "candle") {
    ctx.beginPath();
    ctx.moveTo(0, -15 * u);
    ctx.quadraticCurveTo(10 * u, -2 * u, 6 * u, 8 * u);
    ctx.quadraticCurveTo(3 * u, 14 * u, 0, 14 * u);
    ctx.quadraticCurveTo(-3 * u, 14 * u, -6 * u, 8 * u);
    ctx.quadraticCurveTo(-10 * u, -2 * u, 0, -15 * u);
    ctx.fill();
  } else if (icon === "drop") {
    ctx.beginPath();
    ctx.moveTo(0, -15 * u);
    ctx.quadraticCurveTo(11 * u, 2 * u, 8 * u, 9 * u);
    ctx.quadraticCurveTo(4 * u, 15 * u, 0, 15 * u);
    ctx.quadraticCurveTo(-4 * u, 15 * u, -8 * u, 9 * u);
    ctx.quadraticCurveTo(-11 * u, 2 * u, 0, -15 * u);
    ctx.fill();
  } else if (icon === "book") {
    rr(ctx, -11 * u, -14 * u, 22 * u, 28 * u, 3);
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -14 * u); ctx.lineTo(0, 14 * u); ctx.stroke();
  } else if (icon === "bee") {
    ctx.beginPath(); ctx.ellipse(0, 2 * u, 11 * u, 9 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f3e6c8";
    ctx.fillRect(-3 * u, -7 * u, 5 * u, 18 * u);
  } else if (icon === "vine") {
    ctx.beginPath();
    ctx.moveTo(-10 * u, 14 * u);
    ctx.quadraticCurveTo(12 * u, 4 * u, -6 * u, -6 * u);
    ctx.quadraticCurveTo(-14 * u, -12 * u, 6 * u, -14 * u);
    ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(0, 0, 10 * u, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ---- overlays -----------------------------------------------------------

function drawShiftStamp(ctx, game) {
  ctx.save();
  ctx.translate(632, 548);
  ctx.rotate(-0.05);
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#ff6a45";
  rr(ctx, -210, -46, 420, 92, 16);
  ctx.fill();
  ctx.strokeStyle = "#fff7e8";
  ctx.lineWidth = 7;
  ctx.stroke();
  text(ctx, "⚠ ROOM SHIFTED!", 0, -16, 41, "#fff", "center", 900);
  const rule = SHIFT_RULES[currentRoom(game).shiftRule];
  text(ctx, `${rule.name} · shift ×${game.shifts} · no game over`,
    0, 24, 19, "#fff", "center", 800);
  ctx.restore();
}

function drawRoomClear(ctx, game, room) {
  ctx.fillStyle = "rgba(18,13,26,0.45)";
  ctx.fillRect(0, TOP, W, FLOOR_Y - TOP);
  text(ctx, `${room.name} — ESCAPED!`, 640, 360, 44, INK, "center", 900);
  text(ctx, `Mistakes ${game.mistakes} · Shifts ${game.shifts} · Items ${game.inventory.length}`,
    640, 408, 20, BRASS, "center", 700);
  const b = LAYOUT.nextButton;
  ctx.fillStyle = PINK_DEEP;
  rr(ctx, b.x, b.y, b.w, b.h, 12);
  ctx.fill();
  text(ctx, "NEXT ROOM ▸", b.x + b.w / 2, b.y + b.h / 2, 21, "#fff", "center", 900);
}

function drawEscaped(ctx, game) {
  // translucent card: the opened room stays visible on both sides
  ctx.fillStyle = "rgba(29,22,38,0.88)";
  rr(ctx, 420, 188, 440, 300, 18);
  ctx.fill();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, "🎉 YOU ESCAPED!", 640, 236, 40, INK, "center", 900);
  text(ctx, "All 6 shifting rooms, in order.", 640, 276, 17, DIM, "center", 600);
  const lines = [
    `Time ${formatTime(game.elapsed)}`,
    `Mistakes ${game.mistakes} · Room shifts ${game.shifts}`,
    `Items found ${game.inventory.length} / ${TOTALS.items}`,
    `Rating ${rating(game)}`,
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 322 + i * 36, 21, BRASS, "center", 800));
  text(ctx, "Play again", 640, 468, 15, DIM, "center", 700);
}

// ---- input hit-testing --------------------------------------------------

export function hitTest(game, x, y) {
  const room = currentRoom(game);
  const layout = layoutOf(room);
  const inBox = (b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

  if (game.phase === "room-clear" && inBox(LAYOUT.nextButton)) return { kind: "next" };
  if (inBox(LAYOUT.hintButton)) return { kind: "hint" };

  if (game.phase === "playing") {
    const r = dialPanelRect(game, room);
    if (inBox({ x: r.x + 192, y: r.y + 30, w: 86, h: 56 })) return { kind: "open" };
    for (let i = 0; i < 3; i++) {
      const dx = r.x + 16 + i * 58;
      if (x >= dx && x <= dx + 50 && y >= r.y + 22 && y < r.y + 58) {
        return { kind: "digit", index: i, delta: 1 };
      }
      if (x >= dx && x <= dx + 50 && y >= r.y + 58 && y <= r.y + 94) {
        return { kind: "digit", index: i, delta: -1 };
      }
    }
  }

  // clue notes
  for (let i = 0; i < layout.notes.length; i++) {
    const slot = layout.notes[i];
    if (Math.abs(x - slot.x) <= 88 && Math.abs(y - slot.y) <= 38) {
      return { kind: "clue", lockId: game.clueOrder[i] };
    }
  }

  // lock badges / furniture
  for (const lock of room.locks) {
    const spot = layout.spots[lock.spot];
    if (Math.hypot(x - spot.x, y - (spot.y - 58)) < 48 ||
        Math.hypot(x - spot.x, y - spot.y) < 64) {
      return { kind: "lock", lockId: lock.id };
    }
  }
  return null;
}

export { ROOMS };
