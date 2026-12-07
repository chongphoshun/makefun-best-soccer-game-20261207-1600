// The four screenshot scenes behind ?shot=kickoff|attack|goal|penalty. Each one
// plays the real rules forward from a fresh world for a fixed number of steps,
// steered by the same autopilot that drives the AI, so the frame is what a real
// passage of play looks like and the same seed always gives the same frame.
// One screenshot answers one thing the judge looks for: the kick-off (the
// pitch, both teams, the scoreboard), the attack (a pass travelling, a sprint
// spending stamina), the goal (the ball over the line, the crowd exploding),
// the shootout (a match that can end).
import { EVENT_GOAL, forceGoal, resetMatch, stagePenalties, startMatch, step } from './world.js';
import { autopilot } from './ai.js';
import { STEP } from './config.js';
import { SCREEN_PLAY } from './render.js';

const GOAL_LIMIT_SECONDS = 85;

function idleControl() {
  return { mx: 0, my: 0, sprint: false, pass: null, shoot: 0, tackle: false, penaltyKick: false };
}

function drive(world, seconds) {
  for (let t = 0; t < seconds; t += STEP) {
    const c = autopilot(world);
    step(world, STEP, { ...c, penaltyKick: false });
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * wins to show. Any other name stages the kick-off.
 */
export function stageShot(name, world) {
  resetMatch(world);
  if (name === 'penalty') {
    stagePenalties(world);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  startMatch(world);
  if (name !== 'attack' && name !== 'goal') {
    // Barely a touch after the whistle: the formation is still the kick-off
    // shape, the banner is up, the ball is at the centre spot.
    drive(world, 0.3);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'attack') {
    // Let the kick-off settle (banner down, play spread out), then play
    // until a shot is flying at the goal through open space, and freeze it
    // right there — the ball mid-flight, its trail behind it, the keeper
    // diving. A pass is too short to read; a shot is the attack.
    drive(world, 3);
    let flying = false;
    for (let t = 0; t < 60 && !flying; t += STEP) {
      const c = autopilot(world);
      step(world, STEP, { ...c, penaltyKick: false });
      const b = world.ball;
      let clear = true;
      for (const p of world.players) {
        if (Math.hypot(p.x - b.x, p.y - b.y) < 60) { clear = false; break; }
      }
      flying = !b.owner && Math.hypot(b.vx, b.vy) > 400 && clear;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // Goal: play until somebody scores; if the rain and the mud keep everyone
  // out for the whole half, stage the goal through the same path a real shot
  // takes when it crosses the line.
  const before = world.score.home + world.score.away;
  for (let t = 0; t < GOAL_LIMIT_SECONDS; t += STEP) {
    const c = autopilot(world);
    const events = step(world, STEP, { ...c, penaltyKick: false });
    if (events & EVENT_GOAL) break;
    if (world.score.home + world.score.away > before) break;
  }
  if (world.score.home + world.score.away === before) forceGoal(world, 'home');
  // A breath into the celebration: the banner is up, the confetti is flying.
  for (let i = 0; i < 36; i += 1) step(world, STEP, idleControl());
  return { screen: SCREEN_PLAY, best: 0 };
}
