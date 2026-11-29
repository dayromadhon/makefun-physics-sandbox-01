// TUMBLEWORKS: the world — game state, tools, the step, particles, events.
// One job: hold everything that changes while the game runs and advance it.

import { FIELD_HEIGHT, FIELD_WIDTH, GOAL_LINE_Y, GRAVITY_MODES, GROUND_Y, PART_LIMITS, PHYSICS, SCORE } from './config.js';
import { createJoint, createBody, stepPhysics, toLocal } from './physics.js';
import { makeBall, makeCrate, makePlank, makeStar, makeStaticFurniture, makeWheel } from './parts.js';
import { checkGoals, GOAL_DEFS } from './goals.js';
import { createSeededRandom } from './rng.js';

export function createWorld(seed = 1) {
  const world = {
    seed,
    random: createSeededRandom(seed),
    bodies: [],
    joints: [],
    particles: [],
    clouds: [],
    time: 0,
    paused: false,
    muted: false,
    gravityMode: 'normal',
    gravityModeIndex: 0,
    score: 0,
    bestScore: 0,
    goalsDone: new Set(),
    banner: null, // { text, sub, until }
    confettiBurst: 0,
    selectedTool: 'ball',
    // Two-click tools remember their first pick.
    pendingBody: null,
    pendingPoint: null,
    // Mouse grab state.
    grabBody: null,
    grabLocalX: 0,
    grabLocalY: 0,
    grabTargetX: 0,
    grabTargetY: 0,
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    // Event queue: the render/audio layers drain these each frame.
    events: [],
    // Counts for the self-test.
    partsPlaced: 0,
    bombsDetonated: 0,
  };
  resetWorld(world);
  return world;
}

export function resetWorld(world) {
  world.bodies = makeStaticFurniture();
  world.joints = [];
  world.particles = [];
  world.time = 0;
  world.goalsDone = new Set();
  world.banner = null;
  world.confettiBurst = 0;
  world.pendingBody = null;
  world.pendingPoint = null;
  world.grabBody = null;
  world.events = [];
  world.partsPlaced = 0;
  world.bombsDetonated = 0;
  world.clouds = [];
  for (let i = 0; i < 5; i++) {
    world.clouds.push({
      x: world.random() * FIELD_WIDTH,
      y: 40 + world.random() * 130,
      scale: 0.7 + world.random() * 0.9,
      speed: 6 + world.random() * 10,
    });
  }
  // The golden star starts balanced on its perch.
  world.bodies.push(makeStar());
  // A few starter parts so the yard never opens empty.
  world.bodies.push(makeCrate(560, GROUND_Y - 27));
  world.bodies.push(makeCrate(614, GROUND_Y - 27));
  world.bodies.push(makeBall(700, GROUND_Y - 120));
}

export function clearDynamic(world) {
  const removedJoints = new Set();
  for (const joint of world.joints) {
    if (joint.bodyA && !joint.bodyA.isStatic) removedJoints.add(joint);
    if (joint.bodyB && !joint.bodyB.isStatic) removedJoints.add(joint);
  }
  world.joints = world.joints.filter((joint) => !removedJoints.has(joint));
  world.bodies = world.bodies.filter((body) => body.isStatic || body.tag === 'star');
  const star = world.bodies.find((body) => body.tag === 'star');
  if (star) {
    star.x = 180;
    star.y = 274;
    star.vx = 0;
    star.vy = 0;
    star.angle = 0;
    star.angularVelocity = 0;
  }
  world.particles = [];
  world.pendingBody = null;
  world.grabBody = null;
  world.events.push({ type: 'cleared' });
}

export function currentGravity(world) {
  if (world.gravityMode === 'moon') return PHYSICS.gravityMoon;
  if (world.gravityMode === 'zero') return PHYSICS.gravityZero;
  return PHYSICS.gravityNormal;
}

export function cycleGravity(world) {
  world.gravityModeIndex = (world.gravityModeIndex + 1) % GRAVITY_MODES.length;
  world.gravityMode = GRAVITY_MODES[world.gravityModeIndex];
  world.events.push({ type: 'gravity', mode: world.gravityMode });
  return world.gravityMode;
}

// ---- particles -------------------------------------------------------------

