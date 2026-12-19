import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface SeasonalDiorama {
  group: THREE.Group;
  update: (elapsedSec: number) => void;
  dispose: () => void;
}

export type GroundStyle =
  | 'cobblestone'
  | 'flagstone'
  | 'snow'
  | 'meadow'
  | 'terrace'
  | 'water'
  | 'zellige'
  | 'sand'
  | 'slate';

export type DeciduousTreeSpecies = 'birch' | 'oak' | 'maple' | 'willow' | 'hawthorn' | 'bare';

export interface DeciduousTreeOptions {
  species?: DeciduousTreeSpecies;
  barkColor?: string;
  barkRidgeColor?: string;
  leafPalette?: string[];
  blossomColor?: string;
  leafClusters?: number;
  swayAmp?: number;
}

export interface CloudWispConfig {
  x: number;
  y: number;
  z: number;
  scale?: number;
  opacity?: number;
  tint?: string;
  driftAmp?: number;
  speed?: number;
}

export interface SteppingStoneSpec {
  x: number;
  z: number;
  rx: number;
  rz: number;
  rot: number;
}

export interface WaterPoolOptions {
  animated?: boolean;
  rimStoneHex?: string;
  rimCount?: number;
  seed?: number;
  shimmerHex?: string;
}

export interface OpenBookOptions {
  coverHex?: string;
  pageHex?: string;
  inkHex?: string;
  ribbonHex?: string;
  illustrated?: boolean;
  tiltX?: number;
}

export interface WeatherLanternOptions {
  metalHex?: string;
  flameHex?: string;
  lightIntensity?: number;
  postHeight?: number;
  rotY?: number;
}

export interface MoonOptions {
  x: number;
  y: number;
  z: number;
  radius: number;
  phase?: 'full' | 'crescent' | 'waxing';
  tint?: string;
  haloColor?: string;
  haloOpacity?: number;
  skyTint?: string;
  crescentSide?: 1 | -1;
}

export interface SunOptions {
  x: number;
  y: number;
  z: number;
  radius: number;
  coreColor?: string;
  haloColor?: string;
  haloOpacity?: number;
}

export interface PineTreeOptions {
  snowy?: boolean;
  decorated?: boolean;
  ornamentColors?: string[];
  lightColor?: string;
  foliageColor?: string;
}

/**
 * Deterministic 32-bit PRNG (Mulberry32) so procedural textures and foliage
 * never jitter or change unpredictably across switches.
 */
export function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a tapered organic tube along a 3D Catmull-Rom curve.
 * Far more natural than uniform cylinders or constant-radius tubes.
 */
export function createTaperedTubeGeometry(
  points: THREE.Vector3[],
  radiusStart: number,
  radiusEnd: number,
  tubularSegments = 18,
  radialSegments = 8,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegments, false);

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const vertex = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r = THREE.MathUtils.lerp(radiusStart, radiusEnd, t);

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);

      normal.x = cos * N.x + sin * B.x;
      normal.y = cos * N.y + sin * B.y;
      normal.z = cos * N.z + sin * B.z;
      normal.normalize();

      vertex.x = p.x + r * normal.x;
      vertex.y = p.y + r * normal.y;
      vertex.z = p.z + r * normal.z;

      positions.push(vertex.x, vertex.y, vertex.z);
      normals.push(normal.x, normal.y, normal.z);
      uvs.push(j / radialSegments, t);
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = (radialSegments + 1) * i + j;
      const b = (radialSegments + 1) * (i + 1) + j;
      const c = (radialSegments + 1) * (i + 1) + (j + 1);
      const d = (radialSegments + 1) * i + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Generates a 5-pointed star geometry with subtle front-back bevel thickness.
 */
export function createStarGeometry(outerR: number, innerR: number, depth = 0.04): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: depth * 0.35,
    bevelThickness: depth * 0.35,
  });
  geo.center();
  return geo;
}

/**
 * Guards scatter and prop placement so the central jar plinth (r < 2.15) and the
 * front camera viewing corridor (|x| < 1.85 for z > 0.5) remain unobstructed.
 */
export function isClearOfJarCorridor(x: number, z: number, minRadius = 2.15): boolean {
  if (Math.hypot(x, z) < minRadius) return false;
  if (z > 0.5 && Math.abs(x) < 1.85) return false;
  return true;
}

/**
 * Creates, configures, and registers a procedural CanvasTexture on the builder.
 */
export function createCanvasTex(
  builder: DioramaBuilder,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeat?: [number, number],
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    draw(ctx, width, height);
  }
  const tex = builder.tex(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  return tex;
}

/**
 * Normalizes planar XZ UVs on a BufferGeometry into [0, 1] range.
 */
export function normalizePlanarUVs(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  if (!bb || !pos) return geo;
  const spanX = Math.max(0.0001, bb.max.x - bb.min.x);
  const spanZ = Math.max(0.0001, bb.max.z - bb.min.z);
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = (pos.getX(i) - bb.min.x) / spanX;
    uvs[i * 2 + 1] = (pos.getZ(i) - bb.min.z) / spanZ;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geo;
}

/**
 * Merges indexed or non-indexed BufferGeometries safely, disposing source parts
 * and registering the merged result on the builder.
 */
export function mergeAndTrack(
  builder: DioramaBuilder,
  parts: THREE.BufferGeometry[],
): THREE.BufferGeometry {
  const normalized = parts.map((g) => {
    const nonIdx = g.index ? g.toNonIndexed() : g.clone();
    if (!nonIdx.getAttribute('normal')) nonIdx.computeVertexNormals();
    if (!nonIdx.getAttribute('uv')) {
      const count = nonIdx.getAttribute('position').count;
      nonIdx.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
    }
    g.dispose();
    return nonIdx;
  });
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) g.dispose();
  if (!merged) {
    return builder.geo(new THREE.BufferGeometry());
  }
  return builder.geo(merged);
}

/**
 * Builds an arched botanical leaf geometry with a central midrib crease and natural droop.
 */
