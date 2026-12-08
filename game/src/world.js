// The match itself: players, the ball, the clock, the goals, the shootout. No
// drawing and no input here — step() takes the human player's intent and the AI's
// decisions and advances the world one fixed step, returning what happened as
// event bits the loop can hear (a goal, a half, the whistle).
import { BALL, BALL_ARC, FORMATION, GOAL, HALF_SECONDS, MATCH_SECONDS, PITCH, PLAYER, ROLES, STEP, TEAMS } from './config.js';
import { decide } from './ai.js';

export const EVENT_NONE = 0;
export const EVENT_GOAL = 1;
export const EVENT_HALF = 2;
export const EVENT_OVER = 4;
export const EVENT_KICK = 8;
export const EVENT_TACKLE = 16;
export const EVENT_PENALTY = 32;

const GOAL_CELEBRATE = 2.8;
const HALF_BREAK = 3.0;
const PEN_KICKS = 5;

function goalLineX(teamKey) {
  return TEAMS[teamKey].attacks === 1 ? PITCH.x + PITCH.w : PITCH.x;
}
function ownGoalX(teamKey) {
  return TEAMS[teamKey].attacks === 1 ? PITCH.x : PITCH.x + PITCH.w;
}
function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(rng) {
  const world = {
    rng,
    phase: 'title',
    clock: 0,
    half: 1,
    score: { home: 0, away: 0 },
    players: [],
    ball: { x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: 'home' },
    trail: [], // the ball's recent path, so a fast pass reads as a line
    controlledId: 4, // the home forward, FW-05, is yours at kick-off
    goalTimer: 0,
    banner: null,
    crowd: 0.25,
    particles: [],
    pen: null,
    stats: { passes: 0, shots: 0, tackles: 0, saves: 0, passesHome: 0, passesAway: 0, shotsHome: 0, shotsAway: 0 },
    time: 0,
    champion: null,
    lastScorer: null,
  };
  resetMatch(world);
  return world;
}

function makePlayers(world) {
  const players = [];
  for (const teamKey of ['home', 'away']) {
    for (let i = 0; i < 5; i += 1) {
      players.push({
        id: players.length,
        team: teamKey,
        role: ROLES[i],
        num: i + 1,
        x: 0, y: 0, vx: 0, vy: 0,
        faceX: TEAMS[teamKey].attacks, faceY: 0,
        stamina: 100,
        tackleCd: 0,
        homeX: 0, homeY: 0,
        dive: 0, // goalkeeper dive timer
        celebrate: 0,
      });
    }
  }
  return players;
}

function placeFormation(world, kickTeam) {
  for (const p of world.players) {
    const dir = TEAMS[p.team].attacks;
    const f = FORMATION[p.num - 1];
    // The formation is written for a team attacking right; mirror it for the other.
    const fx = dir === 1 ? f.x : 1 - f.x;
    p.homeX = PITCH.x + fx * PITCH.w;
    p.homeY = PITCH.y + f.y * PITCH.h;
    // Kick-off: both forwards stand either side of the centre spot, the
    // visiting forward outside the centre circle until the whistle.
    if (p.num === 5) {
      const off = p.team === kickTeam ? -14 : 84;
      p.x = PITCH.x + PITCH.w / 2 + off;
      p.y = PITCH.y + PITCH.h / 2 + (p.team === kickTeam ? -10 : 10);
    } else {
      p.x = p.homeX;
      p.y = p.homeY;
    }
    p.vx = 0;
    p.vy = 0;
    p.faceX = dir;
    p.faceY = 0;
    p.dive = 0;
  }
  const kicker = world.players.find((p) => p.team === kickTeam && p.num === 5);
  world.ball.x = PITCH.x + PITCH.w / 2;
  world.ball.y = PITCH.y + PITCH.h / 2;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.z = 0;
  world.ball.vz = 0;
  world.ball.owner = kicker;
  world.ball.lastTouch = kickTeam;
}