export function spawnDust(world, x, y, count, spread = 60) {
  for (let i = 0; i < count; i++) {
    if (world.particles.length >= PART_LIMITS.maxParticles) return;
    world.particles.push({
      kind: 'dust',
      x: x + (world.random() - 0.5) * 30,
      y: y + (world.random() - 0.5) * 10,
      vx: (world.random() - 0.5) * spread,
      vy: -20 - world.random() * 50,
      life: 0.5 + world.random() * 0.5,
      maxLife: 1,
      size: 4 + world.random() * 7,
    });
  }
}

export function spawnSparks(world, x, y, count) {
  for (let i = 0; i < count; i++) {
    if (world.particles.length >= PART_LIMITS.maxParticles) return;
    const angle = world.random() * Math.PI * 2;
    const speed = 120 + world.random() * 260;
    world.particles.push({
      kind: 'spark',
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      life: 0.3 + world.random() * 0.3,
      maxLife: 0.6,
      size: 2 + world.random() * 3,
    });
  }
}

export function spawnConfetti(world, count = 120) {
  for (let i = 0; i < count; i++) {
    if (world.particles.length >= PART_LIMITS.maxParticles) return;
    world.particles.push({
      kind: 'confetti',
      x: world.random() * FIELD_WIDTH,
      y: -20 - world.random() * 120,
      vx: (world.random() - 0.5) * 80,
      vy: 60 + world.random() * 120,
      life: 2.5 + world.random() * 1.5,
      maxLife: 4,
      size: 5 + world.random() * 5,
      color: ['#e63946', '#ffd166', '#2a9d8f', '#4361ee', '#f72585'][i % 5],
      spin: (world.random() - 0.5) * 8,
      angle: world.random() * Math.PI,
    });
  }
}

function updateParticles(world, dt) {
  for (const particle of world.particles) {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    if (particle.kind === 'dust') {
      particle.vy -= 30 * dt;
      particle.vx *= 1 - 1.5 * dt;
    }
    if (particle.kind === 'spark') particle.vy += 500 * dt;
    if (particle.kind === 'confetti') {
      particle.vy += 40 * dt;
      particle.angle += particle.spin * dt;
    }
  }
  world.particles = world.particles.filter((particle) => particle.life > 0 && particle.y < FIELD_HEIGHT + 60);
}

// ---- tools -----------------------------------------------------------------

function addScore(world, points, reason) {
  world.score += points;
  world.events.push({ type: 'score', points, reason, total: world.score });
}

function placePart(world, tool, x, y) {
  if (world.bodies.filter((body) => !body.isStatic).length >= PART_LIMITS.maxBodies) {
    world.events.push({ type: 'limit', message: 'Part limit reached — erase something first' });
    return null;
  }
  let body = null;
  if (tool === 'ball') body = makeBall(x, y);
  else if (tool === 'crate') body = makeCrate(x, y);
  else if (tool === 'plank') body = makePlank(x, y);
  else if (tool === 'wheel') body = makeWheel(x, y);
  if (!body) return null;
  body.y = Math.min(body.y, GROUND_Y - 30);
  world.bodies.push(body);
  world.partsPlaced++;
  addScore(world, SCORE.perPart, `Placed a ${body.label}`);
  world.events.push({ type: 'placed', tool, x, y });
  spawnDust(world, x, y + 20, 4, 40);
  return body;
}

export function bodyAt(world, x, y) {
  // Topmost dynamic body first (later bodies draw on top).
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const body = world.bodies[i];
    if (body.isStatic) continue;
    if (body.kind === 'circle') {
      const dist = Math.hypot(x - body.x, y - body.y);
      if (dist <= body.radius) return body;
    } else {
      const local = toLocal(body, x, y);
      if (Math.abs(local.x) <= body.halfWidth && Math.abs(local.y) <= body.halfHeight) return body;
    }
  }
  return null;
}

export function detonateBomb(world, x, y) {
  world.bombsDetonated++;
  spawnSparks(world, x, y, 26);
  spawnDust(world, x, y, 18, 160);
  world.events.push({ type: 'bomb', x, y });
  for (const body of world.bodies) {
    if (body.isStatic) continue;
    const dx = body.x - x;
    const dy = body.y - y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist > PHYSICS.bombRadius) continue;
    const falloff = 1 - dist / PHYSICS.bombRadius;
    const strength = PHYSICS.bombImpulse * falloff;
    body.vx += (dx / dist) * strength * body.invMass * 4;
    body.vy += (dy / dist) * strength * body.invMass * 4 - 140 * falloff;
    body.angularVelocity += (world.random() - 0.5) * 6;
  }
}