export function createBotanicalLeafGeometry(
  width: number,
  length: number,
  cordate = false,
): THREE.BufferGeometry {
  const uSegs = 6;
  const vSegs = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let j = 0; j <= vSegs; j++) {
    const v = j / vSegs;
    let wEnv: number;
    if (cordate) {
      wEnv = Math.sin(Math.pow(v, 0.45) * Math.PI) * (1.15 - 0.35 * v);
    } else {
      const serration = v > 0.15 && v < 0.92 ? 1 + 0.08 * Math.sin(v * Math.PI * 12) : 1;
      wEnv = Math.sin(Math.pow(v, 0.68) * Math.PI) * serration;
    }

    const droopY = -length * 0.22 * v * v + length * 0.06 * Math.sin(v * Math.PI);
    const zLen = v * length;

    for (let i = 0; i <= uSegs; i++) {
      const u = i / uSegs;
      const su = u * 2 - 1;
      const px = su * width * 0.5 * wEnv;
      const foldY = Math.abs(su) * width * 0.11 * wEnv;
      const baseLobeZ = cordate && v < 0.22 ? -width * 0.14 * (1 - v / 0.22) * Math.abs(su) : 0;
      positions.push(px, droopY + foldY, zLen + baseLobeZ);
      uvs.push(u, v);
    }
  }

  for (let j = 0; j < vSegs; j++) {
    for (let i = 0; i < uSegs; i++) {
      const a = j * (uSegs + 1) + i;
      const b = a + 1;
      const c = a + (uSegs + 1);
      const d = c + 1;
      indices.push(a, c, d);
      indices.push(a, d, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createSoftHaloTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 126);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.24, 'rgba(255,255,255,0.52)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.16)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates an equirectangular lunar surface texture featuring realistic
 * lunar maria (dark basalt plains), bright rayed craters, and regolith texture.
 */
function createLunarSurfaceTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rng = createRng(19690720);

    // Base lunar regolith ivory-grey
    ctx.fillStyle = '#d8dade';
    ctx.fillRect(0, 0, w, h);

    // Subtle global regolith mottling
    for (let i = 0; i < 420; i++) {
      const x = rng() * w;
      const y = rng() * h;
      const r = 6 + rng() * 24;
      const v = Math.floor(195 + rng() * 48);
      ctx.fillStyle = `rgba(${v}, ${v + 1}, ${v + 3}, 0.12)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Iconic dark basalt maria concentrated across Earth-facing region (subtle authentic contrast)
    const mariaSpots = [
      { x: 0.38, y: 0.42, rx: 46, ry: 34, rot: -0.25, a: 0.2 },
      { x: 0.46, y: 0.34, rx: 32, ry: 26, rot: 0.2, a: 0.22 },
      { x: 0.56, y: 0.38, rx: 28, ry: 24, rot: -0.1, a: 0.24 },
      { x: 0.63, y: 0.48, rx: 26, ry: 22, rot: 0.3, a: 0.2 },
      { x: 0.32, y: 0.54, rx: 38, ry: 30, rot: 0.15, a: 0.18 },
      { x: 0.52, y: 0.56, rx: 22, ry: 18, rot: -0.4, a: 0.16 },
      { x: 0.69, y: 0.38, rx: 18, ry: 14, rot: 0.1, a: 0.18 },
      { x: 0.43, y: 0.27, rx: 24, ry: 16, rot: 0.05, a: 0.17 },
    ];
    for (const m of mariaSpots) {
      for (let sub = 0; sub < 5; sub++) {
        ctx.save();
        ctx.translate(
          m.x * w + (rng() - 0.5) * m.rx * 0.6,
          m.y * h + (rng() - 0.5) * m.ry * 0.6,
        );
        ctx.rotate(m.rot + (rng() - 0.5) * 0.5);
        const grad = ctx.createRadialGradient(0, 0, m.rx * 0.15, 0, 0, m.rx);
        grad.addColorStop(0, `rgba(116, 120, 132, ${m.a})`);
        grad.addColorStop(0.65, `rgba(132, 136, 146, ${m.a * 0.6})`);
        grad.addColorStop(1, 'rgba(150, 154, 162, 0)');
        ctx.fillStyle = grad;
        ctx.scale(1, m.ry / m.rx);
        ctx.beginPath();
        ctx.arc(0, 0, m.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Large rayed highland craters (Tycho / Copernicus aesthetic)
    const rayCraters = [
      { x: w * 0.48, y: h * 0.72, r: 9 },
      { x: w * 0.36, y: h * 0.45, r: 7 },
    ];
    for (const rc of rayCraters) {
      ctx.save();
      ctx.translate(rc.x, rc.y);
      ctx.strokeStyle = 'rgba(250, 251, 253, 0.16)';
      ctx.lineWidth = 1.2;
      for (let ray = 0; ray < 14; ray++) {
        const a = (ray / 14) * Math.PI * 2 + rng() * 0.2;
        const len = rc.r * (2.5 + rng() * 4.0);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * rc.r, Math.sin(a) * rc.r);
        ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Multi-scale impact craters with gentle shadowed bowls & sunlit rims
    for (let i = 0; i < 130; i++) {
      const cx = rng() * w;
      const cy = 18 + rng() * (h - 36);
      const r = i < 16 ? 5 + rng() * 7 : 1.6 + rng() * 3.8;

      // Bright sunlit rim halo
      ctx.fillStyle = `rgba(252, 252, 255, ${0.14 + rng() * 0.14})`;
      ctx.beginPath();
      ctx.arc(cx + r * 0.16, cy - r * 0.16, r * 1.12, 0, Math.PI * 2);
      ctx.fill();

      // Crater floor depression
      ctx.fillStyle = `rgba(148, 152, 162, ${0.14 + rng() * 0.14})`;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
      ctx.fill();

      // Inner rim shadow crescent
      ctx.fillStyle = `rgba(104, 108, 120, ${0.12 + rng() * 0.12})`;
      ctx.beginPath();
      ctx.arc(cx - r * 0.14, cy + r * 0.14, r * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRadialFadeAlphaMap(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 36, 128, 128, 126);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.62, '#eaeaea');
    grad.addColorStop(0.86, '#555555');
    grad.addColorStop(1, '#000000');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

function createGroundPatternTexture(
  style: GroundStyle,
  primaryHex: string,
  secondaryHex: string,
  accentHex: string,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rng = createRng(
      style.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7),
    );
    ctx.fillStyle = primaryHex;
    ctx.fillRect(0, 0, size, size);

    if (style === 'cobblestone' || style === 'flagstone') {
      const cols = style === 'cobblestone' ? 12 : 8;
      const rows = style === 'cobblestone' ? 12 : 8;
      const cw = size / cols;
      const ch = size / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const offset = r % 2 === 0 ? 0 : cw * 0.48;
          const x = ((c * cw + offset) % size) + 2;
          const y = r * ch + 2;
          ctx.fillStyle = rng() > 0.5 ? secondaryHex : primaryHex;
          ctx.globalAlpha = 0.42 + rng() * 0.4;
          ctx.beginPath();
          ctx.roundRect(x, y, cw - 5, ch - 5, style === 'cobblestone' ? 8 : 3);
          ctx.fill();
          ctx.strokeStyle = accentHex;
          ctx.globalAlpha = 0.22;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    } else if (style === 'snow') {
      for (let i = 0; i < 65; i++) {
        const x = rng() * size;
        const y = rng() * size;
        const rx = 28 + rng() * 74;
        const ry = 10 + rng() * 24;
        const grad = ctx.createRadialGradient(x, y, 2, x, y, rx);
        grad.addColorStop(0, secondaryHex);
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate((rng() - 0.5) * 0.5);
        ctx.scale(1, ry / rx);
        ctx.translate(-x, -y);
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = grad;
        ctx.fillRect(x - rx, y - rx, rx * 2, rx * 2);
        ctx.restore();
      }
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = accentHex;
      for (let i = 0; i < 160; i++) {
        ctx.fillRect(rng() * size, rng() * size, 1.5, 1.5);
      }
      ctx.globalAlpha = 1;
    } else if (style === 'meadow') {
      // Soft radial moss/clover mottling + fine botanical grass flecks (zero hard polka-dots)
      for (let i = 0; i < 95; i++) {
        const x = rng() * size;
        const y = rng() * size;
        const rad = 24 + rng() * 54;
        const grad = ctx.createRadialGradient(x, y, 2, x, y, rad);
        const col = rng() > 0.4 ? secondaryHex : accentHex;
        grad.addColorStop(0, col);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.2;
        ctx.fillStyle = grad;
        ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      for (let i = 0; i < 360; i++) {
        ctx.globalAlpha = 0.18 + rng() * 0.2;
        ctx.fillStyle = rng() > 0.5 ? secondaryHex : accentHex;
        ctx.fillRect(rng() * size, rng() * size, 1.5, 4 + rng() * 5);
      }
      ctx.globalAlpha = 1;
    } else if (style === 'water') {
      ctx.strokeStyle = secondaryHex;
      for (let i = 0; i < 26; i++) {
        const cx = size / 2 + (rng() - 0.5) * 140;
        const cy = size / 2 + (rng() - 0.5) * 140;
        const rad = 32 + i * 7;
        ctx.globalAlpha = 0.14;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, rng() * Math.PI, rng() * Math.PI + Math.PI * 0.85);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (style === 'zellige') {
      const step = 48;
      ctx.strokeStyle = accentHex;
      for (let y = 0; y < size; y += step) {
        for (let x = 0; x < size; x += step) {
          ctx.globalAlpha = 0.24;
          ctx.fillStyle = ((x + y) / step) % 2 === 0 ? secondaryHex : primaryHex;
          ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
          ctx.globalAlpha = 0.34;
          ctx.beginPath();
          ctx.moveTo(x + step / 2, y + 4);
          ctx.lineTo(x + step - 4, y + step / 2);
          ctx.lineTo(x + step / 2, y + step - 4);
          ctx.lineTo(x + 4, y + step / 2);
          ctx.closePath();
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    } else if (style === 'sand') {
      // Soft wind-rippled coastal sand dunes + fine shell & mineral flecks
      for (let i = 0; i < 65; i++) {
        const y = (i / 65) * size;
        ctx.strokeStyle = i % 2 === 0 ? secondaryHex : accentHex;
        ctx.globalAlpha = 0.15 + rng() * 0.16;
        ctx.lineWidth = 2.2 + rng() * 2.5;
        ctx.beginPath();
        for (let x = 0; x <= size; x += 24) {
          const wy = y + Math.sin(x * 0.025 + i * 0.7) * 7;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
      for (let i = 0; i < 280; i++) {
        ctx.globalAlpha = 0.16 + rng() * 0.24;
        ctx.fillStyle = rng() > 0.5 ? secondaryHex : accentHex;
        ctx.fillRect(rng() * size, rng() * size, 1.8, 1.8);
      }
      ctx.globalAlpha = 1;
    } else if (style === 'slate') {
      // Damp architectural slate pavers with mineral veining & glistening seam highlights
      const cols = 7;
      const rows = 7;
      const cw = size / cols;
      const ch = size / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const offset = r % 2 === 0 ? 0 : cw * 0.5;
          const x = ((c * cw + offset) % size) + 2;
          const y = r * ch + 2;
          ctx.fillStyle = rng() > 0.45 ? secondaryHex : primaryHex;
          ctx.globalAlpha = 0.45 + rng() * 0.38;
          ctx.fillRect(x, y, cw - 4, ch - 4);
          ctx.strokeStyle = accentHex;
          ctx.globalAlpha = 0.28;
          ctx.lineWidth = 1.6;
          ctx.strokeRect(x, y, cw - 4, ch - 4);
        }
      }
      for (let i = 0; i < 70; i++) {
        ctx.strokeStyle = secondaryHex;
        ctx.globalAlpha = 0.14;
        ctx.lineWidth = 1;
        const sx = rng() * size;
        const sy = rng() * size;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 18 + rng() * 34, sy + (rng() - 0.5) * 16);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else {
      // 'terrace' — soft mineral travertine / stone veining & subtle concentric patio rings
      for (let i = 0; i < 75; i++) {
        const x = rng() * size;
        const y = rng() * size;
        const rad = 26 + rng() * 62;
        const grad = ctx.createRadialGradient(x, y, 2, x, y, rad);
        grad.addColorStop(0, rng() > 0.5 ? secondaryHex : accentHex);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.14;
        ctx.fillStyle = grad;
        ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      for (let i = 0; i < 240; i++) {
        ctx.globalAlpha = 0.14;
        ctx.fillStyle = rng() > 0.5 ? secondaryHex : accentHex;
        ctx.fillRect(rng() * size, rng() * size, 3 + rng() * 14, 1.5);
      }
      ctx.globalAlpha = 0.18;
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 1.4;
      for (let r = 84; r < size / 2; r += 68) {
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  if (
    style === 'cobblestone' ||
    style === 'flagstone' ||
    style === 'zellige' ||
    style === 'slate'
  ) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
  }
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBarkTexture(darkHex: string, ridgeHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rng = createRng(88421);
    ctx.fillStyle = darkHex;
    ctx.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = ridgeHex;
      ctx.globalAlpha = 0.15 + rng() * 0.25;
      const x = rng() * 128;
      const y = rng() * 256;
      ctx.fillRect(x, y, 1.5 + rng() * 3, 18 + rng() * 44);
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Shared procedural diorama toolkit used by every special-event decorator module.
 * Guarantees crisp recognizable silhouettes, connected joints, procedural textures,
 * zero floating slop, and clean GPU resource disposal.
 */
export class DioramaBuilder {
  public group = new THREE.Group();
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private textures: THREE.Texture[] = [];
  private disposables: { dispose: () => void }[] = [];

  public animatedFlames: {
    mesh: THREE.Object3D;
    core?: THREE.Object3D;
    light?: THREE.PointLight;
    baseLightIntensity: number;
    phase: number;
    baseY: number;
  }[] = [];
  public swayingObjects: {
    mesh: THREE.Object3D;
    phase: number;
    amp: number;
    axis?: 'x' | 'z';
    baseRot?: number;
  }[] = [];
  public floatingObjects: {
    mesh: THREE.Object3D;
    phase: number;
    ampY: number;
    speed: number;
    baseY: number;
    spinY?: number;
  }[] = [];
  public pulsingEmissives: {
    material: THREE.MeshStandardMaterial;
    baseIntensity: number;
    amp: number;
    speed: number;
    phase: number;
  }[] = [];
  public shaderMaterials: THREE.ShaderMaterial[] = [];

  private sharedHaloTex: THREE.CanvasTexture | null = null;
  private sharedLunarTex: THREE.CanvasTexture | null = null;

  public geo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  public mat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  public tex<T extends THREE.Texture>(t: T): T {
    this.textures.push(t);
    return t;
  }

  public trackDisposable(d: { dispose: () => void }): void {
    this.disposables.push(d);
  }

  public stdMat(params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
    return this.mat(new THREE.MeshStandardMaterial(params));
  }

  private getHaloTexture(): THREE.CanvasTexture {
    if (!this.sharedHaloTex) {
      this.sharedHaloTex = this.tex(createSoftHaloTexture());
    }
    return this.sharedHaloTex;
  }

  private getLunarTexture(): THREE.CanvasTexture {
    if (!this.sharedLunarTex) {
      this.sharedLunarTex = this.tex(createLunarSurfaceTexture());
    }
    return this.sharedLunarTex;
  }

  /**
   * Builds a textured ground stage around the central plinth that smoothly fades
   * into the scene floor and horizon fog so there is no hard cut edge.
   */
  public addGroundStage(
    floorY: number,
    style: GroundStyle,
    primaryHex: string,
    secondaryHex: string,
    accentHex: string,
    radius = 12.5,
  ): THREE.Mesh {
    const colorMap = this.tex(createGroundPatternTexture(style, primaryHex, secondaryHex, accentHex));
    const alphaMap = this.tex(createRadialFadeAlphaMap());

    const groundGeo = this.geo(new THREE.CircleGeometry(radius, 64));
    groundGeo.rotateX(-Math.PI / 2);

    const groundMat = this.stdMat({
      map: colorMap,
      alphaMap,
      transparent: true,
      roughness:
        style === 'water'
          ? 0.16
          : style === 'slate'
            ? 0.38
            : style === 'snow'
              ? 0.62
              : style === 'sand'
                ? 0.9
                : 0.88,
      metalness: style === 'water' ? 0.45 : style === 'slate' ? 0.16 : 0.04,
      depthWrite: false,
    });

    const mesh = new THREE.Mesh(groundGeo, groundMat);
    mesh.name = 'diorama-ground-stage';
    mesh.position.y = floorY + 0.004;
    mesh.receiveShadow = true;
    // Render base ground stage before all transparent water pools, ripples, decals,
    // particles, and glass so reversePainterSortStable never paints ground over water.
    mesh.renderOrder = -6;
    this.group.add(mesh);
    return mesh;
  }

  /**
   * Adds an unmistakable 3D Moon with detailed lunar maria, impact craters,
   * authentic terminator phase (full / crescent / waxing), earthshine on the
   * dark limb, limb softening, and a soft atmospheric corona sprite.
   */
  public addMoon(options: MoonOptions): THREE.Group {
    const {
      x,
      y,
      z,
      radius,
      phase = 'full',
      tint = '#f8f0dc',
      haloColor = '#ffdf9e',
      haloOpacity = 0.42,
      skyTint = '#111626',
      crescentSide = 1,
    } = options;

    const moonGroup = new THREE.Group();
    moonGroup.position.set(x, y, z);

    const lunarMap = this.getLunarTexture();
    const phaseMode = phase === 'full' ? 0 : phase === 'waxing' ? 1 : 2;

    const moonShader = this.mat(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        uniforms: {
          uLunarMap: { value: lunarMap },
          uTint: { value: new THREE.Color(tint) },
          uSkyTint: { value: new THREE.Color(skyTint) },
          uPhaseMode: { value: phaseMode },
          uCrescentSide: { value: crescentSide },
        },
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vNormalW;
          varying vec3 vViewDirW;
          void main() {
            vUv = uv;
            vec4 worldPos = modelMatrix * vec4(position, 1.0);
            vNormalW = normalize(mat3(modelMatrix) * normal);
            vViewDirW = normalize(cameraPosition - worldPos.xyz);
            gl_Position = projectionMatrix * viewMatrix * worldPos;
          }
        `,
        fragmentShader: `
          uniform sampler2D uLunarMap;
          uniform vec3 uTint;
          uniform vec3 uSkyTint;
          uniform float uPhaseMode;
          uniform float uCrescentSide;
          varying vec2 vUv;
          varying vec3 vNormalW;
          varying vec3 vViewDirW;

          void main() {
            vec3 N = normalize(vNormalW);
            vec3 V = normalize(vViewDirW);
            float ndotv = clamp(dot(N, V), 0.0, 1.0);

            // Sample lunar maria + impact craters
            vec3 regolith = texture2D(uLunarMap, vUv).rgb;
            float detail = dot(regolith, vec3(0.299, 0.587, 0.114));

            // View-aligned right/up basis so moon phase remains iconic from any orbit angle
            vec3 upRef = abs(V.y) > 0.96 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
            vec3 viewRight = normalize(cross(upRef, V));
            vec3 viewUp = normalize(cross(V, viewRight));

            vec3 sunDir;
            if (uPhaseMode < 0.5) {
              // Full moon: slightly off-axis illumination for crisp crater relief near rim
              sunDir = normalize(V * 0.94 + viewRight * 0.24 + viewUp * 0.22);
            } else if (uPhaseMode < 1.5) {
              // Gibbous / waxing phase
              sunDir = normalize(V * 0.35 + viewRight * (0.86 * uCrescentSide) + viewUp * 0.32);
            } else {
              // Crisp classic crescent moon with terminator craters
              sunDir = normalize(-V * 0.46 + viewRight * (0.84 * uCrescentSide) + viewUp * 0.28);
            }

            float ndotl = dot(N, sunDir);
            // Soft cratered terminator transition
            float terminatorOffset = (detail - 0.72) * 0.08;
            float sunlit = smoothstep(-0.04, 0.12, ndotl + terminatorOffset);

            // Detect night vs daylight sky so daytime moons fade unlit limbs invisibly into the sky
            float skyLuma = dot(uSkyTint, vec3(0.299, 0.587, 0.114));
            float isDaySky = smoothstep(0.35, 0.65, skyLuma);

            // Realistic lunar Lommel-Seeliger-style limb contrast
            float limb = pow(ndotv, 0.28);
            vec3 nightLit = regolith * uTint * (0.82 + 0.36 * sunlit) * (0.88 + 0.16 * limb);
            vec3 dayLit = mix(uSkyTint, uTint * 1.14, smoothstep(0.45, 0.92, detail) * 0.86 + 0.14);
            vec3 litColor = mix(nightLit, dayLit, isDaySky);

            // Soft sky-blended earthshine on night skies; seamless atmospheric blend on daytime skies
            vec3 nightEarthshine = mix(uSkyTint * 1.45, regolith * vec3(0.72, 0.80, 0.96) * 0.36, 0.42);
            vec3 earthshine = mix(nightEarthshine, uSkyTint, isDaySky);
            vec3 finalColor = mix(earthshine, litColor, sunlit);

            // Smooth anti-aliased sphere edge, fading unlit limb completely on bright skies
            float unlitAlpha = mix(0.68, 0.0, isDaySky);
            float limbAlpha = mix(unlitAlpha, 1.0, sunlit);
            float edgeAlpha = smoothstep(0.0, 0.085, ndotv) * limbAlpha;
            gl_FragColor = vec4(finalColor, edgeAlpha);
          }
        `,
      }),
    );

    const sphere = new THREE.Mesh(this.geo(new THREE.SphereGeometry(radius, 48, 36)), moonShader);
    // Rotate sphere slightly so iconic lunar maria face the primary camera
    sphere.rotation.y = -Math.PI * 0.45;
    sphere.renderOrder = 1;
    moonGroup.add(sphere);

    const haloMat = this.mat(
      new THREE.SpriteMaterial({
        map: this.getHaloTexture(),
        color: haloColor,
        transparent: true,
        opacity: haloOpacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    );
    const halo = new THREE.Sprite(haloMat);
    const haloScale = radius * (phase === 'crescent' ? 3.8 : 4.6);
    halo.scale.set(haloScale, haloScale, 1);
    halo.renderOrder = 0;
    moonGroup.add(halo);

    this.group.add(moonGroup);
    return moonGroup;
  }

  /**
   * Adds a radiant glowing Sun with pure bright solar disc and smooth radial corona (fog: false).
   */
  public addSun(options: SunOptions): THREE.Group {
    const {
      x,
      y,
      z,
      radius,
      coreColor = '#fff7d6',
      haloColor = '#ffb84d',
      haloOpacity = 0.72,
    } = options;
    const g = new THREE.Group();
    g.position.set(x, y, z);

    // Radiant solar disc using toneMapped: false so the core always glows brighter than bright skies
    const sunShader = this.mat(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        toneMapped: false,
        uniforms: {
          uCoreColor: { value: new THREE.Color('#ffffff') },
          uRimColor: { value: new THREE.Color(coreColor) },
          uHaloColor: { value: new THREE.Color(haloColor) },
        },
        vertexShader: `
          varying vec3 vNormalW;
          varying vec3 vViewDirW;
          void main() {
            vec4 worldPos = modelMatrix * vec4(position, 1.0);
            vNormalW = normalize(mat3(modelMatrix) * normal);
            vViewDirW = normalize(cameraPosition - worldPos.xyz);
            gl_Position = projectionMatrix * viewMatrix * worldPos;
          }
        `,
        fragmentShader: `
          uniform vec3 uCoreColor;
          uniform vec3 uRimColor;
          uniform vec3 uHaloColor;
          varying vec3 vNormalW;
          varying vec3 vViewDirW;
          void main() {
            float ndotv = clamp(dot(normalize(vNormalW), normalize(vViewDirW)), 0.0, 1.0);
            vec3 col = mix(uRimColor, uCoreColor, smoothstep(0.12, 0.72, ndotv));
            float alpha = smoothstep(0.02, 0.45, ndotv);
            gl_FragColor = vec4(col * 1.18, alpha);
          }
        `,
      }),
    );
    const sunCore = new THREE.Mesh(this.geo(new THREE.SphereGeometry(radius, 36, 24)), sunShader);
    sunCore.renderOrder = 1;
    g.add(sunCore);

    const innerHalo = new THREE.Sprite(
      this.mat(
        new THREE.SpriteMaterial({
          map: this.getHaloTexture(),
          color: '#fff9e6',
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          depthTest: false,
          fog: false,
          toneMapped: false,
        }),
      ),
    );
    innerHalo.scale.set(radius * 4.0, radius * 4.0, 1);
    innerHalo.renderOrder = 2;
    g.add(innerHalo);

    const outerHalo = new THREE.Sprite(
      this.mat(
        new THREE.SpriteMaterial({
          map: this.getHaloTexture(),
          color: haloColor,
          transparent: true,
          opacity: haloOpacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        }),
      ),
    );
    outerHalo.scale.set(radius * 7.6, radius * 7.6, 1);
    outerHalo.renderOrder = 0;
    g.add(outerHalo);

    this.group.add(g);
    return g;
  }

  /**
   * Adds a flickering dual-layer teardrop flame with optional warm PointLight.
   */
  public addFlame(
    x: number,
    y: number,
    z: number,
    colorHex: string,
    lightIntensity = 0.75,
    scale = 1,
    parent: THREE.Group = this.group,
  ): void {
    const flameGroup = new THREE.Group();
    flameGroup.position.set(x, y, z);

    // Sculpted teardrop outer flame via LatheGeometry
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.036 * scale, 0.025 * scale),
      new THREE.Vector2(0.042 * scale, 0.06 * scale),
      new THREE.Vector2(0.022 * scale, 0.115 * scale),
      new THREE.Vector2(0.0, 0.155 * scale),
    ];
    const outerGeo = this.geo(new THREE.LatheGeometry(pts, 12));
    const outerMat = this.mat(
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.92,
      }),
    );
    const outerMesh = new THREE.Mesh(outerGeo, outerMat);
    flameGroup.add(outerMesh);

    // Bright white-gold inner core
    const coreGeo = this.geo(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p.x * 0.52, p.y * 0.68)), 10));
    const coreMat = this.mat(new THREE.MeshBasicMaterial({ color: '#fff8de' }));
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.position.y = 0.008 * scale;
    flameGroup.add(coreMesh);

    let light: THREE.PointLight | undefined;
    if (lightIntensity > 0) {
      light = new THREE.PointLight(colorHex, lightIntensity, 4.5, 1.8);
      light.position.set(0, 0.08 * scale, 0);
      flameGroup.add(light);
    }

    parent.add(flameGroup);
    this.animatedFlames.push({
      mesh: flameGroup,
      core: coreMesh,
      light,
      baseLightIntensity: lightIntensity,
      phase: x * 2.3 + z * 1.9 + y,
      baseY: y,
    });
  }

  /**
   * Adds a realistic ribbed carved Jack-o'-Lantern with organic deformed lobes,
   * curved vine stem, curly tendril, and flush carved glowing face texture.
   */
  public addCarvedPumpkin(
    x: number,
    y: number,
    z: number,
    radius: number,
    rotY = 0,
    carved = true,
  ): THREE.Group {
    const pumpkin = new THREE.Group();
    pumpkin.position.set(x, y + radius * 0.72, z);
    pumpkin.rotation.y = rotY;

    // Deform a high-res sphere into a genuine ribbed pumpkin silhouette
    const bodyGeo = this.geo(new THREE.SphereGeometry(radius, 40, 24));
    const pos = bodyGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const angle = Math.atan2(vz, vx);
      const normY = vy / radius;
      const belly = 1 + 0.08 * (1 - normY * normY);
      const rib = belly - 0.1 * Math.pow(Math.abs(Math.sin(angle * 5)), 1.4);
      const squashY = 0.76 - 0.14 * Math.exp(-((vx * vx + vz * vz) / (radius * radius * 0.12)));
      pos.setXYZ(i, vx * rib, vy * squashY, vz * rib);
    }
    bodyGeo.computeVertexNormals();

    // Generate organic pumpkin rind + carved face emissive texture
    const w = 256;
    const h = 128;
    const colorCanvas = document.createElement('canvas');
    colorCanvas.width = w;
    colorCanvas.height = h;
    const cctx = colorCanvas.getContext('2d')!;

    const emissiveCanvas = document.createElement('canvas');
    emissiveCanvas.width = w;
    emissiveCanvas.height = h;
    const ectx = emissiveCanvas.getContext('2d')!;

    // Rich vertical rib shading
    const grad = cctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#a84414');
    grad.addColorStop(0.25, '#dc631d');
    grad.addColorStop(0.75, '#cf5818');
    grad.addColorStop(1, '#8c3712');
    cctx.fillStyle = grad;
    cctx.fillRect(0, 0, w, h);

    for (let r = 0; r < 10; r++) {
      const rx = (r / 10) * w;
      cctx.fillStyle = 'rgba(72, 24, 6, 0.24)';
      cctx.fillRect(rx - 2, 0, 4, h);
    }

    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, w, h);

    if (carved) {
      // Face centered on u = 0.25 (SphereGeometry +Z front face aligns at u=0.25)
      const fx = w * 0.25;
      const fy = h * 0.52;

      const drawCutout = (drawFn: (ctx: CanvasRenderingContext2D) => void) => {
        // Dark charred rind edge
        cctx.save();
        cctx.translate(fx, fy);
        cctx.fillStyle = '#3b1506';
        cctx.strokeStyle = '#3b1506';
        cctx.lineWidth = 3.5;
        drawFn(cctx);
        cctx.stroke();
        cctx.fill();
        cctx.restore();

        // Warm candle glow inside carved cutout
        cctx.save();
        cctx.translate(fx, fy);
        cctx.fillStyle = '#ffcf5c';
        drawFn(cctx);
        cctx.fill();
        cctx.restore();

        ectx.save();
        ectx.translate(fx, fy);
        ectx.fillStyle = '#ffb53d';
        drawFn(ectx);
        ectx.fill();
        ectx.restore();
      };

      // Left slanted triangular eye
      drawCutout((ctx) => {
        ctx.beginPath();
        ctx.moveTo(-17, -11);
        ctx.lineTo(-5, -15);
        ctx.lineTo(-9, -4);
        ctx.closePath();
      });
      // Right slanted triangular eye
      drawCutout((ctx) => {
        ctx.beginPath();
        ctx.moveTo(17, -11);
        ctx.lineTo(5, -15);
        ctx.lineTo(9, -4);
        ctx.closePath();
      });
      // Triangular nose
      drawCutout((ctx) => {
        ctx.beginPath();
        ctx.moveTo(0, -4);
        ctx.lineTo(-4, 3);
        ctx.lineTo(4, 3);
        ctx.closePath();
      });
      // Classic toothed carved grin
      drawCutout((ctx) => {
        ctx.beginPath();
        ctx.moveTo(-19, 8);
        ctx.lineTo(-10, 12);
        ctx.lineTo(-8, 7);
        ctx.lineTo(-4, 13);
        ctx.lineTo(0, 13);
        ctx.lineTo(4, 13);
        ctx.lineTo(8, 7);
        ctx.lineTo(10, 12);
        ctx.lineTo(19, 8);
        ctx.quadraticCurveTo(14, 23, 0, 23);
        ctx.quadraticCurveTo(-14, 23, -19, 8);
        ctx.closePath();
      });
    }

    const colorTex = this.tex(new THREE.CanvasTexture(colorCanvas));
    colorTex.colorSpace = THREE.SRGBColorSpace;
    const emissiveTex = this.tex(new THREE.CanvasTexture(emissiveCanvas));
    emissiveTex.colorSpace = THREE.SRGBColorSpace;

    const bodyMat = this.stdMat({
      map: colorTex,
      emissive: carved ? '#ff9d2e' : '#000000',
      emissiveMap: carved ? emissiveTex : null,
      emissiveIntensity: carved ? 2.2 : 0,
      roughness: 0.62,
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.castShadow = true;
    body.receiveShadow = true;
    pumpkin.add(body);

    // Organic curved woody stem anchored directly inside top dimple
    const stemMat = this.stdMat({ color: '#47572c', roughness: 0.88 });
    const stemGeo = this.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(0, radius * 0.56, 0),
          new THREE.Vector3(radius * 0.04, radius * 0.82, radius * 0.02),
          new THREE.Vector3(radius * 0.16, radius * 1.02, -radius * 0.06),
        ],
        radius * 0.16,
        radius * 0.08,
        10,
        8,
      ),
    );
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.castShadow = true;
    pumpkin.add(stem);

    // Delicate curled green tendril
    const tendrilPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const a = t * Math.PI * 3.1;
      const rad = radius * (0.1 + t * 0.16);
      tendrilPts.push(
        new THREE.Vector3(
          radius * 0.08 + Math.cos(a) * rad,
          radius * (0.78 + t * 0.12),
          Math.sin(a) * rad,
        ),
      );
    }
    const tendril = new THREE.Mesh(
      this.geo(createTaperedTubeGeometry(tendrilPts, radius * 0.028, radius * 0.012, 16, 5)),
      stemMat,
    );
    pumpkin.add(tendril);

    if (carved) {
      const light = new THREE.PointLight('#ff8c2e', 1.15, 4.2, 1.7);
      light.position.set(0, 0.02, radius * 1.15);
      pumpkin.add(light);
    }

    this.group.add(pumpkin);
    return pumpkin;
  }

  /**
   * Adds a sculpted evergreen pine/spruce tree with scalloped layered bough skirts,
   * natural bark trunk, optional natural snow shelves, garland lights & star topper.
   */
  public addPineTree(
    x: number,
    y: number,
    z: number,
    scale: number,
    options: PineTreeOptions = {},
  ): THREE.Group {
    const {
      snowy = true,
      decorated = false,
      ornamentColors = ['#c9332b', '#e8be56', '#f4f0e6'],
      lightColor = '#ffd573',
      foliageColor = '#1b4732',
    } = options;

    const tree = new THREE.Group();
    tree.position.set(x, y, z);
    tree.scale.setScalar(scale);

    const barkTex = this.tex(createBarkTexture('#422b1e', '#26170f'));
    const trunkMat = this.stdMat({ map: barkTex, roughness: 0.92 });
    const pineMat = this.stdMat({ color: foliageColor, roughness: 0.84 });
    const snowMat = this.stdMat({ color: '#eef3f8', roughness: 0.68 });

    const trunk = new THREE.Mesh(
      this.geo(createTaperedTubeGeometry(
        [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.85, 0)],
        0.2,
        0.11,
        8,
        10,
      )),
      trunkMat,
    );
    trunk.castShadow = true;
    tree.add(trunk);

    const tiers = [
      { r: 1.02, h: 0.96, ty: 0.88, flutes: 9 },
      { r: 0.86, h: 0.88, ty: 1.38, flutes: 8 },
      { r: 0.68, h: 0.8, ty: 1.85, flutes: 7 },
      { r: 0.48, h: 0.72, ty: 2.28, flutes: 6 },
      { r: 0.28, h: 0.56, ty: 2.66, flutes: 5 },
    ];

    for (let tIdx = 0; tIdx < tiers.length; tIdx++) {
      const tier = tiers[tIdx];
      const coneGeo = this.geo(new THREE.ConeGeometry(tier.r, tier.h, 24, 4));
      const pos = coneGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        const radial = Math.hypot(vx, vz);
        if (radial > 0.02) {
          const a = Math.atan2(vz, vx);
          const wave = 1 + 0.14 * Math.sin(a * tier.flutes + tIdx * 1.1);
          const droop = -0.06 * (radial / tier.r);
          pos.setXYZ(i, vx * wave, vy + droop, vz * wave);
        }
      }
      coneGeo.computeVertexNormals();

      const bough = new THREE.Mesh(coneGeo, pineMat);
      bough.position.y = tier.ty;
      bough.castShadow = true;
      bough.receiveShadow = true;
      tree.add(bough);

      if (snowy) {
        const capGeo = this.geo(new THREE.ConeGeometry(tier.r * 0.76, tier.h * 0.46, 20, 2));
        const cPos = capGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < cPos.count; i++) {
          const vx = cPos.getX(i);
          const vy = cPos.getY(i);
          const vz = cPos.getZ(i);
          const radial = Math.hypot(vx, vz);
          if (radial > 0.02) {
            const a = Math.atan2(vz, vx);
            const wave = 1 + 0.15 * Math.sin(a * tier.flutes + tIdx * 1.1);
            cPos.setXYZ(i, vx * wave, vy - 0.03 * (radial / (tier.r * 0.76)), vz * wave);
          }
        }
        capGeo.computeVertexNormals();
        const cap = new THREE.Mesh(capGeo, snowMat);
        cap.position.y = tier.ty + tier.h * 0.25;
        cap.receiveShadow = true;
        tree.add(cap);
      }
    }

    if (decorated) {
      // 5-pointed golden star topper cleanly mounted via brass collar
      const goldMat = this.stdMat({
        color: '#f7d26a',
        emissive: '#f5b53d',
        emissiveIntensity: 0.75,
        roughness: 0.25,
        metalness: 0.7,
      });
      const collar = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.03, 0.045, 0.12, 8)), goldMat);
      collar.position.y = 2.95;
      const star = new THREE.Mesh(this.geo(createStarGeometry(0.18, 0.075, 0.04)), goldMat);
      star.position.y = 3.12;
      tree.add(collar, star);

      // Spiral warm fairy light garland
      const garlandPts: THREE.Vector3[] = [];
      const bulbMat = this.stdMat({
        color: lightColor,
        emissive: lightColor,
        emissiveIntensity: 1.5,
        roughness: 0.2,
      });
      const bulbGeo = this.geo(new THREE.SphereGeometry(0.032, 8, 8));
      const cableMat = this.stdMat({ color: '#1b2b20', roughness: 0.8 });

      for (let s = 0; s <= 44; s++) {
        const u = s / 44;
        const a = u * Math.PI * 7.2;
        const gy = THREE.MathUtils.lerp(0.62, 2.75, u);
        const gr = THREE.MathUtils.lerp(0.95, 0.18, u);
        const pt = new THREE.Vector3(Math.cos(a) * gr, gy, Math.sin(a) * gr);
        garlandPts.push(pt);
        if (s % 2 === 0) {
          const bulb = new THREE.Mesh(bulbGeo, bulbMat);
          bulb.position.copy(pt);
          tree.add(bulb);
        }
      }
      const garlandTube = new THREE.Mesh(
        this.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(garlandPts), 56, 0.012, 5, false)),
        cableMat,
      );
      tree.add(garlandTube);

      // Glossy glass ornaments with tiny brass caps
      const capGeo = this.geo(new THREE.CylinderGeometry(0.018, 0.018, 0.025, 6));
      const orbGeo = this.geo(new THREE.SphereGeometry(0.062, 12, 12));
      for (let i = 0; i < 12; i++) {
        const u = (i + 0.6) / 13;
        const a = i * 2.39996;
        const oy = THREE.MathUtils.lerp(0.74, 2.45, u);
        const or = THREE.MathUtils.lerp(0.88, 0.28, u);
        const col = ornamentColors[i % ornamentColors.length];
        const orbMat = this.stdMat({
          color: col,
          roughness: 0.18,
          metalness: 0.45,
        });
        const orb = new THREE.Mesh(orbGeo, orbMat);
        orb.position.set(Math.cos(a) * or, oy, Math.sin(a) * or);
        const cap = new THREE.Mesh(capGeo, goldMat);
        cap.position.set(Math.cos(a) * or, oy + 0.06, Math.sin(a) * or);
        tree.add(orb, cap);
      }
    }

    this.group.add(tree);
    return tree;
  }

  /**
   * Adds a sculpted gnarled Sakura tree with organic tapering curved branches and
   * hundreds of instanced 5-petal cherry blossoms (never dodecahedron blobs).
   */
  public addSakuraTree(x: number, y: number, z: number, scale = 1): THREE.Group {
    const tree = new THREE.Group();
    tree.position.set(x, y, z);
    tree.scale.setScalar(scale);

    const rng = createRng(Math.round((x + 17) * 100 + (z + 31) * 17));
    const barkTex = this.tex(createBarkTexture('#3f2f2e', '#261b1b'));
    const barkMat = this.stdMat({ map: barkTex, roughness: 0.9 });

    // Sweeping organic trunk
    const trunkPts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.08, 0.6, 0.05),
      new THREE.Vector3(0.06, 1.25, -0.04),
      new THREE.Vector3(0.18, 1.72, 0.08),
    ];
    const trunk = new THREE.Mesh(
      this.geo(createTaperedTubeGeometry(trunkPts, 0.19, 0.09, 14, 10)),
      barkMat,
    );
    trunk.castShadow = true;
    tree.add(trunk);

    const branches = [
      [
        new THREE.Vector3(0.05, 1.22, -0.02),
        new THREE.Vector3(-0.42, 1.58, 0.18),
        new THREE.Vector3(-0.88, 1.85, 0.25),
      ],
      [
        new THREE.Vector3(0.14, 1.56, 0.05),
        new THREE.Vector3(0.56, 1.82, 0.22),
        new THREE.Vector3(0.95, 1.98, 0.12),
      ],
      [
        new THREE.Vector3(0.16, 1.68, 0.08),
        new THREE.Vector3(0.12, 2.08, -0.34),
        new THREE.Vector3(-0.18, 2.34, -0.62),
      ],
      [
        new THREE.Vector3(-0.22, 1.46, 0.12),
        new THREE.Vector3(-0.48, 1.92, -0.24),
        new THREE.Vector3(-0.62, 2.24, -0.38),
      ],
    ];

    const blossomCenters: THREE.Vector3[] = [
      new THREE.Vector3(0.18, 1.85, 0.08),
      new THREE.Vector3(0.08, 2.28, 0.04),
    ];

    for (const pts of branches) {
      const b = new THREE.Mesh(
        this.geo(createTaperedTubeGeometry(pts, 0.085, 0.028, 12, 8)),
        barkMat,
      );
      b.castShadow = true;
      tree.add(b);
      blossomCenters.push(pts[1].clone(), pts[2].clone());
    }

    // Build authentic 5-petal sakura blossom geometry
    const petalShape = new THREE.Shape();
    for (let p = 0; p < 5; p++) {
      const a0 = (p / 5) * Math.PI * 2;
      const aMid = a0 + (Math.PI * 2) / 10;
      const rIn = 0.018;
      const rOut = 0.068;
      const x1 = Math.cos(a0) * rIn;
      const y1 = Math.sin(a0) * rIn;
      const cx1 = Math.cos(a0 + 0.18) * rOut;
      const cy1 = Math.sin(a0 + 0.18) * rOut;
      const cx2 = Math.cos(aMid + 0.12) * rOut;
      const cy2 = Math.sin(aMid + 0.12) * rOut;
      const x2 = Math.cos(aMid * 2 - a0) * rIn;
      const y2 = Math.sin(aMid * 2 - a0) * rIn;
      if (p === 0) petalShape.moveTo(x1, y1);
      petalShape.bezierCurveTo(cx1, cy1, cx2, cy2, x2, y2);
    }
    petalShape.closePath();

    const blossomGeo = this.geo(new THREE.ShapeGeometry(petalShape, 3));
    const blossomMat = this.stdMat({
      color: '#ffffff',
      roughness: 0.72,
      side: THREE.DoubleSide,
    });

    const blossomsPerCenter = 28;
    const totalBlossoms = blossomCenters.length * blossomsPerCenter;
    const inst = new THREE.InstancedMesh(blossomGeo, blossomMat, totalBlossoms);
    inst.castShadow = true;

    const palette = [
      new THREE.Color('#f7c7d2'),
      new THREE.Color('#fbe4ea'),
      new THREE.Color('#f0a8ba'),
      new THREE.Color('#ffdce5'),
    ];
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (const c of blossomCenters) {
      for (let k = 0; k < blossomsPerCenter; k++) {
        const theta = rng() * Math.PI * 2;
        const phi = Math.acos(2 * rng() - 1);
        const rad = 0.08 + Math.pow(rng(), 0.55) * 0.44;
        dummy.position.set(
          c.x + Math.sin(phi) * Math.cos(theta) * rad * 1.18,
          c.y + Math.cos(phi) * rad * 0.72,
          c.z + Math.sin(phi) * Math.sin(theta) * rad * 1.18,
        );
        dummy.rotation.set(
          (rng() - 0.5) * 2.2,
          rng() * Math.PI * 2,
          (rng() - 0.5) * 2.2,
        );
        dummy.scale.setScalar(0.85 + rng() * 0.7);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
        inst.setColorAt(idx, palette[idx % palette.length]);
        idx++;
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    tree.add(inst);

    this.group.add(tree);
    return tree;
  }

  /**
   * Adds a sculpted gnarled leafless or autumn-foliage tree using organic
   * multi-level tapered curves (zero straight Y-sticks).
   */
  public addGnarledTree(x: number, y: number, z: number, scale = 1, leafColor?: string): THREE.Group {
    const tree = new THREE.Group();
    tree.position.set(x, y, z);
    tree.scale.setScalar(scale);

    const rng = createRng(Math.round((x + 41) * 73 + (z + 19) * 29));
    const barkTex = this.tex(createBarkTexture('#2b2024', '#181114'));
    const barkMat = this.stdMat({ map: barkTex, roughness: 0.94 });

    // Root flares
    for (let r = 0; r < 4; r++) {
      const a = (r / 4) * Math.PI * 2 + 0.4;
      const rootGeo = this.geo(
        createTaperedTubeGeometry(
          [
            new THREE.Vector3(Math.cos(a) * 0.08, 0.25, Math.sin(a) * 0.08),
            new THREE.Vector3(Math.cos(a) * 0.34, 0.03, Math.sin(a) * 0.34),
          ],
          0.08,
          0.025,
          8,
          6,
        ),
      );
      tree.add(new THREE.Mesh(rootGeo, barkMat));
    }

    const trunkPts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.12, 0.85, 0.06),
      new THREE.Vector3(0.08, 1.7, -0.05),
      new THREE.Vector3(-0.04, 2.45, 0.04),
    ];
    const trunk = new THREE.Mesh(
      this.geo(createTaperedTubeGeometry(trunkPts, 0.22, 0.085, 16, 10)),
      barkMat,
    );
    trunk.castShadow = true;
    tree.add(trunk);

    const boughs = [
      [
        new THREE.Vector3(0.04, 1.65, -0.03),
        new THREE.Vector3(0.55, 2.15, 0.25),
        new THREE.Vector3(1.02, 2.65, 0.14),
        new THREE.Vector3(1.32, 2.95, 0.32),
      ],
      [
        new THREE.Vector3(-0.03, 1.85, 0.02),
        new THREE.Vector3(-0.56, 2.38, -0.18),
        new THREE.Vector3(-1.05, 2.82, -0.08),
        new THREE.Vector3(-1.28, 3.12, -0.26),
      ],
      [
        new THREE.Vector3(-0.04, 2.38, 0.04),
        new THREE.Vector3(0.18, 2.9, -0.28),
        new THREE.Vector3(0.42, 3.38, -0.45),
      ],
      [
        new THREE.Vector3(0.52, 2.12, 0.22),
        new THREE.Vector3(0.75, 2.55, -0.18),
        new THREE.Vector3(0.88, 2.92, -0.35),
      ],
    ];

    const twigTips: THREE.Vector3[] = [];
    for (const pts of boughs) {
      const mesh = new THREE.Mesh(
        this.geo(createTaperedTubeGeometry(pts, 0.08, 0.018, 14, 7)),
        barkMat,
      );
      mesh.castShadow = true;
      tree.add(mesh);
      twigTips.push(pts[pts.length - 1]);
    }

    if (leafColor) {
      const leafGeo = this.geo(new THREE.CircleGeometry(0.06, 5));
      const leafMat = this.stdMat({ color: leafColor, roughness: 0.78, side: THREE.DoubleSide });
      const inst = new THREE.InstancedMesh(leafGeo, leafMat, twigTips.length * 14);
      const dummy = new THREE.Object3D();
      let idx = 0;
      for (const tip of twigTips) {
        for (let k = 0; k < 14; k++) {
          dummy.position.set(
            tip.x + (rng() - 0.5) * 0.45,
            tip.y + (rng() - 0.5) * 0.32,
            tip.z + (rng() - 0.5) * 0.45,
          );
          dummy.rotation.set(rng() * 3, rng() * 3, rng() * 3);
          dummy.scale.set(1.2, 0.65, 1);
          dummy.updateMatrix();
          inst.setMatrixAt(idx++, dummy.matrix);
        }
      }
      inst.instanceMatrix.needsUpdate = true;
      tree.add(inst);
    }

    this.group.add(tree);
    return tree;
  }

  /**
   * Adds a ribbed silk lantern suspended cleanly from an arched wood/brass stand
   * or mounted directly into a parent group, with gold end caps and silk tassels.
   */
  public addSilkLantern(
    x: number,
    y: number,
    z: number,
    options: {
      standHeight?: number;
      bodyColor?: string;
      glowColor?: string;
      radius?: number;
      parent?: THREE.Group;
    } = {},
  ): THREE.Group {
    const {
      standHeight = 3.1,
      bodyColor = '#c92a24',
      glowColor = '#ff8a42',
      radius = 0.25,
      parent = this.group,
    } = options;

    const root = new THREE.Group();
    root.position.set(x, y, z);

    const woodMat = this.stdMat({ color: '#2b1b16', roughness: 0.72 });
    const brassMat = this.stdMat({ color: '#dfb15b', roughness: 0.28, metalness: 0.78 });

    // Pleated silk texture
    const silkCanvas = document.createElement('canvas');
    silkCanvas.width = 128;
    silkCanvas.height = 128;
    const sctx = silkCanvas.getContext('2d')!;
    sctx.fillStyle = bodyColor;
    sctx.fillRect(0, 0, 128, 128);
    sctx.strokeStyle = 'rgba(255, 224, 150, 0.35)';
    sctx.lineWidth = 2;
    for (let i = 16; i < 128; i += 16) {
      sctx.beginPath();
      sctx.moveTo(0, i);
      sctx.lineTo(128, i);
      sctx.stroke();
    }
    const silkTex = this.tex(new THREE.CanvasTexture(silkCanvas));
    silkTex.colorSpace = THREE.SRGBColorSpace;

    const silkMat = this.stdMat({
      map: silkTex,
      emissive: glowColor,
      emissiveIntensity: 0.85,
      roughness: 0.5,
    });

    const lantern = new THREE.Group();

    // Sculpted ribbed lantern silhouette via LatheGeometry
    const profile: THREE.Vector2[] = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const theta = t * Math.PI;
      const rib = 1 + 0.04 * Math.sin(t * Math.PI * 10);
      const r = Math.max(0.06, Math.sin(theta) * radius * rib);
      const py = -Math.cos(theta) * radius * 1.28;
      profile.push(new THREE.Vector2(r, py));
    }
    const body = new THREE.Mesh(this.geo(new THREE.LatheGeometry(profile, 24)), silkMat);
    body.castShadow = true;
    lantern.add(body);

    const capGeo = this.geo(new THREE.CylinderGeometry(radius * 0.48, radius * 0.54, 0.055, 16));
    const topCap = new THREE.Mesh(capGeo, brassMat);
    topCap.position.y = radius * 1.28;
    const botCap = new THREE.Mesh(capGeo, brassMat);
    botCap.position.y = -radius * 1.28;
    const cord = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.01, 0.01, 0.24, 6)), brassMat);
    cord.position.y = radius * 1.28 + 0.12;

    // Hanging red-gold tassel
    const knot = new THREE.Mesh(this.geo(new THREE.OctahedronGeometry(0.042, 0)), brassMat);
    knot.position.y = -radius * 1.28 - 0.06;
    const tassel = new THREE.Mesh(
      this.geo(new THREE.CylinderGeometry(0.015, 0.04, 0.22, 10)),
      this.stdMat({ color: '#d43a2e', roughness: 0.7 }),
    );
    tassel.position.y = -radius * 1.28 - 0.19;

    const light = new THREE.PointLight(glowColor, 1.05, 4.8, 1.7);
    lantern.add(topCap, botCap, cord, knot, tassel, light);

    if (standHeight > 0) {
      // Carved stone/wood base plinth + curved crane bracket post
      const base = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.14, 0.19, 0.14, 14)), woodMat);
      base.position.y = 0.07;
      const post = new THREE.Mesh(
        this.geo(
          createTaperedTubeGeometry(
            [
              new THREE.Vector3(0, 0.12, 0),
              new THREE.Vector3(0, standHeight * 0.75, 0),
              new THREE.Vector3(0.08, standHeight - 0.04, 0),
              new THREE.Vector3(0.48, standHeight + 0.04, 0),
              new THREE.Vector3(0.62, standHeight - 0.08, 0),
            ],
            0.055,
            0.025,
            20,
            8,
          ),
        ),
        woodMat,
      );
      post.castShadow = true;
      const finial = new THREE.Mesh(this.geo(new THREE.SphereGeometry(0.04, 10, 10)), brassMat);
      finial.position.set(0.62, standHeight - 0.08, 0);
      root.add(base, post, finial);

      lantern.position.set(0.62, standHeight - 0.14 - radius * 1.28 - 0.2, 0);
    }

    root.add(lantern);
    this.swayingObjects.push({ mesh: lantern, phase: x + z * 1.3, amp: 0.055 });
    parent.add(root);
    return root;
  }

  /**
   * Adds an authentic multi-tier carved Japanese Stone Tōrō garden lantern.
   */
  public addJapaneseStoneLantern(x: number, y: number, z: number, scale = 1): THREE.Group {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.scale.setScalar(scale);

    const stoneMat = this.stdMat({ color: '#8e8a82', roughness: 0.9 });
    const mossMat = this.stdMat({ color: '#5c7050', roughness: 0.92 });
    const warmWindowMat = this.stdMat({
      color: '#ffd98a',
      emissive: '#ffb84d',
      emissiveIntensity: 1.6,
      roughness: 0.4,
    });

    // Kiso (hexagonal stepped base)
    const kiso = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.24, 0.3, 0.12, 6)), stoneMat);
    kiso.position.y = 0.06;
    kiso.castShadow = true;

    // Sao (tapered stone post with ring collar)
    const sao = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.11, 0.14, 0.54, 8)), stoneMat);
    sao.position.y = 0.38;
    sao.castShadow = true;
    const ring = new THREE.Mesh(this.geo(new THREE.TorusGeometry(0.12, 0.025, 8, 12)), stoneMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.4;

    // Chudai (lotus platform)
    const chudai = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.24, 0.13, 0.12, 6)), stoneMat);
    chudai.position.y = 0.7;

    // Hibukuro (glowing inner core + 4 carved stone corner pillars)
    const glowCore = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 6)), warmWindowMat);
    glowCore.position.y = 0.87;
    const pillarGeo = this.geo(new THREE.BoxGeometry(0.045, 0.24, 0.045));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const p = new THREE.Mesh(pillarGeo, stoneMat);
      p.position.set(Math.cos(a) * 0.13, 0.87, Math.sin(a) * 0.13);
      g.add(p);
    }

    // Kasa (curved pagoda stone roof with upturned eaves via LatheGeometry)
    const roofPts = [
      new THREE.Vector2(0.0, 0.18),
      new THREE.Vector2(0.14, 0.13),
      new THREE.Vector2(0.28, 0.04),
      new THREE.Vector2(0.36, 0.05),
      new THREE.Vector2(0.32, 0.0),
    ];
    const kasa = new THREE.Mesh(this.geo(new THREE.LatheGeometry(roofPts, 6)), stoneMat);
    kasa.position.y = 0.99;
    kasa.castShadow = true;

    // Moss patch accent on roof
    const moss = new THREE.Mesh(this.geo(new THREE.SphereGeometry(0.09, 8, 6)), mossMat);
    moss.scale.set(1.4, 0.35, 1.1);
    moss.position.set(0.12, 1.07, 0.08);

    // Hoju (lotus bud jewel finial)
    const hoju = new THREE.Mesh(this.geo(new THREE.SphereGeometry(0.065, 10, 10)), stoneMat);
    hoju.scale.set(1, 1.35, 1);
    hoju.position.y = 1.21;

    const light = new THREE.PointLight('#ffbe66', 0.8, 3.6, 1.7);
    light.position.y = 0.88;

    g.add(kiso, sao, ring, chudai, glowCore, kasa, moss, hoju, light);
    this.group.add(g);
    return g;
  }

  /**
   * Adds a sculpted pinched-spout terracotta clay Diya oil lamp with golden ghee
   * and flickering flame.
   */
  public addClayDiya(
    x: number,
    y: number,
    z: number,
    scale = 1,
    rotY = 0,
    withLight = false,
  ): THREE.Group {
    const diya = new THREE.Group();
    diya.position.set(x, y, z);
    diya.rotation.y = rotY;
    diya.scale.setScalar(scale);

    const clayMat = this.stdMat({ color: '#9c4c2e', roughness: 0.8 });
    const rimMat = this.stdMat({ color: '#d69948', roughness: 0.55, metalness: 0.25 });
    const gheeMat = this.stdMat({ color: '#e8b84b', roughness: 0.22, metalness: 0.15 });

    // Teardrop outer shell with spout pointing +Z
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.15);
    shape.bezierCurveTo(0.14, -0.15, 0.16, 0.04, 0.045, 0.15);
    shape.quadraticCurveTo(0, 0.22, -0.045, 0.15);
    shape.bezierCurveTo(-0.16, 0.04, -0.14, -0.15, 0, -0.15);

    const outerGeo = this.geo(
      new THREE.ExtrudeGeometry(shape, {
        depth: 0.065,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.015,
        bevelSegments: 2,
      }),
    );
    outerGeo.rotateX(Math.PI / 2);
    const bowl = new THREE.Mesh(outerGeo, clayMat);
    bowl.position.y = 0.085;
    bowl.castShadow = true;

    const rim = new THREE.Mesh(this.geo(new THREE.TorusGeometry(0.115, 0.012, 8, 18)), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.095;

    const ghee = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.1, 0.09, 0.02, 16)), gheeMat);
    ghee.position.y = 0.082;

    diya.add(bowl, rim, ghee);
    this.addFlame(0, 0.095, 0.14, '#ffbf4a', withLight ? 0.65 : 0, 0.85, diya);

    this.group.add(diya);
    return diya;
  }

  /**
   * Adds a sculpted beeswax pillar or taper candle with melted collar and flickering flame.
   */
  public addCandle(
    x: number,
    y: number,
    z: number,
    radius: number,
    height: number,
    waxColor = '#f5eedc',
    flameColor = '#ffc14f',
    lightIntensity = 0.6,
  ): THREE.Group {
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const waxMat = this.stdMat({
      color: waxColor,
      roughness: 0.48,
      emissive: '#3d220a',
      emissiveIntensity: 0.18,
    });
    const wickMat = this.stdMat({ color: '#221c18', roughness: 0.9 });

    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(radius * 1.05, 0),
      new THREE.Vector2(radius, height * 0.94),
      new THREE.Vector2(radius * 0.88, height),
      new THREE.Vector2(radius * 0.45, height * 0.96),
      new THREE.Vector2(0, height * 0.95),
    ];
    const body = new THREE.Mesh(this.geo(new THREE.LatheGeometry(pts, 14)), waxMat);
    body.castShadow = true;

    const wick = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.006, 0.006, 0.03, 6)), wickMat);
    wick.position.y = height;

    g.add(body, wick);
    this.addFlame(0, height + 0.02, 0, flameColor, lightIntensity, Math.max(0.65, radius * 9.5), g);

    this.group.add(g);
    return g;
  }

  /**
   * Adds a detailed wrapped gift box with separate fitted lid, satin ribbon cross-straps,
   * and sculpted 4-loop ribbon bow.
   */
  public addGiftBox(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    boxColor: string,
    ribbonColor: string,
    rotY = 0,
  ): THREE.Group {
    const gift = new THREE.Group();
    gift.position.set(x, y, z);
    gift.rotation.y = rotY;

    const boxMat = this.stdMat({ color: boxColor, roughness: 0.55 });
    const ribMat = this.stdMat({ color: ribbonColor, roughness: 0.3, metalness: 0.3 });

    const bodyH = h * 0.82;
    const lidH = h * 0.24;

    const box = new THREE.Mesh(this.geo(new THREE.BoxGeometry(w, bodyH, d)), boxMat);
    box.position.y = bodyH / 2;
    box.castShadow = true;
    box.receiveShadow = true;

    const lid = new THREE.Mesh(this.geo(new THREE.BoxGeometry(w + 0.03, lidH, d + 0.03)), boxMat);
    lid.position.y = bodyH + lidH * 0.38;
    lid.castShadow = true;

    const r1 = new THREE.Mesh(this.geo(new THREE.BoxGeometry(w + 0.042, h + 0.015, d * 0.16)), ribMat);
    r1.position.y = h * 0.5;
    const r2 = new THREE.Mesh(this.geo(new THREE.BoxGeometry(w * 0.16, h + 0.015, d + 0.042)), ribMat);
    r2.position.y = h * 0.5;

    const bowCenter = new THREE.Mesh(this.geo(new THREE.SphereGeometry(w * 0.08, 8, 8)), ribMat);
    bowCenter.position.y = h + 0.02;

    const loopGeo = this.geo(new THREE.TorusGeometry(w * 0.12, w * 0.03, 8, 14));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const loop = new THREE.Mesh(loopGeo, ribMat);
      loop.position.set(Math.cos(a) * w * 0.085, h + 0.04, Math.sin(a) * w * 0.085);
      loop.rotation.y = -a;
      loop.rotation.x = Math.PI * 0.28;
      gift.add(loop);
    }

    gift.add(box, lid, r1, r2, bowCenter);
    this.group.add(gift);
    return gift;
  }

  /**
   * Adds a continuous sculpted silhouette ridge along the distant horizon so the
   * world feels grounded and expansive rather than ending on a blank flat plane.
   */
  public addHorizonRidge(
    floorY: number,
    colorHex: string,
    radius = 18,
    minHeight = 0.8,
    maxHeight = 2.8,
    peaks = 14,
  ): THREE.Mesh {
    const rng = createRng(peaks * 97 + Math.round(radius * 10));
    const segs = 96;
    const positions: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const a = u * Math.PI * 2;
      const wave =
        0.5 +
        0.3 * Math.sin(a * peaks) +
        0.2 * Math.cos(a * (peaks * 0.5 + 1.5) + 1.1) +
        (rng() - 0.5) * 0.12;
      const h = THREE.MathUtils.lerp(minHeight, maxHeight, THREE.MathUtils.clamp(wave, 0, 1));
      const x = Math.cos(a) * radius;
      const z = Math.sin(a) * radius;

      positions.push(x, floorY - 0.05, z);
      positions.push(x, floorY + h, z);
    }

    for (let i = 0; i < segs; i++) {
      const i0 = i * 2;
      const i1 = i0 + 1;
      const i2 = i0 + 2;
      const i3 = i0 + 3;
      indices.push(i0, i2, i1);
      indices.push(i1, i2, i3);
    }

    const geo = this.geo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = this.mat(
      new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.DoubleSide,
      }),
    );
    const mesh = new THREE.Mesh(geo, mat);
    this.group.add(mesh);
    return mesh;
  }

  /**
   * Adds a sculpted wind-blown snowdrift bank seated cleanly below floorY so edges melt naturally.
   */
  public addSnowDrift(
    x: number,
    floorY: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    rotY = 0,
    seed = 101,
    colorHex = '#eef4fa',
  ): THREE.Mesh {
    const rng = createRng(seed);
    const geo = this.geo(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.54));
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const radial = Math.hypot(vx, vz);
      const a = Math.atan2(vz, vx);
      const ridge = 1 + 0.16 * Math.sin(a * 2 + seed * 0.3) + 0.09 * Math.cos(a * 3 - 0.7);
      const crest = vy > 0.05 ? 1 + 0.22 * Math.sin(vx * 2.1 + 0.4) * (1 - radial * 0.5) : 1;
      pos.setXYZ(i, vx * ridge, vy * crest, vz * ridge);
    }
    geo.computeVertexNormals();

    const snowTex = createCanvasTex(this, 128, 128, (ctx, w, h) => {
      ctx.fillStyle = colorHex;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 120; i++) {
        ctx.fillStyle = rng() > 0.3 ? 'rgba(255,255,255,0.65)' : 'rgba(182,202,224,0.28)';
        ctx.fillRect(rng() * w, rng() * h, 1.5, 1.5);
      }
    });
    const mat = this.stdMat({ map: snowTex, roughness: 0.65, metalness: 0.02 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, floorY - 0.02, z);
    mesh.scale.set(rx, ry, rz);
    mesh.rotation.y = rotY;
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    this.group.add(mesh);
    return mesh;
  }

  /**
   * Adds organic stepping stones with speckled granite/limestone texture and mossy edge tufts.
   */
  public addSteppingStones(
    floorY: number,
    stones: SteppingStoneSpec[],
    baseHex: string,
    speckHex: string,
    mossHex: string,
    seed = 307,
  ): THREE.Group {
    const g = new THREE.Group();
    const rng = createRng(seed);
    const stoneTex = createCanvasTex(this, 128, 128, (ctx, w, h) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 150; i++) {
        ctx.fillStyle = speckHex;
        ctx.globalAlpha = 0.14 + rng() * 0.24;
        ctx.beginPath();
        ctx.arc(rng() * w, rng() * h, 1 + rng() * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    });

    const stoneMat = this.stdMat({ map: stoneTex, roughness: 0.88 });
    const mossMat = this.stdMat({ color: mossHex, roughness: 0.94 });
    const mossGeo = this.geo(new THREE.SphereGeometry(0.065, 8, 6));

    for (let idx = 0; idx < stones.length; idx++) {
      const s = stones[idx];
      const geo = this.geo(new THREE.CylinderGeometry(0.92, 1.0, 0.065, 14, 2));
      const pos = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        const a = Math.atan2(vz, vx);
        const lobe = 1 + 0.12 * Math.sin(a * 3 + idx * 1.9) + 0.07 * Math.cos(a * 5 - idx);
        const dome = vy > 0 ? 0.014 * Math.max(0, 1 - (vx * vx + vz * vz)) : 0;
        pos.setXYZ(i, vx * lobe, vy + dome, vz * lobe);
      }
      geo.computeVertexNormals();

      const slab = new THREE.Mesh(geo, stoneMat);
      slab.position.set(s.x, floorY + 0.02, s.z);
      slab.scale.set(s.rx, 1, s.rz);
      slab.rotation.y = s.rot;
      slab.receiveShadow = true;
      slab.castShadow = true;
      g.add(slab);

      for (let m = 0; m < 2; m++) {
        const ma = s.rot + m * 2.6 + rng() * 0.8;
        const tuft = new THREE.Mesh(mossGeo, mossMat);
        tuft.position.set(
          s.x + Math.cos(ma) * s.rx * 0.92,
          floorY + 0.015,
          s.z + Math.sin(ma) * s.rz * 0.92,
        );
        tuft.scale.set(1.4 + rng() * 0.6, 0.36, 1.1 + rng() * 0.5);
        tuft.rotation.y = ma;
        g.add(tuft);
      }
    }
    this.group.add(g);
    return g;
  }

  /**
   * Adds soft layered daytime cloud wisps in the distant sky (fog: false) that drift gently.
   */
  public addCloudWisps(clouds: CloudWispConfig[]): THREE.Group {
    const root = new THREE.Group();
    const puffTex = createCanvasTex(this, 256, 128, (ctx, w, h) => {
      const puffs = [
        { cx: w * 0.32, cy: h * 0.58, r: 44 },
        { cx: w * 0.5, cy: h * 0.44, r: 56 },
        { cx: w * 0.68, cy: h * 0.58, r: 42 },
      ];
      for (const p of puffs) {
        const grad = ctx.createRadialGradient(p.cx, p.cy, 4, p.cx, p.cy, p.r);
        grad.addColorStop(0, 'rgba(255,255,255,0.92)');
        grad.addColorStop(0.55, 'rgba(255,255,255,0.45)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }
    });

    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      const spriteMat = this.mat(
        new THREE.SpriteMaterial({
          map: puffTex,
          color: c.tint ?? '#ffffff',
          transparent: true,
          opacity: c.opacity ?? 0.65,
          depthWrite: false,
          fog: false,
        }),
      );
      const sp = new THREE.Sprite(spriteMat);
      const sc = c.scale ?? 4.2;
      sp.position.set(c.x, c.y, c.z);
      sp.scale.set(sc * 1.9, sc * 0.85, 1);
      root.add(sp);

      this.floatingObjects.push({
        mesh: sp,
        phase: i * 1.37 + c.x * 0.3,
        ampY: c.driftAmp ?? 0.08,
        speed: c.speed ?? 0.45,
        baseY: c.y,
      });
    }
    this.group.add(root);
    return root;
  }

  /**
   * Adds an organic reflective water pool or snowmelt puddle with animated ripple shader
   * and optional smooth shoreline pebbles.
   */
  public addWaterPool(
    x: number,
    floorY: number,
    z: number,
    rx: number,
    rz: number,
    deepHex: string,
    shallowHex: string,
    options: WaterPoolOptions = {},
  ): THREE.Group {
    const {
      animated = true,
      rimStoneHex,
      rimCount = 10,
      seed = 509,
      shimmerHex = '#ffffff',
    } = options;
    const rng = createRng(seed);
    const poolGroup = new THREE.Group();
    poolGroup.position.set(x, floorY, z);

    const shape = new THREE.Shape();
    const pts = 32;
    for (let i = 0; i <= pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const lobe = 1 + 0.14 * Math.sin(a * 3 + seed) + 0.08 * Math.cos(a * 5 - seed * 0.5);
      const px = Math.cos(a) * rx * lobe;
      const pz = Math.sin(a) * rz * lobe;
      if (i === 0) shape.moveTo(px, pz);
      else shape.lineTo(px, pz);
    }
    shape.closePath();

    const waterGeo = this.geo(new THREE.ShapeGeometry(shape, 16));
    waterGeo.rotateX(-Math.PI / 2);

    const waterMat = this.mat(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uDeep: { value: new THREE.Color(deepHex) },
          uShallow: { value: new THREE.Color(shallowHex) },
          uShimmer: { value: new THREE.Color(shimmerHex) },
          uRadii: { value: new THREE.Vector2(Math.max(0.1, rx), Math.max(0.1, rz)) },
          uAnimated: { value: animated ? 1 : 0 },
        },
        vertexShader: `
          varying vec3 vLocal;
          void main() {
            vLocal = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uDeep;
          uniform vec3 uShallow;
          uniform vec3 uShimmer;
          uniform vec2 uRadii;
          uniform float uAnimated;
          varying vec3 vLocal;

          void main() {
            vec2 norm = vec2(vLocal.x / uRadii.x, vLocal.z / uRadii.y);
            float dist = length(norm);
            float depth = clamp(1.0 - dist, 0.0, 1.0);
            vec3 col = mix(uShallow, uDeep, smoothstep(0.08, 0.72, depth));

            float r1 = sin(dist * 18.0 - uTime * 2.4 * uAnimated) * 0.5 + 0.5;
            float r2 = sin((vLocal.x * 5.2 + vLocal.z * 3.8) + uTime * 1.7 * uAnimated) * 0.5 + 0.5;
            float glint = smoothstep(0.76, 0.98, r1 * 0.6 + r2 * 0.4) * smoothstep(0.05, 0.5, depth);
            col = mix(col, uShimmer, glint * 0.42);

            float alpha = smoothstep(1.04, 0.82, dist) * 0.86;
            gl_FragColor = vec4(col, alpha);
          }
        `,
      }),
    );
    this.shaderMaterials.push(waterMat);

    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.name = 'diorama-water-pool';
    waterMesh.position.y = 0.012;
    // Always draw water after the ground stage (-6) and before water overlays (-3),
    // scene particles (0), and the transparent glass jar (3..5) from any orbit angle.
    waterMesh.renderOrder = -4;
    poolGroup.add(waterMesh);

    if (rimStoneHex && rimCount > 0) {
      const stoneMat = this.stdMat({ color: rimStoneHex, roughness: 0.84 });
      const stoneGeo = this.geo(new THREE.DodecahedronGeometry(0.11, 1));
      for (let i = 0; i < rimCount; i++) {
        const a = (i / rimCount) * Math.PI * 2 + rng() * 0.25;
        const lobe = 1 + 0.14 * Math.sin(a * 3 + seed) + 0.08 * Math.cos(a * 5 - seed * 0.5);
        const px = Math.cos(a) * rx * lobe * 0.98;
        const pz = Math.sin(a) * rz * lobe * 0.98;
        const st = new THREE.Mesh(stoneGeo, stoneMat);
        st.position.set(px, 0.025, pz);
        st.scale.set(0.75 + rng() * 0.9, 0.35 + rng() * 0.25, 0.7 + rng() * 0.7);
        st.rotation.y = rng() * Math.PI * 2;
        st.castShadow = true;
        st.receiveShadow = true;
        poolGroup.add(st);
      }
    }

    this.group.add(poolGroup);
    return poolGroup;
  }

  /**
   * Adds a species-distinct sculpted deciduous tree (birch, oak, maple, willow,
   * hawthorn, or bare winter skeleton) with flared roots and instanced botanical foliage.
   */
  public addDeciduousTree(
    x: number,
    floorY: number,
    z: number,
    scale = 1,
    options: DeciduousTreeOptions = {},
  ): THREE.Group {
    const {
      species = 'oak',
      barkColor,
      barkRidgeColor,
      leafPalette,
      blossomColor,
      leafClusters = 22,
      swayAmp = 0.018,
    } = options;

    const tree = new THREE.Group();
    tree.position.set(x, floorY, z);
    tree.scale.setScalar(scale);

    const rng = createRng(Math.round((x + 53) * 89 + (z + 29) * 37));
    const defaultBark =
      species === 'birch'
        ? ['#e6e2d8', '#3c3733']
        : species === 'willow'
          ? ['#4f4234', '#2e241b']
          : species === 'bare'
            ? ['#3b3634', '#1f1b1a']
            : ['#4b382b', '#261b14'];
    const barkMain = barkColor ?? defaultBark[0];
    const barkDark = barkRidgeColor ?? defaultBark[1];

    const barkTex = createCanvasTex(
      this,
      128,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = barkMain;
        ctx.fillRect(0, 0, w, h);
        if (species === 'birch') {
          for (let i = 0; i < 110; i++) {
            ctx.fillStyle = barkDark;
            ctx.globalAlpha = 0.35 + rng() * 0.45;
            ctx.fillRect(rng() * w, rng() * h, 14 + rng() * 34, 1.8 + rng() * 3.2);
          }
        } else {
          for (let i = 0; i < 120; i++) {
            ctx.fillStyle = barkDark;
            ctx.globalAlpha = 0.18 + rng() * 0.32;
            ctx.fillRect(rng() * w, rng() * h, 2 + rng() * 4, 20 + rng() * 46);
          }
        }
        ctx.globalAlpha = 1;
      },
      [1, 2],
    );
    const barkMat = this.stdMat({ map: barkTex, roughness: 0.9 });

    // Flared anchor roots seated cleanly into floorY
    for (let r = 0; r < 4; r++) {
      const a = (r / 4) * Math.PI * 2 + 0.35;
      const rootGeo = this.geo(
        createTaperedTubeGeometry(
          [
            new THREE.Vector3(Math.cos(a) * 0.06, 0.24, Math.sin(a) * 0.06),
            new THREE.Vector3(Math.cos(a) * 0.32, 0.01, Math.sin(a) * 0.32),
          ],
          0.075,
          0.022,
          7,
          6,
        ),
      );
      const rm = new THREE.Mesh(rootGeo, barkMat);
      rm.castShadow = true;
      tree.add(rm);
    }

    const trunkH = species === 'birch' ? 2.55 : species === 'willow' ? 2.15 : 2.25;
    const trunkR = species === 'birch' ? 0.13 : species === 'oak' ? 0.21 : 0.18;
    const lean = species === 'birch' ? 0.16 : 0.11;
    const trunkPts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-lean * 0.6, trunkH * 0.35, 0.06),
      new THREE.Vector3(lean * 0.8, trunkH * 0.72, -0.05),
      new THREE.Vector3(lean * 0.3, trunkH, 0.04),
    ];
    const trunk = new THREE.Mesh(
      this.geo(createTaperedTubeGeometry(trunkPts, trunkR, trunkR * 0.42, 16, 10)),
      barkMat,
    );
    trunk.castShadow = true;
    tree.add(trunk);

    const boughSpecs =
      species === 'birch'
        ? [
            [new THREE.Vector3(0.05, 1.45, 0), new THREE.Vector3(-0.35, 2.05, 0.18), new THREE.Vector3(-0.55, 2.75, 0.26)],
            [new THREE.Vector3(0.08, 1.75, -0.03), new THREE.Vector3(0.42, 2.35, 0.14), new THREE.Vector3(0.62, 2.95, 0.18)],
            [new THREE.Vector3(0.04, 2.05, 0.02), new THREE.Vector3(0.08, 2.65, -0.28), new THREE.Vector3(-0.12, 3.2, -0.45)],
            [new THREE.Vector3(-0.04, 1.85, 0.03), new THREE.Vector3(-0.44, 2.45, -0.22), new THREE.Vector3(-0.62, 3.05, -0.3)],
          ]
        : [
            [new THREE.Vector3(0.05, 1.38, 0), new THREE.Vector3(0.55, 1.85, 0.24), new THREE.Vector3(0.98, 2.28, 0.16)],
            [new THREE.Vector3(-0.04, 1.55, 0.03), new THREE.Vector3(-0.58, 2.02, -0.16), new THREE.Vector3(-1.02, 2.44, -0.08)],
            [new THREE.Vector3(0.04, 1.92, -0.02), new THREE.Vector3(0.22, 2.48, -0.38), new THREE.Vector3(0.48, 2.86, -0.58)],
            [new THREE.Vector3(-0.02, 1.78, 0.04), new THREE.Vector3(-0.34, 2.25, 0.42), new THREE.Vector3(-0.54, 2.68, 0.62)],
            [new THREE.Vector3(0.02, 2.12, 0.03), new THREE.Vector3(0.18, 2.65, 0.28), new THREE.Vector3(0.28, 3.08, 0.34)],
          ];

    const crownAnchors: THREE.Vector3[] = [trunkPts[3].clone()];
    for (const pts of boughSpecs) {
      const bough = new THREE.Mesh(
        this.geo(createTaperedTubeGeometry(pts, trunkR * 0.42, 0.022, 12, 7)),
        barkMat,
      );
      bough.castShadow = true;
      tree.add(bough);
      crownAnchors.push(pts[1].clone(), pts[2].clone());
    }

    const crownGroup = new THREE.Group();
    tree.add(crownGroup);

    const defaultPalette =
      species === 'birch'
        ? ['#94be78', '#b7d48c', '#7fa968', '#cce0a0']
        : species === 'maple'
          ? ['#cf592a', '#e38834', '#b83c24', '#e8aa46']
          : species === 'willow'
            ? ['#6d9661', '#88ad76', '#567c4e']
            : species === 'hawthorn'
              ? ['#658f58', '#7ba668', '#527848']
              : species === 'bare'
                ? ['#8c6c4e', '#75593f']
                : ['#557d47', '#6c9658', '#44683a'];

    const paletteHexes = leafPalette ?? (species === 'bare' ? [] : defaultPalette);

    if (species === 'willow') {
      // Draping willow tendrils with narrow weeping leaves along curved hanging strands
      const tendrilMat = this.stdMat({ color: '#5c7549', roughness: 0.85 });
      const willowLeafGeo = this.geo(createBotanicalLeafGeometry(0.055, 0.24, false));
      const willowLeafMat = this.stdMat({
        color: '#ffffff',
        roughness: 0.72,
        side: THREE.DoubleSide,
      });
      const totalLeaves = crownAnchors.length * 2 * 10;
      const inst = new THREE.InstancedMesh(willowLeafGeo, willowLeafMat, totalLeaves);
      this.trackDisposable(inst);
      const dummy = new THREE.Object3D();
      const colPalette = paletteHexes.map((h) => new THREE.Color(h));
      let lIdx = 0;

      for (const anchor of crownAnchors) {
        for (let s = 0; s < 2; s++) {
          const ox = anchor.x + (rng() - 0.5) * 0.45;
          const oz = anchor.z + (rng() - 0.5) * 0.45;
          const dropLen = 0.85 + rng() * 0.65;
          const strandPts = [
            new THREE.Vector3(ox, anchor.y, oz),
            new THREE.Vector3(ox * 1.06, anchor.y - dropLen * 0.45, oz * 1.06),
            new THREE.Vector3(ox * 1.1, Math.max(0.32, anchor.y - dropLen), oz * 1.1),
          ];
          const strand = new THREE.Mesh(
            this.geo(createTaperedTubeGeometry(strandPts, 0.015, 0.005, 8, 5)),
            tendrilMat,
          );
          crownGroup.add(strand);

          for (let k = 0; k < 10; k++) {
            const t = (k + 0.5) / 10;
            const py = THREE.MathUtils.lerp(strandPts[0].y, strandPts[2].y, t);
            const px = THREE.MathUtils.lerp(strandPts[0].x, strandPts[2].x, t) + (rng() - 0.5) * 0.08;
            const pz = THREE.MathUtils.lerp(strandPts[0].z, strandPts[2].z, t) + (rng() - 0.5) * 0.08;
            dummy.position.set(px, py, pz);
            dummy.rotation.set(Math.PI * 0.42 + (rng() - 0.5) * 0.35, rng() * Math.PI * 2, 0);
            dummy.scale.setScalar(0.8 + rng() * 0.5);
            dummy.updateMatrix();
            inst.setMatrixAt(lIdx, dummy.matrix);
            inst.setColorAt(lIdx, colPalette[lIdx % colPalette.length]);
            lIdx++;
          }
        }
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      crownGroup.add(inst);
    } else if (paletteHexes.length > 0) {
      let leafGeo: THREE.BufferGeometry;
      if (species === 'maple') {
        const ms = new THREE.Shape();
        ms.moveTo(0, 0);
        ms.lineTo(-0.045, 0.035);
        ms.lineTo(-0.075, 0.075);
        ms.lineTo(-0.025, 0.07);
        ms.lineTo(-0.04, 0.13);
        ms.lineTo(0, 0.1);
        ms.lineTo(0.04, 0.13);
        ms.lineTo(0.025, 0.07);
        ms.lineTo(0.075, 0.075);
        ms.lineTo(0.045, 0.035);
        ms.closePath();
        leafGeo = this.geo(new THREE.ShapeGeometry(ms, 2));
      } else {
        leafGeo = this.geo(createBotanicalLeafGeometry(0.11, 0.19, species === 'birch'));
      }

      const leafMat = this.stdMat({
        color: '#ffffff',
        roughness: 0.74,
        side: THREE.DoubleSide,
      });
      const count = crownAnchors.length * leafClusters;
      const inst = new THREE.InstancedMesh(leafGeo, leafMat, count);
      inst.castShadow = true;
      this.trackDisposable(inst);

      const colPalette = paletteHexes.map((h) => new THREE.Color(h));
      const dummy = new THREE.Object3D();
      let idx = 0;
      for (const c of crownAnchors) {
        for (let k = 0; k < leafClusters; k++) {
          const theta = rng() * Math.PI * 2;
          const phi = Math.acos(2 * rng() - 1);
          const rad = 0.08 + Math.pow(rng(), 0.55) * (species === 'bare' ? 0.25 : 0.48);
          dummy.position.set(
            c.x + Math.sin(phi) * Math.cos(theta) * rad * 1.15,
            c.y + Math.cos(phi) * rad * 0.74,
            c.z + Math.sin(phi) * Math.sin(theta) * rad * 1.15,
          );
          dummy.rotation.set((rng() - 0.5) * 1.8, rng() * Math.PI * 2, (rng() - 0.5) * 1.8);
          dummy.scale.setScalar(0.85 + rng() * 0.65);
          dummy.updateMatrix();
          inst.setMatrixAt(idx, dummy.matrix);
          inst.setColorAt(idx, colPalette[idx % colPalette.length]);
          idx++;
        }
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      crownGroup.add(inst);

      if (blossomColor || species === 'hawthorn') {
        const bShape = new THREE.Shape();
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          const aMid = a + Math.PI / 5;
          const x1 = Math.cos(a) * 0.014;
          const y1 = Math.sin(a) * 0.014;
          const cx = Math.cos(aMid) * 0.055;
          const cy = Math.sin(aMid) * 0.055;
          const x2 = Math.cos(a + (Math.PI * 2) / 5) * 0.014;
          const y2 = Math.sin(a + (Math.PI * 2) / 5) * 0.014;
          if (p === 0) bShape.moveTo(x1, y1);
          bShape.quadraticCurveTo(cx, cy, x2, y2);
        }
        bShape.closePath();
        const bGeo = this.geo(new THREE.ShapeGeometry(bShape, 2));
        const bMat = this.stdMat({
          color: blossomColor ?? '#fff9f0',
          roughness: 0.6,
          side: THREE.DoubleSide,
        });
        const bInst = new THREE.InstancedMesh(bGeo, bMat, crownAnchors.length * 10);
        this.trackDisposable(bInst);
        let bIdx = 0;
        for (const c of crownAnchors) {
          for (let k = 0; k < 10; k++) {
            const theta = rng() * Math.PI * 2;
            const rad = 0.14 + rng() * 0.44;
            dummy.position.set(
              c.x + Math.cos(theta) * rad,
              c.y + (rng() - 0.35) * 0.36,
              c.z + Math.sin(theta) * rad,
            );
            dummy.rotation.set((rng() - 0.5) * 1.6, rng() * Math.PI * 2, (rng() - 0.5) * 1.6);
            dummy.scale.setScalar(0.8 + rng() * 0.55);
            dummy.updateMatrix();
            bInst.setMatrixAt(bIdx++, dummy.matrix);
          }
        }
        bInst.instanceMatrix.needsUpdate = true;
        crownGroup.add(bInst);
      }
    }

    if (swayAmp > 0) {
      this.swayingObjects.push({
        mesh: crownGroup,
        phase: x * 0.9 + z * 1.3,
        amp: swayAmp,
        axis: 'z',
      });
    }

    this.group.add(tree);
    return tree;
  }

  /**
   * Scatters instanced ground foliage, fallen leaves, pebbles, or shells safely around the jar.
   */
  public addGroundScatter(
    floorY: number,
    count: number,
    itemGeo: THREE.BufferGeometry,
    paletteHexes: string[],
    options: {
      minRadius?: number;
      maxRadius?: number;
      scaleRange?: [number, number];
      yOffset?: number;
      seed?: number;
      allowInFrontCorridor?: boolean;
      tiltAmp?: number;
    } = {},
  ): THREE.InstancedMesh {
    const {
      minRadius = 2.18,
      maxRadius = 7.4,
      scaleRange = [0.75, 1.35],
      yOffset = 0.015,
      seed = 773,
      allowInFrontCorridor = true,
      tiltAmp = 0.25,
    } = options;
    const rng = createRng(seed);
    const mat = this.stdMat({
      color: '#ffffff',
      roughness: 0.78,
      side: THREE.DoubleSide,
    });

    const placements: { x: number; z: number; rotX: number; rotY: number; rotZ: number; s: number }[] = [];
    for (let attempt = 0; attempt < count * 4 && placements.length < count; attempt++) {
      const a = rng() * Math.PI * 2;
      const r = THREE.MathUtils.lerp(minRadius, maxRadius, Math.pow(rng(), 0.7));
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (!allowInFrontCorridor && !isClearOfJarCorridor(x, z, minRadius)) continue;
      if (Math.hypot(x, z) < minRadius) continue;
      placements.push({
        x,
        z,
        rotX: -Math.PI / 2 + (rng() - 0.5) * tiltAmp,
        rotY: rng() * Math.PI * 2,
        rotZ: (rng() - 0.5) * tiltAmp,
        s: THREE.MathUtils.lerp(scaleRange[0], scaleRange[1], rng()),
      });
    }

    const inst = new THREE.InstancedMesh(itemGeo, mat, Math.max(1, placements.length));
    inst.receiveShadow = true;
    this.trackDisposable(inst);
    const palette = paletteHexes.map((h) => new THREE.Color(h));
    const dummy = new THREE.Object3D();

    for (let i = 0; i < placements.length; i++) {
      const p = placements[i];
      dummy.position.set(p.x, floorY + yOffset, p.z);
      dummy.rotation.set(p.rotX, p.rotY, p.rotZ);
      dummy.scale.setScalar(p.s);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      inst.setColorAt(i, palette[i % palette.length]);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    this.group.add(inst);
    return inst;
  }

  /**
   * Adds a sculpted open hardcover ledger/almanac with bowed page blocks,
   * Canvas2D ink ruling/botanical plate, brass corner accents, and optional ribbon bookmark.
   */
  public addOpenBook(
    x: number,
    y: number,
    z: number,
    rotY = 0,
    scale = 1,
    options: OpenBookOptions = {},
  ): THREE.Group {
    const {
      coverHex = '#4b382c',
      pageHex = '#f5eedf',
      inkHex = '#3c352f',
      ribbonHex,
      illustrated = true,
      tiltX = 0,
    } = options;

    const book = new THREE.Group();
    book.position.set(x, y, z);
    book.rotation.set(tiltX, rotY, 0);
    book.scale.setScalar(scale);

    const coverMat = this.stdMat({ color: coverHex, roughness: 0.72 });
    const brassMat = this.stdMat({ color: '#c89e4e', roughness: 0.32, metalness: 0.76 });

    const leftBoard = new THREE.Mesh(this.geo(new THREE.BoxGeometry(0.46, 0.025, 0.62)), coverMat);
    leftBoard.position.set(-0.24, 0.015, 0);
    leftBoard.rotation.z = -0.05;
    leftBoard.castShadow = true;

    const rightBoard = new THREE.Mesh(this.geo(new THREE.BoxGeometry(0.46, 0.025, 0.62)), coverMat);
    rightBoard.position.set(0.24, 0.015, 0);
    rightBoard.rotation.z = 0.05;
    rightBoard.castShadow = true;

    const spine = new THREE.Mesh(
      this.geo(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 10, 1, false, 0, Math.PI)),
      coverMat,
    );
    spine.rotation.x = Math.PI / 2;
    spine.rotation.z = Math.PI;
    spine.position.set(0, 0.015, 0);

    // Bowed page spread via custom arched extrusion cross-section
    const pageTex = createCanvasTex(this, 256, 192, (ctx, w, h) => {
      ctx.fillStyle = pageHex;
      ctx.fillRect(0, 0, w, h);
      // Spine shadow
      const g = ctx.createLinearGradient(w * 0.45, 0, w * 0.55, 0);
      g.addColorStop(0, 'rgba(60,45,30,0)');
      g.addColorStop(0.5, 'rgba(60,45,30,0.28)');
      g.addColorStop(1, 'rgba(60,45,30,0)');
      ctx.fillStyle = g;
      ctx.fillRect(w * 0.44, 0, w * 0.12, h);

      ctx.strokeStyle = inkHex;
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 1.6;
      for (let row = 28; row < h - 20; row += 16) {
        ctx.beginPath();
        ctx.moveTo(22, row);
        ctx.lineTo(w * 0.44, row);
        ctx.stroke();
        if (!illustrated || row > 110) {
          ctx.beginPath();
          ctx.moveTo(w * 0.56, row);
          ctx.lineTo(w - 22, row);
          ctx.stroke();
        }
      }
      if (illustrated) {
        ctx.strokeStyle = inkHex;
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = 2;
        ctx.strokeRect(w * 0.58, 26, w * 0.3, 68);
        ctx.beginPath();
        ctx.moveTo(w * 0.73, 86);
        ctx.quadraticCurveTo(w * 0.7, 62, w * 0.75, 42);
        ctx.stroke();
        ctx.fillStyle = '#9e5334';
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.ellipse(w * 0.77, 46, 8, 5, -0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    });

    const spreadW = 0.84;
    const spreadD = 0.56;
    const pagesGeo = this.geo(new THREE.BoxGeometry(spreadW, 0.055, spreadD, 16, 1, 1));
    const pos = pagesGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const normX = Math.abs(vx) / (spreadW * 0.5);
      const arch = Math.sin(normX * Math.PI) * 0.042;
      const dip = -0.024 * Math.exp(-normX * normX * 26);
      pos.setY(i, vy + arch + dip);
    }
    pagesGeo.computeVertexNormals();
    const pagesMat = this.stdMat({ map: pageTex, roughness: 0.82 });
    const pages = new THREE.Mesh(pagesGeo, pagesMat);
    pages.position.set(0, 0.052, 0);
    pages.castShadow = true;
    pages.receiveShadow = true;

    // Brass corner protectors
    const cornerGeo = this.geo(new THREE.BoxGeometry(0.05, 0.032, 0.05));
    for (const sx of [-0.44, 0.44]) {
      for (const sz of [-0.28, 0.28]) {
        const c = new THREE.Mesh(cornerGeo, brassMat);
        c.position.set(sx, 0.022, sz);
        book.add(c);
      }
    }

    if (ribbonHex) {
      const ribMat = this.stdMat({ color: ribbonHex, roughness: 0.58, side: THREE.DoubleSide });
      const ribGeo = this.geo(
        createTaperedTubeGeometry(
          [
            new THREE.Vector3(0.04, 0.075, -0.08),
            new THREE.Vector3(0.11, 0.086, 0.16),
            new THREE.Vector3(0.16, 0.052, 0.34),
            new THREE.Vector3(0.19, 0.014, 0.45),
          ],
          0.016,
          0.02,
          12,
          4,
        ),
      );
      ribGeo.scale(1, 0.24, 1);
      book.add(new THREE.Mesh(ribGeo, ribMat));
    }

    book.add(leftBoard, rightBoard, spine, pages);
    this.group.add(book);
    return book;
  }

  /**
   * Adds a faceted glass inkwell with brass collar and either a sculpted feather quill
   * or a turned cedar-and-brass dip pen nib.
   */
  public addInkwellAndQuill(
    x: number,
    y: number,
    z: number,
    rotY = 0,
    scale = 1,
    style: 'quill' | 'brass-nib' = 'quill',
  ): THREE.Group {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    g.scale.setScalar(scale);

    const glassMat = this.stdMat({
      color: '#cfdce4',
      roughness: 0.12,
      metalness: 0.15,
      transparent: true,
      opacity: 0.82,
    });
    const inkMat = this.stdMat({ color: '#191d28', roughness: 0.14 });
    const brassMat = this.stdMat({ color: '#c89b48', roughness: 0.26, metalness: 0.82 });

    const bottle = new THREE.Mesh(
      this.geo(new THREE.CylinderGeometry(0.06, 0.085, 0.12, 8)),
      glassMat,
    );
    bottle.position.y = 0.06;
    bottle.castShadow = true;

    const inkCore = new THREE.Mesh(
      this.geo(new THREE.CylinderGeometry(0.048, 0.065, 0.075, 8)),
      inkMat,
    );
    inkCore.position.y = 0.042;

    const neck = new THREE.Mesh(
      this.geo(new THREE.CylinderGeometry(0.038, 0.044, 0.032, 12)),
      brassMat,
    );
    neck.position.y = 0.132;
    g.add(bottle, inkCore, neck);

    if (style === 'quill') {
      const shaftMat = this.stdMat({ color: '#efe9da', roughness: 0.55 });
      const shaftPts = [
        new THREE.Vector3(0, 0.09, 0),
        new THREE.Vector3(0.05, 0.24, -0.03),
        new THREE.Vector3(0.13, 0.42, -0.06),
      ];
      const shaft = new THREE.Mesh(
        this.geo(createTaperedTubeGeometry(shaftPts, 0.008, 0.003, 12, 6)),
        shaftMat,
      );
      shaft.castShadow = true;

      const vaneShape = new THREE.Shape();
      vaneShape.moveTo(0, 0);
      vaneShape.quadraticCurveTo(0.055, 0.08, 0.038, 0.19);
      vaneShape.lineTo(0, 0.24);
      vaneShape.lineTo(-0.028, 0.16);
      vaneShape.quadraticCurveTo(-0.035, 0.07, 0, 0);
      const vaneGeo = this.geo(new THREE.ShapeGeometry(vaneShape, 6));
      const vane = new THREE.Mesh(
        vaneGeo,
        this.stdMat({ color: '#f7f3ea', roughness: 0.68, side: THREE.DoubleSide }),
      );
      vane.position.set(0.04, 0.2, -0.024);
      vane.rotation.set(0.14, 0.32, -0.28);
      g.add(shaft, vane);
    } else {
      const holderMat = this.stdMat({ color: '#6b3b24', roughness: 0.52 });
      const holder = new THREE.Mesh(
        this.geo(
          createTaperedTubeGeometry(
            [new THREE.Vector3(-0.09, 0.02, 0.14), new THREE.Vector3(0.16, 0.035, 0.11)],
            0.011,
            0.006,
            10,
            8,
          ),
        ),
        holderMat,
      );
      holder.castShadow = true;
      const nibShape = new THREE.Shape();
      nibShape.moveTo(0, 0);
      nibShape.lineTo(-0.016, 0.018);
      nibShape.lineTo(-0.004, 0.068);
      nibShape.lineTo(0.004, 0.068);
      nibShape.lineTo(0.016, 0.018);
      nibShape.closePath();
      const nibGeo = this.geo(
        new THREE.ExtrudeGeometry(nibShape, { depth: 0.004, bevelEnabled: false }),
      );
      nibGeo.rotateX(Math.PI / 2);
      nibGeo.rotateZ(Math.PI / 2);
      const nib = new THREE.Mesh(nibGeo, brassMat);
      nib.position.set(-0.088, 0.022, 0.14);
      g.add(holder, nib);
    }

    this.group.add(g);
    return g;
  }

  /**
   * Adds a thrown terracotta/glazed ceramic vessel (pot, amphora, or jug) via LatheGeometry.
   */
  public addTerracottaVessel(
    x: number,
    floorY: number,
    z: number,
    scale = 1,
    variant: 'pot' | 'amphora' | 'jug' = 'pot',
    glazeHex = '#b85c3a',
    trimHex = '#d9b589',
  ): THREE.Group {
    const g = new THREE.Group();
    g.position.set(x, floorY, z);
    g.scale.setScalar(scale);

    const glazeTex = createCanvasTex(this, 128, 128, (ctx, w, h) => {
      ctx.fillStyle = glazeHex;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = trimHex;
      ctx.globalAlpha = 0.72;
      ctx.fillRect(0, h * 0.24, w, h * 0.09);
      ctx.globalAlpha = 0.35;
      ctx.fillRect(0, h * 0.37, w, h * 0.04);
      ctx.globalAlpha = 1;
    });
    const vesselMat = this.stdMat({
      map: glazeTex,
      roughness: variant === 'pot' ? 0.8 : 0.42,
      metalness: 0.05,
    });

    const profile: THREE.Vector2[] =
      variant === 'amphora'
        ? [
            new THREE.Vector2(0, 0),
            new THREE.Vector2(0.14, 0),
            new THREE.Vector2(0.24, 0.24),
            new THREE.Vector2(0.26, 0.44),
            new THREE.Vector2(0.1, 0.62),
            new THREE.Vector2(0.12, 0.74),
            new THREE.Vector2(0.15, 0.78),
            new THREE.Vector2(0.09, 0.78),
            new THREE.Vector2(0.08, 0.6),
          ]
        : variant === 'jug'
          ? [
              new THREE.Vector2(0, 0),
              new THREE.Vector2(0.15, 0),
              new THREE.Vector2(0.23, 0.2),
              new THREE.Vector2(0.21, 0.38),
              new THREE.Vector2(0.11, 0.52),
              new THREE.Vector2(0.13, 0.62),
              new THREE.Vector2(0.09, 0.62),
            ]
          : [
              new THREE.Vector2(0, 0),
              new THREE.Vector2(0.18, 0),
              new THREE.Vector2(0.26, 0.32),
              new THREE.Vector2(0.29, 0.36),
              new THREE.Vector2(0.24, 0.36),
              new THREE.Vector2(0.21, 0.28),
              new THREE.Vector2(0, 0.28),
            ];

    const body = new THREE.Mesh(this.geo(new THREE.LatheGeometry(profile, 24)), vesselMat);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    if (variant === 'amphora' || variant === 'jug') {
      const sides = variant === 'amphora' ? [-1, 1] : [1];
      for (const s of sides) {
        const handle = new THREE.Mesh(
          this.geo(
            createTaperedTubeGeometry(
              [
                new THREE.Vector3(s * 0.11, variant === 'amphora' ? 0.68 : 0.56, 0),
                new THREE.Vector3(s * 0.29, variant === 'amphora' ? 0.62 : 0.52, 0),
                new THREE.Vector3(s * 0.23, variant === 'amphora' ? 0.4 : 0.32, 0),
              ],
              0.022,
              0.02,
              12,
              6,
            ),
          ),
          vesselMat,
        );
        handle.castShadow = true;
        g.add(handle);
      }
    } else {
      const soil = new THREE.Mesh(
        this.geo(new THREE.CylinderGeometry(0.22, 0.2, 0.04, 18)),
        this.stdMat({ color: '#473324', roughness: 0.96 }),
      );
      soil.position.y = 0.29;
      g.add(soil);
    }

    this.group.add(g);
    return g;
  }

  /**
   * Adds a detailed iron/brass storm lantern (either freestanding or hung from a curved post)
   * with corner mullions, tiered cap, glass chamber, and flickering inner flame.
   */
  public addWeatherLantern(
    x: number,
    floorY: number,
    z: number,
    scale = 1,
    options: WeatherLanternOptions = {},
  ): THREE.Group {
    const {
      metalHex = '#2e3238',
      flameHex = '#ffbe55',
      lightIntensity = 0.72,
      postHeight = 0,
      rotY = 0,
    } = options;

    const root = new THREE.Group();
    root.position.set(x, floorY, z);
    root.rotation.y = rotY;
    root.scale.setScalar(scale);

    const metalMat = this.stdMat({ color: metalHex, roughness: 0.42, metalness: 0.68 });
    const glassMat = this.stdMat({
      color: '#fff4dc',
      emissive: flameHex,
      emissiveIntensity: 0.28,
      transparent: true,
      opacity: 0.38,
      roughness: 0.12,
    });

    const lantern = new THREE.Group();
    const base = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.14, 0.17, 0.06, 6)), metalMat);
    base.position.y = 0.03;
    base.castShadow = true;

    const glass = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.115, 0.105, 0.26, 6)), glassMat);
    glass.position.y = 0.19;

    const mullionGeo = this.geo(new THREE.CylinderGeometry(0.011, 0.011, 0.27, 6));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const m = new THREE.Mesh(mullionGeo, metalMat);
      m.position.set(Math.cos(a) * 0.12, 0.19, Math.sin(a) * 0.12);
      lantern.add(m);
    }

    const roof = new THREE.Mesh(this.geo(new THREE.ConeGeometry(0.175, 0.12, 6)), metalMat);
    roof.position.y = 0.37;
    roof.castShadow = true;
    const cap = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.04, 0.055, 0.05, 8)), metalMat);
    cap.position.y = 0.44;
    const ring = new THREE.Mesh(this.geo(new THREE.TorusGeometry(0.032, 0.007, 6, 12)), metalMat);
    ring.position.y = 0.485;

    lantern.add(base, glass, roof, cap, ring);
    this.addFlame(0, 0.12, 0, flameHex, lightIntensity, 0.85, lantern);

    if (postHeight > 0) {
      const plinth = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.13, 0.18, 0.12, 10)), metalMat);
      plinth.position.y = 0.06;
      const crook = new THREE.Mesh(
        this.geo(
          createTaperedTubeGeometry(
            [
              new THREE.Vector3(0, 0.1, 0),
              new THREE.Vector3(0, postHeight * 0.78, 0),
              new THREE.Vector3(0.08, postHeight, 0),
              new THREE.Vector3(0.36, postHeight + 0.05, 0),
              new THREE.Vector3(0.46, postHeight - 0.1, 0),
            ],
            0.042,
            0.02,
            20,
            8,
          ),
        ),
        metalMat,
      );
      crook.castShadow = true;
      root.add(plinth, crook);
      lantern.position.set(0.46, postHeight - 0.62, 0);
      this.swayingObjects.push({ mesh: lantern, phase: x + z, amp: 0.045 });
    }

    root.add(lantern);
    this.group.add(root);
    return root;
  }

  public finalize(): SeasonalDiorama {
    return {
      group: this.group,
      update: (elapsedSec: number) => {
        for (const f of this.animatedFlames) {
          const flicker =
            1 +
            Math.sin(elapsedSec * 9.5 + f.phase) * 0.12 +
            Math.cos(elapsedSec * 15.2 + f.phase * 1.4) * 0.07;
          f.mesh.scale.set(1 + (flicker - 1) * 0.35, flicker, 1 + (flicker - 1) * 0.35);
          f.mesh.rotation.z = Math.sin(elapsedSec * 6.5 + f.phase) * 0.06;
          if (f.light) f.light.intensity = f.baseLightIntensity * flicker;
        }
        for (const s of this.swayingObjects) {
          const base = s.baseRot ?? 0;
          const offset = Math.sin(elapsedSec * 1.35 + s.phase) * s.amp;
          if (s.axis === 'x') s.mesh.rotation.x = base + offset;
          else s.mesh.rotation.z = base + offset;
        }
        for (const fl of this.floatingObjects) {
          fl.mesh.position.y = fl.baseY + Math.sin(elapsedSec * fl.speed + fl.phase) * fl.ampY;
          if (fl.spinY) fl.mesh.rotation.y += fl.spinY * 0.016;
        }
        for (const p of this.pulsingEmissives) {
          p.material.emissiveIntensity =
            p.baseIntensity + Math.sin(elapsedSec * p.speed + p.phase) * p.amp;
        }
        for (const sm of this.shaderMaterials) {
          if (sm.uniforms.uTime) {
            sm.uniforms.uTime.value = elapsedSec;
          }
        }
      },
      dispose: () => {
        for (const g of this.geometries) g.dispose();
        for (const m of this.materials) m.dispose();
        for (const t of this.textures) t.dispose();
        for (const d of this.disposables) d.dispose();
      },
    };
  }
}
