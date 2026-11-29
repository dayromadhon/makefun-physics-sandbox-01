// TUMBLEWORKS: the physics engine, written from scratch.
// Circles and oriented boxes, SAT collision, sequential-impulse solver
// with friction and restitution, plus distance / spring / pin / weld joints.
// No libraries, no network. Units: pixels, seconds, mass units.

import { PHYSICS } from './config.js';

let nextBodyId = 1;

// A rigid body. Static bodies have invMass 0 and never move.
export function createBody(options) {
  const body = {
    id: nextBodyId++,
    kind: options.kind, // 'circle' | 'box'
    label: options.label || options.kind,
    x: options.x,
    y: options.y,
    angle: options.angle || 0,
    vx: 0,
    vy: 0,
    angularVelocity: 0,
    mass: options.mass || 1,
    restitution: options.restitution ?? 0.25,
    friction: options.friction ?? 0.55,
    isStatic: !!options.isStatic,
    // Circle: radius. Box: halfWidth / halfHeight.
    radius: options.radius || 0,
    halfWidth: options.halfWidth || 0,
    halfHeight: options.halfHeight || 0,
    // Tag the player cares about: 'ball' | 'crate' | 'plank' | 'wheel' | 'star'.
    tag: options.tag || options.kind,
    // Joints attached to this body.
    joints: [],
    // Last impact speed this body felt (for dust / sound).
    lastImpact: 0,
    // Where the last impact happened, for particles.
    lastImpactX: 0,
    lastImpactY: 0,
    // Seconds this body has spent nearly still (for the TOWER goal: a
    // stack counts, a body flashing past its apex does not).
    restTime: 0,
  };
  body.invMass = body.isStatic ? 0 : 1 / body.mass;
  const inertia = bodyInertia(body);
  body.inertia = inertia;
  body.invInertia = body.isStatic || inertia === 0 ? 0 : 1 / inertia;
  return body;
}

function bodyInertia(body) {
  if (body.kind === 'circle') return 0.5 * body.mass * body.radius * body.radius;
  const w = body.halfWidth * 2;
  const h = body.halfHeight * 2;
  return (body.mass * (w * w + h * h)) / 12;
}

// Rotate a local point into world space around the body centre.
export function toWorld(body, localX, localY) {
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  return {
    x: body.x + localX * cos - localY * sin,
    y: body.y + localX * sin + localY * cos,
  };
}

// Rotate a world point into the body's local frame.
export function toLocal(body, worldX, worldY) {
  const dx = worldX - body.x;
  const dy = worldY - body.y;
  const cos = Math.cos(-body.angle);
  const sin = Math.sin(-body.angle);
  return { x: dx * cos - dy * sin, y: dx * sin + dy * cos };
}

// Velocity of a point on a body (linear + rotational).
export function pointVelocity(body, px, py) {
  const rx = px - body.x;
  const ry = py - body.y;
  return {
    x: body.vx - body.angularVelocity * ry,
    y: body.vy + body.angularVelocity * rx,
  };
}

function applyImpulse(body, impulseX, impulseY, px, py) {
  if (body.invMass === 0) return;
  body.vx += impulseX * body.invMass;
  body.vy += impulseY * body.invMass;
  const rx = px - body.x;
  const ry = py - body.y;
  body.angularVelocity += body.invInertia * (rx * impulseY - ry * impulseX);
}

// ---- collision detection -------------------------------------------------

function circleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distSq = dx * dx + dy * dy;
  const radiusSum = a.radius + b.radius;
  if (distSq >= radiusSum * radiusSum) return null;
  const dist = Math.sqrt(distSq) || 0.0001;
  const nx = dx / dist;
  const ny = dy / dist;
  return {
    normalX: nx,
    normalY: ny,
    penetration: radiusSum - dist,
    contactX: a.x + nx * (a.radius - (radiusSum - dist) / 2),
    contactY: a.y + ny * (a.radius - (radiusSum - dist) / 2),
  };
}

function boxCorners(body) {
  const hw = body.halfWidth;
  const hh = body.halfHeight;
  return [
    toWorld(body, -hw, -hh),
    toWorld(body, hw, -hh),
    toWorld(body, hw, hh),
    toWorld(body, -hw, hh),
  ];
}

function boxAxes(body) {
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  return [
    { x: cos, y: sin },
    { x: -sin, y: cos },
  ];
}

// Support point of a box in a direction (furthest corner).
function boxSupport(body, dirX, dirY) {
  let best = null;
  let bestDot = -Infinity;
  for (const corner of boxCorners(body)) {
    const dot = corner.x * dirX + corner.y * dirY;
    if (dot > bestDot) {
      bestDot = dot;
      best = corner;
    }
  }
  return best;
}

