// The brains of the nine players you do not control: where to stand, when to
// press, when to pass, when to shoot. One function per player per step, pure
// decisions from the world — no drawing, no input, so the screenshot autopilot
// can drive the same brains for both teams.
import { GOAL, PITCH, PLAYER, TEAMS } from './config.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
function toward(x, y, tx, ty) {
  const d = Math.hypot(tx - x, ty - y) || 1;
  return { mx: (tx - x) / d, my: (ty - y) / d };
}

// The spot a player holds when the ball is elsewhere: their formation anchor,
// dragged toward the ball so the team shifts as one.
function anchor(world, p) {
  const b = world.ball;
  const dir = TEAMS[p.team].attacks;
  const shiftX = (b.x - (PITCH.x + PITCH.w / 2)) * 0.28;
  const shiftY = (b.y - (PITCH.y + PITCH.h / 2)) * 0.22;
  let ax = p.homeX + shiftX * (p.num === 1 ? 0.12 : 1);
  let ay = p.homeY + shiftY;
  if (p.num === 1) {
    // The keeper lives on the goal line, shuffling with the ball.
    const gx = dir === 1 ? PITCH.x + 16 : PITCH.x + PITCH.w - 16;
    ax = gx;
    ay = PITCH.y + PITCH.h / 2 + clamp((b.y - (PITCH.y + PITCH.h / 2)) * 0.35, -52, 52);
  }
  return { x: clamp(ax, PITCH.x + 20, PITCH.x + PITCH.w - 20), y: clamp(ay, PITCH.y + 20, PITCH.y + PITCH.h - 20) };
}

function openTeammate(world, p) {
  const dir = TEAMS[p.team].attacks;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of world.players) {
    if (mate.team !== p.team || mate.id === p.id || mate.num === 1) continue;
    const forward = (mate.x - p.x) * dir;
    if (forward < -30) continue; // never pass backwards into trouble
    let pressure = 0;
    for (const foe of world.players) {
      if (foe.team !== p.team) pressure += Math.max(0, 90 - dist(mate.x, mate.y, foe.x, foe.y));
    }
    const score = forward * 0.8 - pressure + (mate.num === 5 ? 30 : 0);
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

export function decide(world, p) {
  const b = world.ball;
  const dir = TEAMS[p.team].attacks;
  const goalX = dir === 1 ? PITCH.x + PITCH.w : PITCH.x;
  const goalY = PITCH.y + PITCH.h / 2;
  const idle = { mx: 0, my: 0, sprint: false, pass: null, shoot: 0, tackle: false };
  const hasBall = b.owner === p;
  const ourBall = b.owner && b.owner.team === p.team;
  const theirBall = b.owner && b.owner.team !== p.team;

  // --- With the ball: dribble at the goal, pass when pressed, shoot in range.
  // A shot only counts from in front of the goal: from the byline at a sharp
  // angle the ball crosses the line outside the mouth and bounces off the
  // fence. So the carrier first works to the shooting spot, 160 px out and
  // central, and only pulls the trigger there.
  if (hasBall) {
    const goalDist = dist(p.x, p.y, goalX, goalY);
    const forward = (goalX - p.x) * dir;
    const offCentre = Math.abs(p.y - goalY);
    let press = 0;
    for (const foe of world.players) {
      if (foe.team !== p.team) press += Math.max(0, 80 - dist(p.x, p.y, foe.x, foe.y));
    }
    if (goalDist < 240 && forward > 60 && offCentre < 140 && world.rng.next() < 0.4) {
      const power = clamp(1 - goalDist / 420, 0.35, 1);
      return { ...idle, shoot: power };
    }
    if (press > 90) {
      const mate = openTeammate(world, p);
      if (mate) return { ...idle, pass: { x: mate.x + mate.vx * 0.25, y: mate.y + mate.vy * 0.25 } };
    }
    const spotX = goalX - dir * 160;
    const spotY = goalY + clamp((p.y - goalY) * 0.3, -60, 60);
    const lead = toward(p.x, p.y, spotX, spotY);
    return { mx: lead.mx, my: lead.my, sprint: goalDist > 320 && p.stamina > 30, pass: null, shoot: 0, tackle: false };
  }

  // --- They have it: the nearest two press, the rest hold a goalside shape.
  if (theirBall) {
    if (p.num === 1) {
      const a = anchor(world, p);
      const t = toward(p.x, p.y, a.x, a.y);
      return { ...idle, mx: t.mx * 0.6, my: t.my * 0.6 };
    }
    const carrier = b.owner;
    const dCarrier = dist(p.x, p.y, carrier.x, carrier.y);
    const mates = world.players.filter((q) => q.team === p.team && q.num !== 1);
    const rank = mates.slice().sort((a, b2) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b2.x, b2.y, carrier.x, carrier.y)).findIndex((q) => q.id === p.id);
    if (rank === 0 || (rank === 1 && dCarrier < 170)) {
      const t = toward(p.x, p.y, carrier.x, carrier.y);
      return { mx: t.mx, my: t.my, sprint: dCarrier > 120 && p.stamina > 25, pass: null, shoot: 0, tackle: dCarrier < PLAYER.tackleRange + 6 };
    }
    const a = anchor(world, p);
    const t = toward(p.x, p.y, a.x, a.y);
    return { ...idle, mx: t.mx, my: t.my };
  }

  // --- Loose ball: the nearest outfield player on each side chases it.
  const dBall = dist(p.x, p.y, b.x, b.y);
  if (p.num !== 1) {
    const mates = world.players.filter((q) => q.team === p.team && q.num !== 1);
    const nearest = mates.reduce((best, q) => (dist(q.x, q.y, b.x, b.y) < dist(best.x, best.y, b.x, b.y) ? q : best), mates[0]);
    if (nearest.id === p.id && dBall < 420) {
      const t = toward(p.x, p.y, b.x + b.vx * 0.12, b.y + b.vy * 0.12);
      return { mx: t.mx, my: t.my, sprint: dBall > 130 && p.stamina > 25, pass: null, shoot: 0, tackle: false };
    }
  }
  if (ourBall) {
    // Support the carrier: spread into space ahead of them.
    const a = anchor(world, p);
    const spreadX = a.x + dir * 60;
    const t = toward(p.x, p.y, spreadX, a.y);
    const d = dist(p.x, p.y, spreadX, a.y);
    return { ...idle, mx: d > 24 ? t.mx : 0, my: d > 24 ? t.my : 0 };
  }
  const a = anchor(world, p);
  const t = toward(p.x, p.y, a.x, a.y);
  const d = dist(p.x, p.y, a.x, a.y);
  return { ...idle, mx: d > 18 ? t.mx : 0, my: d > 18 ? t.my : 0 };
}

