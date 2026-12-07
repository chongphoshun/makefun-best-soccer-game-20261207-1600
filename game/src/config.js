// KAMPUNG CUP — FINAL HUJAN DERAS. Every number the game runs on: the pitch, the
// teams, the clock, the rain. One file, no logic, so tuning never touches the rules.
export const VIEW = { width: 1280, height: 720 };
export const HUD_H = 64;

// The pitch sits inside the crowd ring: x 90..1190, y 96..636.
export const PITCH = { x: 90, y: 96, w: 1100, h: 540 };
export const GOAL = { mouth: 150, depth: 26 };
export const PENALTY_SPOT = 150; // distance from each goal line to its penalty spot
export const STEP = 1 / 60;
export const HALF_SECONDS = 45; // one real second is one match minute: 2 x 45 minutes
export const MATCH_SECONDS = HALF_SECONDS * 2;

export const PLAYER = {
  radius: 13,
  speed: 168, // px/s, no ball
  dribbleSpeed: 152, // px/s, with the ball
  sprintSpeed: 232,
  accel: 1500,
  staminaDrain: 26, // per second of sprinting
  staminaRegen: 13, // per second while not sprinting
  tackleRange: 30,
  tackleCooldown: 1.1,
};

export const BALL = {
  radius: 7,
  friction: 0.85, // velocity kept per second on the wet grass (lower = muddier)
  maxShot: 640,
  passSpeed: 420,
  shotMin: 300,
};

// A pass or shot climbs: z is the ball's height in pixels above the grass, the
// shadow stays on the ground so the eye reads the arc.
export const BALL_ARC = { pass: 26, shot: 52 };

export const TEAMS = {
  home: {
    key: 'home',
    name: 'KAMPUNG MERAH',
    short: 'MER',
    color: '#e23b3b',
    dark: '#8f1d1d',
    trim: '#ffffff',
    attacks: 1, // half 1: attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'KAMPUNG BIRU',
    short: 'BIR',
    color: '#2f6fe0',
    dark: '#173a7d',
    trim: '#ffffff',
    attacks: -1,
  },
};

// Roles, numbered like a kampung team sheet: one keeper, two defenders, one
// midfielder, one forward per side. The number is the player's name on the pitch.
export const ROLES = ['GK-01', 'DF-02', 'DF-03', 'MF-04', 'FW-05'];

// Kick-off shape, in fractions of the pitch (0..1 across, 0..1 down), for the
// team attacking to the right. The other side mirrors it.
export const FORMATION = [
  { x: 0.06, y: 0.5 }, // GK-01
  { x: 0.26, y: 0.26 }, // DF-02
  { x: 0.26, y: 0.74 }, // DF-03
  { x: 0.48, y: 0.5 }, // MF-04
  { x: 0.62, y: 0.5 }, // FW-05
];

export const CROWD = { ring: 34, dot: 4 };
export const RAIN_DROPS = 260;
export const BEST_KEY = 'kampung-cup-best';