function projectBox(body, axisX, axisY) {
  let min = Infinity;
  let max = -Infinity;
  for (const corner of boxCorners(body)) {
    const dot = corner.x * axisX + corner.y * axisY;
    if (dot < min) min = dot;
    if (dot > max) max = dot;
  }
  return { min, max };
}

function circleBox(circle, box) {
  const local = toLocal(box, circle.x, circle.y);
  const clampedX = Math.max(-box.halfWidth, Math.min(box.halfWidth, local.x));
  const clampedY = Math.max(-box.halfHeight, Math.min(box.halfHeight, local.y));
  const closest = toWorld(box, clampedX, clampedY);
  let dx = circle.x - closest.x;
  let dy = circle.y - closest.y;
  const distSq = dx * dx + dy * dy;
  if (distSq >= circle.radius * circle.radius) return null;
  let nx;
  let ny;
  let penetration;
  if (distSq > 0.000001) {
    const dist = Math.sqrt(distSq);
    nx = dx / dist;
    ny = dy / dist;
    penetration = circle.radius - dist;
  } else {
    // Circle centre is inside the box: push out along the shallowest axis.
    const axes = boxAxes(box);
    const overlaps = [
      box.halfWidth - Math.abs(local.x),
      box.halfHeight - Math.abs(local.y),
    ];
    const axisIndex = overlaps[0] < overlaps[1] ? 0 : 1;
    const sign = axisIndex === 0 ? Math.sign(local.x) || 1 : Math.sign(local.y) || 1;
    nx = axes[axisIndex].x * sign;
    ny = axes[axisIndex].y * sign;
    penetration = circle.radius + overlaps[axisIndex];
  }
  return {
    normalX: nx,
    normalY: ny,
    penetration,
    contactX: closest.x,
    contactY: closest.y,
  };
}

function pointInBox(body, px, py) {
  const local = toLocal(body, px, py);
  return Math.abs(local.x) <= body.halfWidth && Math.abs(local.y) <= body.halfHeight;
}

function boxBox(a, b) {
  const axes = [...boxAxes(a), ...boxAxes(b)];
  let smallestOverlap = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const pa = projectBox(a, axis.x, axis.y);
    const pb = projectBox(b, axis.x, axis.y);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null;
    if (overlap < smallestOverlap) {
      smallestOverlap = overlap;
      bestAxis = axis;
    }
  }
  // Face the normal from A toward B.
  let nx = bestAxis.x;
  let ny = bestAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  // Contact point: average the vertices of each box that lie inside the
  // other. For a face resting on a face that is the middle of the contact
  // face, so the impulse pushes straight up instead of spinning the body.
  // (A raw support-point midpoint can sit hundreds of pixels from a wide
  // static body and injects huge torque.) Edge-edge crossings fall back to
  // the support midpoint.
  let contactX = 0;
  let contactY = 0;
  let contactCount = 0;
  for (const corner of boxCorners(a)) {
    if (pointInBox(b, corner.x, corner.y)) {
      contactX += corner.x;
      contactY += corner.y;
      contactCount++;
    }
  }
  for (const corner of boxCorners(b)) {
    if (pointInBox(a, corner.x, corner.y)) {
      contactX += corner.x;
      contactY += corner.y;
      contactCount++;
    }
  }
  if (contactCount === 0) {
    const supportA = boxSupport(a, nx, ny);
    const supportB = boxSupport(b, -nx, -ny);
    contactX = supportA.x + supportB.x;
    contactY = supportA.y + supportB.y;
    contactCount = 2;
  }
  return {
    normalX: nx,
    normalY: ny,
    penetration: smallestOverlap,
    contactX: contactX / contactCount,
    contactY: contactY / contactCount,
  };
}

export function collide(a, b) {
  if (a.kind === 'circle' && b.kind === 'circle') return circleCircle(a, b);
  if (a.kind === 'circle' && b.kind === 'box') {
    const hit = circleBox(a, b);
    if (!hit) return null;
    // circleBox returns the normal from box toward circle; flip it to A->B.
    return { ...hit, normalX: -hit.normalX, normalY: -hit.normalY };
  }
  if (a.kind === 'box' && b.kind === 'circle') return circleBox(b, a);
  return boxBox(a, b);
}

// ---- joints ---------------------------------------------------------------

