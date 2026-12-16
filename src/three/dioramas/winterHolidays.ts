import * as THREE from 'three';
import {
  createRng,
  createTaperedTubeGeometry,
  DioramaBuilder,
} from './dioramaKit';

/* -------------------------------------------------------------------------- */
/*  Shared Procedural Textures & Botanical / Snow Helpers                     */
/* -------------------------------------------------------------------------- */

function createSnowGrainTexture(seed: number, baseHex: string, sparkleHex: string): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rng = createRng(seed);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 60; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 12 + rng() * 28;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.22)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = sparkleHex;
    for (let i = 0; i < 240; i++) {
      ctx.globalAlpha = 0.25 + rng() * 0.55;
      const s = 1 + rng() * 1.6;
      ctx.fillRect(rng() * size, rng() * size, s, s);
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createOakBarkTexture(seed: number, darkHex: string, ridgeHex: string, mossHex?: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rng = createRng(seed);
    ctx.fillStyle = darkHex;
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = ridgeHex;
      ctx.globalAlpha = 0.16 + rng() * 0.34;
      const x = rng() * 256;
      const y = rng() * 256;
      ctx.fillRect(x, y, 2 + rng() * 5, 22 + rng() * 54);
    }
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = '#120b07';
      ctx.globalAlpha = 0.2 + rng() * 0.3;
      ctx.fillRect(rng() * 256, rng() * 256, 1 + rng() * 2.5, 16 + rng() * 40);
    }
    if (mossHex) {
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = mossHex;
        ctx.globalAlpha = 0.22 + rng() * 0.22;
        ctx.beginPath();
        ctx.arc(rng() * 256, rng() * 256, 4 + rng() * 11, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWoodRingTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rng = createRng(4419);
    const cx = size / 2;
    const cy = size / 2;
    const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, size * 0.5);
    grad.addColorStop(0, '#9c6c3f');
    grad.addColorStop(0.55, '#bd8c58');
    grad.addColorStop(0.84, '#d3a874');
    grad.addColorStop(0.92, '#472c1b');
    grad.addColorStop(1, '#311e12');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    for (let r = 10; r < size * 0.43; r += 6 + rng() * 4) {
      ctx.strokeStyle = 'rgba(72, 42, 20, 0.36)';
      ctx.lineWidth = 1.2 + rng() * 1.4;
      ctx.beginPath();
      for (let a = 0; a <= Math.PI * 2 + 0.2; a += 0.2) {
        const wobble = Math.sin(a * 4 + r * 0.15) * 1.8;
        const px = cx + Math.cos(a) * (r + wobble);
        const py = cy + Math.sin(a) * (r + wobble);
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Subtle natural radial heartwood cracks
    ctx.strokeStyle = 'rgba(42, 22, 10, 0.55)';
    ctx.lineWidth = 1.6;
    for (let c = 0; c < 4; c++) {
      const angle = c * 1.55 + 0.35;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(angle) * size * 0.34, cy + Math.sin(angle) * size * 0.34);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStarfield(
  builder: DioramaBuilder,
  floorY: number,
  count: number,
  seed: number,
  paletteHexes: string[],
): void {
  const rng = createRng(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);

  const palette = paletteHexes.map((hex) => new THREE.Color(hex));

  for (let i = 0; i < count; i++) {
    const theta = rng() * Math.PI * 2;
    const phi = 0.08 + Math.pow(rng(), 0.72) * 1.05; // keeps stars well above horizon
    const rad = 21 + rng() * 6;
    const y = floorY + 2.2 + Math.sin(phi) * rad * 0.72;
    const horizR = Math.cos(phi) * rad;

    positions[i * 3] = Math.cos(theta) * horizR;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(theta) * horizR;

    const col = palette[Math.floor(rng() * palette.length)];
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;

    sizes[i] = 4.5 + rng() * 8.5;
    phases[i] = rng() * Math.PI * 2;
  }

  const geo = builder.geo(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const mat = builder.mat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aPhase;
        uniform float uTime;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = aColor;
          vAlpha = 0.55 + 0.45 * sin(uTime * 1.4 + aPhase);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (18.0 / max(1.0, -mvPos.z));
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec2 p = gl_PointCoord - 0.5;
          float d = length(p) * 2.0;
          float core = exp(-d * d * 7.0);
          float crossRay = exp(-abs(p.x) * 18.0) * exp(-abs(p.y) * 5.0)
                         + exp(-abs(p.y) * 18.0) * exp(-abs(p.x) * 5.0);
          float glow = clamp(core + crossRay * 0.42, 0.0, 1.0);
          if (glow < 0.02) discard;
          gl_FragColor = vec4(vColor, glow * vAlpha);
        }
      `,
    }),
  );
  builder.shaderMaterials.push(mat);

  const stars = new THREE.Points(geo, mat);
  stars.renderOrder = -1;
  builder.group.add(stars);
}

function createDriftAlphaMap(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 14, 128, 128, 124);
    grad.addColorStop(0.0, '#ffffff');
    grad.addColorStop(0.36, '#efefef');
    grad.addColorStop(0.62, '#969696');
    grad.addColorStop(0.84, '#2a2a2a');
    grad.addColorStop(1.0, '#000000');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  return new THREE.CanvasTexture(canvas);
}

function createSmokePuffTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const lobes: [number, number, number, number][] = [
      [64, 64, 54, 0.85],
      [50, 58, 36, 0.45],
      [78, 60, 34, 0.42],
      [62, 48, 34, 0.4],
    ];
    for (const [lx, ly, lr, alpha] of lobes) {
      const grad = ctx.createRadialGradient(lx, ly, 2, lx, ly, lr);
      grad.addColorStop(0, `rgba(228, 235, 240, ${alpha})`);
      grad.addColorStop(0.45, `rgba(218, 226, 232, ${alpha * 0.45})`);
      grad.addColorStop(1, 'rgba(210, 220, 228, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addSnowDrift(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  rx: number,
  ry: number,
  rz: number,
  rotY: number,
  driftMat: THREE.Material,
  seed: number,
): THREE.Mesh {
  const rings = 14;
  const segs = 32;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let ir = 0; ir <= rings; ir++) {
    const frac = ir / rings;
    for (let ia = 0; ia <= segs; ia++) {
      const angle = (ia / segs) * Math.PI * 2;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const perimeterWave = 1 + 0.1 * Math.sin(angle * 3 + seed) + 0.06 * Math.cos(angle * 5 - seed);
      const radialScale = THREE.MathUtils.lerp(1, perimeterWave, frac);

      const vx = cosA * frac * radialScale * rx;
      const vz = sinA * frac * radialScale * rz;
      const bell = Math.pow(Math.cos(frac * Math.PI * 0.5), 1.55);
      const wind = 1 + 0.08 * Math.sin(vx * 2.8 + seed) * Math.cos(vz * 2.3 - seed);
      const vy = bell * wind * ry;

      positions.push(vx, vy, vz);
      uvs.push(0.5 + 0.5 * frac * cosA, 0.5 + 0.5 * frac * sinA);
    }
  }

  for (let ir = 0; ir < rings; ir++) {
    for (let ia = 0; ia < segs; ia++) {
      const a = ir * (segs + 1) + ia;
      const b = (ir + 1) * (segs + 1) + ia;
      const c = (ir + 1) * (segs + 1) + (ia + 1);
      const d = ir * (segs + 1) + (ia + 1);
      indices.push(a, d, b, b, d, c);
    }
  }

  const geo = builder.geo(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const drift = new THREE.Mesh(geo, driftMat);
  drift.position.set(x, floorY + 0.008, z);
  drift.rotation.y = rotY;
  drift.renderOrder = 1;
  drift.receiveShadow = true;
  builder.group.add(drift);
  return drift;
}

function addHollyCluster(
  builder: DioramaBuilder,
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  scale: number,
  rotY: number,
  leafMat: THREE.Material,
  berryMat: THREE.Material,
): void {
  const cluster = new THREE.Group();
  cluster.position.set(x, y, z);
  cluster.rotation.y = rotY;
  cluster.scale.setScalar(scale);

  // Scalloped 5-spined holly leaf silhouette
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.055, 0.035, 0.09, 0.025);
  leafShape.quadraticCurveTo(0.062, 0.075, 0.1, 0.11);
  leafShape.quadraticCurveTo(0.055, 0.14, 0.065, 0.185);
  leafShape.quadraticCurveTo(0.025, 0.195, 0, 0.24);
  leafShape.quadraticCurveTo(-0.025, 0.195, -0.065, 0.185);
  leafShape.quadraticCurveTo(-0.055, 0.14, -0.1, 0.11);
  leafShape.quadraticCurveTo(-0.062, 0.075, -0.09, 0.025);
  leafShape.quadraticCurveTo(-0.055, 0.035, 0, 0);

  const leafGeo = builder.geo(
    new THREE.ExtrudeGeometry(leafShape, {
      depth: 0.008,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 1,
    }),
  );
  // Subtle natural leaf arch along length
  const lpos = leafGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < lpos.count; i++) {
    const ly = lpos.getY(i);
    const lz = lpos.getZ(i);
    lpos.setZ(i, lz + Math.sin(ly * 11) * 0.015);
  }
  leafGeo.computeVertexNormals();

  const leafAngles = [-0.85, 0, 0.85];
  for (let i = 0; i < leafAngles.length; i++) {
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.rotation.x = -Math.PI * 0.36;
    leaf.rotation.z = leafAngles[i];
    leaf.rotation.y = (i - 1) * 0.18;
    leaf.castShadow = true;
    cluster.add(leaf);
  }

  const berryGeo = builder.geo(new THREE.SphereGeometry(0.028, 10, 8));
  const berryOffsets: [number, number, number][] = [
    [-0.022, 0.028, 0.024],
    [0.024, 0.026, 0.02],
    [0.0, 0.046, 0.006],
  ];
  for (const [bx, by, bz] of berryOffsets) {
    const berry = new THREE.Mesh(berryGeo, berryMat);
    berry.position.set(bx, by, bz);
    berry.castShadow = true;
    cluster.add(berry);
  }

  parent.add(cluster);
}

function addPineCone(
  builder: DioramaBuilder,
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  scale: number,
  tiltX: number,
  tiltZ: number,
  coneMat: THREE.Material,
  frostMat: THREE.Material,
): void {
  const cone = new THREE.Group();
  cone.position.set(x, y, z);
  cone.rotation.set(tiltX, 0, tiltZ);
  cone.scale.setScalar(scale);

  const core = new THREE.Mesh(builder.geo(new THREE.ConeGeometry(0.036, 0.14, 8)), coneMat);
  core.position.y = 0.07;
  cone.add(core);

  const scaleGeo = builder.geo(new THREE.BoxGeometry(0.042, 0.036, 0.012));
  const tiers = [
    { y: 0.025, r: 0.044, n: 6, tilt: 0.72 },
    { y: 0.055, r: 0.042, n: 6, tilt: 0.65 },
    { y: 0.085, r: 0.034, n: 5, tilt: 0.56 },
    { y: 0.114, r: 0.022, n: 4, tilt: 0.42 },
  ];
  for (let t = 0; t < tiers.length; t++) {
    const tier = tiers[t];
    for (let k = 0; k < tier.n; k++) {
      const a = (k / tier.n) * Math.PI * 2 + t * 0.55;
      const sc = new THREE.Mesh(scaleGeo, k % 2 === 0 && t > 1 ? frostMat : coneMat);
      sc.position.set(Math.cos(a) * tier.r, tier.y, Math.sin(a) * tier.r);
      sc.rotation.y = -a + Math.PI / 2;
      sc.rotation.x = tier.tilt;
      sc.castShadow = true;
      cone.add(sc);
    }
  }

  parent.add(cone);
}

/* -------------------------------------------------------------------------- */
/*  1. Winter Solstice · Yule Diorama                                         */
/* -------------------------------------------------------------------------- */

function addAuroraBorealis(builder: DioramaBuilder, floorY: number): void {
  const buildCurtain = (
    curvePoints: THREE.Vector3[],
    height: number,
    opacity: number,
    speed: number,
    phaseOffset: number,
  ) => {
    const curve = new THREE.CatmullRomCurve3(curvePoints);
    const segsU = 96;
    const segsV = 16;

    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let iu = 0; iu <= segsU; iu++) {
      const u = iu / segsU;
      const basePt = curve.getPointAt(u);
      for (let iv = 0; iv <= segsV; iv++) {
        const v = iv / segsV;
        positions.push(basePt.x, basePt.y + v * height, basePt.z);
        uvs.push(u, v);
      }
    }

    for (let iu = 0; iu < segsU; iu++) {
      for (let iv = 0; iv < segsV; iv++) {
        const a = iu * (segsV + 1) + iv;
        const b = (iu + 1) * (segsV + 1) + iv;
        const c = (iu + 1) * (segsV + 1) + (iv + 1);
        const d = iu * (segsV + 1) + (iv + 1);
        indices.push(a, b, d, b, c, d);
      }
    }

    const geo = builder.geo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);

    const mat = builder.mat(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        fog: false,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: opacity },
          uSpeed: { value: speed },
          uPhase: { value: phaseOffset },
        },
        vertexShader: `
          uniform float uTime;
          uniform float uSpeed;
          uniform float uPhase;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vec3 pos = position;
            float t = uTime * uSpeed + uPhase;
            float swayWeight = 0.25 + 0.75 * uv.y;
            float wave1 = sin(uv.x * 9.5 + t * 0.85) * 0.85;
            float wave2 = cos(uv.x * 17.0 - t * 0.55) * 0.35;
            pos.z += (wave1 + wave2) * swayWeight;
            pos.x += sin(uv.x * 6.0 - t * 0.4) * 0.28 * swayWeight;
            pos.y += sin(uv.x * 5.0 + t * 0.3) * 0.16 * uv.y;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uOpacity;
          uniform float uSpeed;
          uniform float uPhase;
          varying vec2 vUv;
          void main() {
            float t = uTime * uSpeed + uPhase;
            // Vertical magnetic-field curtain rays
            float drift = sin(vUv.x * 8.0 + t * 0.45) * 0.35;
            float raysA = 0.5 + 0.5 * sin(vUv.x * 46.0 + drift * 6.0 + t * 1.1);
            float raysB = 0.5 + 0.5 * sin(vUv.x * 82.0 - drift * 4.0 - t * 0.75);
            float rays = pow(raysA * 0.65 + raysB * 0.35, 1.35);

            // Soft horizon entry & high upper fade
            float vertFade = smoothstep(0.0, 0.22, vUv.y) * pow(1.0 - vUv.y, 1.38);
            float horizFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);

            // Gold-amber horizon glow rising into shimmering emerald-teal & cool arctic cyan
            vec3 amberGlow = vec3(0.91, 0.64, 0.36);
            vec3 emeraldTeal = vec3(0.31, 0.85, 0.66);
            vec3 arcticMint = vec3(0.54, 0.94, 0.82);

            vec3 col = mix(amberGlow, emeraldTeal, smoothstep(0.03, 0.36, vUv.y));
            col = mix(col, arcticMint, smoothstep(0.48, 0.92, vUv.y));

            float alpha = vertFade * horizFade * (0.34 + 0.66 * rays) * uOpacity;
            gl_FragColor = vec4(col, alpha);
          }
        `,
      }),
    );
    builder.shaderMaterials.push(mat);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 2;
    builder.group.add(mesh);
  };

  // Primary sweeping aurora ribbon across the upper northern sky (y ~ 5..8, z ~ -13..-16)
  buildCurtain(
    [
      new THREE.Vector3(-12.8, floorY + 4.9, -13.2),
      new THREE.Vector3(-6.8, floorY + 5.15, -14.6),
      new THREE.Vector3(0.0, floorY + 5.0, -13.8),
      new THREE.Vector3(6.6, floorY + 5.3, -14.9),
      new THREE.Vector3(12.8, floorY + 4.85, -13.4),
    ],
    3.45,
    0.76,
    0.55,
    0.0,
  );

  // Secondary upper undulating aurora veil slightly further back
  buildCurtain(
    [
      new THREE.Vector3(-11.2, floorY + 5.4, -15.4),
      new THREE.Vector3(-4.2, floorY + 5.65, -15.9),
      new THREE.Vector3(2.8, floorY + 5.5, -15.2),
      new THREE.Vector3(10.8, floorY + 5.35, -15.7),
    ],
    3.1,
    0.46,
    0.42,
    2.1,
  );
}

function createStoneRuneTextures(
  seed: number,
  w = 256,
  h = 256,
  spiralPositions: number[] = [0.5],
): {
  colorTex: THREE.CanvasTexture;
  emissiveTex: THREE.CanvasTexture;
} {
  const cCanvas = document.createElement('canvas');
  cCanvas.width = w;
  cCanvas.height = h;
  const cctx = cCanvas.getContext('2d')!;

  const eCanvas = document.createElement('canvas');
  eCanvas.width = w;
  eCanvas.height = h;
  const ectx = eCanvas.getContext('2d')!;

  const rng = createRng(seed);

  // Weathered dark Nordic granite base
  const grad = cctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#5a6362');
  grad.addColorStop(0.55, '#464f4e');
  grad.addColorStop(1, '#2d3a35');
  cctx.fillStyle = grad;
  cctx.fillRect(0, 0, w, h);

  // Granite mineral speckles & weathering cracks
  for (let i = 0; i < 360; i++) {
    cctx.fillStyle = rng() > 0.5 ? 'rgba(195, 206, 204, 0.14)' : 'rgba(20, 26, 26, 0.22)';
    cctx.fillRect(rng() * w, rng() * h, 1.5 + rng() * 5, 1.5 + rng() * 4);
  }
  // Frosted arctic moss near lower stone half
  for (let i = 0; i < 45; i++) {
    cctx.fillStyle = 'rgba(54, 88, 66, 0.34)';
    cctx.beginPath();
    cctx.arc(rng() * w, h * (0.55 + rng() * 0.45), 6 + rng() * 14, 0, Math.PI * 2);
    cctx.fill();
  }

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  // Carved glowing amber solstice sun-spiral runes
  const drawSolsticeSpiral = (cx: number, cy: number, maxR: number) => {
    const drawOn = (ctx: CanvasRenderingContext2D, stroke: string, width: number) => {
      ctx.save();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';

      // Outer solstice sun-ring with cardinal notches
      ctx.beginPath();
      ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
      ctx.stroke();

      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (maxR * 0.92), cy + Math.sin(a) * (maxR * 0.92));
        ctx.lineTo(cx + Math.cos(a) * (maxR * 1.18), cy + Math.sin(a) * (maxR * 1.18));
        ctx.stroke();
      }

      // Inner Archimedean sun spiral
      ctx.beginPath();
      for (let t = 0; t <= 42; t++) {
        const frac = t / 42;
        const angle = frac * Math.PI * 5.2;
        const r = frac * maxR * 0.72;
        const px = cx + Math.cos(angle) * r;
        const py = cy + Math.sin(angle) * r;
        if (t === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    };

    drawOn(cctx, '#261a10', 5.0);
    drawOn(cctx, '#f2b154', 2.4);
    drawOn(ectx, '#ffaa3b', 3.2);
  };

  const baseR = Math.min(w, h) * 0.14;
  for (const ux of spiralPositions) {
    drawSolsticeSpiral(w * ux, h * (spiralPositions.length > 1 ? 0.5 : 0.42), baseR);
  }

  if (spiralPositions.length === 1) {
    // Vertical Elder Futhark style solstice rune strokes beneath pillar spiral
    const runeY0 = h * 0.66;
    const strokes: [number, number, number, number][] = [
      [w * 0.46, runeY0, w * 0.46, runeY0 + 34],
      [w * 0.46, runeY0 + 8, w * 0.53, runeY0 + 18],
      [w * 0.54, runeY0, w * 0.54, runeY0 + 34],
      [w * 0.49, runeY0 + 22, w * 0.54, runeY0 + 12],
    ];
    for (const [x1, y1, x2, y2] of strokes) {
      cctx.strokeStyle = '#e8a248';
      cctx.lineWidth = 2.2;
      cctx.beginPath();
      cctx.moveTo(x1, y1);
      cctx.lineTo(x2, y2);
      cctx.stroke();

      ectx.strokeStyle = '#ff9d36';
      ectx.lineWidth = 3.0;
      ectx.beginPath();
      ectx.moveTo(x1, y1);
      ectx.lineTo(x2, y2);
      ectx.stroke();
    }
  }

  const colorTex = new THREE.CanvasTexture(cCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  const emissiveTex = new THREE.CanvasTexture(eCanvas);
  emissiveTex.colorSpace = THREE.SRGBColorSpace;
  return { colorTex, emissiveTex };
}

function createSculptedMonolithGeo(
  builder: DioramaBuilder,
  w: number,
  h: number,
  d: number,
  taperTop: number,
  seed: number,
): THREE.BufferGeometry {
  const geo = builder.geo(new THREE.BoxGeometry(w, h, d, 5, 10, 4));
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const normY = (vy + h / 2) / h; // 0 at bottom, 1 at top
    const taper = THREE.MathUtils.lerp(1.06, taperTop, normY);
    const chisel =
      0.03 * Math.sin(normY * 9.0 + vx * 4.5 + seed) +
      0.02 * Math.cos(vz * 5.0 + normY * 6.0);
    // Chamfer corners slightly
    const edgeRound = 1 - 0.08 * Math.pow(Math.abs(vx / (w * 0.5)), 2) * Math.pow(Math.abs(vz / (d * 0.5)), 2);
    pos.setXYZ(
      i,
      vx * taper * edgeRound + chisel * (vx >= 0 ? 1 : -1),
      vy + h / 2,
      vz * taper * edgeRound + chisel * 0.6,
    );
  }
  geo.computeVertexNormals();
  return geo;
}

function addNordicStandingStones(
  builder: DioramaBuilder,
  floorY: number,
  snowMat: THREE.Material,
): void {
  const { colorTex, emissiveTex } = createStoneRuneTextures(90421, 160, 320, [0.5]);
  builder.tex(colorTex);
  builder.tex(emissiveTex);

  const runeStoneMat = builder.stdMat({
    map: colorTex,
    emissive: '#f5a842',
    emissiveMap: emissiveTex,
    emissiveIntensity: 1.35,
    roughness: 0.88,
  });
  builder.pulsingEmissives.push({
    material: runeStoneMat,
    baseIntensity: 1.3,
    amp: 0.35,
    speed: 1.15,
    phase: 0.4,
  });

  const { colorTex: lintelColorTex, emissiveTex: lintelEmissiveTex } = createStoneRuneTextures(
    90427,
    512,
    128,
    [0.24, 0.5, 0.76],
  );
  builder.tex(lintelColorTex);
  builder.tex(lintelEmissiveTex);
  const lintelMat = builder.stdMat({
    map: lintelColorTex,
    emissive: '#f5a842',
    emissiveMap: lintelEmissiveTex,
    emissiveIntensity: 1.35,
    roughness: 0.88,
  });
  builder.pulsingEmissives.push({
    material: lintelMat,
    baseIntensity: 1.3,
    amp: 0.35,
    speed: 1.15,
    phase: 1.1,
  });

  const plainStoneMat = builder.stdMat({
    color: '#4e5857',
    roughness: 0.92,
  });
  const mossMat = builder.stdMat({ color: '#2b4739', roughness: 0.94 });

  // Main Solstice Trilithon Arch behind/left (z ~ -4.2)
  const trilithon = new THREE.Group();
  trilithon.position.set(-2.3, floorY - 0.06, -4.25);
  trilithon.rotation.y = 0.28;

  const pillarGeoL = createSculptedMonolithGeo(builder, 0.56, 2.22, 0.44, 0.78, 1.3);
  const pillarL = new THREE.Mesh(pillarGeoL, runeStoneMat);
  pillarL.position.set(-0.68, 0, 0);
  pillarL.rotation.z = -0.025;
  pillarL.castShadow = true;
  pillarL.receiveShadow = true;

  const pillarGeoR = createSculptedMonolithGeo(builder, 0.54, 2.22, 0.44, 0.76, 3.7);
  const pillarR = new THREE.Mesh(pillarGeoR, runeStoneMat);
  pillarR.position.set(0.68, 0, 0);
  pillarR.rotation.z = 0.02;
  pillarR.castShadow = true;
  pillarR.receiveShadow = true;

  // Heavy horizontal lintel stone resting squarely on both pillars
  const lintelGeo = createSculptedMonolithGeo(builder, 2.18, 0.44, 0.56, 0.94, 5.1);
  const lintel = new THREE.Mesh(lintelGeo, lintelMat);
  lintel.position.set(0, 2.14, 0);
  lintel.castShadow = true;
  lintel.receiveShadow = true;

  // Snow cap sculpted neatly along top of lintel
  const capGeo = builder.geo(new THREE.BoxGeometry(2.04, 0.14, 0.5, 10, 2, 4));
  const cpos = capGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < cpos.count; i++) {
    const vx = cpos.getX(i);
    const vy = cpos.getY(i);
    const vz = cpos.getZ(i);
    if (vy > 0) {
      const crown = 1 - Math.pow(vx / 1.04, 2) * 0.45 - Math.pow(vz / 0.26, 2) * 0.35;
      cpos.setY(i, vy * Math.max(0.15, crown) + 0.02 * Math.sin(vx * 5));
    }
  }
  capGeo.computeVertexNormals();
  const lintelSnow = new THREE.Mesh(capGeo, snowMat);
  lintelSnow.position.set(0, 2.58, 0);
  lintelSnow.receiveShadow = true;

  // Grounding mossy base boulders & snow cushions around pillars
  const mossRockGeo = builder.geo(new THREE.DodecahedronGeometry(0.24, 1));
  const baseRocks: [number, number, number, number][] = [
    [-0.95, 0.12, 0.2, 1.1],
    [-0.4, 0.1, 0.24, 0.85],
    [0.42, 0.1, 0.22, 0.8],
    [0.94, 0.12, 0.18, 1.05],
  ];
  for (let i = 0; i < baseRocks.length; i++) {
    const [rx, ry, rz, sc] = baseRocks[i];
    const rock = new THREE.Mesh(mossRockGeo, i % 2 === 0 ? mossMat : plainStoneMat);
    rock.position.set(rx, ry, rz);
    rock.scale.set(sc * 1.2, sc * 0.65, sc);
    rock.rotation.y = i * 1.2;
    rock.castShadow = true;
    rock.receiveShadow = true;
    trilithon.add(rock);
  }

  // Subtle warm rune light near the trilithon face
  const runeLight = new THREE.PointLight('#f0a84c', 0.85, 4.8, 1.8);
  runeLight.position.set(0, 1.35, 0.65);

  trilithon.add(pillarL, pillarR, lintel, lintelSnow, runeLight);
  builder.group.add(trilithon);

  // Companion standing rune menhir stones curving along the rear stone circle arc
  const menhirs: { x: number; z: number; h: number; w: number; rotY: number; tilt: number }[] = [
    { x: 1.55, z: -4.7, h: 1.72, w: 0.44, rotY: -0.26, tilt: 0.04 },
    { x: 3.15, z: -4.15, h: 1.42, w: 0.38, rotY: -0.45, tilt: -0.05 },
    { x: -4.25, z: -2.65, h: 1.48, w: 0.4, rotY: 0.62, tilt: 0.05 },
  ];
  for (let i = 0; i < menhirs.length; i++) {
    const m = menhirs[i];
    const stoneG = new THREE.Group();
    stoneG.position.set(m.x, floorY - 0.05, m.z);
    stoneG.rotation.y = m.rotY;

    const mono = new THREE.Mesh(
      createSculptedMonolithGeo(builder, m.w, m.h, m.w * 0.72, 0.7, i * 2.7 + 4.2),
      runeStoneMat,
    );
    mono.rotation.z = m.tilt;
    mono.castShadow = true;
    mono.receiveShadow = true;

    const snowCap = new THREE.Mesh(
      builder.geo(new THREE.SphereGeometry(m.w * 0.38, 12, 8)),
      snowMat,
    );
    snowCap.scale.set(1.05, 0.45, 0.85);
    snowCap.position.set(-Math.sin(m.tilt) * m.h, m.h * 0.98, 0);

    stoneG.add(mono, snowCap);
    builder.group.add(stoneG);
  }
}

function addYuleLogHearth(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  snowMat: THREE.Material,
): void {
  const hearth = new THREE.Group();
  hearth.position.set(x, floorY, z);
  hearth.rotation.y = 0.36;

  // Natural dark slate hearth slab grounded at floorY
  const slateMat = builder.stdMat({ color: '#313a39', roughness: 0.9 });
  const slabGeo = builder.geo(new THREE.CylinderGeometry(0.9, 0.98, 0.075, 16));
  const spos = slabGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < spos.count; i++) {
    const vx = spos.getX(i);
    const vz = spos.getZ(i);
    const a = Math.atan2(vz, vx);
    const jag = 1 + 0.06 * Math.sin(a * 5.0) + 0.04 * Math.cos(a * 9.0);
    spos.setX(i, vx * jag);
    spos.setZ(i, vz * jag);
  }
  slabGeo.computeVertexNormals();
  const slab = new THREE.Mesh(slabGeo, slateMat);
  slab.position.y = 0.036;
  slab.receiveShadow = true;
  slab.castShadow = true;
  hearth.add(slab);

  // Ring of rounded hearth cobbles & snow apron
  const cobbleGeo = builder.geo(new THREE.DodecahedronGeometry(0.11, 1));
  const cobbleMat = builder.stdMat({ color: '#46504e', roughness: 0.88 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.2;
    const cob = new THREE.Mesh(cobbleGeo, i % 3 === 0 ? snowMat : cobbleMat);
    cob.position.set(Math.cos(a) * 0.86, 0.04, Math.sin(a) * 0.78);
    cob.scale.set(1.25, 0.58, 0.95);
    cob.rotation.y = a;
    cob.receiveShadow = true;
    hearth.add(cob);
  }

  // Iron cradle chocks holding the oak log securely on the slate
  const ironMat = builder.stdMat({ color: '#222626', roughness: 0.55, metalness: 0.7 });
  for (const cx of [-0.36, 0.36]) {
    const chock = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.08, 0.14, 0.36)), ironMat);
    chock.position.set(cx, 0.12, 0);
    chock.castShadow = true;
    hearth.add(chock);
  }

  // Sculpted Oak Yule Log via createTaperedTubeGeometry + bark texture
  const barkTex = builder.tex(createOakBarkTexture(7182, '#3c2516', '#5e3d28', '#3c543e'));
  const barkMat = builder.stdMat({ map: barkTex, roughness: 0.92 });
  const ringTex = builder.tex(createWoodRingTexture());
  const ringMat = builder.stdMat({ map: ringTex, roughness: 0.84 });

  const logPts = [
    new THREE.Vector3(-0.62, 0.255, 0.04),
    new THREE.Vector3(-0.2, 0.265, -0.02),
    new THREE.Vector3(0.22, 0.262, -0.01),
    new THREE.Vector3(0.62, 0.245, 0.05),
  ];
  const logCurve = new THREE.CatmullRomCurve3(logPts);
  const logGeo = builder.geo(createTaperedTubeGeometry(logPts, 0.205, 0.18, 22, 16));
  const logMesh = new THREE.Mesh(logGeo, barkMat);
  logMesh.castShadow = true;
  logMesh.receiveShadow = true;
  hearth.add(logMesh);

  // Sawn concentric tree-ring end caps aligned seamlessly to log curve tangents
  const addLogEndCap = (t: number, r: number, flipNormal: boolean) => {
    const capGeo = builder.geo(new THREE.CircleGeometry(r, 18));
    const cap = new THREE.Mesh(capGeo, ringMat);
    const p = logCurve.getPointAt(t);
    const tan = logCurve.getTangentAt(t).normalize();
    if (flipNormal) tan.negate();
    cap.position.copy(p);
    cap.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
    hearth.add(cap);
  };
  addLogEndCap(0, 0.203, true);
  addLogEndCap(1, 0.178, false);

  // Forked side branch stub with its own sawn heartwood ring cap
  const stubPts = [
    new THREE.Vector3(-0.18, 0.29, 0.02),
    new THREE.Vector3(-0.34, 0.41, 0.18),
  ];
  const stubMesh = new THREE.Mesh(
    builder.geo(createTaperedTubeGeometry(stubPts, 0.095, 0.072, 10, 12)),
    barkMat,
  );
  stubMesh.castShadow = true;
  hearth.add(stubMesh);
  const stubCap = new THREE.Mesh(builder.geo(new THREE.CircleGeometry(0.071, 14)), ringMat);
  const stubTan = new THREE.Vector3(-0.16, 0.12, 0.16).normalize();
  stubCap.position.copy(stubPts[1]);
  stubCap.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), stubTan);
  hearth.add(stubCap);

  // Three carved brass candle cups mounted cleanly along top saddle of Yule log + beeswax candles
  const brassMat = builder.stdMat({ color: '#d6a44e', roughness: 0.28, metalness: 0.78 });
  const cupPts = [
    new THREE.Vector2(0, -0.025),
    new THREE.Vector2(0.022, -0.025),
    new THREE.Vector2(0.025, 0.005),
    new THREE.Vector2(0.088, 0.022),
    new THREE.Vector2(0.096, 0.044),
    new THREE.Vector2(0.074, 0.046),
    new THREE.Vector2(0.068, 0.022),
    new THREE.Vector2(0, 0.022),
  ];
  const cupGeo = builder.geo(new THREE.LatheGeometry(cupPts, 16));

  const candleSpecs = [
    { t: 0.24, radius: 0.052, height: 0.22, light: 0.35 },
    { t: 0.5, radius: 0.058, height: 0.31, light: 0.75 },
    { t: 0.78, radius: 0.05, height: 0.2, light: 0.35 },
  ];
  for (const spec of candleSpecs) {
    const pt = logCurve.getPointAt(spec.t);
    const logR = THREE.MathUtils.lerp(0.205, 0.18, spec.t);
    const cupY = pt.y + logR * 0.94;

    const cup = new THREE.Mesh(cupGeo, brassMat);
    cup.position.set(pt.x, cupY, pt.z);
    cup.castShadow = true;
    hearth.add(cup);

    const candle = builder.addCandle(
      pt.x,
      cupY + 0.02,
      pt.z,
      spec.radius,
      spec.height,
      '#ebd39b',
      '#ffc252',
      spec.light,
    );
    hearth.add(candle);
  }

  // Scalloped holly leaves, crimson berries, and sculpted pine cones nestled around the Yule log
  const hollyLeafMat = builder.stdMat({ color: '#184b2c', roughness: 0.42 });
  const berryMat = builder.stdMat({ color: '#bf2224', roughness: 0.25, metalness: 0.08 });
  const coneMat = builder.stdMat({ color: '#5c3820', roughness: 0.85 });
  const coneFrostMat = builder.stdMat({ color: '#8f725c', roughness: 0.8 });

  addHollyCluster(builder, hearth, -0.48, 0.14, 0.24, 0.95, 0.4, hollyLeafMat, berryMat);
  addHollyCluster(builder, hearth, 0.02, 0.14, 0.26, 1.08, -0.1, hollyLeafMat, berryMat);
  addHollyCluster(builder, hearth, 0.46, 0.13, 0.22, 0.92, -0.55, hollyLeafMat, berryMat);
  addHollyCluster(builder, hearth, -0.16, 0.39, 0.14, 0.75, 0.25, hollyLeafMat, berryMat);
  addHollyCluster(builder, hearth, 0.24, 0.38, -0.12, 0.78, 2.7, hollyLeafMat, berryMat);

  addPineCone(builder, hearth, -0.3, 0.08, 0.34, 1.0, 1.25, 0.3, coneMat, coneFrostMat);
  addPineCone(builder, hearth, 0.32, 0.08, 0.31, 0.95, 1.3, -0.4, coneMat, coneFrostMat);
  addPineCone(builder, hearth, -0.55, 0.08, -0.22, 0.88, 1.2, 0.8, coneMat, coneFrostMat);

  builder.group.add(hearth);
}

function addFrostedLanternStand(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  snowMat: THREE.Material,
): void {
  const stand = new THREE.Group();
  stand.position.set(x, floorY, z);
  stand.rotation.y = -0.52;

  const woodTex = builder.tex(createOakBarkTexture(3091, '#332419', '#4a3526'));
  const woodMat = builder.stdMat({ map: woodTex, roughness: 0.88 });
  const ironMat = builder.stdMat({ color: '#242929', roughness: 0.5, metalness: 0.7 });
  const frostGlassMat = builder.stdMat({
    color: '#ffe0a8',
    emissive: '#ff9c3d',
    emissiveIntensity: 1.05,
    roughness: 0.35,
    transparent: true,
    opacity: 0.78,
  });

  // Grounded stone & snow anchor collar + timber cross foot
  const baseStone = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.24, 0.3, 0.09, 8)), builder.stdMat({ color: '#454f4d', roughness: 0.9 }));
  baseStone.position.y = 0.045;
  baseStone.receiveShadow = true;
  stand.add(baseStone);

  const footGeo = builder.geo(new THREE.BoxGeometry(0.46, 0.07, 0.09));
  const footA = new THREE.Mesh(footGeo, woodMat);
  footA.position.y = 0.1;
  const footB = new THREE.Mesh(footGeo, woodMat);
  footB.position.y = 0.1;
  footB.rotation.y = Math.PI / 2;
  stand.add(footA, footB);

  // Vertical weathered timber post + diagonal knee brace + cross arm
  const post = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.095, 2.08, 0.095)), woodMat);
  post.position.y = 1.12;
  post.castShadow = true;
  stand.add(post);

  const arm = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.62, 0.085, 0.085)), woodMat);
  arm.position.set(-0.22, 2.12, 0);
  arm.castShadow = true;
  stand.add(arm);

  const brace = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.38, 0.06, 0.06)), woodMat);
  brace.position.set(-0.14, 1.94, 0);
  brace.rotation.z = Math.PI * 0.25;
  stand.add(brace);

  // Snow blanket resting along top of beam arm
  const armSnow = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.6, 0.045, 0.092)), snowMat);
  armSnow.position.set(-0.22, 2.18, 0);
  stand.add(armSnow);

  // Hanging iron hook & ring
  const hookRing = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.032, 0.008, 8, 14)), ironMat);
  hookRing.position.set(-0.46, 2.05, 0);
  stand.add(hookRing);

  // Suspended Nordic frosted wooden hearth lantern
  const lantern = new THREE.Group();
  lantern.position.set(-0.46, 2.03, 0);

  const bailRing = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.028, 0.007, 8, 12)), ironMat);
  bailRing.position.y = -0.02;
  const finialCap = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.02, 0.032, 0.03, 8)), ironMat);
  finialCap.position.y = -0.048;
  lantern.add(bailRing, finialCap);

  const roof = new THREE.Mesh(builder.geo(new THREE.ConeGeometry(0.18, 0.13, 4)), woodMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = -0.11;
  roof.castShadow = true;

  const roofSnow = new THREE.Mesh(builder.geo(new THREE.ConeGeometry(0.16, 0.075, 4)), snowMat);
  roofSnow.rotation.y = Math.PI / 4;
  roofSnow.position.y = -0.085;

  const glassBody = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.18, 0.25, 0.18)), frostGlassMat);
  glassBody.position.y = -0.29;

  // Four carved wooden corner ribs framing the glowing frosted panes
  const ribGeo = builder.geo(new THREE.BoxGeometry(0.026, 0.27, 0.026));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const rib = new THREE.Mesh(ribGeo, woodMat);
      rib.position.set(sx * 0.092, -0.29, sz * 0.092);
      lantern.add(rib);
    }
  }

  const lanternBase = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.22, 0.045, 0.22)), woodMat);
  lanternBase.position.y = -0.43;

  lantern.add(roof, roofSnow, glassBody, lanternBase);
  builder.addFlame(0, -0.355, 0, '#ffaa44', 1.15, 0.85, lantern);
  stand.add(lantern);
  builder.swayingObjects.push({ mesh: lantern, phase: x + z * 1.4, amp: 0.045 });
  builder.group.add(stand);
}

function buildWinterSolsticeDiorama(builder: DioramaBuilder, floorY: number): void {
  const snowTex = builder.tex(createSnowGrainTexture(1221, '#c2d8d5', '#eef8f8'));
  const snowMat = builder.stdMat({
    map: snowTex,
    roughness: 0.72,
    metalness: 0.03,
  });
  const driftAlpha = builder.tex(createDriftAlphaMap());
  const driftMat = builder.stdMat({
    color: '#88a8a3',
    map: snowTex,
    alphaMap: driftAlpha,
    transparent: true,
    depthWrite: false,
    roughness: 0.78,
    metalness: 0.02,
  });

  // Sky & Horizon: Crisp stars, Polar Aurora Borealis ribbon & snowy Nordic pine ridge
  createStarfield(builder, floorY, 220, 202612, ['#e6f7f4', '#a8f0dd', '#ffe0b3', '#ffffff']);
  addAuroraBorealis(builder, floorY);
  builder.addHorizonRidge(floorY, '#0f1c19', 18, 0.9, 2.8, 16);

  // Ground: Freshly drifted winter snow stage + soft-edged sculpted snowy mounds
  builder.addGroundStage(floorY, 'snow', '#1b2b28', '#2a423d', '#98b8b0', 12.5);

  const drifts: [number, number, number, number, number, number][] = [
    [-3.6, 1.4, 1.35, 0.24, 1.05, 0.3],
    [-2.4, -2.9, 1.65, 0.28, 1.25, -0.4],
    [2.9, 1.5, 1.3, 0.22, 1.0, -0.25],
    [3.8, -2.3, 1.75, 0.3, 1.32, 0.5],
    [0.1, -4.6, 1.95, 0.26, 1.25, 0.12],
    [-5.1, -1.6, 1.85, 0.32, 1.38, -0.35],
    [5.2, -4.2, 1.95, 0.34, 1.45, 0.4],
  ];
  drifts.forEach(([dx, dz, rx, ry, rz, rot], i) => {
    addSnowDrift(builder, floorY, dx, dz, rx, ry, rz, rot, driftMat, i * 1.7);
  });

  // Midground: Ancient mossy-frosted Nordic Solstice Standing Stones / Trilithon Arch
  addNordicStandingStones(builder, floorY, snowMat);

  // Midground: Sculpted Snowy Spruce Grove (undecorated Nordic spruce silhouettes)
  const spruces: [number, number, number][] = [
    [-4.9, -1.35, 1.06],
    [-6.1, -3.45, 1.36],
    [-4.35, -5.75, 1.55],
    [-5.55, 1.45, 0.86],
    [4.65, -2.05, 1.12],
    [6.05, -4.15, 1.42],
    [4.05, -5.95, 1.5],
    [5.35, 1.15, 0.9],
    [-0.45, -6.15, 1.25],
  ];
  for (const [tx, tz, sc] of spruces) {
    builder.addPineTree(tx, floorY, tz, sc, {
      snowy: true,
      decorated: false,
      foliageColor: '#173c2e',
    });
  }

  // Foreground Hero Props: Rustic Yule Log Hearth Vignette + Frosted Wooden Lantern Stand
  addYuleLogHearth(builder, floorY, -2.65, 0.85, snowMat);
  addFrostedLanternStand(builder, floorY, 2.75, 0.6, snowMat);

  // Foreground companion amber solstice votive cluster on right-front edge (outside corridor)
  builder.addCandle(2.25, floorY, 1.52, 0.048, 0.18, '#ebd39b', '#ffbc4a', 0.35);
  builder.addCandle(2.42, floorY, 1.66, 0.04, 0.13, '#ebd39b', '#ffbc4a', 0);
}

/* -------------------------------------------------------------------------- */
/*  2. Holiday Lights & Snowfall (Christmas) Diorama                          */
/* -------------------------------------------------------------------------- */

function createTimberWallTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rng = createRng(51225);
    ctx.fillStyle = '#5e3c25';
    ctx.fillRect(0, 0, size, size);

    const rows = 10;
    const rh = size / rows;
    for (let r = 0; r < rows; r++) {
      const shade = Math.floor(rng() * 18) - 9;
      ctx.fillStyle = `rgb(${96 + shade}, ${60 + shade}, ${37 + shade})`;
      ctx.fillRect(0, r * rh + 2, size, rh - 3);
      // Dark chinking seam
      ctx.fillStyle = '#2c1b10';
      ctx.fillRect(0, r * rh, size, 2.2);
      // Wood grain streaks
      ctx.fillStyle = 'rgba(40, 22, 10, 0.25)';
      for (let g = 0; g < 6; g++) {
        ctx.fillRect(rng() * size, r * rh + 4 + rng() * (rh - 8), 28 + rng() * 64, 1.5);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFieldstoneTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rng = createRng(9931);
    ctx.fillStyle = '#3b4240';
    ctx.fillRect(0, 0, size, size);

    const rows = 6;
    const cols = 5;
    const cw = size / cols;
    const ch = size / rows;
    for (let r = 0; r < rows; r++) {
      const off = r % 2 === 0 ? 0 : cw * 0.5;
      for (let c = -1; c <= cols; c++) {
        const v = Math.floor(82 + rng() * 36);
        ctx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 2})`;
        ctx.beginPath();
        ctx.roundRect(c * cw + off + 3, r * ch + 3, cw - 6, ch - 6, 7);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMullionedWindowTexture(): {
  colorTex: THREE.CanvasTexture;
  emissiveTex: THREE.CanvasTexture;
} {
  const size = 128;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const cctx = cCanvas.getContext('2d')!;

  const eCanvas = document.createElement('canvas');
  eCanvas.width = size;
  eCanvas.height = size;
  const ectx = eCanvas.getContext('2d')!;

  const drawGlow = (ctx: CanvasRenderingContext2D) => {
    const grad = ctx.createRadialGradient(size * 0.5, size * 0.6, 6, size * 0.5, size * 0.5, size * 0.72);
    grad.addColorStop(0, '#fff2bd');
    grad.addColorStop(0.55, '#ffb74d');
    grad.addColorStop(1, '#c96828');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Crisp dark wood cross-mullions
    ctx.fillStyle = '#2d1a0f';
    ctx.fillRect(size * 0.46, 0, size * 0.08, size);
    ctx.fillRect(0, size * 0.46, size, size * 0.08);
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#2d1a0f';
    ctx.strokeRect(0, 0, size, size);
  };

  drawGlow(cctx);
  drawGlow(ectx);

  const colorTex = new THREE.CanvasTexture(cCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  const emissiveTex = new THREE.CanvasTexture(eCanvas);
  emissiveTex.colorSpace = THREE.SRGBColorSpace;
  return { colorTex, emissiveTex };
}

function addAlpineWreath(
  builder: DioramaBuilder,
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  radius: number,
  rotY: number,
  pineMat: THREE.Material,
  berryMat: THREE.Material,
  ribbonMat: THREE.Material,
  snowMat: THREE.Material,
): THREE.Group {
  const wreath = new THREE.Group();
  wreath.position.set(x, y, z);
  wreath.rotation.y = rotY;

  const ring = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(radius, radius * 0.3, 10, 20)), pineMat);
  ring.castShadow = true;
  wreath.add(ring);

  // Radial evergreen needle tufts for lush silhouette
  const tuftGeo = builder.geo(new THREE.ConeGeometry(radius * 0.24, radius * 0.52, 6));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const tuft = new THREE.Mesh(tuftGeo, i % 5 === 0 ? snowMat : pineMat);
    tuft.position.set(Math.cos(a) * radius, Math.sin(a) * radius, radius * 0.06);
    tuft.rotation.z = a - Math.PI / 2 + 0.35;
    tuft.rotation.x = 0.25;
    wreath.add(tuft);
  }

  // Crimson holly berries around wreath
  const berryGeo = builder.geo(new THREE.SphereGeometry(radius * 0.1, 8, 6));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const berry = new THREE.Mesh(berryGeo, berryMat);
    berry.position.set(Math.cos(a) * radius * 0.98, Math.sin(a) * radius * 0.98, radius * 0.28);
    wreath.add(berry);
  }

  // Crimson velvet bow mounted cleanly at bottom/top of wreath
  const knot = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(radius * 0.18, 8, 8)), ribbonMat);
  knot.position.set(0, -radius * 0.95, radius * 0.28);
  wreath.add(knot);

  const loopGeo = builder.geo(new THREE.TorusGeometry(radius * 0.25, radius * 0.08, 8, 12));
  for (const side of [-1, 1]) {
    const loop = new THREE.Mesh(loopGeo, ribbonMat);
    loop.position.set(side * radius * 0.24, -radius * 0.92, radius * 0.25);
    loop.rotation.z = side * 0.35;
    wreath.add(loop);

    const tail = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(radius * 0.14, radius * 0.48, radius * 0.04)), ribbonMat);
    tail.position.set(side * radius * 0.14, -radius * 1.24, radius * 0.22);
    tail.rotation.z = side * 0.22;
    wreath.add(tail);
  }

  parent.add(wreath);
  return wreath;
}

