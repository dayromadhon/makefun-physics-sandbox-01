// TUMBLEWORKS: deterministic screenshot staging for ?shot= mode.
// One job: build each of the four shots from a seeded world, step a fixed
// number of frames, paint once, and raise window.__shotReady.

import { GROUND_Y } from './config.js';
import { createJoint, toLocal } from './physics.js';
import { makeBall, makeCartBodies, makeCrate, makePlank, makeWheel } from './parts.js';
import { detonateBomb, resetWorld, stepWorld } from './world.js';

const STEP = 1 / 60;

function stepTimes(world, count) {
  for (let i = 0; i < count; i++) stepWorld(world, STEP);
}

// Pin a wheel to a plank at the wheel's centre: a free-spinning axle, so
// the wheel can roll while it carries the plank (a weld would lock the
// wheel's rotation and turn the cart into a sled).
function axleBodiesAt(world, bodyA, bodyB, x, y) {
  const a = toLocal(bodyA, x, y);
  const b = toLocal(bodyB, x, y);
  const joint = createJoint('axle', bodyA, bodyB, {
    localAX: a.x,
    localAY: a.y,
    localBX: b.x,
    localBY: b.y,
  });
  world.joints.push(joint);
  bodyA.joints.push(joint);
  bodyB.joints.push(joint);
  return joint;
}

// Weld two bodies at a world point, with a second anchor pair offset
// sideways so the weld also locks the relative angle.
function weldBodiesAt(world, bodyA, bodyB, x, y) {
  const dx = bodyB.x - bodyA.x;
  const dy = bodyB.y - bodyA.y;
  const len = Math.hypot(dx, dy) || 1;
  const perpX = (-dy / len) * 14;
  const perpY = (dx / len) * 14;
  const a1 = toLocal(bodyA, x, y);
  const b1 = toLocal(bodyB, x, y);
  const a2 = toLocal(bodyA, x + perpX, y + perpY);
  const b2 = toLocal(bodyB, x + perpX, y + perpY);
  const joint = createJoint('weld', bodyA, bodyB, {
    localAX: a1.x,
    localAY: a1.y,
    localBX: b1.x,
    localBY: b1.y,
    localAX2: a2.x,
    localAY2: a2.y,
    localBX2: b2.x,
    localBY2: b2.y,
  });
  world.joints.push(joint);
  bodyA.joints.push(joint);
  bodyB.joints.push(joint);
  return joint;
}

function stackCrates(world, x, count, baseY = GROUND_Y) {
  const crates = [];
  for (let i = 0; i < count; i++) {
    const crate = makeCrate(x, baseY - 27 - i * 52);
    world.bodies.push(crate);
    crates.push(crate);
  }
  return crates;
}

// Shot 1 — build: a half-built tower, a leaning plank, balls in motion.
function stageBuild(world) {
  resetWorld(world);
  stackCrates(world, 300, 3);
  const plank = makePlank(300, GROUND_Y - 166, 0.14);
  world.bodies.push(plank);
  const ballA = makeBall(430, 380);
  ballA.vx = -110;
  world.bodies.push(ballA);
  const ballB = makeBall(540, 280);
  ballB.vx = -60;
  world.bodies.push(ballB);
  const wheel = makeWheel(760, GROUND_Y - 90);
  wheel.vx = 140;
  world.bodies.push(wheel);
  stepTimes(world, 45);
}

// Shot 2 — collapse: a six-crate tower with a bomb going off at its base.
function stageCollapse(world) {
  resetWorld(world);
  stackCrates(world, 300, 6);
  const plank = makePlank(300, GROUND_Y - 27 - 6 * 52 - 4, 0.05);
  world.bodies.push(plank);
  detonateBomb(world, 300, GROUND_Y - 30);
  stepTimes(world, 28);
}

// Shot 3 — vehicle: a welded cart rolls down the ramp and flies past the flag.
function stageVehicle(world) {
  resetWorld(world);
  const { plank, wheelLeft, wheelRight } = makeCartBodies(964, 500);
  // Settle the cart onto the ramp: the ramp spans x≈893–1127, so both
  // wheels must start on it. Ramp surface at x=920 is y≈529, at x=1008
  // y≈568, so the wheels sit at different heights on the slope.
  plank.x = 964;
  plank.y = 487;
  plank.angle = 0.42;
  wheelLeft.x = 920;
  wheelLeft.y = 503;
  wheelRight.x = 1008;
  wheelRight.y = 542;
  world.bodies.push(plank, wheelLeft, wheelRight);
  axleBodiesAt(world, plank, wheelLeft, wheelLeft.x, wheelLeft.y);
  axleBodiesAt(world, plank, wheelRight, wheelRight.x, wheelRight.y);
  // Let it roll: stop as soon as a wheel is airborne past the flag, then
  // three more frames so the cart is still visibly in the air, past the flag.
  for (let i = 0; i < 600; i++) {
    stepWorld(world, STEP);
    const flying = [wheelLeft, wheelRight].some(
      (wheel) => wheel.x > 1150 && wheel.y + wheel.radius < GROUND_Y - 24,
    );
    if (flying) {
      stepTimes(world, 3);
      break;
    }
  }
}

// Shot 4 — tower: a nine-crate column touching the goal line, banner up.
// Exactly aligned: a two-wide base tips the column over (the bridging crate
// levers it sideways), while the single column stands still.
function stageTower(world) {
  resetWorld(world);
  stackCrates(world, 300, 9);
  // Step until the tower goal fires (banner visible), then paint at once.
  for (let i = 0; i < 600; i++) {
    stepWorld(world, STEP);
    if (world.goalsDone.has('tower')) break;
  }
}

export const SHOT_STAGES = {
  build: stageBuild,
  collapse: stageCollapse,
  vehicle: stageVehicle,
  tower: stageTower,
};

export function runShot(world, name) {
  const stage = SHOT_STAGES[name];
  if (!stage) return false;
  stage(world);
  return true;
}
