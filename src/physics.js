/**
 * 2D XZ collision resolution and line-of-sight utilities for the 3D room.
 */

export function resolveCircleAABB(pos, radius, box) {
  const closestX = Math.max(box.minX, Math.min(pos.x, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(pos.z, box.maxZ));

  const dx = pos.x - closestX;
  const dz = pos.z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq > 1e-8) {
    if (distSq < radius * radius) {
      const dist = Math.sqrt(distSq);
      const push = radius - dist;
      pos.x += (dx / dist) * push;
      pos.z += (dz / dist) * push;
    }
    return;
  }

  // Center is inside the box: push out toward the nearest face.
  const penLeft = Math.abs(pos.x - box.minX);
  const penRight = Math.abs(box.maxX - pos.x);
  const penTop = Math.abs(pos.z - box.minZ);
  const penBottom = Math.abs(box.maxZ - pos.z);

  const minPen = Math.min(penLeft, penRight, penTop, penBottom);
  if (minPen === penLeft) {
    pos.x = box.minX - radius;
  } else if (minPen === penRight) {
    pos.x = box.maxX + radius;
  } else if (minPen === penTop) {
    pos.z = box.minZ - radius;
  } else {
    pos.z = box.maxZ + radius;
  }
}

export function resolveCollisions(pos, radius, roomHalfSize, obstacles) {
  const limit = roomHalfSize - radius;
  for (let iter = 0; iter < 2; iter++) {
    for (let i = 0; i < obstacles.length; i++) {
      resolveCircleAABB(pos, radius, obstacles[i]);
    }
    if (pos.x < -limit) pos.x = -limit;
    if (pos.x > limit) pos.x = limit;
    if (pos.z < -limit) pos.z = -limit;
    if (pos.z > limit) pos.z = limit;
  }
}

function segmentIntersectsExpandedAABB(ax, az, bx, bz, box, padding) {
  const minX = box.minX - padding;
  const maxX = box.maxX + padding;
  const minZ = box.minZ - padding;
  const maxZ = box.maxZ + padding;

  const dx = bx - ax;
  const dz = bz - az;

  let tMin = 0;
  let tMax = 1;

  if (Math.abs(dx) < 1e-8) {
    if (ax < minX || ax > maxX) return false;
  } else {
    let t1 = (minX - ax) / dx;
    let t2 = (maxX - ax) / dx;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  if (Math.abs(dz) < 1e-8) {
    if (az < minZ || az > maxZ) return false;
  } else {
    let t1 = (minZ - az) / dz;
    let t2 = (maxZ - az) / dz;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  return tMin <= tMax && tMax >= 0 && tMin <= 1;
}

export function hasLineOfSight(a, b, obstacles, padding = 0.25) {
  for (let i = 0; i < obstacles.length; i++) {
    if (segmentIntersectsExpandedAABB(a.x, a.z, b.x, b.z, obstacles[i], padding)) {
      return false;
    }
  }
  return true;
}