// The screenshot autopilot: it plays the home side the way a decent player
// would — chase the ball, carry it up the pitch, shoot when the goal is close —
// so a staged scene is a real passage of play, not a posed picture.
export function autopilot(world) {
  const p = world.players[world.controlledId];
  if (!p) return { mx: 0, my: 0, sprint: false, pass: null, shoot: 0, tackle: false };
  const b = world.ball;
  if (b.owner === p) {
    const dir = TEAMS[p.team].attacks;
    const goalX = dir === 1 ? PITCH.x + PITCH.w : PITCH.x;
    const goalY = PITCH.y + PITCH.h / 2;
    const goalDist = dist(p.x, p.y, goalX, goalY);
    const forward = (goalX - p.x) * dir;
    const offCentre = Math.abs(p.y - goalY);
    if (goalDist < 240 && forward > 60 && offCentre < 140) return { mx: 0, my: 0, sprint: false, pass: null, shoot: 0.85, tackle: false };
    let press = 0;
    for (const foe of world.players) if (foe.team !== p.team) press += Math.max(0, 70 - dist(p.x, p.y, foe.x, foe.y));
    if (press > 70) {
      const mate = openTeammate(world, p);
      if (mate) return { mx: 0, my: 0, sprint: false, pass: { x: mate.x, y: mate.y }, shoot: 0, tackle: false };
    }
    const t = toward(p.x, p.y, goalX - dir * 160, goalY);
    return { mx: t.mx, my: t.my, sprint: goalDist > 300, pass: null, shoot: 0, tackle: false };
  }
  const t = toward(p.x, p.y, b.x + b.vx * 0.15, b.y + b.vy * 0.15);
  return { mx: t.mx, my: t.my, sprint: true, pass: null, shoot: 0, tackle: dist(p.x, p.y, b.x, b.y) < PLAYER.tackleRange + 6 };
}