function addAlpineWoodenCottage(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  rotY: number,
  snowMat: THREE.Material,
  pineMat: THREE.Material,
  berryMat: THREE.Material,
  ribbonMat: THREE.Material,
): void {
  const cottage = new THREE.Group();
  cottage.position.set(x, floorY, z);
  cottage.rotation.y = rotY;

  const timberTex = builder.tex(createTimberWallTexture());
  const timberMat = builder.stdMat({ map: timberTex, roughness: 0.86 });
  const darkBeamMat = builder.stdMat({ color: '#311d12', roughness: 0.88 });
  const stoneTex = builder.tex(createFieldstoneTexture());
  const stoneMat = builder.stdMat({ map: stoneTex, roughness: 0.92 });
  const shingleMat = builder.stdMat({ color: '#271c19', roughness: 0.9 });
  const brassMat = builder.stdMat({ color: '#e2b85b', roughness: 0.3, metalness: 0.78 });

  const { colorTex: winColorTex, emissiveTex: winEmissiveTex } = createMullionedWindowTexture();
  builder.tex(winColorTex);
  builder.tex(winEmissiveTex);
  const windowMat = builder.stdMat({
    map: winColorTex,
    emissive: '#ffaa44',
    emissiveMap: winEmissiveTex,
    emissiveIntensity: 1.75,
    roughness: 0.28,
  });

  // Grounded dressed stone foundation plinth
  const plinth = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(3.08, 0.24, 2.28)), stoneMat);
  plinth.position.y = 0.06;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  cottage.add(plinth);

  // Main timber cabin walls
  const wallW = 2.8;
  const wallH = 1.56;
  const wallD = 2.0;
  const walls = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(wallW, wallH, wallD)), timberMat);
  walls.position.y = 0.18 + wallH / 2;
  walls.castShadow = true;
  walls.receiveShadow = true;
  cottage.add(walls);

  // Corner timber pilasters for authentic structural joinery
  const postGeo = builder.geo(new THREE.BoxGeometry(0.14, wallH + 0.04, 0.14));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, darkBeamMat);
      post.position.set(sx * (wallW / 2 - 0.02), 0.18 + wallH / 2, sz * (wallD / 2 - 0.02));
      cottage.add(post);
    }
  }

  // Front & back triangular gable end walls
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-wallW / 2, 0);
  gableShape.lineTo(wallW / 2, 0);
  gableShape.lineTo(0, 1.18);
  gableShape.closePath();
  const gableGeo = builder.geo(
    new THREE.ExtrudeGeometry(gableShape, { depth: wallD, bevelEnabled: false }),
  );
  gableGeo.translate(0, 0, -wallD / 2);
  const gableMesh = new THREE.Mesh(gableGeo, timberMat);
  gableMesh.position.y = 0.18 + wallH;
  gableMesh.castShadow = true;
  cottage.add(gableMesh);

  // Steep snow-laden gable roof with overhanging eaves & thick rounded snow blanket
  const roofHalfSpan = wallW / 2 + 0.34;
  const roofPeakY = 1.18;
  const slopeAngle = Math.atan2(roofPeakY, wallW / 2);
  const slopeLen = Math.hypot(roofHalfSpan, roofPeakY * (roofHalfSpan / (wallW / 2))) + 0.08;
  const roofDepth = wallD + 0.58;

  for (const side of [-1, 1]) {
    const roofBoard = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(slopeLen, 0.1, roofDepth)),
      shingleMat,
    );
    const midX = side * (roofHalfSpan * 0.5 - 0.02);
    const midY = 0.18 + wallH + roofPeakY - Math.abs(midX) * Math.tan(slopeAngle) - 0.02;
    roofBoard.position.set(midX, midY, 0);
    roofBoard.rotation.z = -side * slopeAngle;
    roofBoard.castShadow = true;
    roofBoard.receiveShadow = true;
    cottage.add(roofBoard);

    // Sculpted thick snow cap draped cleanly over roof slope
    const snowCapGeo = builder.geo(new THREE.BoxGeometry(slopeLen + 0.04, 0.13, roofDepth + 0.04, 8, 2, 8));
    const spos = snowCapGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < spos.count; i++) {
      const vx = spos.getX(i);
      const vy = spos.getY(i);
      const vz = spos.getZ(i);
      if (vy > 0) {
        spos.setY(i, vy + 0.028 * Math.cos(vx * 3.2) * Math.cos(vz * 2.5));
      }
    }
    snowCapGeo.computeVertexNormals();
    const snowCap = new THREE.Mesh(snowCapGeo, snowMat);
    snowCap.position.set(midX, midY + 0.095, 0);
    snowCap.rotation.z = -side * slopeAngle;
    snowCap.receiveShadow = true;
    cottage.add(snowCap);
  }

  // Snow ridge beam smoothing top apex
  const ridgeSnow = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.11, 0.11, roofDepth + 0.04, 10)),
    snowMat,
  );
  ridgeSnow.rotation.x = Math.PI / 2;
  ridgeSnow.position.set(0, 0.18 + wallH + roofPeakY + 0.12, 0);
  cottage.add(ridgeSnow);

  // Translucent icicles along front and side roof eaves
  const icicleMat = builder.stdMat({
    color: '#dceefa',
    emissive: '#58788a',
    emissiveIntensity: 0.25,
    roughness: 0.12,
    metalness: 0.1,
    transparent: true,
    opacity: 0.85,
  });
  const icicleGeo = builder.geo(new THREE.ConeGeometry(0.022, 0.17, 6));
  const eaveDropY = 0.18 + wallH - Math.tan(slopeAngle) * 0.34 - 0.08;
  for (const side of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      const iz = -roofDepth * 0.42 + (k / 5) * (roofDepth * 0.84);
      const ic = new THREE.Mesh(icicleGeo, icicleMat);
      ic.position.set(side * (roofHalfSpan - 0.05), eaveDropY, iz);
      ic.rotation.x = Math.PI;
      ic.scale.y = 0.75 + (k % 3) * 0.32;
      cottage.add(ic);
    }
  }

  // Fieldstone Chimney rising cleanly through the right roof slope + rising smoke puffs
  const chimX = 0.78;
  const chimZ = -0.35;
  const chimney = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.42, 1.5, 0.42)), stoneMat);
  chimney.position.set(chimX, 0.18 + wallH + 0.85, chimZ);
  chimney.castShadow = true;
  cottage.add(chimney);

  const chimRim = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.5, 0.1, 0.5)), stoneMat);
  chimRim.position.set(chimX, 0.18 + wallH + 1.62, chimZ);
  const chimSnow = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.48, 0.06, 0.48)), snowMat);
  chimSnow.position.set(chimX, 0.18 + wallH + 1.69, chimZ);
  cottage.add(chimRim, chimSnow);

  const smokeTex = builder.tex(createSmokePuffTexture());
  const smokeSpecs: { dx: number; dy: number; dz: number; scale: number; opacity: number; ampY: number }[] = [
    { dx: 0.02, dy: 0.14, dz: 0.0, scale: 0.34, opacity: 0.22, ampY: 0.04 },
    { dx: 0.07, dy: 0.34, dz: -0.02, scale: 0.44, opacity: 0.18, ampY: 0.06 },
    { dx: 0.14, dy: 0.58, dz: -0.05, scale: 0.54, opacity: 0.14, ampY: 0.075 },
    { dx: 0.23, dy: 0.85, dz: -0.08, scale: 0.66, opacity: 0.11, ampY: 0.09 },
    { dx: 0.34, dy: 1.14, dz: -0.11, scale: 0.78, opacity: 0.08, ampY: 0.1 },
  ];
  smokeSpecs.forEach((sp, s) => {
    const spriteMat = builder.mat(
      new THREE.SpriteMaterial({
        map: smokeTex,
        color: '#e2ebf0',
        transparent: true,
        opacity: sp.opacity,
        depthWrite: false,
      }),
    );
    const puff = new THREE.Sprite(spriteMat);
    const baseY = 0.18 + wallH + 1.69 + sp.dy;
    puff.position.set(chimX + sp.dx, baseY, chimZ + sp.dz);
    puff.scale.set(sp.scale, sp.scale * 0.85, 1);
    puff.renderOrder = 2;
    cottage.add(puff);
    builder.floatingObjects.push({
      mesh: puff,
      phase: s * 1.25,
      ampY: sp.ampY,
      speed: 1.05,
      baseY,
    });
  });

  // Front timber door with gable snow canopy + holiday wreath + glowing mullioned windows
  const frontZ = wallD / 2;
  const door = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.54, 1.04, 0.07)), darkBeamMat);
  door.position.set(-0.42, 0.18 + 0.52, frontZ + 0.02);
  cottage.add(door);

  const knob = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.028, 8, 8)), brassMat);
  knob.position.set(-0.22, 0.18 + 0.48, frontZ + 0.07);
  cottage.add(knob);

  const step = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.76, 0.12, 0.34)), stoneMat);
  step.position.set(-0.42, 0.06, frontZ + 0.16);
  cottage.add(step);

  // Miniature wreath mounted right on the front door + pitched door canopy
  const porchCanopy = new THREE.Mesh(builder.geo(new THREE.ConeGeometry(0.48, 0.28, 4)), shingleMat);
  porchCanopy.scale.set(1.25, 0.85, 0.68);
  porchCanopy.rotation.y = Math.PI / 4;
  porchCanopy.position.set(-0.42, 0.18 + 1.18, frontZ + 0.16);
  const canopySnow = new THREE.Mesh(builder.geo(new THREE.ConeGeometry(0.45, 0.14, 4)), snowMat);
  canopySnow.scale.set(1.25, 0.85, 0.68);
  canopySnow.rotation.y = Math.PI / 4;
  canopySnow.position.set(-0.42, 0.18 + 1.24, frontZ + 0.16);
  cottage.add(porchCanopy, canopySnow);

  addAlpineWreath(
    builder,
    cottage,
    -0.42,
    0.18 + 0.68,
    frontZ + 0.07,
    0.15,
    0,
    pineMat,
    berryMat,
    ribbonMat,
    snowMat,
  );

  // Helper to mount framed glowing mullioned window with snow sill
  const addWindow = (wx: number, wy: number, wz: number, rot: number, wSize: number, hSize: number) => {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    wg.rotation.y = rot;

    const frame = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(wSize + 0.1, hSize + 0.1, 0.06)),
      darkBeamMat,
    );
    const pane = new THREE.Mesh(
      builder.geo(new THREE.PlaneGeometry(wSize, hSize)),
      windowMat,
    );
    pane.position.z = 0.033;

    const sill = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(wSize + 0.18, 0.05, 0.12)),
      darkBeamMat,
    );
    sill.position.set(0, -hSize / 2 - 0.05, 0.04);

    const sillSnow = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(wSize + 0.16, 0.04, 0.1)),
      snowMat,
    );
    sillSnow.position.set(0, -hSize / 2 - 0.01, 0.05);

    wg.add(frame, pane, sill, sillSnow);
    cottage.add(wg);
  };

  addWindow(0.62, 0.18 + 0.86, frontZ + 0.02, 0, 0.56, 0.56);
  addWindow(0, 0.18 + wallH + 0.48, frontZ + 0.02, 0, 0.42, 0.42);
  addWindow(-wallW / 2 - 0.02, 0.18 + 0.86, 0.25, -Math.PI / 2, 0.54, 0.52);
  addWindow(-wallW / 2 - 0.02, 0.18 + 0.86, -0.48, -Math.PI / 2, 0.46, 0.48);

  // Cozy golden window spill PointLight illuminating snow outside cottage
  const cozyLight = new THREE.PointLight('#ffb04d', 1.25, 6.2, 1.7);
  cozyLight.position.set(0.2, 0.95, frontZ + 0.75);
  cottage.add(cozyLight);

  builder.group.add(cottage);
}