export function resetMatch(world) {
  // Halves swap the directions; a fresh match always starts home attacking right.
  TEAMS.home.attacks = 1;
  TEAMS.away.attacks = -1;
  world.players = makePlayers(world);
  world.clock = 0;
  world.half = 1;
  world.score = { home: 0, away: 0 };
  world.phase = 'title';
  world.goalTimer = 0;
  world.banner = { text: 'KAMPUNG CUP', sub: 'FINAL • HUJAN DERAS • 20:00 WIB', until: Infinity };
  world.crowd = 0.25;
  world.particles = [];
  world.trail = [];
  world.pen = null;
  world.stats = { passes: 0, shots: 0, tackles: 0, saves: 0, passesHome: 0, passesAway: 0, shotsHome: 0, shotsAway: 0 };
  world.champion = null;
  world.lastScorer = null;
  world.controlledId = 4;
  placeFormation(world, 'home');
}

export function startMatch(world) {
  world.phase = 'play';
  world.banner = { text: 'KICK-OFF', sub: 'BABAK 1 • KAMPUNG MERAH vs KAMPUNG BIRU', until: world.time + 2.2 };
}

function scoreGoal(world, teamKey) {
  world.score[teamKey] += 1;
  world.lastScorer = teamKey;
  world.phase = 'goal';
  world.goalTimer = GOAL_CELEBRATE;
  world.crowd = 1;
  world.banner = {
    text: 'GOOOL!',
    sub: `GOL ${TEAMS[teamKey].name} • KAMPUNG MERAH ${world.score.home} – ${world.score.away} KAMPUNG BIRU`,
    until: world.time + GOAL_CELEBRATE,
  };
  // Confetti and mud fly where the scorer celebrates.
  const scorer = world.players.find((p) => p.team === teamKey && p.num === 5);
  for (let i = 0; i < 90; i += 1) {
    world.particles.push({
      x: scorer.x, y: scorer.y,
      vx: world.rng.range(-160, 160), vy: world.rng.range(-220, -40),
      life: world.rng.range(0.8, 1.8), kind: world.rng.pick(['confetti', 'confetti', 'mud']),
      color: world.rng.pick(['#ffd23e', '#ffffff', TEAMS[teamKey].color, '#7ee081']),
    });
  }
  for (const p of world.players) if (p.team === teamKey) p.celebrate = GOAL_CELEBRATE;
}

function kickoffAfterGoal(world) {
  const conceding = world.lastScorer === 'home' ? 'away' : 'home';
  placeFormation(world, conceding);
  world.phase = 'play';
  world.banner = null;
}

function endHalf(world) {
  if (world.half === 1) {
    world.half = 2;
    world.phase = 'half';
    world.goalTimer = HALF_BREAK;
    world.banner = { text: 'BABAK 2', sub: 'TIM BERTUKAR SISI • HUJAN MAKIN DERAS', until: world.time + HALF_BREAK };
    for (const key of ['home', 'away']) TEAMS[key].attacks *= -1;
    placeFormation(world, 'away');
    return EVENT_HALF;
  }
  // Full time.
  if (world.score.home !== world.score.away) return finishMatch(world);
  startPenalties(world);
  return EVENT_PENALTY;
}

function finishMatch(world) {
  world.phase = 'over';
  world.champion = world.score.home > world.score.away ? 'home' : 'away';
  world.banner = {
    text: `JUARA: ${TEAMS[world.champion].name}`,
    sub: `SKOR AKHIR ${world.score.home} – ${world.score.away} • KAMPUNG CUP 2026`,
    until: Infinity,
  };
  world.crowd = 1;
  return EVENT_OVER;
}

