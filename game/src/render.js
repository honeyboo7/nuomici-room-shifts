// Canvas rendering: one room in a single frame, lit from one window.
// Deep teal / plum walls and brass locks keep the category readable at
// thumbnail size; mochi pink is reserved for the guide, the selected lock
// and the clue highlights. Left panel = lock list and your planned order,
// right panel = room state (shift rule, codes, dependency), bottom =
// foreground dial, inventory and the volume strip.

import { ROOMS, SHIFT_RULES, TOTALS, lockById } from "./rooms.js";
import { currentRoom, demandedOrder, formatTime, rating } from "./state.js";

export const W = 1280;
export const H = 720;

export const LAYOUT = {
  room: { x: 194, y: 70, w: 892, h: 486 },
  leftPanel: { x: 14, y: 70, w: 168, h: 486 },
  rightPanel: { x: 1098, y: 70, w: 168, h: 486 },
  bottom: { x: 14, y: 568, w: 1252, h: 138 },
  lockSpots: {
    cabinet: { x: 318, y: 372 },
    safe: { x: 942, y: 392 },
    door: { x: 640, y: 322 },
  },
  clueSlots: [
    { x: 392, y: 96 },
    { x: 565, y: 84 },
    { x: 800, y: 96 },
  ],
  dial: { cx: 104, cy: 632, r: 50 },
  digits: [
    { x: 176, y: 596, w: 56, h: 72 },
    { x: 240, y: 596, w: 56, h: 72 },
    { x: 304, y: 596, w: 56, h: 72 },
  ],
  openButton: { x: 378, y: 600, w: 118, h: 64 },
  hintButton: { x: 378, y: 672, w: 118, h: 26 },
  nextButton: { x: 540, y: 452, w: 200, h: 52 },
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

function panel(ctx, box, title) {
  ctx.fillStyle = PANEL;
  rr(ctx, box.x, box.y, box.w, box.h, 14);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 2;
  ctx.stroke();
  if (title) text(ctx, title, box.x + box.w / 2, box.y + 24, 15, BRASS, "center", 800);
}

export function drawGame(ctx, game, t) {
  const room = currentRoom(game);
  ctx.fillStyle = "#120d1a";
  ctx.fillRect(0, 0, W, H);
  drawBanner(ctx, game, room);
  drawRoom(ctx, game, room, t);
  drawLeftPanel(ctx, game, room);
  drawRightPanel(ctx, game, room);
  drawBottom(ctx, game, room, t);
  if (game.shiftFlash > 0.02) drawShiftStamp(ctx, game);
  if (game.phase === "room-clear") drawRoomClear(ctx, game, room);
  if (game.phase === "escaped") drawEscaped(ctx, game);
}

function drawBanner(ctx, game, room) {
  const grad = ctx.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, "#2a1a3d");
  grad.addColorStop(0.5, "#3d2150");
  grad.addColorStop(1, "#2a1a3d");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 58);
  text(ctx, "OPEN THEM IN ORDER", 640, 20, 27, INK, "center", 900);
  text(ctx, "— OR THE ROOM SHIFTS —", 640, 45, 19, CORAL, "center", 900);
  text(ctx, room.name.toUpperCase(), 24, 29, 19, BRASS, "left", 800);
  text(ctx, `ROOM ${game.roomIndex + 1} / ${TOTALS.rooms}`, 24, 48, 13, DIM, "left", 700);
  text(ctx, `⏱ ${formatTime(game.elapsed)}`, 1256, 20, 19, INK, "right", 800);
  text(
    ctx,
    `Mistakes: ${game.mistakes} · Shifted ×${game.shifts}`,
    1256, 44, 14, game.shifts ? CORAL : DIM, "right", 700,
  );
}

// ---- the room itself -------------------------------------------------