// A joint links two bodies (bodyB may be null for a world pin).
export function createJoint(type, bodyA, bodyB, options) {
  return {
    type, // 'distance' | 'spring' | 'pin' | 'weld' | 'axle'
    bodyA,
    bodyB: bodyB || null,
    // Anchor points in each body's local frame (pin: world point for A).
    localAX: options.localAX || 0,
    localAY: options.localAY || 0,
    localBX: options.localBX || 0,
    localBY: options.localBY || 0,
    worldX: options.worldX || 0,
    worldY: options.worldY || 0,
    restLength: options.restLength ?? 0,
    stiffness: options.stiffness ?? 0,
    damping: options.damping ?? 0,
    // Weld: second anchor pair, so the weld also locks the relative angle.
    localAX2: options.localAX2,
    localAY2: options.localAY2,
    localBX2: options.localBX2,
    localBY2: options.localBY2,
  };
}

// Solve one point-to-point constraint (two anchors must coincide).
function solvePointConstraint(a, aLocalX, aLocalY, b, bLocalX, bLocalY, biasFactor) {
  const pa = toWorld(a, aLocalX, aLocalY);
  const pb = toWorld(b, bLocalX, bLocalY);
  const errorX = pb.x - pa.x;
  const errorY = pb.y - pa.y;
  // Positional correction: move both bodies toward the shared anchor.
  const totalInv = a.invMass + b.invMass;
  if (totalInv === 0) return;
  const correction = biasFactor / totalInv;
  a.x += errorX * correction * a.invMass;
  a.y += errorY * correction * a.invMass;
  b.x -= errorX * correction * b.invMass;
  b.y -= errorY * correction * b.invMass;
}

// Solve one velocity-level point constraint (keeps anchors moving together).
function solvePointVelocity(a, aLocalX, aLocalY, b, bLocalX, bLocalY) {
  const pa = toWorld(a, aLocalX, aLocalY);
  const pb = b ? toWorld(b, bLocalX, bLocalY) : pa;
  const va = pointVelocity(a, pa.x, pa.y);
  const vb = b ? pointVelocity(b, pb.x, pb.y) : { x: 0, y: 0 };
  const relX = vb.x - va.x;
  const relY = vb.y - va.y;
  const raX = pa.x - a.x;
  const raY = pa.y - a.y;
  const rbX = b ? pb.x - b.x : 0;
  const rbY = b ? pb.y - b.y : 0;
  const massSum =
    a.invMass +
    (b ? b.invMass : 0) +
    a.invInertia * (raX * raX + raY * raY) +
    (b ? b.invInertia * (rbX * rbX + rbY * rbY) : 0);
  if (massSum === 0) return;
  const impulseX = (-relX / massSum) * 0.8;
  const impulseY = (-relY / massSum) * 0.8;
  applyImpulse(a, -impulseX, -impulseY, pa.x, pa.y);
  if (b) applyImpulse(b, impulseX, impulseY, pb.x, pb.y);
}