function startPenalties(world) {
  world.phase = 'penalty';
  world.pen = {
    home: 0, away: 0, taken: 0, round: 1,
    turn: 'home', stage: 'aim', timer: 0,
    msg: 'ADU PENALTI • 5 TENDANGAN TIAP TIM • KLIK GAWANG UNTUK MENGARAH',
    aimX: null, aimY: null, diveX: null,
  };
  world.banner = { text: 'ADU PENALTI', sub: `IMBANG ${world.score.home} – ${world.score.away} • LIMA TENDANGAN`, until: world.time + 2.5 };
  placePenalty(world);
}

function placePenalty(world) {
  const pen = world.pen;
  const attacking = pen.turn;
  const dir = TEAMS[attacking].attacks;
  const gx = dir === 1 ? PITCH.x + PITCH.w : PITCH.x;
  const spotX = gx - dir * 150;
  const spotY = PITCH.y + PITCH.h / 2;
  const shooter = world.players.find((p) => p.team === attacking && p.num === 5);
  const keeper = world.players.find((p) => p.team !== attacking && p.num === 1);
  for (const p of world.players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.dive = 0;
  }
  shooter.x = spotX;
  shooter.y = spotY;
  shooter.faceX = dir;
  keeper.x = gx - dir * 14;
  keeper.y = PITCH.y + PITCH.h / 2;
  keeper.faceX = -dir;
  world.ball.x = spotX + dir * 18;
  world.ball.y = spotY;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.z = 0;
  world.ball.vz = 0;
  world.ball.owner = shooter;
  world.ball.lastTouch = attacking;
  pen.stage = 'aim';
  pen.aimX = null;
  pen.aimY = null;
  pen.diveX = null;
}

// One penalty kick: the shooter picks a spot inside the goal mouth, the keeper
// dives at a spot; a save happens when the dive lands close to the shot.
function resolvePenaltyKick(world) {
  const pen = world.pen;
  const attacking = pen.turn;
  const dir = TEAMS[attacking].attacks;
  const gx = dir === 1 ? PITCH.x + PITCH.w : PITCH.x;
  const mouthTop = PITCH.y + PITCH.h / 2 - GOAL.mouth / 2;
  const mouthBottom = PITCH.y + PITCH.h / 2 + GOAL.mouth / 2;
  const targetY = pen.aimY ?? (PITCH.y + PITCH.h / 2 + world.rng.range(-1, 1) * (GOAL.mouth / 2 - 14));
  const diveY = pen.diveX ?? (PITCH.y + PITCH.h / 2 + world.rng.range(-1, 1) * (GOAL.mouth / 2 - 8));
  const saved = Math.abs(targetY - diveY) < 26 && world.rng.next() < 0.8;
  const keeper = world.players.find((p) => p.team !== attacking && p.num === 1);
  keeper.dive = 0.7;
  keeper.y = diveY;
  const shooter = world.players.find((p) => p.team === attacking && p.num === 5);
  world.ball.owner = null;
  world.ball.vx = dir * 560;
  world.ball.vy = (targetY - world.ball.y) * 4;
  world.ball.z = 0;
  world.ball.vz = 26;
  if (saved) {
    world.stats.saves += 1;
    pen.msg = `DITANGKAP! ${TEAMS[attacking].name} GAGAL`;
    world.ball.vx = -dir * 120;
  } else {
    pen[attacking] += 1;
    pen.msg = `GOL! ${TEAMS[attacking].name} ${pen.home} – ${pen.away}`;
    world.ball.x = gx + dir * 12;
    world.ball.y = targetY;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.crowd = 1;
  }
  pen.taken += 1;
  pen.stage = 'resolved';
  pen.timer = 1.6;
  return saved ? EVENT_NONE : EVENT_GOAL;
}