function drawRoom(ctx, game, room, t) {
  const p = room.palette;
  const box = LAYOUT.room;
  ctx.save();
  rr(ctx, box.x, box.y, box.w, box.h, 14);
  ctx.clip();

  const shake = game.shiftFlash > 0.02 ? Math.sin(t * 60) * 5 * game.shiftFlash : 0;
  ctx.translate(shake, 0);

  // back wall with wallpaper diamonds, side walls darker (one light source)
  ctx.fillStyle = p.wall;
  ctx.fillRect(box.x, box.y, box.w, 368);
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  for (let x = box.x + 24; x < box.x + box.w; x += 48) {
    for (let y = box.y + 24; y < box.y + 360; y += 48) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-5, -5, 10, 10);
      ctx.restore();
    }
  }
  ctx.fillStyle = p.wallDark;
  ctx.beginPath();
  ctx.moveTo(box.x, box.y);
  ctx.lineTo(box.x + 120, box.y + 54);
  ctx.lineTo(box.x + 120, box.y + 368);
  ctx.lineTo(box.x, box.y + 420);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(box.x + box.w, box.y);
  ctx.lineTo(box.x + box.w - 120, box.y + 54);
  ctx.lineTo(box.x + box.w - 120, box.y + 368);
  ctx.lineTo(box.x + box.w, box.y + 420);
  ctx.closePath();
  ctx.fill();

  drawWindow(ctx, room, t);
  drawThemeProps(ctx, game, room, t);

  // floor planks + rug
  ctx.fillStyle = p.floor;
  ctx.beginPath();
  ctx.moveTo(box.x, box.y + 420);
  ctx.lineTo(box.x + 120, box.y + 368);
  ctx.lineTo(box.x + box.w - 120, box.y + 368);
  ctx.lineTo(box.x + box.w, box.y + 420);
  ctx.lineTo(box.x + box.w, box.y + box.h);
  ctx.lineTo(box.x, box.y + box.h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = p.floorDark;
  ctx.lineWidth = 3;
  for (let i = 0; i < 9; i++) {
    const y = box.y + 392 + i * 14;
    ctx.beginPath();
    ctx.moveTo(box.x + 30 - i * 6, y);
    ctx.lineTo(box.x + box.w - 30 + i * 6, y);
    ctx.stroke();
  }
  ctx.fillStyle = p.rug;
  ctx.beginPath();
  ctx.ellipse(640, 512, 270, 42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p.trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(640, 512, 238, 33, 0, 0, Math.PI * 2);
  ctx.stroke();

  drawDoor(ctx, game, room);
  drawCabinet(ctx, game, room);
  drawSafe(ctx, game, room);
  drawClueCards(ctx, game, room, t);
  drawLockBadges(ctx, game, room, t);

  // vignette
  const vig = ctx.createRadialGradient(640, 300, 320, 640, 300, 720);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.42)");
  ctx.fillStyle = vig;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  ctx.restore();

  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 2;
  rr(ctx, box.x, box.y, box.w, box.h, 14);
  ctx.stroke();

  // message strip
  ctx.fillStyle = "rgba(18,13,26,0.88)";
  rr(ctx, box.x + 16, box.y + box.h - 44, box.w - 32, 34, 10);
  ctx.fill();
  text(ctx, game.message, 640, box.y + box.h - 27, 16, INK, "center", 600);
}