function addVictorianStreetLamp(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  snowMat: THREE.Material,
  pineMat: THREE.Material,
  berryMat: THREE.Material,
  ribbonMat: THREE.Material,
): void {
  const lamp = new THREE.Group();
  lamp.position.set(x, floorY, z);

  const ironMat = builder.stdMat({
    color: '#1b2024',
    roughness: 0.36,
    metalness: 0.76,
  });
  const graniteMat = builder.stdMat({ color: '#4d5554', roughness: 0.9 });

  // Snow-rimmed octagonal granite curb anchor at floorY
  const curb = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.24, 0.28, 0.12, 8)), graniteMat);
  curb.position.y = 0.04;
  curb.receiveShadow = true;
  lamp.add(curb);

  // Sculpted fluted cast-iron base pedestal & tapered shaft via LatheGeometry
  const postPts = [
    new THREE.Vector2(0.2, 0.08),
    new THREE.Vector2(0.19, 0.16),
    new THREE.Vector2(0.13, 0.22),
    new THREE.Vector2(0.155, 0.42),
    new THREE.Vector2(0.1, 0.56),
    new THREE.Vector2(0.068, 0.64),
    new THREE.Vector2(0.054, 1.48),
    new THREE.Vector2(0.072, 1.54),
    new THREE.Vector2(0.05, 1.6),
    new THREE.Vector2(0.044, 2.28),
    new THREE.Vector2(0.088, 2.34),
    new THREE.Vector2(0.06, 2.38),
  ];
  const shaft = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(postPts, 14)), ironMat);
  shaft.castShadow = true;
  lamp.add(shaft);

  // Radial fluted cast-iron base ribs
  const fluteGeo = builder.geo(new THREE.CylinderGeometry(0.015, 0.022, 0.34, 6));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const flute = new THREE.Mesh(fluteGeo, ironMat);
    flute.position.set(Math.cos(a) * 0.135, 0.36, Math.sin(a) * 0.135);
    flute.rotation.z = Math.cos(a) * 0.12;
    flute.rotation.x = -Math.sin(a) * 0.12;
    lamp.add(flute);
  }

  // Victorian ladder-rest crossbar beneath lantern collar
  const crossBar = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.018, 0.018, 0.54, 8)), ironMat);
  crossBar.rotation.z = Math.PI / 2;
  crossBar.position.y = 2.24;
  lamp.add(crossBar);
  for (const sx of [-0.28, 0.28]) {
    const knob = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.032, 8, 8)), ironMat);
    knob.position.set(sx, 2.24, 0);
    lamp.add(knob);
  }

  // Lush holiday wreath mounted seamlessly onto the post collar at y = 1.55
  const wreathBracket = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.014, 0.014, 0.09, 6)), ironMat);
  wreathBracket.rotation.x = Math.PI / 2;
  wreathBracket.position.set(0, 1.72, 0.055);
  lamp.add(wreathBracket);

  addAlpineWreath(
    builder,
    lamp,
    0,
    1.55,
    0.08,
    0.19,
    -0.25,
    pineMat,
    berryMat,
    ribbonMat,
    snowMat,
  );

  // Hexagonal Frosted-Glass Lantern Head (y = 2.38..3.02)
  const lowerBezel = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.14, 0.08, 0.07, 6)), ironMat);
  lowerBezel.position.y = 2.41;

  const glassMat = builder.stdMat({
    color: '#fff1c9',
    emissive: '#ffcf6b',
    emissiveIntensity: 1.95,
    roughness: 0.25,
  });
  const glassPane = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.21, 0.14, 0.34, 6)), glassMat);
  glassPane.position.y = 2.61;

  // 6 iron corner ribs aligned accurately to CylinderGeometry(..., 6) corner vertices (sin a, cos a)
  const upVec = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const pBot = new THREE.Vector3(Math.sin(a) * 0.142, 2.44, Math.cos(a) * 0.142);
    const pTop = new THREE.Vector3(Math.sin(a) * 0.212, 2.78, Math.cos(a) * 0.212);
    const segDir = pTop.clone().sub(pBot);
    const rib = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(0.012, 0.01, segDir.length() + 0.02, 6)),
      ironMat,
    );
    rib.position.copy(pBot).addScaledVector(segDir, 0.5);
    rib.quaternion.setFromUnitVectors(upVec, segDir.normalize());
    lamp.add(rib);
  }

  const roofCap = new THREE.Mesh(builder.geo(new THREE.ConeGeometry(0.27, 0.18, 6)), ironMat);
  roofCap.position.y = 2.86;
  roofCap.castShadow = true;

  const roofSnow = new THREE.Mesh(builder.geo(new THREE.ConeGeometry(0.24, 0.1, 6)), snowMat);
  roofSnow.position.y = 2.9;

  const finial = new THREE.Mesh(builder.geo(new THREE.ConeGeometry(0.032, 0.13, 8)), ironMat);
  finial.position.y = 3.01;

  const lampLight = new THREE.PointLight('#ffca6e', 1.45, 6.2, 1.65);
  lampLight.position.y = 2.62;

  lamp.add(lowerBezel, glassPane, roofCap, roofSnow, finial, lampLight);
  builder.group.add(lamp);
}

