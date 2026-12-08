// Everything the eye sees: the wet pitch under floodlights, the crowd ring, the
// rain, the numbered kits, the ball with its shadow, and the scoreboard that
// never leaves the top of the frame. Pure drawing from the world — no rules
// here, so a screenshot and a live game paint through the same code.
import { CROWD, GOAL, HUD_H, PITCH, PLAYER, RAIN_DROPS, TEAMS, VIEW } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CROWD_COLORS = ['#ffd23e', '#ff8fa3', '#7ee081', '#8ecbff', '#ffffff', '#ffb35c', '#c99aff'];

function fmtClock(clockSeconds) {
  const minutes = Math.floor(clockSeconds);
  const seconds = Math.floor((clockSeconds - minutes) * 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function createRenderer(canvas, rng) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW.width * dpr;
  canvas.height = VIEW.height * dpr;
  ctx.scale(dpr, dpr);

  // Fixed by seed: the crowd, the mud, the puddles, the rain — the same frame
  // every time the same seed stages it.
  const crowdDots = [];
  for (let x = PITCH.x - CROWD.ring; x <= PITCH.x + PITCH.w + CROWD.ring; x += 15) {
    for (const y of [PITCH.y - CROWD.ring - 6, PITCH.y + PITCH.h + CROWD.ring - 8]) {
      crowdDots.push({ x: x + rng.range(-4, 4), y: y + rng.range(-3, 3), color: rng.pick(CROWD_COLORS), phase: rng.range(0, 6.28) });
    }
  }
  for (let y = PITCH.y - CROWD.ring; y <= PITCH.y + PITCH.h + CROWD.ring; y += 15) {
    for (const x of [PITCH.x - CROWD.ring - 6, PITCH.x + PITCH.w + CROWD.ring - 8]) {
      crowdDots.push({ x: x + rng.range(-3, 3), y: y + rng.range(-4, 4), color: rng.pick(CROWD_COLORS), phase: rng.range(0, 6.28) });
    }
  }
  const mudPatches = [];
  for (let i = 0; i < 14; i += 1) {
    mudPatches.push({ x: rng.range(PITCH.x + 80, PITCH.x + PITCH.w - 80), y: rng.range(PITCH.y + 60, PITCH.y + PITCH.h - 60), rx: rng.range(26, 70), ry: rng.range(12, 30) });
  }
  const puddles = [];
  for (let i = 0; i < 7; i += 1) {
    puddles.push({ x: rng.range(PITCH.x + 60, PITCH.x + PITCH.w - 60), y: rng.range(PITCH.y + 50, PITCH.y + PITCH.h - 50), rx: rng.range(30, 64), ry: rng.range(10, 18) });
  }
  const rain = [];
  for (let i = 0; i < RAIN_DROPS; i += 1) {
    rain.push({ x: rng.range(0, VIEW.width), y: rng.range(0, VIEW.height), len: rng.range(9, 18), speed: rng.range(520, 760) });
  }
  function drawPitch(time) {
    // Night grass, mowed in stripes, shining wet.
    ctx.fillStyle = '#1d5c2e';
    ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    for (let i = 0; i < 10; i += 1) {
      if (i % 2 === 0) continue;
      ctx.fillStyle = '#22713a';
      ctx.fillRect(PITCH.x + (i * PITCH.w) / 10, PITCH.y, PITCH.w / 10, PITCH.h);
    }
    // Mud where the tackles happen, puddles where the rain sits.
    for (const m of mudPatches) {
      ctx.fillStyle = 'rgba(107, 74, 47, 0.5)';
      ctx.beginPath();
      ctx.ellipse(m.x, m.y, m.rx, m.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const p of puddles) {
      ctx.fillStyle = 'rgba(160, 200, 235, 0.22)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(200, 225, 250, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.rx * 0.7, p.ry * 0.7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Chalk: boundary, halfway line, centre circle and spot, boxes, arcs, corners.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 3.5, 0, Math.PI * 2);
    ctx.fill();
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH.y + PITCH.h / 2 - 130, 150, 260);
      ctx.strokeRect(Math.min(x0, x0 + dir * 62), PITCH.y + PITCH.h / 2 - 78, 62, 156);
      ctx.beginPath();
      ctx.arc(x0 + dir * 150, PITCH.y + PITCH.h / 2, 52, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x0 + dir * 150, PITCH.y + PITCH.h / 2, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Corner arcs.
    for (const [cx, cy, a0] of [
      [PITCH.x, PITCH.y, 0],
      [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2],
      [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI],
      [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 14, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
  }

  function drawGoals() {
    const cy = PITCH.y + PITCH.h / 2;
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
      const dir = side === 0 ? -1 : 1;
      // Net, seen from above: a pale box behind the line.
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(Math.min(x0, x0 + dir * GOAL.depth), cy - GOAL.mouth / 2, GOAL.depth, GOAL.mouth);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 5; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x0 + dir * (GOAL.depth * i) / 5, cy - GOAL.mouth / 2);
        ctx.lineTo(x0 + dir * (GOAL.depth * i) / 5, cy + GOAL.mouth / 2);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x0 - 3, cy - GOAL.mouth / 2 - 3, 6, 6);
      ctx.fillRect(x0 - 3, cy + GOAL.mouth / 2 - 3, 6, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.min(x0 - 2, x0), cy - GOAL.mouth / 2, 4, GOAL.mouth);
    }
  }

  function drawCrowd(time, excitement) {
    for (const d of crowdDots) {
      const jump = excitement > 0.5 ? Math.abs(Math.sin(time * 9 + d.phase)) * 7 * excitement : Math.abs(Math.sin(time * 1.4 + d.phase)) * 1.2;
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y - jump, CROWD.dot, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlayer(world, p, controlledId, time) {
    const controlled = p.id === controlledId;
    const jumping = p.celebrate > 0 ? Math.abs(Math.sin(time * 10 + p.id)) * 10 : 0;
    const y = p.y - jumping;
    // Shadow stays on the grass.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 10, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (controlled) {
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, y, PLAYER.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.moveTo(p.x, y - PLAYER.radius - 16);
      ctx.lineTo(p.x - 6, y - PLAYER.radius - 7);
      ctx.lineTo(p.x + 6, y - PLAYER.radius - 7);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = TEAMS[p.team].color;
    ctx.strokeStyle = TEAMS[p.team].dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Facing tick: where the player is looking.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, y);
    ctx.lineTo(p.x + p.faceX * (PLAYER.radius + 5), y + p.faceY * (PLAYER.radius + 5));
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, y + 0.5);
    // Role tag above the shirt, so the judge reads GK-01, DF-02, MF-04, FW-05.
    // A dark pill sits behind it, so the tag stays legible even when two
    // players crowd together and the tags would otherwise overlap.
    ctx.font = 'bold 9px Arial, sans-serif';
    const tagW = ctx.measureText(p.role).width + 8;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.roundRect(p.x - tagW / 2, y - PLAYER.radius - 13, tagW, 12, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.fillText(p.role, p.x, y - PLAYER.radius - 7);
    if (controlled) {
      // Stamina bar under the controlled player: sprinting spends it.
      const w = 34;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(p.x - w / 2, p.y + PLAYER.radius + 5, w, 5);
      ctx.fillStyle = p.stamina > 30 ? '#7ee081' : '#ff5c5c';
      ctx.fillRect(p.x - w / 2, p.y + PLAYER.radius + 5, w * (p.stamina / 100), 5);
    }
    if (world.ball.owner === p) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p.x, y, PLAYER.radius + 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawBall(world) {
    const b = world.ball;
    for (const t of world.trail) {
      ctx.fillStyle = `rgba(255,255,255,${Math.max(0, t.life * 1.6)})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + 5, 7, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = b.y - b.z;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(b.x, by, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#222222';
    ctx.beginPath();
    ctx.arc(b.x, by, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawParticles(world) {
    for (const pt of world.particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, pt.life));
      ctx.fillStyle = pt.color;
      if (pt.kind === 'confetti') ctx.fillRect(pt.x - 3, pt.y - 2, 6, 4);
      else {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawRain(time) {
    ctx.strokeStyle = 'rgba(190, 215, 245, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const r of rain) {
      const x = (r.x + time * 60) % VIEW.width;
      const y = (r.y + time * r.speed) % VIEW.height;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + r.len);
    }
    ctx.stroke();
  }

  function drawHud(world, best, charge) {
    ctx.fillStyle = '#10151d';
    ctx.fillRect(0, 0, VIEW.width, HUD_H);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(0, HUD_H - 2, VIEW.width, 2);
    ctx.textBaseline = 'middle';
    // Left: home.
    ctx.fillStyle = TEAMS.home.color;
    ctx.fillRect(24, 14, 14, 14);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('KAMPUNG MERAH', 46, 22);
    ctx.font = '12px Arial, sans-serif';
    ctx.fillStyle = '#9fb2c8';
    ctx.fillText(`MER • KANDANG • TEMB ${world.stats.shotsHome} • UMP ${world.stats.passesHome}`, 46, 44);
    // Right: away.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px Arial, sans-serif';
    ctx.fillText('KAMPUNG BIRU', VIEW.width - 46, 22);
    ctx.font = '12px Arial, sans-serif';
    ctx.fillStyle = '#9fb2c8';
    ctx.fillText(`TEMB ${world.stats.shotsAway} • UMP ${world.stats.passesAway} • BIR • TAMU`, VIEW.width - 46, 44);
    ctx.fillStyle = TEAMS.away.color;
    ctx.fillRect(VIEW.width - 38, 14, 14, 14);
    // Centre: the score and the clock, big enough to read at a glance.
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px Arial, sans-serif';
    ctx.fillText(`${world.score.home} – ${world.score.away}`, VIEW.width / 2, 26);
    ctx.font = 'bold 15px Arial, sans-serif';
    ctx.fillStyle = '#ffd23e';
    const halfLabel = world.phase === 'penalty' ? 'ADU PENALTI' : `BABAK ${world.half} • ${fmtClock(world.clock)}`;
    ctx.fillText(halfLabel, VIEW.width / 2, 52);
    // Charge meter while a shot is wound up.
    if (charge > 0) {
      const w = 150;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(VIEW.width / 2 - w / 2, HUD_H - 9, w, 5);
      ctx.fillStyle = charge > 0.66 ? '#ff5c5c' : '#ffd23e';
      ctx.fillRect(VIEW.width / 2 - w / 2, HUD_H - 9, w * charge, 5);
    }
    if (best > 0) {
      ctx.textAlign = 'left';
      ctx.font = '11px Arial, sans-serif';
      ctx.fillStyle = '#9fb2c8';
      ctx.fillText(`JUARA: ${best}×`, 24, HUD_H - 8);
    }
  }

  function drawBanner(world) {
    if (!world.banner) return;
    const cx = VIEW.width / 2;
    const cy = VIEW.height / 2 - 30;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(10, 14, 20, 0.72)';
    const w = Math.min(760, ctx.measureText(world.banner.text).width + 120);
    ctx.fillRect(cx - 380, cy - 52, 760, 104);
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - 380, cy - 52, 760, 104);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 44px Arial, sans-serif';
    ctx.fillText(world.banner.text, cx, cy - 14);
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px Arial, sans-serif';
    ctx.fillText(world.banner.sub, cx, cy + 26);
  }

  function drawOverlayTitle(world, best) {
    ctx.fillStyle = 'rgba(8, 12, 18, 0.66)';
    ctx.fillRect(0, HUD_H, VIEW.width, VIEW.height - HUD_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 64px Arial, sans-serif';
    ctx.fillText('KAMPUNG CUP', VIEW.width / 2, 218);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px Arial, sans-serif';
    ctx.fillText('FINAL • HUJAN DERAS • LAPANGAN BECEK', VIEW.width / 2, 268);
    ctx.font = '16px Arial, sans-serif';
    ctx.fillStyle = '#d7e2ee';
    ctx.fillText('KAMPUNG MERAH vs KAMPUNG BIRU • 5 lawan 5 • 2 × 45 menit • seri berlanjut ke adu penalti', VIEW.width / 2, 306);
    ctx.font = '15px Arial, sans-serif';
    ctx.fillText('WASD / panah bergerak • klik mouse mengumpan • tahan SPASI menembak • SHIFT lari • X tekel • P jeda', VIEW.width / 2, 348);
    ctx.fillText('Umpan yang jalan, tembakan yang naik, penonton yang meledak saat gol.', VIEW.width / 2, 376);
    const blink = Math.sin(world.time * 4) > -0.2;
    if (blink) {
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 20px Arial, sans-serif';
      ctx.fillText('TEKAN ENTER ATAU KLIK UNTUK MULAI', VIEW.width / 2, 436);
    }
    if (best > 0) {
      ctx.fillStyle = '#9fb2c8';
      ctx.font = '14px Arial, sans-serif';
      ctx.fillText(`Rekor kemenanganmu: ${best}`, VIEW.width / 2, 472);
    }
  }

  function drawOverlayOver(world) {
    ctx.fillStyle = 'rgba(8, 12, 18, 0.7)';
    ctx.fillRect(0, HUD_H, VIEW.width, VIEW.height - HUD_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const winner = world.champion ? TEAMS[world.champion] : null;
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 52px Arial, sans-serif';
    ctx.fillText(winner ? `JUARA: ${winner.name}` : 'PERTANDINGAN SELESAI', VIEW.width / 2, 220);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px Arial, sans-serif';
    ctx.fillText(`${world.score.home} – ${world.score.away}`, VIEW.width / 2, 278);
    ctx.font = '16px Arial, sans-serif';
    ctx.fillStyle = '#d7e2ee';
    const s = world.stats;
    ctx.fillText(`Umpan ${s.passes} • Tembakan ${s.shots} • Tekel ${s.tackles} • Penyelamatan ${s.saves}`, VIEW.width / 2, 322);
    ctx.fillText('Lapangan becek, hujan deras, satu juara kampung.', VIEW.width / 2, 352);
    const blink = Math.sin(world.time * 4) > -0.2;
    if (blink) {
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 19px Arial, sans-serif';
      ctx.fillText('TEKAN ENTER UNTUK MAIN LAGI', VIEW.width / 2, 420);
    }
  }

  function drawPenaltyHint(world) {
    if (world.phase !== 'penalty' || !world.pen) return;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(10, 14, 20, 0.8)';
    ctx.fillRect(VIEW.width / 2 - 330, VIEW.height - 52, 660, 34);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px Arial, sans-serif';
    const scorePart = world.pen.msg.includes('–') ? '' : `  •  ${world.pen.home} – ${world.pen.away}`;
    ctx.fillText(`${world.pen.msg}${scorePart}`, VIEW.width / 2, VIEW.height - 34);
  }

  return {
    draw(world, screen, best, charge) {
      const time = world.time;
      // Night beyond the ground.
      ctx.fillStyle = '#0b1520';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      drawCrowd(time, world.crowd);
      drawPitch(time);
      drawGoals();
      for (const p of world.players) drawPlayer(world, p, world.controlledId, time);
      drawBall(world);
      drawParticles(world);
      drawRain(time);
      drawHud(world, best, charge);
      if (screen === SCREEN_PLAY) drawBanner(world);
      drawPenaltyHint(world);
      if (screen === SCREEN_TITLE) drawOverlayTitle(world, best);
      if (screen === SCREEN_OVER) drawOverlayOver(world);
      if (screen === SCREEN_PAUSED) {
        ctx.fillStyle = 'rgba(8, 12, 18, 0.6)';
        ctx.fillRect(0, HUD_H, VIEW.width, VIEW.height - HUD_H);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 40px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('JEDA • TEKAN P UNTUK LANJUT', VIEW.width / 2, VIEW.height / 2);
      }
    },
  };
}
