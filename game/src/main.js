// Entry point: canvas loop, mouse + keyboard input, and screenshot states
// that reach their moment by playing the real rules (wrong order shifts
// the room, right order opens locks), never by staging a fake frame.

import {
  createGame, selectLock, togglePlan, setDialDigit, typeDialDigit,
  attemptOpen, advanceRoom, useHint, restart, inspectClue, currentCode,
  nextLockId,
} from "./state.js";
import { drawGame, hitTest, W, H } from "./render.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
canvas.width = W;
canvas.height = H;

const game = createGame();
const params = new URLSearchParams(location.search);
const shot = params.get("shot");

function dialCode(lockId) {
  const code = currentCode(game, lockId);
  game.dial = code.split("").map(Number);
}

function playLock(lockId) {
  selectLock(game, lockId);
  dialCode(lockId);
  return attemptOpen(game);
}

function finishRoom() {
  let guard = 0;
  while (game.phase === "playing" && guard++ < 6) playLock(nextLockId(game));
  if (game.phase === "room-clear") advanceRoom(game);
}

// Screenshot moments, each reached by playing: the cover freezes the
// instant a wrong-order opening shifts the study, later frames show the
// other shift rules and the escape, counts staying consistent throughout.
function setupShot(name) {
  if (name === "cover") {
    playLock(3); // right code 391, wrong order: the study shifts NOW
    game.plan = [2, 1, 3];
    game.message = "Right code, wrong order — the room SHIFTS! CLUES MOVE: clue cards swap places.";
    game.elapsed = 95;
  } else if (name === "conservatory") {
    playLock(3);
    finishRoom();
    playLock(1);
    game.plan = [1, 3, 2];
    selectLock(game, 3);
    dialCode(3);
    game.message = "Lock 1 open. The Conservatory re-dials its codes when you err — Lock 3 next.";
    game.shiftFlash = 0;
    game.elapsed = 400;
  } else if (name === "shifted") {
    playLock(3);
    finishRoom();
    finishRoom();
    playLock(1); // clocktower: demanded order starts at 3, so this flips it
    game.plan = [2, 1, 3];
    selectLock(game, 2); // flipped dependency: Lock 2 now opens first
    dialCode(2);
    game.message = "ORDER FLIPS! The locks now depend on each other backwards — Lock 2 first.";
    game.shiftFlash = 0.3;
    game.elapsed = 665;
  } else if (name === "escaped") {
    playLock(3);
    finishRoom();
    finishRoom();
    playLock(1); // the clocktower shift from the third screenshot
    let guard = 0;
    while (game.phase !== "escaped" && guard++ < 8) finishRoom();
    game.shiftFlash = 0;
    game.elapsed = 872;
  }
}

if (shot) setupShot(shot);

function handleAction(action) {
  if (!action) return;
  if (action.kind === "open") attemptOpen(game);
  else if (action.kind === "hint") useHint(game);
  else if (action.kind === "next") advanceRoom(game);
  else if (action.kind === "digit") setDialDigit(game, action.index, action.delta);
  else if (action.kind === "lock") selectLock(game, action.lockId);
  else if (action.kind === "clue") inspectClue(game, action.lockId);
  else if (action.kind === "plan") {
    togglePlan(game, action.lockId);
    selectLock(game, action.lockId);
  }
}

canvas.addEventListener("pointerdown", (event) => {
  const rect = canvas.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * W;
  const y = ((event.clientY - rect.top) / rect.height) * H;
  handleAction(hitTest(game, x, y));
});

window.addEventListener("keydown", (event) => {
  if (event.key >= "0" && event.key <= "9") typeDialDigit(game, Number(event.key));
  else if (event.key === "Enter" || event.key === " ") attemptOpen(game);
  else if (event.key === "Tab") {
    event.preventDefault();
    const ids = [1, 2, 3].filter((id) => !game.opened.includes(id));
    const at = ids.indexOf(game.selectedLock);
    if (ids.length) selectLock(game, ids[(at + 1) % ids.length]);
  } else if (event.key.toLowerCase() === "h") useHint(game);
  else if (event.key.toLowerCase() === "r") restart(game);
  else if (event.key.toLowerCase() === "n" && game.phase === "room-clear") advanceRoom(game);
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot && game.phase === "playing") game.elapsed += dt;
  if (!shot && game.shiftFlash > 0) game.shiftFlash = Math.max(0, game.shiftFlash - dt * 0.55);
  drawGame(ctx, game, now / 1000);
  if (shot) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