function createCandyCaneStripeTex(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f8f4ee';
  ctx.fillRect(0, 0, 64, 64);
  ctx.strokeStyle = '#c92026';
  ctx.lineWidth = 14;
  for (let i = -64; i < 128; i += 28) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 64, 64);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addClassicWoodenSleigh(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  rotY: number,
): void {
  const sleigh = new THREE.Group();
  sleigh.position.set(x, floorY, z);
  sleigh.rotation.y = rotY;

  const brassMat = builder.stdMat({ color: '#dfb152', roughness: 0.25, metalness: 0.84 });
  const crimsonMat = builder.stdMat({ color: '#9e1920', roughness: 0.34, metalness: 0.1 });
  const walnutMat = builder.stdMat({ color: '#472a19', roughness: 0.8 });
  const velvetMat = builder.stdMat({ color: '#701822', roughness: 0.88 });
  const ropeMat = builder.stdMat({ color: '#e6c06e', roughness: 0.5, metalness: 0.35 });

  // Curved Brass Runners (left & right) grounded cleanly on floorY
  const runnerPtsBase = [
    new THREE.Vector3(0, 0.022, -0.72),
    new THREE.Vector3(0, 0.022, 0.38),
    new THREE.Vector3(0, 0.14, 0.68),
    new THREE.Vector3(0, 0.36, 0.78),
    new THREE.Vector3(0, 0.46, 0.62),
    new THREE.Vector3(0, 0.35, 0.54),
  ];

  for (const sx of [-0.34, 0.34]) {
    const pts = runnerPtsBase.map((p) => new THREE.Vector3(sx, p.y, p.z));
    const runnerGeo = builder.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, 0.022, 8, false));
    const runner = new THREE.Mesh(runnerGeo, brassMat);
    runner.castShadow = true;
    sleigh.add(runner);

    // 3 angled brass support stanchions anchoring runner cleanly to sleigh underside
    for (const sz of [-0.46, 0.0, 0.42]) {
      const strut = new THREE.Mesh(
        builder.geo(createTaperedTubeGeometry(
          [
            new THREE.Vector3(sx, 0.03, sz),
            new THREE.Vector3(sx * 0.92, 0.21, sz * 0.96),
          ],
          0.017,
          0.014,
          6,
          6,
        )),
        brassMat,
      );
      strut.castShadow = true;
      sleigh.add(strut);
    }
  }

  // Front brass crossbar between runner scrolls
  const frontBar = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.016, 0.016, 0.68, 8)), brassMat);
  frontBar.rotation.z = Math.PI / 2;
  frontBar.position.set(0, 0.36, 0.76);
  sleigh.add(frontBar);

  // Curved Crimson Sleigh Side Panels via ExtrudeGeometry (2D in XY -> rotateY(-PI/2) so +X maps to +Z)
  const sideShape = new THREE.Shape();
  sideShape.moveTo(-0.56, 0.19);
  sideShape.lineTo(0.46, 0.19);
  sideShape.quadraticCurveTo(0.68, 0.24, 0.64, 0.54); // sweeping curved front dash
  sideShape.quadraticCurveTo(0.56, 0.58, 0.44, 0.42);
  sideShape.quadraticCurveTo(0.18, 0.28, -0.08, 0.35); // waist dip
  sideShape.quadraticCurveTo(-0.34, 0.44, -0.58, 0.68); // high graceful backrest curve
  sideShape.quadraticCurveTo(-0.68, 0.65, -0.56, 0.19);

  const sideGeo = builder.geo(
    new THREE.ExtrudeGeometry(sideShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    }),
  );
  sideGeo.translate(0, 0, -0.018);
  sideGeo.rotateY(-Math.PI / 2);

  // Continuous brass upper-rail molding tracing the exact top edge of the sleigh side profile
  const trimPts = [
    new THREE.Vector3(0, 0.675, -0.575),
    new THREE.Vector3(0, 0.475, -0.34),
    new THREE.Vector3(0, 0.35, -0.08),
    new THREE.Vector3(0, 0.33, 0.18),
    new THREE.Vector3(0, 0.42, 0.44),
    new THREE.Vector3(0, 0.54, 0.635),
  ];

  for (const sx of [-0.32, 0.32]) {
    const panel = new THREE.Mesh(sideGeo, crimsonMat);
    panel.position.x = sx;
    panel.castShadow = true;
    panel.receiveShadow = true;
    sleigh.add(panel);

    const trim = new THREE.Mesh(
      builder.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trimPts.map((p) => new THREE.Vector3(sx, p.y, p.z))), 28, 0.014, 6, false)),
      brassMat,
    );
    sleigh.add(trim);
  }

  // Walnut slatted floor deck, forward-leaning curved front dashboard, contoured backrest & bench seat
  const floorDeck = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.64, 0.045, 1.04)), walnutMat);
  floorDeck.position.set(0, 0.205, -0.04);
  floorDeck.receiveShadow = true;
  sleigh.add(floorDeck);

  const frontDash = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.62, 0.36, 0.045)), crimsonMat);
  frontDash.position.set(0, 0.36, 0.54);
  frontDash.rotation.x = 0.46;
  frontDash.castShadow = true;
  sleigh.add(frontDash);

  const backRest = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.62, 0.48, 0.045)), crimsonMat);
  backRest.position.set(0, 0.43, -0.57);
  backRest.rotation.x = -0.14;
  backRest.castShadow = true;
  sleigh.add(backRest);

  const seatBench = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.62, 0.05, 0.28)), walnutMat);
  seatBench.position.set(0, 0.32, 0.14);
  sleigh.add(seatBench);

  // Overflowing Velvet Toy Sack nestled securely inside the rear cargo bed
  const sackPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.24, 0.02),
    new THREE.Vector2(0.27, 0.18),
    new THREE.Vector2(0.22, 0.36),
    new THREE.Vector2(0.11, 0.46),
    new THREE.Vector2(0.18, 0.56),
    new THREE.Vector2(0.15, 0.58),
    new THREE.Vector2(0.0, 0.44),
  ];
  const sackGeo = builder.geo(new THREE.LatheGeometry(sackPts, 18));
  const spos = sackGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < spos.count; i++) {
    const vx = spos.getX(i);
    const vy = spos.getY(i);
    const vz = spos.getZ(i);
    const a = Math.atan2(vz, vx);
    const fold = 1 + 0.08 * Math.sin(a * 6 + vy * 5);
    spos.setXYZ(i, vx * fold, vy, vz * fold);
  }
  sackGeo.computeVertexNormals();

  const sack = new THREE.Mesh(sackGeo, velvetMat);
  sack.position.set(-0.02, 0.22, -0.24);
  sack.rotation.x = -0.14;
  sack.castShadow = true;
  sleigh.add(sack);

  const sackTie = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.115, 0.016, 8, 16)), ropeMat);
  sackTie.rotation.x = Math.PI / 2 - 0.14;
  sackTie.position.set(-0.02, 0.67, -0.3);
  sleigh.add(sackTie);

  // Peppermint candy cane & mini wrapped gift peeking out of the velvet sack
  const caneTex = builder.tex(createCandyCaneStripeTex());
  const caneMat = builder.stdMat({ map: caneTex, roughness: 0.32 });
  const caneCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.06, 0.62, -0.26),
    new THREE.Vector3(0.1, 0.88, -0.24),
    new THREE.Vector3(0.15, 0.94, -0.22),
    new THREE.Vector3(0.2, 0.89, -0.21),
  ]);
  const cane = new THREE.Mesh(builder.geo(new THREE.TubeGeometry(caneCurve, 18, 0.018, 8, false)), caneMat);
  sleigh.add(cane);

  const miniGift = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.16, 0.16, 0.16)), ropeMat);
  miniGift.position.set(-0.1, 0.72, -0.26);
  miniGift.rotation.set(0.25, 0.4, -0.2);
  sleigh.add(miniGift);

  builder.group.add(sleigh);
}

function createKnittedScarfTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const stripes = ['#b82328', '#f2eadc', '#1e5737', '#b82328', '#f2eadc'];
  const sh = size / stripes.length;
  for (let i = 0; i < stripes.length; i++) {
    ctx.fillStyle = stripes[i];
    ctx.fillRect(0, i * sh, size, sh);
  }
  // Subtle knit stitch weave
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let y = 0; y < size; y += 6) {
    for (let x = 0; x < size; x += 8) {
      ctx.fillRect(x + ((y / 6) % 2) * 3, y, 3, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addStorybookSnowman(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  rotY: number,
  snowMat: THREE.Material,
  pineMat: THREE.Material,
  berryMat: THREE.Material,
  ribbonMat: THREE.Material,
): void {
  const man = new THREE.Group();
  man.position.set(x, floorY, z);
  man.rotation.y = rotY;

  const coalMat = builder.stdMat({ color: '#17191c', roughness: 0.92 });
  const carrotMat = builder.stdMat({ color: '#e86e1b', roughness: 0.56 });
  const twigMat = builder.stdMat({ color: '#462c1c', roughness: 0.92 });
  const feltMat = builder.stdMat({ color: '#1b1d22', roughness: 0.88 });
  const scarfTex = builder.tex(createKnittedScarfTexture());
  const scarfMat = builder.stdMat({ map: scarfTex, roughness: 0.86 });
  const fringeMat = builder.stdMat({ color: '#f2eadc', roughness: 0.86 });

  // Grounding snow collar apron (soft opaque transition under lower snow sphere)
  const baseApron = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.42, 18, 10)), snowMat);
  baseApron.scale.set(1.06, 0.18, 1.06);
  baseApron.position.y = 0.01;
  baseApron.receiveShadow = true;
  man.add(baseApron);

  // Three tightly overlapping organic snow spheres (zero floating gap)
  const lower = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.38, 24, 18)), snowMat);
  lower.scale.set(1.06, 0.92, 1.06);
  lower.position.y = 0.31;
  lower.castShadow = true;
  lower.receiveShadow = true;

  const torso = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.28, 22, 16)), snowMat);
  torso.scale.set(1.03, 0.94, 1.03);
  torso.position.y = 0.74;
  torso.castShadow = true;
  torso.receiveShadow = true;

  const head = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.205, 22, 16)), snowMat);
  head.scale.set(1.0, 0.96, 1.0);
  head.position.y = 1.11;
  head.castShadow = true;
  head.receiveShadow = true;
  man.add(lower, torso, head);

  // Draped knitted striped scarf: neck ring + knot + contoured chest tail + yarn fringes
  const neckRing = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.185, 0.048, 12, 24)), scarfMat);
  neckRing.rotation.x = Math.PI / 2;
  neckRing.position.y = 0.935;
  neckRing.castShadow = true;
  man.add(neckRing);

  const scarfKnot = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.056, 10, 10)), scarfMat);
  scarfKnot.scale.set(1.2, 0.95, 0.85);
  scarfKnot.position.set(0.1, 0.92, 0.17);
  man.add(scarfKnot);

  // Smooth contoured flat scarf ribbon tail hugging the outer torso curve
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.095, 0.92, 0.195),
    new THREE.Vector3(0.125, 0.81, 0.285),
    new THREE.Vector3(0.138, 0.69, 0.292),
    new THREE.Vector3(0.13, 0.56, 0.322),
  ]);
  const tailSegs = 16;
  const tailPositions: number[] = [];
  const tailNormals: number[] = [];
  const tailUvs: number[] = [];
  const tailIndices: number[] = [];
  const ribbonRadSegs = 10;
  const refX = new THREE.Vector3(1, 0, 0);
  for (let i = 0; i <= tailSegs; i++) {
    const u = i / tailSegs;
    const cp = tailCurve.getPointAt(u);
    const T = tailCurve.getTangentAt(u).normalize();
    const outDir = new THREE.Vector3().crossVectors(T, refX).normalize();
    const widthDir = new THREE.Vector3().crossVectors(outDir, T).normalize();
    const halfW = THREE.MathUtils.lerp(0.042, 0.056, u);
    const halfT = 0.013;
    for (let j = 0; j <= ribbonRadSegs; j++) {
      const a = (j / ribbonRadSegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const offX = widthDir.x * ca * halfW + outDir.x * sa * halfT;
      const offY = widthDir.y * ca * halfW + outDir.y * sa * halfT;
      const offZ = widthDir.z * ca * halfW + outDir.z * sa * halfT;
      tailPositions.push(cp.x + offX, cp.y + offY, cp.z + offZ);
      const nVec = new THREE.Vector3(
        widthDir.x * ca / halfW + outDir.x * sa / halfT,
        widthDir.y * ca / halfW + outDir.y * sa / halfT,
        widthDir.z * ca / halfW + outDir.z * sa / halfT,
      ).normalize();
      tailNormals.push(nVec.x, nVec.y, nVec.z);
      tailUvs.push(j / ribbonRadSegs, u);
    }
  }
  for (let i = 0; i < tailSegs; i++) {
    for (let j = 0; j < ribbonRadSegs; j++) {
      const a = (ribbonRadSegs + 1) * i + j;
      const b = (ribbonRadSegs + 1) * (i + 1) + j;
      const c = (ribbonRadSegs + 1) * (i + 1) + (j + 1);
      const d = (ribbonRadSegs + 1) * i + (j + 1);
      tailIndices.push(a, d, b, b, d, c);
    }
  }
  const tailGeo = builder.geo(new THREE.BufferGeometry());
  tailGeo.setAttribute('position', new THREE.Float32BufferAttribute(tailPositions, 3));
  tailGeo.setAttribute('normal', new THREE.Float32BufferAttribute(tailNormals, 3));
  tailGeo.setAttribute('uv', new THREE.Float32BufferAttribute(tailUvs, 2));
  tailGeo.setIndex(tailIndices);
  const scarfTail = new THREE.Mesh(tailGeo, scarfMat);
  scarfTail.castShadow = true;
  man.add(scarfTail);

  // Fringe tassels anchored directly to end of hanging scarf tail
  const fringeGeo = builder.geo(new THREE.CylinderGeometry(0.005, 0.004, 0.055, 5));
  for (let f = -2; f <= 2; f++) {
    const fringe = new THREE.Mesh(fringeGeo, fringeMat);
    fringe.position.set(0.13 + f * 0.02, 0.532, 0.325);
    fringe.rotation.x = 0.2;
    man.add(fringe);
  }

  // Faceted coal eyes, curved coal mouth smile & chest coal buttons embedded flush in snow
  const coalGeo = builder.geo(new THREE.DodecahedronGeometry(0.021, 0));
  for (const ex of [-0.072, 0.072]) {
    const eye = new THREE.Mesh(coalGeo, coalMat);
    eye.position.set(ex, 1.165, 0.178);
    eye.scale.set(1.05, 1.15, 0.75);
    man.add(eye);
  }

  // Curved 5-pebble coal smile
  const smileGeo = builder.geo(new THREE.DodecahedronGeometry(0.013, 0));
  for (let i = -2; i <= 2; i++) {
    const sx = i * 0.036;
    const sy = 1.045 + (i * i) * 0.008;
    const sz = Math.sqrt(Math.max(0.01, 0.192 * 0.192 - sx * sx)) * 0.98;
    const pebble = new THREE.Mesh(smileGeo, coalMat);
    pebble.position.set(sx, sy, sz);
    man.add(pebble);
  }

  // 3 larger coal buttons down the torso/base below the scarf
  const btnGeo = builder.geo(new THREE.DodecahedronGeometry(0.026, 0));
  const btnPositions: [number, number, number][] = [
    [0, 0.78, 0.272],
    [0, 0.64, 0.268],
    [0, 0.44, 0.365],
  ];
  for (const [bx, by, bz] of btnPositions) {
    const btn = new THREE.Mesh(btnGeo, coalMat);
    btn.position.set(bx, by, bz);
    btn.scale.set(1.0, 1.0, 0.75);
    man.add(btn);
  }

  // Tapered sculpted carrot nose anchored cleanly inside face center
  const carrotPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.034, 0.01),
    new THREE.Vector2(0.026, 0.08),
    new THREE.Vector2(0.014, 0.15),
    new THREE.Vector2(0.0, 0.21),
  ];
  const nose = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(carrotPts, 10)), carrotMat);
  nose.rotation.x = Math.PI / 2 - 0.1;
  nose.position.set(0, 1.11, 0.165);
  nose.castShadow = true;
  man.add(nose);

  // Forked twig arms securely anchored deep inside torso sides
  for (const side of [-1, 1]) {
    const armPts = [
      new THREE.Vector3(side * 0.19, 0.78, 0.01),
      new THREE.Vector3(side * 0.38, 0.83, 0.05),
      new THREE.Vector3(side * 0.54, 0.93 + (side > 0 ? 0.05 : -0.02), 0.11),
    ];
    const arm = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(armPts, 0.022, 0.011, 10, 6)),
      twigMat,
    );
    arm.castShadow = true;
    man.add(arm);

    const wrist = armPts[2];
    const forks = [
      new THREE.Vector3(wrist.x + side * 0.09, wrist.y + 0.08, wrist.z + 0.03),
      new THREE.Vector3(wrist.x + side * 0.11, wrist.y - 0.02, wrist.z + 0.05),
      new THREE.Vector3(wrist.x + side * 0.05, wrist.y + 0.09, wrist.z - 0.04),
    ];
    for (const tip of forks) {
      const twig = new THREE.Mesh(
        builder.geo(createTaperedTubeGeometry([wrist, tip], 0.009, 0.004, 6, 5)),
        twigMat,
      );
      man.add(twig);
    }
  }

  // Proper felt top hat with red ribbon band & holly sprig tilted jauntily on head
  const hat = new THREE.Group();
  hat.position.set(0.018, 1.255, 0);
  hat.rotation.z = -0.11;

  const hatPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.255, 0.018),
    new THREE.Vector2(0.265, 0.032),
    new THREE.Vector2(0.165, 0.038),
    new THREE.Vector2(0.162, 0.11),
    new THREE.Vector2(0.188, 0.25),
    new THREE.Vector2(0.172, 0.27),
    new THREE.Vector2(0.0, 0.268),
  ];
  const hatMesh = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(hatPts, 22)), feltMat);
  hatMesh.castShadow = true;
  hat.add(hatMesh);

  const hatBand = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.169, 0.166, 0.048, 22, 1, true)),
    ribbonMat,
  );
  hatBand.position.y = 0.064;
  hat.add(hatBand);

  const hatSnowRing = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.215, 0.018, 8, 20)), snowMat);
  hatSnowRing.rotation.x = Math.PI / 2;
  hatSnowRing.position.y = 0.036;
  hat.add(hatSnowRing);

  const berry = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.018, 8, 6)), berryMat);
  berry.position.set(0.14, 0.074, 0.095);
  const hatLeaf = new THREE.Mesh(builder.geo(new THREE.ConeGeometry(0.028, 0.07, 4)), pineMat);
  hatLeaf.position.set(0.15, 0.088, 0.075);
  hatLeaf.rotation.set(0.3, 0, -0.8);
  hat.add(berry, hatLeaf);

  man.add(hat);
  builder.group.add(man);
}