// A click on the yard with the current tool selected.
export function useToolAt(world, tool, x, y) {
  if (tool === 'ball' || tool === 'crate' || tool === 'plank' || tool === 'wheel') {
    return placePart(world, tool, x, y);
  }
  if (tool === 'bomb') {
    detonateBomb(world, x, y);
    return null;
  }
  if (tool === 'eraser') {
    const body = bodyAt(world, x, y);
    if (body && body.tag !== 'star') {
      world.bodies = world.bodies.filter((candidate) => candidate !== body);
      world.joints = world.joints.filter((joint) => joint.bodyA !== body && joint.bodyB !== body);
      world.events.push({ type: 'erased', label: body.label });
      spawnDust(world, x, y, 8, 80);
    }
    return null;
  }
  if (tool === 'grab') {
    const body = bodyAt(world, x, y);
    if (body) {
      world.grabBody = body;
      const local = toLocal(body, x, y);
      world.grabLocalX = local.x;
      world.grabLocalY = local.y;
      world.grabTargetX = x;
      world.grabTargetY = y;
    }
    return null;
  }
  if (tool === 'pin') {
    const body = bodyAt(world, x, y);
    if (body) {
      const local = toLocal(body, x, y);
      const joint = createJoint('pin', body, null, { localAX: local.x, localAY: local.y, worldX: x, worldY: y });
      world.joints.push(joint);
      body.joints.push(joint);
      world.events.push({ type: 'pinned', label: body.label });
    }
    return null;
  }
  if (tool === 'spring' || tool === 'weld') {
    const body = bodyAt(world, x, y);
    if (!body) return null;
    if (!world.pendingBody) {
      world.pendingBody = body;
      world.pendingPoint = { x, y };
      world.events.push({ type: 'linkStart', tool, label: body.label });
      return null;
    }
    const first = world.pendingBody;
    const firstPoint = world.pendingPoint;
    world.pendingBody = null;
    world.pendingPoint = null;
    if (first === body) {
      world.events.push({ type: 'linkCancel', message: 'Pick two different parts' });
      return null;
    }
    // A weld preserves the two bodies' relative pose as it was when the
    // player clicked: the second click point P2 is the shared joint point,
    // expressed in each body's own frame. (Constraining two different world
    // points to coincide would drag the bodies together; the weld must hold
    // P2 where it started relative to the first body, not pull it to P1.)
    const firstLocal = toLocal(first, x, y);
    const secondLocal = toLocal(body, x, y);
    if (tool === 'spring') {
      const restLength = Math.hypot(x - firstPoint.x, y - firstPoint.y);
      const joint = createJoint('spring', first, body, {
        localAX: toLocal(first, firstPoint.x, firstPoint.y).x,
        localAY: toLocal(first, firstPoint.x, firstPoint.y).y,
        localBX: secondLocal.x,
        localBY: secondLocal.y,
        restLength: Math.max(restLength, 30),
        stiffness: 260,
        damping: 14,
      });
      world.joints.push(joint);
      first.joints.push(joint);
      body.joints.push(joint);
      world.events.push({ type: 'spring', label: `${first.label} ↔ ${body.label}` });
    } else if (first.tag === 'wheel' || body.tag === 'wheel') {
      // A wheel joined to another part becomes an axle: it stays attached
      // at the wheel's centre but can still spin, which is what makes a
      // cart roll. The axle point is the wheel's centre, expressed in the
      // other body's frame.
      const wheel = first.tag === 'wheel' ? first : body;
      const other = first.tag === 'wheel' ? body : first;
      const otherLocal = toLocal(other, wheel.x, wheel.y);
      const joint = createJoint('axle', other, wheel, {
        localAX: otherLocal.x,
        localAY: otherLocal.y,
        localBX: 0,
        localBY: 0,
      });
      world.joints.push(joint);
      first.joints.push(joint);
      body.joints.push(joint);
      world.events.push({ type: 'axle', label: `${first.label} + ${body.label}` });
      addScore(world, SCORE.perPart, 'Axled a wheel on');
    } else {
      // Rigid weld: two anchor pairs at P2, the second offset sideways so
      // the weld locks both position and relative angle.
      const dx = x - firstPoint.x;
      const dy = y - firstPoint.y;
      const len = Math.hypot(dx, dy) || 1;
      const perpX = (-dy / len) * 14;
      const perpY = (dx / len) * 14;
      const firstLocal2 = toLocal(first, x + perpX, y + perpY);
      const secondLocal2 = toLocal(body, x + perpX, y + perpY);
      const joint = createJoint('weld', first, body, {
        localAX: firstLocal.x,
        localAY: firstLocal.y,
        localBX: secondLocal.x,
        localBY: secondLocal.y,
        localAX2: firstLocal2.x,
        localAY2: firstLocal2.y,
        localBX2: secondLocal2.x,
        localBY2: secondLocal2.y,
      });
      world.joints.push(joint);
      first.joints.push(joint);
      body.joints.push(joint);
      world.events.push({ type: 'weld', label: `${first.label} + ${body.label}` });
      addScore(world, SCORE.perPart, 'Welded two parts');
    }
    return null;
  }
  return null;
}