function advancePenalties(world) {
  const pen = world.pen;
  const homeKicks = Math.ceil(pen.taken / 2);
  const awayKicks = Math.floor(pen.taken / 2);
  const homeLeft = PEN_KICKS - homeKicks;
  const awayLeft = PEN_KICKS - awayKicks;
  // Clinched early, or five rounds each done.
  if (pen.home > pen.away + awayLeft || pen.away > pen.home + homeLeft) return finishPenalties(world);
  if (pen.taken >= PEN_KICKS * 2) {
    if (pen.home !== pen.away) return finishPenalties(world);
    // Sudden death: one kick each until somebody leads.
    pen.round += 1;
  }
  pen.turn = pen.turn === 'home' ? 'away' : 'home';
  pen.msg = pen.turn === 'home'
    ? 'GILIRANMU • KLIK GAWANG UNTUK MENGARAH, LALU SPASI'
    : 'GILIRAN LAWAN • KLIK KIRI/KANAN GAWANG UNTUK MENYELAM';
  placePenalty(world);
  return EVENT_NONE;
}

function finishPenalties(world) {
  const winner = world.pen.home > world.pen.away ? 'home' : 'away';
  world.champion = winner;
  world.phase = 'over';
  world.banner = {
    text: `JUARA: ${TEAMS[winner].name}`,
    sub: `ADU PENALTI ${world.pen.home} – ${world.pen.away} • SKOR ${world.score.home} – ${world.score.away} • KAMPUNG CUP 2026`,
    until: Infinity,
  };
  world.crowd = 1;
  return EVENT_OVER;
}

function movePlayer(world, p, mx, my, sprint, dt) {
  // A diving keeper is ballistic: his dive carries him, no steering, no
  // speed cap, until the dive timer runs out.
  if (p.dive > 0) {
    p.x = clamp(p.x + p.vx * dt, PITCH.x + PLAYER.radius, PITCH.x + PITCH.w - PLAYER.radius);
    p.y = clamp(p.y + p.vy * dt, PITCH.y + PLAYER.radius, PITCH.y + PITCH.h - PLAYER.radius);
    p.dive -= dt;
    if (p.tackleCd > 0) p.tackleCd -= dt;
    return;
  }
  const hasBall = world.ball.owner === p;
  const top = hasBall
    ? PLAYER.dribbleSpeed
    : sprint && p.stamina > 1
      ? PLAYER.sprintSpeed
      : PLAYER.speed;
  const len = Math.hypot(mx, my);
  if (len > 0.01) {
    const nx = mx / len;
    const ny = my / len;
    p.vx += nx * PLAYER.accel * dt;
    p.vy += ny * PLAYER.accel * dt;
    p.faceX = nx;
    p.faceY = ny;
  } else {
    p.vx *= Math.max(0, 1 - 8 * dt);
    p.vy *= Math.max(0, 1 - 8 * dt);
  }
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > top) {
    p.vx = (p.vx / speed) * top;
    p.vy = (p.vy / speed) * top;
  }
  p.x = clamp(p.x + p.vx * dt, PITCH.x + PLAYER.radius, PITCH.x + PITCH.w - PLAYER.radius);
  p.y = clamp(p.y + p.vy * dt, PITCH.y + PLAYER.radius, PITCH.y + PITCH.h - PLAYER.radius);
  if (sprint && len > 0.01) p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
  else p.stamina = Math.min(100, p.stamina + PLAYER.staminaRegen * dt);
  if (p.tackleCd > 0) p.tackleCd -= dt;
  if (p.dive > 0) p.dive -= dt;
  if (p.celebrate > 0) p.celebrate -= dt;
}

function passBall(world, from, tx, ty) {
  const dx = tx - world.ball.x;
  const dy = ty - world.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  world.ball.owner = null;
  world.ball.vx = (dx / d) * BALL.passSpeed;
  world.ball.vy = (dy / d) * BALL.passSpeed;
  world.ball.vz = BALL_ARC.pass;
  world.ball.z = 0;
  world.ball.lastTouch = from.team;
  world.stats.passes += 1;
  world.stats[from.team === 'home' ? 'passesHome' : 'passesAway'] += 1;
}

