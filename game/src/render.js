// TUMBLEWORKS: the renderer — everything the player sees on the canvas.
// One job: draw the yard, the parts, the particles, the HUD and the banners.

import { FIELD_HEIGHT, FIELD_WIDTH, FLAG_X, GOAL_LINE_Y, GRAVITY_LABELS, GROUND_Y, PALETTE, RAMP_CENTER_X, STAR_PERCH_X } from './config.js';
import { GOAL_DEFS } from './goals.js';
import { toWorld } from './physics.js';

function drawStarShape(ctx, x, y, radius, rotation) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = rotation + (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? radius : radius * 0.45;
    const px = x + Math.cos(angle) * r;
    const py = y + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawSky(ctx, world) {
  const gradient = ctx.createLinearGradient(0, 0, 0, FIELD_HEIGHT);
  gradient.addColorStop(0, PALETTE.skyTop);
  gradient.addColorStop(0.62, '#bfe3f2');
  gradient.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);

  // Sun with a soft glow, top left.
  ctx.save();
  ctx.fillStyle = PALETTE.sunGlow;
  ctx.beginPath();
  ctx.arc(1080, 92, 78, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(1080, 92, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f4b400';
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(1080 + Math.cos(angle) * 56, 92 + Math.sin(angle) * 56);
    ctx.lineTo(1080 + Math.cos(angle) * 70, 92 + Math.sin(angle) * 70);
    ctx.stroke();
  }
  ctx.restore();

  // Drifting clouds.
  ctx.fillStyle = PALETTE.cloud;
  for (const cloud of world.clouds) {
    ctx.beginPath();
    ctx.arc(cloud.x, cloud.y, 26 * cloud.scale, 0, Math.PI * 2);
    ctx.arc(cloud.x + 30 * cloud.scale, cloud.y + 6 * cloud.scale, 20 * cloud.scale, 0, Math.PI * 2);
    ctx.arc(cloud.x - 30 * cloud.scale, cloud.y + 8 * cloud.scale, 18 * cloud.scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rolling hills behind the yard.
  ctx.fillStyle = PALETTE.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(220, 540, 480, GROUND_Y);
  ctx.quadraticCurveTo(760, 560, 1000, GROUND_Y);
  ctx.quadraticCurveTo(1160, 580, FIELD_WIDTH, GROUND_Y);
  ctx.lineTo(FIELD_WIDTH, FIELD_HEIGHT);
  ctx.lineTo(0, FIELD_HEIGHT);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(320, 600, 700, GROUND_Y);
  ctx.quadraticCurveTo(1020, 610, FIELD_WIDTH, GROUND_Y);
  ctx.lineTo(FIELD_WIDTH, FIELD_HEIGHT);
  ctx.lineTo(0, FIELD_HEIGHT);
  ctx.closePath();
  ctx.fill();
}

function drawYardFurniture(ctx) {
  // Wooden floor with plank seams.
  ctx.fillStyle = PALETTE.floorWood;
  ctx.fillRect(0, GROUND_Y, FIELD_WIDTH, FIELD_HEIGHT - GROUND_Y);
  ctx.fillStyle = PALETTE.floorTop;
  ctx.fillRect(0, GROUND_Y, FIELD_WIDTH, 8);
  ctx.strokeStyle = PALETTE.floorWoodDark;
  ctx.lineWidth = 2;
  for (let x = 40; x < FIELD_WIDTH; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 8);
    ctx.lineTo(x, FIELD_HEIGHT);
    ctx.stroke();
  }

  // The goal line: a dashed red line across the yard at y=240.
  ctx.save();
  ctx.strokeStyle = PALETTE.goalLine;
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.moveTo(0, GOAL_LINE_Y);
  ctx.lineTo(FIELD_WIDTH, GOAL_LINE_Y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = PALETTE.goalLine;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TOWER GOAL LINE', 14, GOAL_LINE_Y - 8);
  ctx.restore();

  // The flag at x=1150: the flight finish line.
  ctx.strokeStyle = PALETTE.flagPole;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(FLAG_X, GROUND_Y);
  ctx.lineTo(FLAG_X, GROUND_Y - 150);
  ctx.stroke();
  ctx.fillStyle = PALETTE.flag;
  ctx.beginPath();
  ctx.moveTo(FLAG_X, GROUND_Y - 150);
  ctx.lineTo(FLAG_X + 52, GROUND_Y - 134);
  ctx.lineTo(FLAG_X, GROUND_Y - 118);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1d3557';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FLAG', FLAG_X + 4, GROUND_Y - 158);
  ctx.textAlign = 'left';

  // The star perch pole, labelled.
  ctx.fillStyle = PALETTE.pole;
  ctx.fillRect(STAR_PERCH_X - 4, 300, 8, GROUND_Y - 300);
  ctx.fillStyle = '#1d3557';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('STAR PERCH', STAR_PERCH_X - 44, GROUND_Y - 12);
}

function drawBody(ctx, body) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  if (body.kind === 'circle') {
    if (body.tag === 'ball') {
      const gradient = ctx.createRadialGradient(-8, -9, 4, 0, 0, body.radius);
      gradient.addColorStop(0, '#ff7a4d');
      gradient.addColorStop(1, PALETTE.ballDark);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(0, 0, body.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7c1d05';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = PALETTE.ballHighlight;
      ctx.beginPath();
      ctx.arc(-8, -9, 7, 0, Math.PI * 2);
      ctx.fill();
      // A seam so rolling reads on screen.
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(body.radius, 0);
      ctx.stroke();
    } else if (body.tag === 'wheel') {
      ctx.fillStyle = PALETTE.wheel;
      ctx.beginPath();
      ctx.arc(0, 0, body.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#14151f';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = PALETTE.wheelSpoke;
      ctx.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        const angle = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(angle) * (body.radius - 4), Math.sin(angle) * (body.radius - 4));
        ctx.stroke();
      }
      ctx.fillStyle = PALETTE.wheelHub;
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (body.tag === 'star') {
      ctx.fillStyle = PALETTE.star;
      drawStarShape(ctx, 0, 0, body.radius, 0);
      ctx.fill();
      ctx.strokeStyle = PALETTE.starEdge;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      drawStarShape(ctx, -3, -4, body.radius * 0.45, 0);
      ctx.fill();
    } else {
      ctx.fillStyle = '#888';
      ctx.beginPath();
      ctx.arc(0, 0, body.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const w = body.halfWidth * 2;
    const h = body.halfHeight * 2;
    if (body.tag === 'crate') {
      ctx.fillStyle = PALETTE.crate;
      ctx.fillRect(-body.halfWidth, -body.halfHeight, w, h);
      ctx.strokeStyle = PALETTE.crateEdge;
      ctx.lineWidth = 3;
      ctx.strokeRect(-body.halfWidth, -body.halfHeight, w, h);
      ctx.strokeStyle = 'rgba(90,101,119,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-body.halfWidth, -body.halfHeight);
      ctx.lineTo(body.halfWidth, body.halfHeight);
      ctx.moveTo(body.halfWidth, -body.halfHeight);
      ctx.lineTo(-body.halfWidth, body.halfHeight);
      ctx.stroke();
      ctx.fillStyle = PALETTE.crateRivet;
      for (const [rx, ry] of [
        [-body.halfWidth + 6, -body.halfHeight + 6],
        [body.halfWidth - 6, -body.halfHeight + 6],
        [-body.halfWidth + 6, body.halfHeight - 6],
        [body.halfWidth - 6, body.halfHeight - 6],
      ]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (body.tag === 'plank') {
      ctx.fillStyle = PALETTE.plank;
      ctx.fillRect(-body.halfWidth, -body.halfHeight, w, h);
      ctx.strokeStyle = PALETTE.plankEdge;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-body.halfWidth, -body.halfHeight, w, h);
      ctx.strokeStyle = PALETTE.plankGrain;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-body.halfWidth + 6, -3);
      ctx.lineTo(body.halfWidth - 6, -3);
      ctx.moveTo(-body.halfWidth + 6, 3);
      ctx.lineTo(body.halfWidth - 6, 3);
      ctx.stroke();
    } else if (body.tag === 'ramp') {
      ctx.fillStyle = PALETTE.rampWood;
      ctx.fillRect(-body.halfWidth, -body.halfHeight, w, h);
      ctx.strokeStyle = PALETTE.rampEdge;
      ctx.lineWidth = 3;
      ctx.strokeRect(-body.halfWidth, -body.halfHeight, w, h);
      ctx.strokeStyle = 'rgba(124,79,36,0.6)';
      ctx.lineWidth = 2;
      for (let x = -body.halfWidth + 18; x < body.halfWidth; x += 30) {
        ctx.beginPath();
        ctx.moveTo(x, -body.halfHeight);
        ctx.lineTo(x, body.halfHeight);
        ctx.stroke();
      }
      ctx.fillStyle = '#1d3557';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('RAMP', 0, -body.halfHeight - 8);
      ctx.textAlign = 'left';
    } else if (body.tag === 'floor') {
      // The floor is drawn by drawYardFurniture; skip the box itself.
    } else {
      ctx.fillStyle = '#666';
      ctx.fillRect(-body.halfWidth, -body.halfHeight, w, h);
    }
  }
  ctx.restore();
}

function drawJoints(ctx, world) {
  for (const joint of world.joints) {
    if (joint.type === 'spring') {
      const a = toWorld(joint.bodyA, joint.localAX, joint.localAY);
      const b = toWorld(joint.bodyB, joint.localBX, joint.localBY);
      ctx.strokeStyle = '#e63946';
      ctx.lineWidth = 3;
      ctx.beginPath();
      const segments = 8;
      for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t + (i % 2 === 0 ? 0 : 7) * Math.sin(t * Math.PI);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    } else if (joint.type === 'weld') {
      const a = toWorld(joint.bodyA, joint.localAX, joint.localAY);
      ctx.fillStyle = '#ffd166';
      ctx.strokeStyle = '#8a6d00';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(a.x, a.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#8a6d00';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('W', a.x, a.y + 4);
      ctx.textAlign = 'left';
    } else if (joint.type === 'pin') {
      const a = toWorld(joint.bodyA, joint.localAX, joint.localAY);
      ctx.strokeStyle = '#4361ee';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(a.x - 8, a.y - 8);
      ctx.lineTo(a.x + 8, a.y + 8);
      ctx.moveTo(a.x + 8, a.y - 8);
      ctx.lineTo(a.x - 8, a.y + 8);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(a.x, a.y, 5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // The pending first pick of a two-click tool.
  if (world.pendingBody) {
    const p = world.pendingPoint;
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // The mouse grab line.
  if (world.grabBody) {
    const body = world.grabBody;
    const anchor = toWorld(body, world.grabLocalX, world.grabLocalY);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(anchor.x, anchor.y);
    ctx.lineTo(world.grabTargetX, world.grabTargetY);
    ctx.stroke();
  }
}

function drawParticles(ctx, world) {
  for (const particle of world.particles) {
    const alpha = Math.max(particle.life / particle.maxLife, 0);
    if (particle.kind === 'dust') {
      ctx.fillStyle = `rgba(214, 186, 150, ${0.7 * alpha})`;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size * (1.6 - alpha * 0.6), 0, Math.PI * 2);
      ctx.fill();
    } else if (particle.kind === 'spark') {
      ctx.fillStyle = `rgba(255, 234, 0, ${alpha})`;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (particle.kind === 'confetti') {
      ctx.save();
      ctx.translate(particle.x, particle.y);
      ctx.rotate(particle.angle);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = particle.color;
      ctx.fillRect(-particle.size / 2, -particle.size / 4, particle.size, particle.size / 2);
      ctx.restore();
    }
  }
}

function drawHud(ctx, world) {
  // Score, top left under the toolbar.
  ctx.fillStyle = 'rgba(20, 33, 61, 0.82)';
  roundRect(ctx, 12, 66, 210, 64, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`SCORE ${world.score}`, 24, 94);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`Best ${Math.max(world.bestScore, world.score)}  •  Parts ${world.partsPlaced}`, 24, 118);

  // Goals panel, top right.
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, FIELD_WIDTH - 322, 66, 310, 118, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('GOALS — 100 pts each', FIELD_WIDTH - 306, 88);
  ctx.font = '15px system-ui, sans-serif';
  GOAL_DEFS.forEach((def, index) => {
    const y = 110 + index * 22;
    const done = world.goalsDone.has(def.id);
    ctx.fillStyle = done ? '#80ed99' : PALETTE.hudText;
    ctx.fillText(`${done ? '✓' : '○'} ${def.name} — ${def.hint}`, FIELD_WIDTH - 306, y);
  });

  // Gravity mode + pause state, bottom left.
  ctx.fillStyle = 'rgba(20, 33, 61, 0.7)';
  roundRect(ctx, 12, FIELD_HEIGHT - 44, 300, 32, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '14px system-ui, sans-serif';
  const gravityLabel = GRAVITY_LABELS[world.gravityMode];
  ctx.fillText(
    `Gravity: ${gravityLabel} (G)   ${world.paused ? '⏸ PAUSED (Space)' : 'Space pauses'}   M mutes`,
    22,
    FIELD_HEIGHT - 23,
  );

  // The goal banner, centre screen.
  if (world.banner) {
    ctx.save();
    ctx.fillStyle = 'rgba(42, 157, 143, 0.94)';
    roundRect(ctx, FIELD_WIDTH / 2 - 260, 150, 520, 92, 14);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    roundRect(ctx, FIELD_WIDTH / 2 - 260, 150, 520, 92, 14);
    ctx.stroke();
    ctx.fillStyle = PALETTE.bannerText;
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(world.banner.text, FIELD_WIDTH / 2, 192);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(world.banner.sub, FIELD_WIDTH / 2, 220);
    ctx.restore();
  }
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

export function renderWorld(ctx, world) {
  drawSky(ctx, world);
  drawYardFurniture(ctx);
  for (const body of world.bodies) {
    if (body.tag === 'floor' || body.tag === 'wall' || body.tag === 'perch') continue;
    drawBody(ctx, body);
  }
  drawJoints(ctx, world);
  drawParticles(ctx, world);
  drawHud(ctx, world);
}
