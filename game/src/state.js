// Game state and rules: read the clues, plan an opening order, dial each
// lock's code, and open them in the right order. Opening a lock out of
// order never ends the run — the room shifts instead, and what the shift
// changes depends on the room's rule (clues move, codes reset, or the
// dependency order flips), so the next decision is a new one.

import { ROOMS, SHIFT_RULES, lockById } from "./rooms.js";

export function createGame() {
  const game = {
    roomIndex: 0,
    phase: "playing", // playing | room-clear | escaped
    selectedLock: 2,
    dial: [0, 0, 0],
    plan: [],
    opened: [],
    inventory: [],
    mistakes: 0,
    shifts: 0,
    hintsUsed: 0,
    elapsed: 0,
    message: "Read the clue cards. Which lock opens first?",
    lastEvent: null,
    shiftFlash: 0,
    ghostClues: false,
    clueOrder: [1, 2, 3],
    codeOffset: 0,
    orderFlip: false,
    inspectedClue: null,
  };
  return game;
}

export function currentRoom(game) {
  return ROOMS[game.roomIndex];
}

// The order the room currently demands, after any flips.
export function demandedOrder(game) {
  const base = currentRoom(game).order;
  const remaining = base.filter((id) => !game.opened.includes(id));
  return game.orderFlip ? [...remaining].reverse() : remaining;
}

export function nextLockId(game) {
  return demandedOrder(game)[0] ?? null;
}

// The code a lock wants right now; a codes-reset shift re-dials closed locks.
export function currentCode(game, lockId) {
  const lock = lockById(currentRoom(game), lockId);
  if (!lock) return "000";
  if (game.opened.includes(lockId) || game.codeOffset === 0) return lock.code;
  return lock.code
    .split("")
    .map((d) => String((Number(d) + game.codeOffset) % 10))
    .join("");
}

export function selectLock(game, lockId) {
  if (game.phase !== "playing") return;
  if (game.opened.includes(lockId)) {
    game.message = `Lock ${lockId} is already open.`;
    return;
  }
  game.selectedLock = lockId;
  const lock = lockById(currentRoom(game), lockId);
  game.message = `Lock ${lockId} — the ${lock.name}. Dial its code, then OPEN.`;
}

export function togglePlan(game, lockId) {
  if (game.opened.includes(lockId)) return;
  const at = game.plan.indexOf(lockId);
  if (at >= 0) game.plan.splice(at, 1);
  else if (game.plan.length < 3) game.plan.push(lockId);
  game.message = game.plan.length
    ? `Your order: ${game.plan.join(" → ")}. The room may disagree.`
    : "Plan cleared. Click lock badges to plan an order.";
}

export function setDialDigit(game, index, delta) {
  game.dial[index] = (game.dial[index] + delta + 10) % 10;
}

export function typeDialDigit(game, digit) {
  game.dial = [game.dial[1], game.dial[2], digit];
}

export function inspectClue(game, lockId) {
  const lock = lockById(currentRoom(game), lockId);
  if (!lock) return;
  const clue = lock.clues[0];
  game.inspectedClue = lockId;
  const position = demandedOrder(game).indexOf(lockId);
  const when =
    position === 0 ? "first" : position === 1 ? "second" : position === 2 ? "last" : "already open";
  game.message = `${clue.title}: ${clue.text} (Lock ${lockId} opens ${when}.)`;
}

// The heart of the game. Returns an event describing what happened.
export function attemptOpen(game) {
  if (game.phase !== "playing") return { kind: "idle" };
  const room = currentRoom(game);
  const lockId = game.selectedLock;
  const lock = lockById(room, lockId);
  const entered = game.dial.join("");
  const wanted = currentCode(game, lockId);

  if (entered !== wanted) {
    game.mistakes += 1;
    game.message = `The dial clicks… wrong code for Lock ${lockId}. The clues hold the digits.`;
    game.lastEvent = { kind: "wrong-code", lockId };
    return game.lastEvent;
  }

  if (lockId !== nextLockId(game)) {
    return shiftRoom(game, lockId);
  }

  game.opened.push(lockId);
  game.inventory.push(lock.item, lock.bonus);
  game.plan = game.plan.filter((id) => id !== lockId);
  game.dial = [0, 0, 0];
  game.lastEvent = { kind: "opened", lockId, item: lock.item };

  if (game.opened.length === room.locks.length) {
    if (game.roomIndex === ROOMS.length - 1) {
      game.phase = "escaped";
      game.message = "The last door swings open. You escaped every shifting room!";
    } else {
      game.phase = "room-clear";
      game.message = `${room.name} is open. The next room is already rearranging itself…`;
    }
  } else {
    const next = nextLockId(game);
    game.selectedLock = next;
    game.message = `Lock ${lockId} opens! You found the ${lock.item}. One lock answers to the next…`;
  }
  return game.lastEvent;
}

// Wrong order, right code: no game over — the room shifts under you.
export function shiftRoom(game, lockId) {
  const room = currentRoom(game);
  const rule = SHIFT_RULES[room.shiftRule];
  game.mistakes += 1;
  game.shifts += 1;
  game.shiftFlash = 1;
  game.ghostClues = true;
  // the dial keeps the code you just entered: it was right, the order was not

  if (rule.id === "clues") {
    game.clueOrder = [game.clueOrder[2], game.clueOrder[0], game.clueOrder[1]];
  } else if (rule.id === "codes") {
    game.codeOffset = (game.codeOffset + 1) % 10;
  } else if (rule.id === "order") {
    game.orderFlip = !game.orderFlip;
  }

  game.message =
    `Right code, wrong order — the room SHIFTS! ${rule.name}: ${rule.text}`;
  game.lastEvent = { kind: "shifted", lockId, rule: rule.id };
  return game.lastEvent;
}

export function advanceRoom(game) {
  if (game.phase !== "room-clear") return;
  game.roomIndex += 1;
  game.phase = "playing";
  game.opened = [];
  game.plan = [];
  game.dial = [0, 0, 0];
  game.clueOrder = [1, 2, 3];
  game.codeOffset = 0;
  game.orderFlip = false;
  game.ghostClues = false;
  game.inspectedClue = null;
  game.selectedLock = nextLockId(game) ?? 1;
  game.message = `${currentRoom(game).name}. Three locks, one right order.`;
}

export function useHint(game) {
  if (game.phase !== "playing") return;
  game.hintsUsed += 1;
  const next = nextLockId(game);
  const lock = lockById(currentRoom(game), next);
  game.message = `Hint: Lock ${next} (${lock.name}) opens next. Its first clue: ${lock.clues[0].text}`;
}

export function restart(game) {
  Object.assign(game, createGame());
}

export function rating(game) {
  const score = 1000 - game.mistakes * 60 - game.shifts * 40 - game.hintsUsed * 30;
  if (score >= 940) return "S — Master of Order";
  if (score >= 820) return "A — Room Reader";
  if (score >= 640) return "B — Careful Escapist";
  return "C — The Rooms Moved You";
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