function shootBall(world, from, power) {
  const dir = TEAMS[from.team].attacks;
  const gx = dir === 1 ? PITCH.x + PITCH.w : PITCH.x;
  const goalY = PITCH.y + PITCH.h / 2;
  // Aim at the far corner from the keeper: the keeper can only cover one side.
  const keeper = world.players.find((p) => p.team !== from.team && p.num === 1);
  const corner = goalY + (keeper && keeper.y < goalY ? 1 : -1) * (GOAL.mouth / 2 - 18);
  // A long shot is a harder shot: the aim wanders more with distance, so
  // some sail past the post instead of into the corner.
  const aimY = corner + world.rng.range(-10, 10) + world.rng.range(-1, 1) * (dist(from.x, from.y, gx, goalY) / 280) * 26;
  const dx = gx - world.ball.x;
  const dy = aimY - world.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = BALL.shotMin + power * (BALL.maxShot - BALL.shotMin);
  world.ball.owner = null;
  world.ball.vx = (dx / d) * speed;
  world.ball.vy = (dy / d) * speed;
  world.ball.vz = BALL_ARC.shot * (0.6 + power * 0.8);
  world.ball.z = 0;
  world.ball.lastTouch = from.team;
  world.stats.shots += 1;
  world.stats[from.team === 'home' ? 'shotsHome' : 'shotsAway'] += 1;
  // A hard shot makes the keeper dive — at a guess, not at the truth: the
  // dive goes toward the aim point plus an error, so sometimes the keeper is
  // exactly there and sometimes he watches it fly past. The dive is timed
  // to land on the guess as the ball reaches the line.
  if (keeper && dist(keeper.x, keeper.y, gx, aimY) < 260) {
    const flightTime = Math.max(0.15, d / speed);
    const guess = aimY + world.rng.range(-70, 70);
    keeper.dive = Math.min(0.55, flightTime + 0.15);
    keeper.vy = clamp((guess - keeper.y) / flightTime, -320, 320);
  }
}

function tryTackle(world, p) {
  const carrier = world.ball.owner;
  if (!carrier || carrier.team === p.team || p.tackleCd > 0) return EVENT_NONE;
  if (dist(p.x, p.y, carrier.x, carrier.y) > PLAYER.tackleRange + 8) return EVENT_NONE;
  p.tackleCd = PLAYER.tackleCooldown;
  world.stats.tackles += 1;
  for (let i = 0; i < 14; i += 1) {
    world.particles.push({
      x: carrier.x, y: carrier.y,
      vx: world.rng.range(-90, 90), vy: world.rng.range(-40, 90),
      life: world.rng.range(0.3, 0.7), kind: 'mud', color: '#6b4a2f',
    });
  }
  if (world.rng.next() < 0.65) {
    world.ball.owner = p;
    world.ball.lastTouch = p.team;
    return EVENT_TACKLE;
  }
  // Poked loose instead of won clean.
  world.ball.owner = null;
  world.ball.vx = (world.ball.x - p.x) * 4 + world.rng.range(-60, 60);
  world.ball.vy = (world.ball.y - p.y) * 4 + world.rng.range(-60, 60);
  return EVENT_TACKLE;
}