function solveJoint(joint, dt) {
  const a = joint.bodyA;
  const b = joint.bodyB;
  if (joint.type === 'pin') {
    // Anchor A to a fixed world point: pull position and kill velocity there.
    const pa = toWorld(a, joint.localAX, joint.localAY);
    const errorX = joint.worldX - pa.x;
    const errorY = joint.worldY - pa.y;
    if (a.invMass > 0) {
      a.x += errorX * 0.5;
      a.y += errorY * 0.5;
    }
    const va = pointVelocity(a, pa.x, pa.y);
    const impulseX = -va.x * a.mass * 0.5;
    const impulseY = -va.y * a.mass * 0.5;
    applyImpulse(a, impulseX, impulseY, pa.x, pa.y);
    return;
  }
  if (joint.type === 'spring') {
    const pa = toWorld(a, joint.localAX, joint.localAY);
    const pb = toWorld(b, joint.localBX, joint.localBY);
    const dx = pb.x - pa.x;
    const dy = pb.y - pa.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    const stretch = dist - joint.restLength;
    const nx = dx / dist;
    const ny = dy / dist;
    const va = pointVelocity(a, pa.x, pa.y);
    const vb = pointVelocity(b, pb.x, pb.y);
    const relSpeed = (vb.x - va.x) * nx + (vb.y - va.y) * ny;
    const force = joint.stiffness * stretch + joint.damping * relSpeed;
    const impulseX = nx * force * dt;
    const impulseY = ny * force * dt;
    applyImpulse(a, impulseX, impulseY, pa.x, pa.y);
    applyImpulse(b, -impulseX, -impulseY, pb.x, pb.y);
    return;
  }
  if (joint.type === 'distance') {
    // Rigid distance: keep the two anchors at restLength apart. Constrain
    // only along the anchor axis (a full point constraint would weld them).
    const pa = toWorld(a, joint.localAX, joint.localAY);
    const pb = toWorld(b, joint.localBX, joint.localBY);
    const dx = pb.x - pa.x;
    const dy = pb.y - pa.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    const nx = dx / dist;
    const ny = dy / dist;
    const error = dist - joint.restLength;
    const totalInv = a.invMass + b.invMass;
    if (totalInv > 0) {
      const correction = (error * 0.4) / totalInv;
      a.x += nx * correction * a.invMass;
      a.y += ny * correction * a.invMass;
      b.x -= nx * correction * b.invMass;
      b.y -= ny * correction * b.invMass;
    }
    const va = pointVelocity(a, pa.x, pa.y);
    const vb = pointVelocity(b, pb.x, pb.y);
    const relSpeed = (vb.x - va.x) * nx + (vb.y - va.y) * ny;
    const raX = pa.x - a.x;
    const raY = pa.y - a.y;
    const rbX = pb.x - b.x;
    const rbY = pb.y - b.y;
    const raCrossN = raX * ny - raY * nx;
    const rbCrossN = rbX * ny - rbY * nx;
    const massSum =
      a.invMass + b.invMass + a.invInertia * raCrossN * raCrossN + b.invInertia * rbCrossN * rbCrossN;
    if (massSum > 0) {
      const impulse = -relSpeed / massSum;
      applyImpulse(a, -nx * impulse, -ny * impulse, pa.x, pa.y);
      applyImpulse(b, nx * impulse, ny * impulse, pb.x, pb.y);
    }
    return;
  }
  if (joint.type === 'axle') {
    // A free-spinning axle: the two anchor points stay together, but either
    // body may rotate around them (a wheel pinned to a plank can roll).
    solvePointConstraint(a, joint.localAX, joint.localAY, b, joint.localBX, joint.localBY, 0.5);
    solvePointVelocity(a, joint.localAX, joint.localAY, b, joint.localBX, joint.localBY);
    return;
  }
  if (joint.type === 'weld') {
    // Two point constraints at two distinct anchors lock position and angle.
    solvePointConstraint(a, joint.localAX, joint.localAY, b, joint.localBX, joint.localBY, 0.4);
    solvePointConstraint(a, joint.localAX2, joint.localAY2, b, joint.localBX2, joint.localBY2, 0.4);
    solvePointVelocity(a, joint.localAX, joint.localAY, b, joint.localBX, joint.localBY);
    solvePointVelocity(a, joint.localAX2, joint.localAY2, b, joint.localBX2, joint.localBY2);
  }
}

// ---- the world step --------------------------------------------------------

export function stepPhysics(bodies, joints, dt, gravity) {
  // Integrate forces.
  for (const body of bodies) {
    if (body.isStatic) continue;
    body.vy += gravity * dt;
    body.vx *= 1 - PHYSICS.airDrag * dt;
    body.vy *= 1 - PHYSICS.airDrag * dt;
    body.angularVelocity *= 1 - PHYSICS.angularDrag * dt;
    body.x += body.vx * dt;
    body.y += body.vy * dt;
    body.angle += body.angularVelocity * dt;
    body.lastImpact = 0;
  }

  // Gather contacts.
  const contacts = [];
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i];
      const b = bodies[j];
      if (a.invMass === 0 && b.invMass === 0) continue;
      const hit = collide(a, b);
      if (hit) contacts.push({ a, b, ...hit });
    }
  }

  // Solve contacts: velocity impulses, then positional correction.
  for (let iteration = 0; iteration < PHYSICS.velocityIterations; iteration++) {
    for (const contact of contacts) {
      solveContact(contact);
    }
  }
  for (let iteration = 0; iteration < PHYSICS.positionIterations; iteration++) {
    for (const contact of contacts) {
      correctPosition(contact);
    }
  }

  // Solve joints.
  for (const joint of joints) {
    solveJoint(joint, dt);
  }

  // Rest time: measured on the settled velocity, after contacts and joints
  // have had their say (measuring before the solve would count gravity's
  // own kick each step and no resting body would ever count as resting).
  for (const body of bodies) {
    if (body.isStatic) continue;
    const speed = Math.hypot(body.vx, body.vy);
    body.restTime = speed < PHYSICS.restSpeed ? body.restTime + dt : 0;
  }

  return contacts;
}

