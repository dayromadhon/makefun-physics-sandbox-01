// TUMBLEWORKS: the three goals that turn free play into a game.
// One job: know when the player has done something worth 100 points.

import { FLAG_X, GOAL_LINE_Y, GROUND_Y, STAR_PERCH_X, STAR_REST_Y } from './config.js';

export const GOAL_DEFS = [
  {
    id: 'tower',
    name: 'TOWER',
    hint: 'Stack to the red line',
    points: 100,
  },
  {
    id: 'star',
    name: 'STAR',
    hint: 'Knock the star off its perch',
    points: 100,
  },
  {
    id: 'flight',
    name: 'FLIGHT',
    hint: 'Fly a wheel past the flag',
    points: 100,
  },
];

function bodyTop(body) {
  if (body.kind === 'circle') return body.y - body.radius;
  return body.y - Math.abs(Math.sin(body.angle)) * body.halfWidth - Math.abs(Math.cos(body.angle)) * body.halfHeight;
}

// TOWER: a resting dynamic body whose top reaches the dashed goal line.
// The body must have sat still for half a second, so a part flashing past
// its apex (a bomb launch, a lucky bounce) does not count as a stack.
export function checkTowerGoal(bodies) {
  for (const body of bodies) {
    if (body.isStatic) continue;
    if (body.tag === 'star') continue;
    if (body.restTime < 0.5) continue;
    if (bodyTop(body) <= GOAL_LINE_Y) return true;
  }
  return false;
}

// STAR: the golden star has left its perch (fallen or flung away).
export function checkStarGoal(bodies) {
  const star = bodies.find((body) => body.tag === 'star');
  if (!star) return false;
  const fell = star.y > STAR_REST_Y + 46;
  const flung = Math.abs(star.x - STAR_PERCH_X) > 70;
  const onFloor = star.y > GROUND_Y - star.radius - 6;
  return fell || flung || onFloor;
}

// FLIGHT: a wheel crosses the flag line while airborne (off the ground).
export function checkFlightGoal(bodies) {
  for (const body of bodies) {
    if (body.tag !== 'wheel') continue;
    if (body.isStatic) continue;
    if (body.x <= FLAG_X) continue;
    const airborne = body.y + body.radius < GROUND_Y - 24;
    if (airborne) return true;
  }
  return false;
}

// Run every goal check once per step; returns the ids newly completed.
export function checkGoals(bodies, completedIds) {
  const newlyDone = [];
  const checks = {
    tower: checkTowerGoal,
    star: checkStarGoal,
    flight: checkFlightGoal,
  };
  for (const def of GOAL_DEFS) {
    if (completedIds.has(def.id)) continue;
    if (checks[def.id](bodies)) newlyDone.push(def.id);
  }
  return newlyDone;
}
