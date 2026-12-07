// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused
// and game over; goals, half-time and the shootout are phases of play, not
// screens, so the scoreboard never leaves the frame.
//
// ?seed=N fixes the rain, the mud and the AI's choices. ?shot=kickoff|attack|
// goal|penalty (with &seed=N) stages that scene instead of running the loop,
// paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, GOAL, PITCH, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_GOAL, EVENT_HALF, EVENT_KICK, EVENT_OVER, EVENT_PENALTY, EVENT_TACKLE, resetMatch, startMatch, step } from './world.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas, createRandom(seed ^ 0x9e3779b9));
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the wins then last this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let noShootUntil = 0;
  let penaltyAimTimer = 0;
  let prevMuted = false;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    resetMatch(world);
    startMatch(world);
    accumulator = 0;
    screen = SCREEN_PLAY;
    noShootUntil = world.time + 0.4;
    input.takeClick(); // the click that started the game is not a pass
    audio.unlock();
    audio.whistle(1);
    announce('Bermain. Kampung Merah lawan Kampung Biru, babak 1.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.champion === 'home') {
      best += 1;
      saveBest(best);
    }
    audio.whistle(3);
    announce(`Pertandingan selesai. Skor ${world.score.home} lawan ${world.score.away}.`);
  }

  function hear(events) {
    if (events & EVENT_KICK) audio.kick(0.6);
    if (events & EVENT_TACKLE) audio.kick(0.3);
    if (events & EVENT_GOAL) audio.cheer();
    if (events & EVENT_HALF) audio.whistle(2);
    if (events & EVENT_PENALTY) announce('Adu penalti. Klik gawang untuk menembak, klik untuk menyelam.');
    if (events & EVENT_OVER) endGame();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (input.muted() !== prevMuted) {
      prevMuted = input.muted();
      if (prevMuted) {
        audio.setMuted(!audio.isMuted());
        announce(audio.isMuted() ? 'Suara mati.' : 'Suara hidup.');
      }
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Lanjut.');
    } else if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
    }
  }

  function controlFor(dt) {
    const d = input.direction();
    const control = {
      mx: d.mx, my: d.my,
      sprint: input.sprint(),
      pass: null, shoot: 0, tackle: input.tackle(),
      penaltyKick: false,
    };
    if (world.phase === 'penalty' && world.pen) {
      const pen = world.pen;
      const click = input.takeClick();
      if (click) {
        const cy = PITCH.y + PITCH.h / 2;
        if (pen.stage === 'aim' && pen.turn === 'home') {
          pen.aimX = click.x;
          pen.aimY = Math.max(cy - GOAL.mouth / 2 + 8, Math.min(cy + GOAL.mouth / 2 - 8, click.y));
          control.penaltyKick = true;
          audio.kick(0.9);
        } else if (pen.stage === 'aim' && pen.turn === 'away') {
          pen.diveX = Math.max(cy - GOAL.mouth / 2 + 8, Math.min(cy + GOAL.mouth / 2 - 8, click.y));
          announce('Kiper siap menyelam ke arah itu.');
        }
      }
      if (pen.stage === 'aim' && pen.turn === 'away') {
        penaltyAimTimer += dt;
        if (penaltyAimTimer > 1.6) {
          penaltyAimTimer = 0;
          control.penaltyKick = true;
        }
      } else {
        penaltyAimTimer = 0;
      }
      return control;
    }
    const click = input.takeClick();
    if (click && world.ball.owner && world.ball.owner.id === world.controlledId) {
      control.pass = { x: click.x, y: click.y };
    }
    input.chargeShoot(dt);
    if (world.time > noShootUntil) control.shoot = input.releaseShoot();
    else input.releaseShoot();
    return control;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        const control = screen === SCREEN_PLAY ? controlFor(STEP) : { mx: 0, my: 0, sprint: false, pass: null, shoot: 0, tackle: false, penaltyKick: false };
        hear(step(world, STEP, control));
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const charge = screen === SCREEN_PLAY ? Math.min(1, input.chargeShoot(0) / 0.7) : 0;
    renderer.draw(world, screen, best, charge);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  });

  announce('Kampung Cup. Tekan Enter atau klik untuk mulai.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