function solveContact(contact) {
  const { a, b, normalX, normalY, contactX, contactY } = contact;
  const va = pointVelocity(a, contactX, contactY);
  const vb = pointVelocity(b, contactX, contactY);
  const relX = vb.x - va.x;
  const relY = vb.y - va.y;
  const normalSpeed = relX * normalX + relY * normalY;
  if (normalSpeed > 0) return; // Separating already.

  const raX = contactX - a.x;
  const raY = contactY - a.y;
  const rbX = contactX - b.x;
  const rbY = contactY - b.y;
  const raCrossN = raX * normalY - raY * normalX;
  const rbCrossN = rbX * normalY - rbY * normalX;
  const massSum =
    a.invMass +
    b.invMass +
    a.invInertia * raCrossN * raCrossN +
    b.invInertia * rbCrossN * rbCrossN;
  if (massSum === 0) return;

  // Restitution only for a real hit: a resting stack must not micro-bounce.
  const restitution = Math.abs(normalSpeed) > 60 ? Math.min(a.restitution, b.restitution) : 0;
  const targetSpeed = -normalSpeed * (1 + restitution);
  const normalImpulse = targetSpeed / massSum;
  applyImpulse(a, -normalX * normalImpulse, -normalY * normalImpulse, contactX, contactY);
  applyImpulse(b, normalX * normalImpulse, normalY * normalImpulse, contactX, contactY);

  // Friction: kill the tangential relative motion, capped by mu * normal.
  const tangentX = -normalY;
  const tangentY = normalX;
  const va2 = pointVelocity(a, contactX, contactY);
  const vb2 = pointVelocity(b, contactX, contactY);
  const tangentSpeed = (vb2.x - va2.x) * tangentX + (vb2.y - va2.y) * tangentY;
  const friction = Math.sqrt(a.friction * b.friction);
  let tangentImpulse = -tangentSpeed / massSum;
  const maxFriction = friction * Math.abs(normalImpulse);
  tangentImpulse = Math.max(-maxFriction, Math.min(maxFriction, tangentImpulse));
  applyImpulse(a, -tangentX * tangentImpulse, -tangentY * tangentImpulse, contactX, contactY);
  applyImpulse(b, tangentX * tangentImpulse, tangentY * tangentImpulse, contactX, contactY);

  // Record the hardest hit for particles and sound.
  const impact = Math.abs(normalSpeed);
  if (impact > a.lastImpact) {
    a.lastImpact = impact;
    a.lastImpactX = contactX;
    a.lastImpactY = contactY;
  }
  if (impact > b.lastImpact) {
    b.lastImpact = impact;
    b.lastImpactX = contactX;
    b.lastImpactY = contactY;
  }
}

// Current overlap of a pair along its stored normal, recomputed from the
// bodies' present positions (per pair type: a circle's projection is its
// centre plus/minus its radius, not a box corner).
function currentOverlap(a, b, normalX, normalY) {
  if (a.kind === 'box' && b.kind === 'box') {
    const pa = projectBox(a, normalX, normalY);
    const pb = projectBox(b, normalX, normalY);
    return Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
  }
  if (a.kind === 'circle' && b.kind === 'circle') {
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    return a.radius + b.radius - dist;
  }
  const circle = a.kind === 'circle' ? a : b;
  const box = a.kind === 'circle' ? b : a;
  const local = toLocal(box, circle.x, circle.y);
  const clampedX = Math.max(-box.halfWidth, Math.min(box.halfWidth, local.x));
  const clampedY = Math.max(-box.halfHeight, Math.min(box.halfHeight, local.y));
  const closest = toWorld(box, clampedX, clampedY);
  const dist = Math.hypot(circle.x - closest.x, circle.y - closest.y);
  return circle.radius - dist;
}

function correctPosition(contact) {
  const { a, b, normalX, normalY } = contact;
  const totalInv = a.invMass + b.invMass;
  if (totalInv === 0) return;
  // Recompute the overlap from the bodies' current positions: each pass
  // removes a fraction of what is actually left, so the correction
  // converges instead of over- or under-shooting on a stale penetration
  // measured before the velocity solve.
  const overlap = currentOverlap(a, b, normalX, normalY);
  if (overlap <= 0) return;
  const correction = Math.max(overlap - PHYSICS.penetrationSlop, 0) * PHYSICS.positionCorrection;
  const pushX = (normalX * correction) / totalInv;
  const pushY = (normalY * correction) / totalInv;
  a.x -= pushX * a.invMass;
  a.y -= pushY * a.invMass;
  b.x += pushX * b.invMass;
  b.y += pushY * b.invMass;
}
