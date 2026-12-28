// Simple collisions: bounds, circles and boxes.
// Boxes can be axis-aligned ({ minX, maxX, minZ, maxZ })
// or rotated ({ tipo: "caja", x, z, ancho, fondo, rot }), like the benches and
// the market stalls, which do not always face north.

// Is it a rotated box? Aligned ones are told apart by their bounds.
function esGirada(o) {
  return o.ancho !== undefined;
}

// World -> box axes. The rotation is the same as three.js rotation.y.
function aLocal(o, x, z) {
  const dx = x - o.x;
  const dz = z - o.z;
  const c = Math.cos(o.rot || 0);
  const s = Math.sin(o.rot || 0);
  return [dx * c - dz * s, dx * s + dz * c];
}

// Box axes -> world.
function aMundo(o, lx, lz) {
  const c = Math.cos(o.rot || 0);
  const s = Math.sin(o.rot || 0);
  return [o.x + lx * c + lz * s, o.z - lx * s + lz * c];
}

// Pushes a point out of a box through the nearest side. If it is already outside, leaves it.
function sacarDeCaja(lx, lz, minX, maxX, minZ, maxZ) {
  if (!(lx > minX && lx < maxX && lz > minZ && lz < maxZ)) return [lx, lz];
  const a = lx - minX;
  const b = maxX - lx;
  const c = lz - minZ;
  const d = maxZ - lz;
  const m = Math.min(a, b, c, d);
  if (m === a) return [minX, lz];
  if (m === b) return [maxX, lz];
  if (m === c) return [lx, minZ];
  return [lx, maxZ];
}

// Maximum distance of each step when a path is walked. With short steps,
// the point that enters a box comes out through the side it entered:
// no jump, however large, crosses a bench from side to side.
const PASO_MAXIMO = 0.2;
const PASOS_MAXIMOS = 200;

// Resolves the position (x, z) of a circle of radius r against the bounds and
// the obstacles. If where it comes from is given (origin = [x, z]), the
// path is walked in short steps and each one is resolved: that way a push
// or a pull from the clock does not put the player on the other side of an obstacle.
export function resolverColision(x, z, r, limites, obstaculos, origen) {
  if (origen) {
    const dx = x - origen[0];
    const dz = z - origen[1];
    const d = Math.hypot(dx, dz);
    const pasos = Math.min(PASOS_MAXIMOS, Math.ceil(d / PASO_MAXIMO));
    if (pasos > 1) {
      // Each step starts from where the previous one ended: if an obstacle stops it,
      // the following steps hit it and do not jump over it.
      const paso = d / pasos;
      const ux = dx / d;
      const uz = dz / d;
      let px = origen[0];
      let pz = origen[1];
      for (let i = 0; i < pasos; i++) {
        [px, pz] = resolverColision(px + ux * paso, pz + uz * paso, r, limites, obstaculos);
      }
      return [px, pz];
    }
  }
  x = Math.max(limites.minX + r, Math.min(limites.maxX - r, x));
  z = Math.max(limites.minZ + r, Math.min(limites.maxZ - r, z));
  for (const o of obstaculos) {
    if (o.tipo === "circulo") {
      const dx = x - o.x;
      const dz = z - o.z;
      const d = Math.hypot(dx, dz);
      const min = o.r + r;
      if (d < min && d > 1e-5) {
        x = o.x + (dx / d) * min;
        z = o.z + (dz / d) * min;
      }
    } else if (esGirada(o)) {
      const [lx, lz] = aLocal(o, x, z);
      const [sx, sz] = sacarDeCaja(lx, lz, -o.ancho / 2 - r, o.ancho / 2 + r, -o.fondo / 2 - r, o.fondo / 2 + r);
      if (sx !== lx || sz !== lz) [x, z] = aMundo(o, sx, sz);
    } else {
      const minX = o.minX - r;
      const maxX = o.maxX + r;
      const minZ = o.minZ - r;
      const maxZ = o.maxZ + r;
      if (x > minX && x < maxX && z > minZ && z < maxZ) {
        const a = x - minX;
        const b = maxX - x;
        const c = z - minZ;
        const d = maxZ - z;
        const m = Math.min(a, b, c, d);
        if (m === a) x = minX;
        else if (m === b) x = maxX;
        else if (m === c) z = minZ;
        else z = maxZ;
      }
    }
  }
  return [x, z];
}

export function estaLibre(x, z, r, obstaculos) {
  for (const o of obstaculos) {
    if (o.tipo === "circulo") {
      if (Math.hypot(x - o.x, z - o.z) < o.r + r) return false;
    } else if (esGirada(o)) {
      const [lx, lz] = aLocal(o, x, z);
      if (lx > -o.ancho / 2 - r && lx < o.ancho / 2 + r && lz > -o.fondo / 2 - r && lz < o.fondo / 2 + r) return false;
    } else if (x > o.minX - r && x < o.maxX + r && z > o.minZ - r && z < o.maxZ + r) {
      return false;
    }
  }
  return true;
}
