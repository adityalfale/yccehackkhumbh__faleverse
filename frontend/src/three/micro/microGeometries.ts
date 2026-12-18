import * as THREE from 'three';

/**
 * Shared procedural geometries & textures for the 360° Microscopic Environments.
 * Designed for low draw-call instancing and mobile Adreno 619 performance.
 */

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * True parametric biconcave red blood cell (erythrocyte) profile revolved
 * using LatheGeometry — concave center dimple & rounded outer torus rim.
 */
export function makeRBCGeometry(radius = 0.44): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 22;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = Math.sin(t * Math.PI) * radius;
    const rNorm = x / radius;
    // Classic Evans-Fung erythrocyte half-thickness curve
    const halfH =
      0.5 *
      radius *
      Math.sqrt(Math.max(0.0001, 1 - rNorm * rNorm)) *
      (0.22 + 1.12 * rNorm * rNorm - 0.56 * Math.pow(rNorm, 4));
    const y = t <= 0.5 ? halfH : -halfH;
    pts.push(new THREE.Vector2(Math.max(0.003, x), y));
  }
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Irregular organic leukocyte (white blood cell) geometry with soft pseudopod folds.
 */
export function makeWBCGeometry(radius = 0.62, seed = 7): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, 3);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const bump =
      1 +
      0.13 * Math.sin(x * 7.2 + seed) +
      0.1 * Math.cos(y * 8.4 - seed * 1.3) +
      0.09 * Math.sin(z * 6.8 + y * 5.2);
    pos.setXYZ(i, x * bump, y * bump, z * bump);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Original fictional viral-style teaching particle (non-uniform organic shell).
 * Intentionally does NOT replicate Nipah's real glycoprotein arrangement.
 */
export function makeFictionalParticleCore(radius = 0.24): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ripple = 1 + 0.09 * Math.sin(x * 16 + y * 12) * Math.cos(z * 14);
    pos.setXYZ(i, x * ripple, y * ripple, z * ripple);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Organic curved blood vessel interior tissue texture (muted burgundy + micro-endothelium).
 */
export function makeVesselTexture(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const cMap = document.createElement('canvas');
  cMap.width = size;
  cMap.height = size;
  const ctx = cMap.getContext('2d')!;

  const cBump = document.createElement('canvas');
  cBump.width = size;
  cBump.height = size;
  const bCtx = cBump.getContext('2d')!;

  const rand = seeded(4099);

  ctx.fillStyle = '#4a1b22';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#7e7e7e';
  bCtx.fillRect(0, 0, size, size);

  // Subtle elongated endothelial cells & warm tissue ridges
  for (let i = 0; i < 220; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 14 + rand() * 26;
    const ry = 5 + rand() * 10;
    ctx.fillStyle =
      rand() > 0.45 ? 'rgba(116, 48, 56, 0.26)' : 'rgba(54, 18, 24, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (rand() - 0.5) * 0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(148, 72, 78, 0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();

    bCtx.fillStyle = rand() > 0.5 ? 'rgba(185,185,185,0.38)' : 'rgba(65,65,65,0.38)';
    bCtx.beginPath();
    bCtx.ellipse(x, y, rx * 0.85, ry * 0.85, (rand() - 0.5) * 0.2, 0, Math.PI * 2);
    bCtx.fill();
  }

  const map = new THREE.CanvasTexture(cMap);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(8, 3);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(8, 3);
  bumpMap.needsUpdate = true;

  return { map, bumpMap };
}

/**
 * Generates an organically undulating spacious tubular blood vessel segment surrounding [0,0,0].
 */
export function makeCurvedVesselGeometry(): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-4.5, 1.4, -22),
    new THREE.Vector3(-1.8, -0.4, -12),
    new THREE.Vector3(0.0, 0.0, -2),
    new THREE.Vector3(0.6, 0.2, 6),
    new THREE.Vector3(-1.6, -0.8, 16),
    new THREE.Vector3(-3.8, 0.8, 25),
  ]);
  const geo = new THREE.TubeGeometry(curve, 64, 9.2, 24, false);
  // Subtle organic luminal irregularities
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const wave = 0.28 * Math.sin(z * 0.32 + x * 0.4) + 0.2 * Math.cos(y * 0.45 - z * 0.25);
    pos.setXYZ(i, x + wave * 0.5, y + wave * 0.45, z);
  }
  geo.computeVertexNormals();
  return geo;
}