function stepBall(world, dt) {
  const b = world.ball;
  for (const t of world.trail) t.life -= dt;
  world.trail = world.trail.filter((t) => t.life > 0);
  if (b.owner) {
    b.x = b.owner.x + b.owner.faceX * 18;
    b.y = b.owner.y + b.owner.faceY * 18;
    b.z = Math.max(0, b.z + b.vz * dt);
    b.vz -= 60 * dt;
    return EVENT_NONE;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
  if (b.z < 0) { b.z = 0; b.vz = 0; }
  b.vz -= 140 * dt;
  const keep = Math.pow(BALL.friction, dt);
  b.vx *= keep;
  b.vy *= keep;
  if (world.phase !== 'play') {
    // Celebration, half-time, shootout: the ball rests where it stopped — no
    // walls, no pick-ups, and no second goal from a ball parked in the net.
    return EVENT_NONE;
  }
  // A fast ball leaves a trail the eye can follow.
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > 240) {
    world.trail.push({ x: b.x, y: b.y, life: 0.5 });
    if (world.trail.length > 16) world.trail.shift();
  }
  const cy = PITCH.y + PITCH.h / 2;
  const inMouth = Math.abs(b.y - cy) < GOAL.mouth / 2;
  // A keeper standing on the shot's line stops it: the ball deflects back
  // into play instead of counting. The keeper has to actually be there —
  // a far-corner shot beats a keeper who guessed wrong.
  const keeperAt = (lineX, defending) => {
    const k = world.players.find((p) => p.team === defending && p.num === 1);
    return !!k && Math.abs(k.x - lineX) < 70 && Math.abs(k.y - b.y) < 34;
  };
  // Goal lines: the goal counts the moment the ball crosses the line inside
  // the mouth — a diagonal shot is already past the post by the time it
  // would reach the back of the net. Anywhere else the fence of the kampung
  // court bounces it back.
  if (b.x < PITCH.x) {
    if (inMouth) {
      if (keeperAt(PITCH.x, 'home')) {
        b.x = PITCH.x + 6;
        b.vx = Math.abs(b.vx) * 0.45;
        b.vy = world.rng.range(-160, 160);
        b.vz = 34;
        world.stats.saves += 1;
      } else {
        b.x = PITCH.x - 12;
        b.vx = 0;
        b.vy = 0;
        scoreGoal(world, 'away');
        return EVENT_GOAL;
      }
    } else {
      b.x = PITCH.x;
      b.vx = Math.abs(b.vx) * 0.55;
    }
  }
  if (b.x > PITCH.x + PITCH.w) {
    if (inMouth) {
      if (keeperAt(PITCH.x + PITCH.w, 'away')) {
        b.x = PITCH.x + PITCH.w - 6;
        b.vx = -Math.abs(b.vx) * 0.45;
        b.vy = world.rng.range(-160, 160);
        b.vz = 34;
        world.stats.saves += 1;
      } else {
        b.x = PITCH.x + PITCH.w + 12;
        b.vx = 0;
        b.vy = 0;
        scoreGoal(world, 'home');
        return EVENT_GOAL;
      }
    } else {
      b.x = PITCH.x + PITCH.w;
      b.vx = -Math.abs(b.vx) * 0.55;
    }
  }
  if (b.y < PITCH.y) { b.y = PITCH.y; b.vy = Math.abs(b.vy) * 0.55; }
  if (b.y > PITCH.y + PITCH.h) { b.y = PITCH.y + PITCH.h; b.vy = -Math.abs(b.vy) * 0.55; }
  // Pick-up: a slow ball near a player is trapped.
  if (Math.hypot(b.vx, b.vy) < 280 && b.z < 14) {
    let best = null;
    let bestD = 18;
    for (const p of world.players) {
      const d = dist(p.x, p.y, b.x, b.y);
      if (d < bestD) { best = p; bestD = d; }
    }
    if (best) {
      b.owner = best;
      b.vx = 0;
      b.vy = 0;
      b.lastTouch = best.team;
    }
  }
  return EVENT_NONE;
}

// The human's controlled player: whoever is closest to the ball on the home
// side when the ball is loose or theirs to win; the carrier when we have it.
function autoSwitch(world) {
  const b = world.ball;
  if (b.owner && b.owner.team === 'home') {
    world.controlledId = b.owner.id;
    return;
  }
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.team !== 'home' || p.num === 1) continue;
    const d = dist(p.x, p.y, b.x, b.y);
    if (d < bestD) { best = p; bestD = d; }
  }
  if (best) world.controlledId = best.id;
}