function addCobblestonePath(
  builder: DioramaBuilder,
  floorY: number,
  driftMat: THREE.Material,
): void {
  const cobbleMat = builder.stdMat({ color: '#5c6466', roughness: 0.88 });
  const cobbleDarkMat = builder.stdMat({ color: '#474f52', roughness: 0.92 });
  const rng = createRng(1225);

  const pathCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(4.15, floorY + 0.016, -3.95),
    new THREE.Vector3(3.45, floorY + 0.016, -2.55),
    new THREE.Vector3(2.85, floorY + 0.016, -1.55),
    new THREE.Vector3(1.85, floorY + 0.016, -2.25),
    new THREE.Vector3(0.4, floorY + 0.016, -2.75),
    new THREE.Vector3(-1.35, floorY + 0.016, -2.72),
    new THREE.Vector3(-2.75, floorY + 0.016, -1.85),
  ]);

  const stoneGeo = builder.geo(new THREE.CylinderGeometry(0.18, 0.21, 0.036, 7));
  const steps = 26;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const pt = pathCurve.getPointAt(u);
    const tan = pathCurve.getTangentAt(u);
    const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize();

    for (const lane of [-0.14, 0.14]) {
      const stone = new THREE.Mesh(stoneGeo, rng() > 0.45 ? cobbleMat : cobbleDarkMat);
      stone.position.copy(pt).addScaledVector(side, lane + (rng() - 0.5) * 0.06);
      stone.rotation.y = rng() * Math.PI;
      stone.scale.set(0.85 + rng() * 0.3, 1, 0.72 + rng() * 0.25);
      stone.receiveShadow = true;
      builder.group.add(stone);
    }

    if (i % 4 === 0) {
      const sideOffset = (i % 8 === 0 ? 1 : -1) * 0.38;
      addSnowDrift(
        builder,
        floorY,
        pt.x + side.x * sideOffset,
        pt.z + side.z * sideOffset,
        0.34,
        0.065,
        0.26,
        rng() * Math.PI,
        driftMat,
        i * 1.3,
      );
    }
  }
}

