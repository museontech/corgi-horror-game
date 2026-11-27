import { hasLineOfSight, resolveCollisions } from './physics.js';

const CELL_SIZE = 0.5;
const CORGI_RADIUS = 0.48;

function angleDiff(target, current) {
  let d = target - current;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class CorgiAI {
  constructor(roomHalf, obstacles) {
    this.roomHalf = roomHalf;
    this.obstacles = obstacles;
    this.cols = Math.round((roomHalf * 2) / CELL_SIZE);
    this.rows = this.cols;
    this.grid = new Uint8Array(this.cols * this.rows);
    this._buildGrid();

    this.waypoints = [];
    this.repathTimer = 0;
    this.currentSpeed = 0;
  }

  _buildGrid() {
    const pad = CORGI_RADIUS;
    for (let gz = 0; gz < this.rows; gz++) {
      const wz = -this.roomHalf + (gz + 0.5) * CELL_SIZE;
      for (let gx = 0; gx < this.cols; gx++) {
        const wx = -this.roomHalf + (gx + 0.5) * CELL_SIZE;
        let blocked = false;
        if (Math.abs(wx) > this.roomHalf - pad * 0.75 || Math.abs(wz) > this.roomHalf - pad * 0.75) {
          blocked = true;
        } else {
          for (let i = 0; i < this.obstacles.length; i++) {
            const o = this.obstacles[i];
            if (
              wx >= o.minX - pad &&
              wx <= o.maxX + pad &&
              wz >= o.minZ - pad &&
              wz <= o.maxZ + pad
            ) {
              blocked = true;
              break;
            }
          }
        }
        this.grid[gz * this.cols + gx] = blocked ? 1 : 0;
      }
    }
  }

  _worldToCell(wx, wz) {
    const gx = Math.max(0, Math.min(this.cols - 1, Math.floor((wx + this.roomHalf) / CELL_SIZE)));
    const gz = Math.max(0, Math.min(this.rows - 1, Math.floor((wz + this.roomHalf) / CELL_SIZE)));
    return [gx, gz];
  }

  _cellToWorld(gx, gz) {
    return {
      x: -this.roomHalf + (gx + 0.5) * CELL_SIZE,
      z: -this.roomHalf + (gz + 0.5) * CELL_SIZE,
    };
  }

  _isWalkable(gx, gz) {
    if (gx < 0 || gz < 0 || gx >= this.cols || gz >= this.rows) return false;
    return this.grid[gz * this.cols + gx] === 0;
  }

  _findNearestWalkable(startGx, startGz) {
    if (this._isWalkable(startGx, startGz)) return [startGx, startGz];
    const visited = new Uint8Array(this.cols * this.rows);
    const queue = [[startGx, startGz]];
    visited[startGz * this.cols + startGx] = 1;
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ];
    let head = 0;
    while (head < queue.length) {
      const [cx, cz] = queue[head++];
      for (const [dx, dz] of dirs) {
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= this.cols || nz >= this.rows) continue;
        const idx = nz * this.cols + nx;
        if (visited[idx]) continue;
        if (this.grid[idx] === 0) return [nx, nz];
        visited[idx] = 1;
        queue.push([nx, nz]);
      }
    }
    return [startGx, startGz];
  }

  _computePath(fromPos, toPos) {
    const [rawSx, rawSz] = this._worldToCell(fromPos.x, fromPos.z);
    const [rawGx, rawGz] = this._worldToCell(toPos.x, toPos.z);
    const [sx, sz] = this._findNearestWalkable(rawSx, rawSz);
    const [gx, gz] = this._findNearestWalkable(rawGx, rawGz);

    if (sx === gx && sz === gz) return [];

    const total = this.cols * this.rows;
    const gScore = new Float32Array(total).fill(Infinity);
    const fScore = new Float32Array(total).fill(Infinity);
    const cameFrom = new Int32Array(total).fill(-1);
    const closed = new Uint8Array(total);
    const open = [];

    const startIdx = sz * this.cols + sx;
    const goalIdx = gz * this.cols + gx;
    gScore[startIdx] = 0;
    fScore[startIdx] = Math.hypot(gx - sx, gz - sz);
    open.push(startIdx);

    const neighbors = [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 1],
      [0, -1, 1],
      [1, 1, Math.SQRT2],
      [-1, 1, Math.SQRT2],
      [1, -1, Math.SQRT2],
      [-1, -1, Math.SQRT2],
    ];

    while (open.length > 0) {
      let bestPos = 0;
      let bestF = fScore[open[0]];
      for (let i = 1; i < open.length; i++) {
        if (fScore[open[i]] < bestF) {
          bestF = fScore[open[i]];
          bestPos = i;
        }
      }
      const current = open.splice(bestPos, 1)[0];
      if (current === goalIdx) {
        const path = [];
        let cur = current;
        while (cur !== -1 && cur !== startIdx) {
          const cx = cur % this.cols;
          const cz = Math.floor(cur / this.cols);
          path.push(this._cellToWorld(cx, cz));
          cur = cameFrom[cur];
        }
        path.reverse();
        return path;
      }

      closed[current] = 1;
      const cx = current % this.cols;
      const cz = Math.floor(current / this.cols);

      for (const [dx, dz, stepCost] of neighbors) {
        const nx = cx + dx;
        const nz = cz + dz;
        if (!this._isWalkable(nx, nz)) continue;
        // Prevent diagonal corner cutting
        if (dx !== 0 && dz !== 0) {
          if (!this._isWalkable(cx + dx, cz) || !this._isWalkable(cx, cz + dz)) {
            continue;
          }
        }
        const nIdx = nz * this.cols + nx;
        if (closed[nIdx]) continue;

        const tentativeG = gScore[current] + stepCost;
        if (tentativeG < gScore[nIdx]) {
          cameFrom[nIdx] = current;
          gScore[nIdx] = tentativeG;
          fScore[nIdx] = tentativeG + Math.hypot(gx - nx, gz - nz);
          if (!open.includes(nIdx)) open.push(nIdx);
        }
      }
    }
    return [];
  }

  reset() {
    this.waypoints = [];
    this.repathTimer = 0;
    this.currentSpeed = 0;
  }

  update(dt, corgiTransform, bearPos, chaseElapsed, isChasing) {
    if (!isChasing) {
      // Gently turn toward the bear in bright intro/flicker phases
      const desiredYaw = Math.atan2(bearPos.x - corgiTransform.x, bearPos.z - corgiTransform.z);
      corgiTransform.yaw += angleDiff(desiredYaw, corgiTransform.yaw) * Math.min(1, dt * 3.5);
      this.currentSpeed = 0;
      return 0;
    }

    const ramp = Math.min(1, chaseElapsed / 25);
    const targetSpeed = 3.65 + ramp * 0.6;
    this.currentSpeed = targetSpeed;

    let steerTarget = bearPos;
    const directLOS = hasLineOfSight(corgiTransform, bearPos, this.obstacles, 0.42);
    if (!directLOS) {
      this.repathTimer -= dt;
      if (this.repathTimer <= 0 || this.waypoints.length === 0) {
        this.waypoints = this._computePath(corgiTransform, bearPos);
        this.repathTimer = 0.2;
      }
      while (this.waypoints.length > 0) {
        const wp = this.waypoints[0];
        if (Math.hypot(wp.x - corgiTransform.x, wp.z - corgiTransform.z) < 0.55) {
          this.waypoints.shift();
        } else {
          steerTarget = wp;
          break;
        }
      }
    } else {
      this.waypoints.length = 0;
    }

    const dx = steerTarget.x - corgiTransform.x;
    const dz = steerTarget.z - corgiTransform.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 1e-4) {
      const desiredYaw = Math.atan2(dx, dz);
      corgiTransform.yaw += angleDiff(desiredYaw, corgiTransform.yaw) * Math.min(1, dt * 8.5);
      const step = targetSpeed * dt;
      corgiTransform.x += (dx / dist) * step;
      corgiTransform.z += (dz / dist) * step;
    }

    resolveCollisions(corgiTransform, CORGI_RADIUS, this.roomHalf, this.obstacles);
    return targetSpeed;
  }
}