function drawWindow(ctx, room, t) {
  const p = room.palette;
  // arched window, upper left of the back wall: the room's one light source
  ctx.fillStyle = "#0e2233";
  rr(ctx, 356, 128, 104, 150, 48);
  ctx.fill();
  const sky = ctx.createLinearGradient(0, 128, 0, 278);
  sky.addColorStop(0, "#bfe6ff");
  sky.addColorStop(1, "#5e93b8");
  ctx.fillStyle = sky;
  rr(ctx, 364, 136, 88, 134, 42);
  ctx.fill();
  ctx.fillStyle = "#fff3c4";
  ctx.beginPath();
  ctx.arc(428, 168, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p.trim;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(408, 136);
  ctx.lineTo(408, 270);
  ctx.moveTo(364, 204);
  ctx.lineTo(452, 204);
  ctx.stroke();
  // light shaft across the floor
  ctx.fillStyle = "rgba(255,240,190,0.13)";
  ctx.beginPath();
  ctx.moveTo(380, 270);
  ctx.lineTo(452, 270);
  ctx.lineTo(720, 540);
  ctx.lineTo(470, 540);
  ctx.closePath();
  ctx.fill();
}

function drawDoor(ctx, game, room) {
  const p = room.palette;
  const open = game.opened.includes(3);
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(640, 478, 104, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.wallDark;
  rr(ctx, 552, 168, 176, 308, 10);
  ctx.fill();
  if (open || game.phase === "escaped") {
    const light = ctx.createLinearGradient(0, 180, 0, 476);
    light.addColorStop(0, "#fff7d6");
    light.addColorStop(1, "#ffc46e");
    ctx.fillStyle = light;
    rr(ctx, 566, 182, 148, 294, 8);
    ctx.fill();
    ctx.fillStyle = "#7a4a21";
    ctx.beginPath();
    ctx.moveTo(566, 182);
    ctx.lineTo(640, 210);
    ctx.lineTo(640, 476);
    ctx.lineTo(566, 476);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = "#4a2f1d";
    rr(ctx, 566, 182, 148, 294, 8);
    ctx.fill();
    ctx.strokeStyle = "#2e1c10";
    ctx.lineWidth = 4;
    rr(ctx, 584, 204, 112, 104, 6);
    ctx.stroke();
    rr(ctx, 584, 330, 112, 104, 6);
    ctx.stroke();
    ctx.fillStyle = BRASS;
    ctx.beginPath();
    ctx.arc(692, 338, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  text(ctx, "DOOR", 640, 156, 15, p.accent, "center", 800);
}

function drawCabinet(ctx, game, room) {
  const open = game.opened.includes(1);
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(318, 482, 96, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#4a2f1d";
  rr(ctx, 236, 300, 164, 176, 8);
  ctx.fill();
  ctx.fillStyle = "#5d3b24";
  rr(ctx, 248, 314, 64, 148, 6);
  ctx.fill();
  rr(ctx, 324, 314, 64, 148, 6);
  ctx.fill();
  if (open) {
    ctx.fillStyle = "#ffe9a8";
    rr(ctx, 256, 330, 48, 90, 5);
    ctx.fill();
    ctx.strokeStyle = "#c9973f";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(258, 362);
    ctx.lineTo(302, 362);
    ctx.moveTo(258, 392);
    ctx.lineTo(302, 392);
    ctx.stroke();
    ctx.fillStyle = "#7a3da6";
    rr(ctx, 266, 338, 12, 20, 3);
    ctx.fill();
    ctx.fillStyle = "#4da63d";
    ctx.beginPath();
    ctx.arc(290, 382, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#5d3b24";
    ctx.beginPath();
    ctx.moveTo(324, 314);
    ctx.lineTo(368, 336);
    ctx.lineTo(368, 462);
    ctx.lineTo(324, 462);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = BRASS;
  ctx.beginPath();
  ctx.arc(306, 392, 6, 0, Math.PI * 2);
  ctx.arc(330, 392, 6, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, lockById(room, 1).name.toUpperCase(), 318, 462, 13, room.palette.accent, "center", 800);
}

function drawSafe(ctx, game, room) {
  const open = game.opened.includes(2);
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(942, 482, 92, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2c3440";
  rr(ctx, 866, 316, 152, 160, 14);
  ctx.fill();
  ctx.strokeStyle = "#57657a";
  ctx.lineWidth = 4;
  rr(ctx, 880, 330, 124, 132, 10);
  ctx.stroke();
  if (open) {
    ctx.fillStyle = "#ffe9a8";
    rr(ctx, 890, 342, 70, 108, 8);
    ctx.fill();
    ctx.strokeStyle = "#c9973f";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(894, 378);
    ctx.lineTo(956, 378);
    ctx.moveTo(894, 414);
    ctx.lineTo(956, 414);
    ctx.stroke();
    ctx.fillStyle = "#a63d4d";
    ctx.beginPath();
    ctx.arc(912, 362, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3d6ea6";
    rr(ctx, 930, 388, 18, 22, 4);
    ctx.fill();
    ctx.fillStyle = "#39434f";
    ctx.beginPath();
    ctx.moveTo(960, 330);
    ctx.lineTo(1012, 356);
    ctx.lineTo(1012, 462);
    ctx.lineTo(960, 462);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(942, 392, 30, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(942, 392);
      ctx.lineTo(942 + Math.cos(a) * 30, 392 + Math.sin(a) * 30);
      ctx.stroke();
    }
    ctx.fillStyle = BRASS;
    ctx.beginPath();
    ctx.arc(942, 392, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  text(ctx, lockById(room, 2).name.toUpperCase(), 942, 462, 13, room.palette.accent, "center", 800);
}

function drawThemeProps(ctx, game, room, t) {
  const p = room.palette;
  // bookshelf right of the door in every room, dressed per theme
  ctx.fillStyle = "#3a2617";
  rr(ctx, 748, 196, 108, 196, 6);
  ctx.fill();
  const bookColors = ["#a63d4d", "#3d6ea6", "#4da63d", "#a68a3d", "#7a3da6", "#3da69a"];
  for (let shelf = 0; shelf < 3; shelf++) {
    const y = 214 + shelf * 60;
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = bookColors[(i + shelf * 2 + game.roomIndex) % bookColors.length];
      ctx.fillRect(758 + i * 15, y, 11, 40);
    }
    ctx.fillStyle = "#2a1a0e";
    ctx.fillRect(752, y + 42, 100, 6);
  }
  // theme dressing on the left floor and back wall
  ctx.save();
  if (room.theme === "plants") {
    for (const [x, s] of [[486, 1], [516, 0.7], [770, 0.8]]) {
      ctx.fillStyle = "#8a4a2e";
      ctx.beginPath();
      ctx.moveTo(x - 18 * s, 470);
      ctx.lineTo(x + 18 * s, 470);
      ctx.lineTo(x + 12 * s, 438);
      ctx.lineTo(x - 12 * s, 438);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#4da63d";
      ctx.lineWidth = 5;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(x, 440);
        ctx.quadraticCurveTo(x + i * 16 * s, 400, x + i * 22 * s, 372 + Math.abs(i) * 10);
        ctx.stroke();
      }
    }
  } else if (room.theme === "gears") {
    for (const [x, y, r] of [[492, 300, 34], [520, 368, 24], [770, 150, 20]]) {
      ctx.fillStyle = "#8a6a2e";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.wall;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#8a6a2e";
      ctx.lineWidth = 7;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + t * 0.2;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8);
        ctx.lineTo(x + Math.cos(a) * r * 1.18, y + Math.sin(a) * r * 1.18);
        ctx.stroke();
      }
    }
  } else if (room.theme === "kitchen") {
    ctx.fillStyle = "#39434f";
    rr(ctx, 452, 388, 92, 84, 8);
    ctx.fill();
    ctx.fillStyle = "#151a20";
    ctx.beginPath();
    ctx.arc(478, 408, 14, 0, Math.PI * 2);
    ctx.arc(518, 408, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = CORAL;
    ctx.beginPath();
    ctx.arc(478, 408, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#c9d4e0";
    rr(ctx, 462, 372, 34, 18, 6);
    ctx.fill();
  } else if (room.theme === "stars") {
    ctx.fillStyle = "#fff3c4";
    for (let i = 0; i < 26; i++) {
      const x = 340 + ((i * 97) % 620);
      const y = 96 + ((i * 53) % 180);
      ctx.beginPath();
      ctx.arc(x, y, i % 3 === 0 ? 2.6 : 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(500, 452);
    ctx.lineTo(556, 348);
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(500, 452);
    ctx.lineTo(466, 476);
    ctx.moveTo(500, 452);
    ctx.lineTo(534, 476);
    ctx.stroke();
  } else if (room.theme === "toys") {
    const blocks = ["#ff7a59", "#ffd166", "#6ec6ff", "#b7e26b"];
    blocks.forEach((c, i) => {
      ctx.fillStyle = c;
      rr(ctx, 462 + (i % 2) * 40, 430 - Math.floor(i / 2) * 40, 38, 38, 5);
      ctx.fill();
      text(ctx, "ABCD"[i], 481 + (i % 2) * 40, 450 - Math.floor(i / 2) * 40, 20, "#2a1a3d", "center", 900);
    });
    ctx.fillStyle = PINK;
    ctx.beginPath();
    ctx.arc(788, 448, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(780, 440, 8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // study: globe + stacked books
    ctx.fillStyle = "#3d6ea6";
    ctx.beginPath();
    ctx.arc(498, 402, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#4da63d";
    ctx.beginPath();
    ctx.ellipse(486, 392, 16, 10, 0.5, 0, Math.PI * 2);
    ctx.ellipse(512, 416, 13, 8, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(498, 436);
    ctx.lineTo(498, 468);
    ctx.moveTo(472, 470);
    ctx.lineTo(524, 470);
    ctx.stroke();
  }
  ctx.restore();
}

// Clue cards: one big card per lock, hung in clueOrder slots. The dot row
// under the icon is the order evidence (filled dot = this lock's place).
function drawClueCards(ctx, game, room, t) {
  const order = demandedOrder(game);
  LAYOUT.clueSlots.forEach((slot, i) => {
    const lockId = game.clueOrder[i];
    const lock = lockById(room, lockId);
    const clue = lock.clues[0];
    const spot = LAYOUT.lockSpots[lock.spot];
    const selected = game.selectedLock === lockId && !game.opened.includes(lockId);

    if (game.ghostClues) {
      ctx.strokeStyle = "rgba(255,122,89,0.55)";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      rr(ctx, slot.x + 14, slot.y + 12, 150, 104, 10);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // dashed evidence line from card to its lock: only the lock being
    // dialed gets the bright line, the rest fade so the thumbnail stays calm
    ctx.strokeStyle = selected ? PINK : "rgba(255,207,110,0.38)";
    ctx.lineWidth = selected ? 6 : 3;
    ctx.setLineDash(selected ? [12, 8] : [7, 8]);
    ctx.beginPath();
    ctx.moveTo(slot.x + 75, slot.y + 104);
    ctx.quadraticCurveTo((slot.x + 75 + spot.x) / 2, slot.y + 170, spot.x, spot.y - 34);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = selected ? "#fff3d6" : "#f3e6c8";
    rr(ctx, slot.x, slot.y, 150, 104, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? PINK_DEEP : BRASS;
    ctx.lineWidth = selected ? 5 : 3;
    ctx.stroke();
    drawClueIcon(ctx, clue.icon, slot.x + 30, slot.y + 38, 25, "#5a3d1d");
    text(ctx, clue.title, slot.x + 100, slot.y + 30, 13, "#5a3d1d", "center", 800);
    text(ctx, `for LOCK ${lockId}`, slot.x + 100, slot.y + 52, 13, PINK_DEEP, "center", 800);
    // order dots: position of this lock in the demanded order
    const pos = order.indexOf(lockId);
    for (let d = 0; d < 3; d++) {
      ctx.fillStyle = d === pos ? PINK_DEEP : "#c9b48a";
      ctx.beginPath();
      ctx.arc(slot.x + 48 + d * 26, slot.y + 84, d === pos ? 11 : 7, 0, Math.PI * 2);
      ctx.fill();
      if (d === pos) {
        ctx.strokeStyle = "#fff7e8";
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    }
    text(ctx, pos === 0 ? "1st" : pos === 1 ? "2nd" : pos === 2 ? "3rd" : "open",
      slot.x + 124, slot.y + 84, 16, PINK_DEEP, "center", 900);
  });
}

function drawLockBadges(ctx, game, room, t) {
  for (const lock of room.locks) {
    const spot = LAYOUT.lockSpots[lock.spot];
    const open = game.opened.includes(lock.id);
    const selected = game.selectedLock === lock.id && !open;
    const pulse = selected ? 1 + Math.sin(t * 5) * 0.06 : 1;
    ctx.save();
    ctx.translate(spot.x, spot.y - 58);
    ctx.scale(pulse, pulse);
    if (selected) {
      ctx.fillStyle = "rgba(255,158,196,0.35)";
      ctx.beginPath();
      ctx.arc(0, 0, 40, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = open ? "#4da63d" : selected ? PINK_DEEP : BRASS;
    ctx.beginPath();
    ctx.arc(0, 0, 27, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fff7e8";
    ctx.lineWidth = 4;
    ctx.stroke();
    text(ctx, open ? "✓" : String(lock.id), 0, 1, 28, "#fff", "center", 900);
    ctx.restore();
    if (!open) drawPadlock(ctx, spot.x, spot.y + 6, selected ? PINK : BRASS);
  }
}

function drawPadlock(ctx, x, y, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(x, y - 8, 13, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = color;
  rr(ctx, x - 18, y - 8, 36, 30, 6);
  ctx.fill();
  ctx.fillStyle = "#2a1a3d";
  ctx.beginPath();
  ctx.arc(x, y + 5, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x - 2, y + 5, 4, 9);
}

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

// ---- side panels ------------------------------------------------------

function drawLeftPanel(ctx, game, room) {
  const box = LAYOUT.leftPanel;
  panel(ctx, box, "LOCK LIST");
  room.locks.forEach((lock, i) => {
    const y = box.y + 78 + i * 86;
    const open = game.opened.includes(lock.id);
    const selected = game.selectedLock === lock.id && !open;
    ctx.fillStyle = selected ? "#3d2150" : "#261c36";
    rr(ctx, box.x + 12, y - 34, box.w - 24, 72, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? PINK : PANEL_EDGE;
    ctx.lineWidth = selected ? 3 : 2;
    ctx.stroke();
    ctx.fillStyle = open ? "#4da63d" : selected ? PINK_DEEP : BRASS;
    ctx.beginPath();
    ctx.arc(box.x + 40, y, 19, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, open ? "✓" : String(lock.id), box.x + 40, y + 1, 20, "#fff", "center", 900);
    const words = lock.name.split(" ");
    if (lock.name.length > 11 && words.length > 1) {
      text(ctx, words[0], box.x + 64, y - 19, 13, INK, "left", 800);
      text(ctx, words.slice(1).join(" "), box.x + 64, y - 3, 13, INK, "left", 800);
    } else {
      text(ctx, lock.name, box.x + 64, y - 12, 13, INK, "left", 800);
    }
    text(ctx, open ? "OPEN" : selected ? "DIALING…" : "closed",
      box.x + 64, y + 16, 12, open ? "#9fe08a" : selected ? PINK : DIM, "left", 700);
  });

  const planY = box.y + 356;
  text(ctx, "YOUR ORDER", box.x + box.w / 2, planY, 14, BRASS, "center", 800);
  for (let i = 0; i < 3; i++) {
    const x = box.x + 16 + i * 50;
    ctx.fillStyle = game.plan[i] ? PINK_DEEP : "#261c36";
    rr(ctx, x, planY + 14, 42, 42, 10);
    ctx.fill();
    ctx.strokeStyle = game.plan[i] ? "#ffd3e4" : PANEL_EDGE;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    text(ctx, game.plan[i] ? String(game.plan[i]) : "?", x + 21, planY + 36, 23, "#fff", "center", 900);
    if (i < 2) text(ctx, "›", x + 46, planY + 36, 18, DIM, "center", 900);
  }
  text(ctx, "click a lock row", box.x + box.w / 2, planY + 74, 11, DIM, "center", 600);
  text(ctx, "to plan its place", box.x + box.w / 2, planY + 90, 11, DIM, "center", 600);
}

function drawRightPanel(ctx, game, room) {
  const box = LAYOUT.rightPanel;
  const rule = SHIFT_RULES[room.shiftRule];
  panel(ctx, box, "ROOM STATE");
  const rows = [
    ["SHIFT RULE", rule.name, CORAL],
    ["SHIFTS SO FAR", `×${game.shifts}`, game.shifts ? CORAL : INK],
    ["CODES", game.codeOffset ? `RESET +${game.codeOffset}` : "as clued", game.codeOffset ? CORAL : INK],
    ["CLUES", game.ghostClues ? "moved!" : "in place", game.ghostClues ? CORAL : INK],
    ["ORDER", game.orderFlip ? "FLIPPED" : "as clued", game.orderFlip ? CORAL : INK],
  ];
  rows.forEach(([label, value, color], i) => {
    const y = box.y + 72 + i * 58;
    text(ctx, label, box.x + 16, y, 12, DIM, "left", 700);
    text(ctx, value, box.x + 16, y + 22, 17, color, "left", 900);
  });
  const depY = box.y + 372;
  text(ctx, "DEPENDENCY", box.x + box.w / 2, depY, 13, BRASS, "center", 800);
  const remaining = demandedOrder(game);
  text(ctx, remaining.length ? remaining.join(" → ") : "all open",
    box.x + box.w / 2, depY + 28, 20, INK, "center", 900);
  text(ctx, "wrong order = shift,", box.x + box.w / 2, depY + 58, 11, DIM, "center", 600);
  text(ctx, "never game over", box.x + box.w / 2, depY + 74, 11, DIM, "center", 600);
}

// ---- bottom: dial, inventory, mochi -----------------------------------

function drawBottom(ctx, game, room, t) {
  const box = LAYOUT.bottom;
  panel(ctx, box, null);
  const lock = lockById(room, game.selectedLock);

  // foreground rotary dial
  const { cx, cy, r } = LAYOUT.dial;
  ctx.fillStyle = "#2c3440";
  ctx.beginPath();
  ctx.arc(cx, cy, r + 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 4;
  ctx.stroke();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    text(ctx, String(i), cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12),
      15, DIM, "center", 800);
  }
  const needle = (game.dial[2] / 10) * Math.PI * 2 - Math.PI / 2;
  ctx.strokeStyle = PINK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needle) * (r - 24), cy + Math.sin(needle) * (r - 24));
  ctx.stroke();
  ctx.fillStyle = BRASS;
  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, "DIAL", cx, box.y + 14, 13, BRASS, "center", 800);

  // digit wheels
  LAYOUT.digits.forEach((d, i) => {
    ctx.fillStyle = "#fff3d6";
    rr(ctx, d.x, d.y, d.w, d.h, 9);
    ctx.fill();
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, String(game.dial[i]), d.x + d.w / 2, d.y + d.h / 2 + 2, 42, "#2a1a3d", "center", 900);
    text(ctx, "▲", d.x + d.w - 11, d.y + 11, 11, "#a68a5a", "center", 800);
    text(ctx, "▼", d.x + d.w - 11, d.y + d.h - 11, 11, "#a68a5a", "center", 800);
  });
  text(ctx, lock ? `dial the ${lock.name} code` : "", 268, box.y + 14, 13, DIM, "center", 700);

  // OPEN + hint
  const ob = LAYOUT.openButton;
  ctx.fillStyle = PINK_DEEP;
  rr(ctx, ob.x, ob.y, ob.w, ob.h, 12);
  ctx.fill();
  ctx.strokeStyle = "#ffd3e4";
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, "OPEN ▸", ob.x + ob.w / 2, ob.y + ob.h / 2 + 1, 24, "#fff", "center", 900);
  const hb = LAYOUT.hintButton;
  ctx.fillStyle = "#261c36";
  rr(ctx, hb.x, hb.y, hb.w, hb.h, 8);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, `HINT (${game.hintsUsed})`, hb.x + hb.w / 2, hb.y + hb.h / 2, 13, DIM, "center", 800);

  // inventory: latest finds, six slots
  text(ctx, `INVENTORY · ${game.inventory.length} / ${TOTALS.items} found`,
    530, box.y + 18, 13, BRASS, "left", 800);
  const shown = game.inventory.slice(-6);
  for (let i = 0; i < 6; i++) {
    const x = 530 + i * 82;
    const item = shown[i];
    ctx.fillStyle = item ? "#3d2150" : "#211830";
    rr(ctx, x, box.y + 34, 74, 74, 10);
    ctx.fill();
    ctx.strokeStyle = item ? BRASS : PANEL_EDGE;
    ctx.lineWidth = 2;
    ctx.stroke();
    if (item) {
      drawItemGlyph(ctx, item, x + 37, box.y + 62);
      const words = item.split(" ");
      text(ctx, words[0], x + 37, box.y + 90, 11, INK, "center", 700);
      if (words[1]) text(ctx, words.slice(1).join(" "), x + 37, box.y + 102, 11, DIM, "center", 600);
    } else {
      text(ctx, "·", x + 37, box.y + 70, 22, "#4a3a5e", "center", 900);
    }
  }

  drawMochi(ctx, game, 1146, 630, t);

  text(ctx,
    `${TOTALS.rooms} ROOMS · ${TOTALS.locks} LOCKS · ${TOTALS.clues} CLUES · ${TOTALS.items} ITEMS · ${TOTALS.shiftRules} SHIFT RULES`,
    640, box.y + box.h - 12, 12, DIM, "center", 700);
}

function drawItemGlyph(ctx, item, x, y) {
  const icons = ["key", "star", "gear", "moon", "leaf", "bell", "drop", "flower"];
  let hash = 0;
  for (const ch of item) hash = (hash * 31 + ch.charCodeAt(0)) % 997;
  drawClueIcon(ctx, icons[hash % icons.length], x, y, 26, BRASS);
}

function drawMochi(ctx, game, x, y, t) {
  const bob = Math.sin(t * 2.4) * 3;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(0, 52 - bob, 44, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  // pink mochi body
  ctx.fillStyle = "#ffd3e4";
  ctx.beginPath();
  ctx.ellipse(0, 8, 46, 42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff0f6";
  ctx.beginPath();
  ctx.ellipse(-12, -12, 22, 15, -0.5, 0, Math.PI * 2);
  ctx.fill();
  // ears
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
  // face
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
  // pointing arm toward the dial / clues
  ctx.strokeStyle = "#ffd3e4";
  ctx.lineWidth = 13;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-40, 18);
  ctx.lineTo(-72, -8);
  ctx.stroke();
  ctx.restore();
  text(ctx, "mochi guide", x, y + 66, 11, DIM, "center", 600);
}

// ---- overlays ----------------------------------------------------------

function drawShiftStamp(ctx, game) {
  ctx.save();
  ctx.translate(640, 462);
  ctx.rotate(-0.07);
  ctx.globalAlpha = Math.min(1, game.shiftFlash + 0.25);
  ctx.fillStyle = "rgba(255,122,89,0.92)";
  rr(ctx, -175, -38, 350, 76, 14);
  ctx.fill();
  ctx.strokeStyle = "#fff7e8";
  ctx.lineWidth = 4;
  ctx.stroke();
  text(ctx, "⚠ ROOM SHIFTED!", 0, -13, 31, "#fff", "center", 900);
  const rule = SHIFT_RULES[currentRoom(game).shiftRule];
  text(ctx, `${rule.name} · shift ×${game.shifts}`, 0, 20, 18, "#fff", "center", 800);
  ctx.restore();
}

function drawRoomClear(ctx, game, room) {
  ctx.fillStyle = "rgba(18,13,26,0.55)";
  ctx.fillRect(LAYOUT.room.x, LAYOUT.room.y, LAYOUT.room.w, LAYOUT.room.h);
  text(ctx, `${room.name} — ESCAPED!`, 640, 330, 40, INK, "center", 900);
  text(ctx, `Mistakes ${game.mistakes} · Shifts ${game.shifts} · Items ${game.inventory.length}`,
    640, 376, 19, BRASS, "center", 700);
  const b = LAYOUT.nextButton;
  ctx.fillStyle = PINK_DEEP;
  rr(ctx, b.x, b.y, b.w, b.h, 12);
  ctx.fill();
  text(ctx, "NEXT ROOM ▸", b.x + b.w / 2, b.y + b.h / 2, 21, "#fff", "center", 900);
}

function drawEscaped(ctx, game) {
  ctx.fillStyle = "rgba(18,13,26,0.45)";
  ctx.fillRect(LAYOUT.room.x, LAYOUT.room.y, LAYOUT.room.w, LAYOUT.room.h);
  ctx.fillStyle = PANEL;
  rr(ctx, 435, 196, 410, 300, 18);
  ctx.fill();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, "🎉 YOU ESCAPED!", 640, 240, 38, INK, "center", 900);
  text(ctx, "All 6 shifting rooms, in order.", 640, 278, 17, DIM, "center", 600);
  const lines = [
    `Time ${formatTime(game.elapsed)}`,
    `Mistakes ${game.mistakes} · Room shifts ${game.shifts}`,
    `Items found ${game.inventory.length} / ${TOTALS.items}`,
    `Rating ${rating(game)}`,
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 322 + i * 34, 20, BRASS, "center", 800));
  text(ctx, "Play again", 640, 472, 15, DIM, "center", 700);
}

// ---- input hit-testing -------------------------------------------------

export function hitTest(game, x, y) {
  const room = currentRoom(game);
  const inBox = (b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

  if (game.phase === "room-clear" && inBox(LAYOUT.nextButton)) return { kind: "next" };
  if (inBox(LAYOUT.openButton)) return { kind: "open" };
  if (inBox(LAYOUT.hintButton)) return { kind: "hint" };

  for (let i = 0; i < LAYOUT.digits.length; i++) {
    const d = LAYOUT.digits[i];
    if (x >= d.x && x <= d.x + d.w && y >= d.y - 22 && y < d.y + d.h / 2) {
      return { kind: "digit", index: i, delta: 1 };
    }
    if (x >= d.x && x <= d.x + d.w && y >= d.y + d.h / 2 && y <= d.y + d.h + 22) {
      return { kind: "digit", index: i, delta: -1 };
    }
  }

  // left-panel lock rows: plan + select
  for (let i = 0; i < room.locks.length; i++) {
    const rowY = LAYOUT.leftPanel.y + 78 + i * 86;
    if (x >= LAYOUT.leftPanel.x + 12 && x <= LAYOUT.leftPanel.x + LAYOUT.leftPanel.w - 12 &&
        y >= rowY - 34 && y <= rowY + 38) {
      return { kind: "plan", lockId: room.locks[i].id };
    }
  }

  // clue cards
  for (let i = 0; i < LAYOUT.clueSlots.length; i++) {
    const slot = LAYOUT.clueSlots[i];
    if (x >= slot.x && x <= slot.x + 150 && y >= slot.y && y <= slot.y + 104) {
      return { kind: "clue", lockId: game.clueOrder[i] };
    }
  }

  // lock badges / furniture
  for (const lock of room.locks) {
    const spot = LAYOUT.lockSpots[lock.spot];
    if (Math.hypot(x - spot.x, y - (spot.y - 58)) < 44 ||
        Math.hypot(x - spot.x, y - spot.y) < 52) {
      return { kind: "lock", lockId: lock.id };
    }
  }
  return null;
}

export { ROOMS };