export function step(world, dt, control) {
  world.time += dt;
  if (world.banner && world.time > world.banner.until) world.banner = null;
  world.crowd = Math.max(0.25, world.crowd - dt * 0.12);
  for (const pt of world.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += (pt.kind === 'confetti' ? 60 : 220) * dt;
    pt.life -= dt;
  }
  world.particles = world.particles.filter((pt) => pt.life > 0);

  if (world.phase === 'goal' || world.phase === 'half') {
    world.goalTimer -= dt;
    stepBall(world, dt);
    if (world.goalTimer <= 0) {
      if (world.phase === 'goal') kickoffAfterGoal(world);
      else {
        world.phase = 'play';
        world.banner = null;
      }
    }
    return EVENT_NONE;
  }

  if (world.phase === 'penalty') {
    const pen = world.pen;
    if (pen.stage === 'resolved') {
      pen.timer -= dt;
      stepBall(world, dt);
      if (pen.timer <= 0) return advancePenalties(world);
      return EVENT_NONE;
    }
    // Aiming: the shooter waits; the keeper shuffles on the line.
    const keeper = world.players.find((p) => p.num === 1 && p.team !== pen.turn);
    keeper.y = PITCH.y + PITCH.h / 2 + Math.sin(world.time * 2.2) * 26;
    if (control && control.penaltyKick) {
      if (pen.turn === 'home' && pen.aimY !== null) return resolvePenaltyKick(world);
      if (pen.turn === 'away') return resolvePenaltyKick(world);
    }
    return EVENT_NONE;
  }

  if (world.phase !== 'play') return EVENT_NONE;

  world.clock += dt;
  let events = EVENT_NONE;
  autoSwitch(world);

  for (const p of world.players) {
    if (p.id === world.controlledId) {
      movePlayer(world, p, control.mx, control.my, control.sprint, dt);
      if (control.pass && world.ball.owner === p) {
        passBall(world, p, control.pass.x, control.pass.y);
        events |= EVENT_KICK;
      } else if (control.shoot > 0 && world.ball.owner === p) {
        shootBall(world, p, control.shoot);
        events |= EVENT_KICK;
      } else if (control.tackle) {
        events |= tryTackle(world, p);
      }
    } else {
      const a = decide(world, p);
      movePlayer(world, p, a.mx, a.my, a.sprint, dt);
      if (a.pass && world.ball.owner === p) {
        passBall(world, p, a.pass.x, a.pass.y);
        events |= EVENT_KICK;
      } else if (a.shoot > 0 && world.ball.owner === p) {
        shootBall(world, p, a.shoot);
        events |= EVENT_KICK;
      } else if (a.tackle) {
        events |= tryTackle(world, p);
      }
    }
  }

  events |= stepBall(world, dt);
  if (world.phase === 'goal') return events | EVENT_GOAL;

  if (world.clock >= HALF_SECONDS && world.half === 1) return events | endHalf(world);
  if (world.clock >= MATCH_SECONDS && world.half === 2) return events | endHalf(world);
  return events;
}

// For the goal screenshot: play the real rules until somebody scores, and if
// nobody does in the time given, stage the same goal through the same code
// path the game uses when a shot crosses the line.
export function forceGoal(world, teamKey) {
  const dir = TEAMS[teamKey].attacks;
  const gx = dir === 1 ? PITCH.x + PITCH.w : PITCH.x;
  world.ball.owner = null;
  world.ball.x = gx + dir * 10;
  world.ball.y = PITCH.y + PITCH.h / 2;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.z = 0;
  scoreGoal(world, teamKey);
}

// For the penalty screenshot: a drawn match going to a shootout, staged through
// the same code path the game uses when full time ends level.
export function stagePenalties(world) {
  world.score = { home: 1, away: 1 };
  world.clock = MATCH_SECONDS;
  world.half = 2;
  startPenalties(world);
  world.pen.home = 2;
  world.pen.away = 2;
  world.pen.taken = 4;
  world.pen.round = 3;
  world.pen.msg = 'ADU PENALTI • 2 – 2 • TENDANGAN PENENTU';
  world.banner = { text: 'ADU PENALTI', sub: 'IMBANG 1 – 1 • LIMA TENDANGAN', until: world.time + 30 };
}

export { goalLineX, ownGoalX, clamp };