export function releaseGrab(world) {
  world.grabBody = null;
}

// ---- the step ---------------------------------------------------------------

export function stepWorld(world, dt) {
  if (world.paused) return;
  world.time += dt;

  // Mouse grab: a spring pulls the grabbed point toward the cursor.
  if (world.grabBody) {
    const body = world.grabBody;
    // Anchor in world space, computed from the body's local grab point.
    const cos = Math.cos(body.angle);
    const sin = Math.sin(body.angle);
    const anchorX = body.x + world.grabLocalX * cos - world.grabLocalY * sin;
    const anchorY = body.y + world.grabLocalX * sin + world.grabLocalY * cos;
    const dx = world.grabTargetX - anchorX;
    const dy = world.grabTargetY - anchorY;
    const dist = Math.hypot(dx, dy) || 1;
    const pull = PHYSICS.grabStiffness * Math.min(dist, 120);
    body.vx += (dx / dist) * pull * body.invMass * dt * 60 * 0.016;
    body.vy += (dy / dist) * pull * body.invMass * dt * 60 * 0.016;
    body.vx *= 1 - PHYSICS.grabDamping * dt * 0.35;
    body.vy *= 1 - PHYSICS.grabDamping * dt * 0.35;
  }

  const contacts = stepPhysics(world.bodies, world.joints, dt, currentGravity(world));

  // Hard impacts: dust, sparks, a thud event.
  for (const body of world.bodies) {
    if (body.isStatic) continue;
    if (body.lastImpact > PHYSICS.hardImpactSpeed) {
      spawnDust(world, body.lastImpactX, body.lastImpactY, 5, 70);
      if (body.lastImpact > 520) spawnSparks(world, body.lastImpactX, body.lastImpactY, 4);
      world.events.push({
        type: 'impact',
        strength: Math.min(body.lastImpact / 900, 1),
        x: body.lastImpactX,
        y: body.lastImpactY,
      });
    }
  }
  void contacts;

  // Goals.
  const newlyDone = checkGoals(world.bodies, world.goalsDone);
  for (const goalId of newlyDone) {
    world.goalsDone.add(goalId);
    const def = GOAL_DEFS.find((candidate) => candidate.id === goalId);
    addScore(world, SCORE.perGoal, `${def.name} goal!`);
    world.banner = {
      text: `${def.name} GOAL!  +${SCORE.perGoal}`,
      sub: def.hint,
      until: world.time + 3.2,
    };
    world.events.push({ type: 'goal', goal: goalId, name: def.name });
    spawnConfetti(world, 60);
    if (world.goalsDone.size === GOAL_DEFS.length) {
      world.banner = {
        text: 'MASTER BUILDER!',
        sub: 'All three goals complete — the yard is yours',
        until: world.time + 5,
      };
      world.events.push({ type: 'master' });
      spawnConfetti(world, 140);
    }
  }
  if (world.banner && world.time > world.banner.until) world.banner = null;

  // Clouds drift.
  for (const cloud of world.clouds) {
    cloud.x += cloud.speed * dt;
    if (cloud.x > FIELD_WIDTH + 120) cloud.x = -120;
  }

  updateParticles(world, dt);
}

// Best score persists in the browser only.
export function loadBestScore() {
  try {
    return Number(window.localStorage.getItem('tumbleworks-best') || 0) || 0;
  } catch {
    return 0;
  }
}

export function saveBestScore(score) {
  try {
    window.localStorage.setItem('tumbleworks-best', String(score));
  } catch {
    // Storage unavailable (private mode, hosted sandbox): best score is lost, play continues.
  }
}