function buildChristmasDiorama(builder: DioramaBuilder, floorY: number): void {
  const snowTex = builder.tex(createSnowGrainTexture(1225, '#e8f1f5', '#ffffff'));
  const snowMat = builder.stdMat({
    map: snowTex,
    roughness: 0.65,
    metalness: 0.02,
  });
  const driftAlpha = builder.tex(createDriftAlphaMap());
  const driftMat = builder.stdMat({
    color: '#c8d6dc',
    map: snowTex,
    alphaMap: driftAlpha,
    transparent: true,
    depthWrite: false,
    roughness: 0.72,
    metalness: 0.02,
  });
  const pineMat = builder.stdMat({ color: '#1a4a33', roughness: 0.84 });
  const berryMat = builder.stdMat({ color: '#c92528', roughness: 0.25 });
  const ribbonMat = builder.stdMat({ color: '#bd2127', roughness: 0.32, metalness: 0.22 });

  // Sky & Horizon: Crisp winter night stars, distant pine ridge & warm alpine cottage
  createStarfield(builder, floorY, 240, 12250, ['#ffffff', '#fff2d1', '#cfe6ff', '#ffe0a8']);
  builder.addHorizonRidge(floorY, '#14221d', 18, 0.9, 2.8, 15);
  addAlpineWoodenCottage(builder, floorY, 4.8, -5.2, -0.48, snowMat, pineMat, berryMat, ribbonMat);

  // Ground: Fresh snow clearing with cobblestone walkway + soft-faded snowdrifts around tree bases
  builder.addGroundStage(floorY, 'snow', '#23332d', '#cfdce0', '#ffffff', 12.5);
  addCobblestonePath(builder, floorY, driftMat);

  const treeDrifts: [number, number, number, number, number, number][] = [
    [-4.2, -2.2, 1.55, 0.24, 1.42, 0.2],
    [-2.6, -4.5, 1.38, 0.22, 1.25, -0.3],
    [2.15, -4.3, 1.42, 0.24, 1.32, 0.4],
    [6.6, -3.7, 1.65, 0.28, 1.48, -0.25],
    [4.8, -5.2, 2.35, 0.24, 2.0, -0.48],
    [-2.75, 0.85, 1.45, 0.16, 1.25, 0.78],
    [2.65, 0.95, 1.25, 0.18, 1.12, -0.2],
  ];
  treeDrifts.forEach(([dx, dz, rx, ry, rz, rot], i) => {
    addSnowDrift(builder, floorY, dx, dz, rx, ry, rz, rot, driftMat, i * 2.1 + 3.0);
  });

  // Midground: Richly decorated Evergreen Christmas Trees + snowy companion pines
  const decoratedTrees: [number, number, number][] = [
    [-4.2, -2.2, 1.36],
    [-2.6, -4.5, 1.15],
    [2.15, -4.3, 1.22],
    [6.65, -3.75, 1.28],
  ];
  for (const [tx, tz, sc] of decoratedTrees) {
    builder.addPineTree(tx, floorY, tz, sc, {
      snowy: true,
      decorated: true,
      ornamentColors: ['#c92d29', '#eabf58', '#f5f2ea'],
      lightColor: '#ffd778',
      foliageColor: '#1a4a33',
    });
  }

  const snowyPines: [number, number, number][] = [
    [-6.0, -3.85, 1.44],
    [-5.1, -5.9, 1.54],
    [-4.95, 1.25, 0.92],
    [-0.45, -6.15, 1.24],
    [7.2, -6.05, 1.46],
    [5.55, 0.95, 0.9],
  ];
  for (const [tx, tz, sc] of snowyPines) {
    builder.addPineTree(tx, floorY, tz, sc, {
      snowy: true,
      decorated: false,
      foliageColor: '#173e2c',
    });
  }

  // Hero Props: Victorian Street Lamp Post, Classic Wooden Sleigh + Wrapped Gifts, Storybook Snowman
  addVictorianStreetLamp(builder, floorY, 2.85, -0.75, snowMat, pineMat, berryMat, ribbonMat);
  addClassicWoodenSleigh(builder, floorY, -2.75, 0.85, 0.78);
  addStorybookSnowman(builder, floorY, 2.45, 0.95, -0.45, snowMat, pineMat, berryMat, ribbonMat);

  // Sculpted wrapped gift boxes around the sleigh and festive edge (keeping corridor |x| < 1.85 open)
  builder.addGiftBox(-3.45, floorY, 1.28, 0.36, 0.32, 0.34, '#b82528', '#e8c05b', 0.32);
  builder.addGiftBox(-2.18, floorY, 1.52, 0.3, 0.24, 0.28, '#1d5439', '#cf2b2e', -0.28);
  builder.addGiftBox(-3.32, floorY, 0.14, 0.28, 0.28, 0.28, '#f0e9da', '#b82528', 0.58);
  builder.addGiftBox(-2.22, floorY, -0.18, 0.32, 0.22, 0.26, '#234a6e', '#e8c05b', -0.18);
  builder.addGiftBox(3.18, floorY, 1.46, 0.32, 0.28, 0.3, '#b82528', '#e8c05b', -0.42);
  builder.addGiftBox(3.48, floorY, 0.68, 0.26, 0.22, 0.26, '#1d5439', '#e8c05b', 0.25);
}

/* -------------------------------------------------------------------------- */
/*  Public Entrypoint                                                         */
/* -------------------------------------------------------------------------- */

export function buildWinterHolidaysDiorama(
  builder: DioramaBuilder,
  atmosphereId: string,
  floorY: number,
): boolean {
  if (atmosphereId === 'event-solstice-winter') {
    buildWinterSolsticeDiorama(builder, floorY);
    return true;
  }
  if (atmosphereId === 'event-christmas') {
    buildChristmasDiorama(builder, floorY);
    return true;
  }
  return false;
}
