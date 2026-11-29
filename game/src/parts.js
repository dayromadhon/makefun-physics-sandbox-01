// TUMBLEWORKS: part factories — every spawnable thing in the yard.
// One job: turn a tool click into a physics body with the right look and feel.

import { createBody } from './physics.js';
import { GROUND_Y, STAR_PERCH_X, STAR_REST_Y } from './config.js';

// A rubber ball: bouncy, rolls fast.
export function makeBall(x, y) {
  return createBody({
    kind: 'circle',
    tag: 'ball',
    label: 'Ball',
    x,
    y,
    radius: 24,
    mass: 1.4,
    restitution: 0.72,
    friction: 0.35,
  });
}

// A metal crate: heavy, grippy, stacks well.
export function makeCrate(x, y) {
  return createBody({
    kind: 'box',
    tag: 'crate',
    label: 'Crate',
    x,
    y,
    halfWidth: 26,
    halfHeight: 26,
    mass: 3.2,
    restitution: 0.08,
    friction: 0.85,
  });
}

// A wooden plank: long, light, the builder's beam.
export function makePlank(x, y, angle = 0) {
  return createBody({
    kind: 'box',
    tag: 'plank',
    label: 'Plank',
    x,
    y,
    angle,
    halfWidth: 62,
    halfHeight: 9,
    mass: 1.8,
    restitution: 0.12,
    friction: 0.6,
  });
}

// A rubber wheel: rolls, carries carts.
export function makeWheel(x, y) {
  return createBody({
    kind: 'circle',
    tag: 'wheel',
    label: 'Wheel',
    x,
    y,
    radius: 26,
    mass: 2.2,
    restitution: 0.3,
    friction: 0.9,
  });
}

// The golden star, resting in the cradle on top of its perch pole.
export function makeStar() {
  return createBody({
    kind: 'circle',
    tag: 'star',
    label: 'Golden Star',
    x: STAR_PERCH_X,
    y: STAR_REST_Y,
    radius: 22,
    mass: 1.0,
    restitution: 0.4,
    friction: 0.5,
  });
}

// The yard's static furniture: floor, side walls, the ramp, the star perch.
export function makeStaticFurniture() {
  const floor = createBody({
    kind: 'box',
    tag: 'floor',
    label: 'Floor',
    x: 640,
    y: GROUND_Y + 28,
    halfWidth: 660,
    halfHeight: 28,
    isStatic: true,
    restitution: 0.35,
    friction: 0.7,
  });
  const leftWall = createBody({
    kind: 'box',
    tag: 'wall',
    label: 'Left Wall',
    x: -30,
    y: 360,
    halfWidth: 30,
    halfHeight: 400,
    isStatic: true,
    restitution: 0.2,
    friction: 0.5,
  });
  const rightWall = createBody({
    kind: 'box',
    tag: 'wall',
    label: 'Right Wall',
    x: 1310,
    y: 360,
    halfWidth: 30,
    halfHeight: 400,
    isStatic: true,
    restitution: 0.2,
    friction: 0.5,
  });
  // The launch ramp: a wooden slope rising to the left, high end at x ~ 880.
  // A cart placed at the top rolls down to the right and leaves the low end
  // airborne, flying toward the flag at x=1150.
  const ramp = createBody({
    kind: 'box',
    tag: 'ramp',
    label: 'Ramp',
    x: 1010,
    y: 580,
    angle: 0.42,
    halfWidth: 130,
    halfHeight: 10,
    isStatic: true,
    restitution: 0.15,
    friction: 0.15,
  });
  // The star's perch: a thin pole the golden star balances on. The star
  // starts exactly touching the pole top (no drop), so it sits still until
  // the player knocks it off.
  const perch = createBody({
    kind: 'box',
    tag: 'perch',
    label: 'Star Perch',
    x: STAR_PERCH_X,
    y: 470,
    halfWidth: 5,
    halfHeight: 174,
    isStatic: true,
    restitution: 0.2,
    friction: 0.5,
  });
  return [floor, leftWall, rightWall, ramp, perch];
}

// A cart: one plank welded to two wheels, ready to roll down the ramp.
export function makeCartBodies(x, y) {
  const plank = makePlank(x, y - 18);
  const wheelLeft = makeWheel(x - 44, y + 8);
  const wheelRight = makeWheel(x + 44, y + 8);
  return { plank, wheelLeft, wheelRight };
}
