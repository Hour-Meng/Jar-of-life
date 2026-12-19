import * as THREE from 'three';
import {
  createBotanicalLeafGeometry,
  createCanvasTex,
  createRng,
  createTaperedTubeGeometry,
  isClearOfJarCorridor,
  mergeAndTrack,
  type DioramaBuilder,
} from './dioramaKit';

/* -------------------------------------------------------------------------- */
/* Shared Procedural Textures & Scatter Helpers                               */
/* -------------------------------------------------------------------------- */

function createWoodTexture(
  builder: DioramaBuilder,
  baseHex: string,
  grainHex: string,
  seed: number,
  repeat: [number, number] = [1, 1],
): THREE.CanvasTexture {
  const rng = createRng(seed);
  return createCanvasTex(
    builder,
    128,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 110; i++) {
        ctx.fillStyle = grainHex;
        ctx.globalAlpha = 0.14 + rng() * 0.24;
        ctx.fillRect(rng() * w, rng() * h, 1.5 + rng() * 3.0, 22 + rng() * 64);
      }
      ctx.globalAlpha = 1;
    },
    repeat,
  );
}

function createStoneTexture(
  builder: DioramaBuilder,
  baseHex: string,
  veinHex: string,
  speckHex: string,
  seed: number,
): THREE.CanvasTexture {
  const rng = createRng(seed);
  return createCanvasTex(builder, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 200; i++) {
      ctx.fillStyle = speckHex;
      ctx.globalAlpha = 0.1 + rng() * 0.22;
      ctx.beginPath();
      ctx.arc(rng() * w, rng() * h, 1 + rng() * 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = veinHex;
    for (let i = 0; i < 28; i++) {
      ctx.globalAlpha = 0.12 + rng() * 0.16;
      ctx.lineWidth = 0.8 + rng() * 1.4;
      const sx = rng() * w;
      const sy = rng() * h;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(
        sx + (rng() - 0.5) * 44,
        sy + (rng() - 0.5) * 32,
        sx + (rng() - 0.5) * 78,
        sy + (rng() - 0.5) * 58,
      );
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });
}

function createOatLinenTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  const rng = createRng(9042);
  return createCanvasTex(builder, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#efe6d5';
    ctx.fillRect(0, 0, w, h);

    // Subtle woven slub linen threads
    ctx.strokeStyle = '#d9cbb3';
    ctx.lineWidth = 1;
    for (let i = 0; i < w; i += 4) {
      ctx.globalAlpha = 0.26 + rng() * 0.18;
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, h);
      ctx.stroke();
    }
    for (let j = 0; j < h; j += 4) {
      ctx.globalAlpha = 0.22 + rng() * 0.16;
      ctx.beginPath();
      ctx.moveTo(0, j);
      ctx.lineTo(w, j);
      ctx.stroke();
    }

    // Woven russet selvedge stripes along runner borders
    ctx.globalAlpha = 0.78;
    ctx.fillStyle = '#a3482b';
    ctx.fillRect(16, 0, 8, h);
    ctx.fillRect(w - 24, 0, 8, h);
    ctx.globalAlpha = 0.45;
    ctx.fillRect(28, 0, 3, h);
    ctx.fillRect(w - 31, 0, 3, h);
    ctx.globalAlpha = 1;
  });
}

function createWickerTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  return createCanvasTex(
    builder,
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#b98d56';
      ctx.fillRect(0, 0, w, h);
      const step = 16;
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          const alt = ((x + y) / step) % 2 === 0;
          ctx.fillStyle = alt ? '#cca066' : '#966c3c';
          ctx.fillRect(x + 1, y + 1, step - 2, step * 0.48);
          ctx.fillStyle = alt ? '#855c32' : '#be9259';
          ctx.fillRect(x + 1, y + step * 0.52, step - 2, step * 0.44);
        }
      }
    },
    [4, 2],
  );
}

/**
 * Calls builder.addGroundScatter while normalizing each instance rotation so flat
 * XZ-plane leaves, petals, or river pebbles lie naturally on the ground instead of
 * standing vertically due to intrinsic XYZ Euler order.
 */
function addFlatGroundScatter(
  builder: DioramaBuilder,
  floorY: number,
  count: number,
  xzGeo: THREE.BufferGeometry,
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
  const inst = builder.addGroundScatter(floorY, count, xzGeo, paletteHexes, options);
  const rng = createRng((options.seed ?? 773) + 9973);
  const tiltAmp = options.tiltAmp ?? 0.2;
  const mat = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3();
  const dummy = new THREE.Object3D();

  for (let i = 0; i < inst.count; i++) {
    inst.getMatrixAt(i, mat);
    mat.decompose(pos, quat, scl);
    dummy.position.copy(pos);
    dummy.rotation.set(
      (rng() - 0.5) * tiltAmp,
      rng() * Math.PI * 2,
      (rng() - 0.5) * tiltAmp,
    );
    dummy.scale.copy(scl);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  return inst;
}

/**
 * Creates a cupped 5-lobed palmate sugar maple leaf resting in the XZ plane.
 */
function createPalmateMapleLeafGeometry(builder: DioramaBuilder, scale = 1): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -0.105 * scale);
  s.lineTo(0.008 * scale, -0.048 * scale);
  s.lineTo(0.062 * scale, -0.056 * scale);
  s.lineTo(0.048 * scale, -0.022 * scale);
  s.lineTo(0.098 * scale, -0.008 * scale);
  s.lineTo(0.054 * scale, 0.022 * scale);
  s.lineTo(0.072 * scale, 0.052 * scale);
  s.lineTo(0.032 * scale, 0.048 * scale);
  s.lineTo(0.044 * scale, 0.096 * scale);
  s.lineTo(0.016 * scale, 0.078 * scale);
  s.lineTo(0, 0.118 * scale);
  s.lineTo(-0.016 * scale, 0.078 * scale);
  s.lineTo(-0.044 * scale, 0.096 * scale);
  s.lineTo(-0.032 * scale, 0.048 * scale);
  s.lineTo(-0.072 * scale, 0.052 * scale);
  s.lineTo(-0.054 * scale, 0.022 * scale);
  s.lineTo(-0.098 * scale, -0.008 * scale);
  s.lineTo(-0.048 * scale, -0.022 * scale);
  s.lineTo(-0.062 * scale, -0.056 * scale);
  s.lineTo(-0.008 * scale, -0.048 * scale);
  s.closePath();

  const geo = builder.geo(new THREE.ShapeGeometry(s, 3));
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    pos.setY(i, (vx * vx + vz * vz) * 1.35);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Adds a compact cluster of curved meadow grass blades seated around tree roots & margins.
 */
function addMeadowGrassTufts(
  builder: DioramaBuilder,
  floorY: number,
  count: number,
  paletteHexes: string[],
  seed: number,
): void {
  const parts: THREE.BufferGeometry[] = [];
  const bladeCount = 5;
  for (let b = 0; b < bladeCount; b++) {
    const angle = (b / bladeCount) * Math.PI * 2 + 0.25;
    const h = 0.14 + (b % 2) * 0.05;
    const lean = 0.06 + (b % 3) * 0.02;
    const s = new THREE.Shape();
    s.moveTo(-0.011, 0);
    s.quadraticCurveTo(0, h * 0.6, lean * 0.5, h);
    s.quadraticCurveTo(0.01, h * 0.55, 0.011, 0);
    s.closePath();
    const g = new THREE.ShapeGeometry(s, 3);
    g.rotateY(angle);
    parts.push(g);
  }
  const tuftGeo = mergeAndTrack(builder, parts);
  const tuftMat = builder.stdMat({
    color: '#ffffff',
    roughness: 0.84,
    side: THREE.DoubleSide,
  });

  const rng = createRng(seed);
  const positions: { x: number; z: number; rotY: number; sc: number }[] = [];
  for (let attempt = 0; attempt < count * 5 && positions.length < count; attempt++) {
    const a = rng() * Math.PI * 2;
    const r = 2.45 + Math.pow(rng(), 0.75) * 4.5;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (!isClearOfJarCorridor(x, z, 2.35)) continue;
    positions.push({ x, z, rotY: rng() * Math.PI * 2, sc: 0.8 + rng() * 0.65 });
  }

  const inst = new THREE.InstancedMesh(tuftGeo, tuftMat, Math.max(1, positions.length));
  inst.receiveShadow = true;
  builder.trackDisposable(inst);
  const palette = paletteHexes.map((h) => new THREE.Color(h));
  const dummy = new THREE.Object3D();
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i];
    dummy.position.set(p.x, floorY, p.z);
    dummy.rotation.set(0, p.rotY, 0);
    dummy.scale.setScalar(p.sc);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    inst.setColorAt(i, palette[i % palette.length]);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  builder.group.add(inst);
}

/* -------------------------------------------------------------------------- */
/* Sculpted Orchard Fruits, Nuts & Teaware                                    */
/* -------------------------------------------------------------------------- */

function createAppleAssets(builder: DioramaBuilder): {
  bodyGeo: THREE.BufferGeometry;
  bodyMat: THREE.MeshStandardMaterial;
  stemGeo: THREE.BufferGeometry;
  stemMat: THREE.MeshStandardMaterial;
  leafGeo: THREE.BufferGeometry;
  leafMat: THREE.MeshStandardMaterial;
} {
  const profile = [
    new THREE.Vector2(0.0, 0.01),
    new THREE.Vector2(0.016, 0.002),
    new THREE.Vector2(0.036, 0.018),
    new THREE.Vector2(0.044, 0.042),
    new THREE.Vector2(0.038, 0.064),
    new THREE.Vector2(0.02, 0.072),
    new THREE.Vector2(0.008, 0.064),
    new THREE.Vector2(0.0, 0.056),
  ];
  const bodyGeo = builder.geo(new THREE.LatheGeometry(profile, 18));
  const pos = bodyGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const a = Math.atan2(vz, vx);
    const lobe = 1 + 0.045 * Math.cos(a * 5);
    pos.setXYZ(i, vx * lobe, vy, vz * lobe);
  }
  bodyGeo.computeVertexNormals();

  const appleTex = createCanvasTex(builder, 128, 128, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#9e1c1a');
    grad.addColorStop(0.55, '#c93326');
    grad.addColorStop(0.85, '#df6333');
    grad.addColorStop(1, '#a9221d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    const rng = createRng(909);
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = 'rgba(255, 224, 175, 0.24)';
      ctx.fillRect(rng() * w, rng() * h, 1.5, 1.5);
    }
  });

  const bodyMat = builder.stdMat({ map: appleTex, roughness: 0.26, metalness: 0.04 });
  const stemGeo = builder.geo(
    createTaperedTubeGeometry(
      [
        new THREE.Vector3(0, 0.056, 0),
        new THREE.Vector3(0.004, 0.078, 0.002),
        new THREE.Vector3(0.011, 0.092, -0.003),
      ],
      0.0038,
      0.0022,
      6,
      5,
    ),
  );
  const stemMat = builder.stdMat({ color: '#4d321c', roughness: 0.88 });
  const leafGeo = builder.geo(createBotanicalLeafGeometry(0.022, 0.038, false));
  const leafMat = builder.stdMat({ color: '#58783a', roughness: 0.68, side: THREE.DoubleSide });

  return { bodyGeo, bodyMat, stemGeo, stemMat, leafGeo, leafMat };
}

function createPearAssets(builder: DioramaBuilder): {
  bodyGeo: THREE.BufferGeometry;
  bodyMat: THREE.MeshStandardMaterial;
  stemGeo: THREE.BufferGeometry;
  stemMat: THREE.MeshStandardMaterial;
  leafGeo: THREE.BufferGeometry;
  leafMat: THREE.MeshStandardMaterial;
} {
  const profile = [
    new THREE.Vector2(0.0, 0.004),
    new THREE.Vector2(0.02, 0.002),
    new THREE.Vector2(0.04, 0.022),
    new THREE.Vector2(0.042, 0.042),
    new THREE.Vector2(0.028, 0.064),
    new THREE.Vector2(0.021, 0.082),
    new THREE.Vector2(0.012, 0.098),
    new THREE.Vector2(0.004, 0.094),
    new THREE.Vector2(0.0, 0.091),
  ];
  const bodyGeo = builder.geo(new THREE.LatheGeometry(profile, 18));
  const pearTex = createCanvasTex(builder, 128, 128, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#c89b3b');
    grad.addColorStop(0.5, '#e2ba55');
    grad.addColorStop(0.85, '#c97b38');
    grad.addColorStop(1, '#9d6a32');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    const rng = createRng(912);
    for (let i = 0; i < 85; i++) {
      ctx.fillStyle = 'rgba(130, 74, 28, 0.28)';
      ctx.fillRect(rng() * w, rng() * h, 1.5, 1.5);
    }
  });
  const bodyMat = builder.stdMat({ map: pearTex, roughness: 0.34, metalness: 0.02 });
  const stemGeo = builder.geo(
    createTaperedTubeGeometry(
      [
        new THREE.Vector3(0, 0.09, 0),
        new THREE.Vector3(0.004, 0.108, 0),
        new THREE.Vector3(0.01, 0.118, 0.004),
      ],
      0.0036,
      0.0022,
      6,
      5,
    ),
  );
  const stemMat = builder.stdMat({ color: '#4d321c', roughness: 0.88 });
  const leafGeo = builder.geo(createBotanicalLeafGeometry(0.02, 0.036, false));
  const leafMat = builder.stdMat({ color: '#6b8544', roughness: 0.68, side: THREE.DoubleSide });

  return { bodyGeo, bodyMat, stemGeo, stemMat, leafGeo, leafMat };
}

function buildFruitGroup(
  assets: ReturnType<typeof createAppleAssets>,
  scale: number,
  withLeaf = true,
): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(assets.bodyGeo, assets.bodyMat);
  body.castShadow = true;
  body.receiveShadow = true;
  const stem = new THREE.Mesh(assets.stemGeo, assets.stemMat);
  g.add(body, stem);
  if (withLeaf) {
    const leaf = new THREE.Mesh(assets.leafGeo, assets.leafMat);
    leaf.position.set(0.005, 0.08, 0);
    leaf.rotation.set(0.28, 0.65, -0.32);
    g.add(leaf);
  }
  g.scale.setScalar(scale);
  return g;
}

function addPorcelainTeacupSet(
  builder: DioramaBuilder,
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  rotY: number,
): void {
  const set = new THREE.Group();
  set.position.set(x, y, z);
  set.rotation.y = rotY;

  const porcelainMat = builder.stdMat({ color: '#f7f2e7', roughness: 0.22, metalness: 0.04 });
  const goldTrimMat = builder.stdMat({ color: '#d4aa58', roughness: 0.28, metalness: 0.72 });
  const teaMat = builder.stdMat({ color: '#c47936', roughness: 0.14, metalness: 0.08 });

  const saucerPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.052, 0),
    new THREE.Vector2(0.095, 0.012),
    new THREE.Vector2(0.112, 0.024),
    new THREE.Vector2(0.106, 0.027),
    new THREE.Vector2(0.06, 0.012),
    new THREE.Vector2(0, 0.01),
  ];
  const saucer = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(saucerPts, 24)), porcelainMat);
  saucer.castShadow = true;
  saucer.receiveShadow = true;

  const cupPts = [
    new THREE.Vector2(0, 0.011),
    new THREE.Vector2(0.032, 0.011),
    new THREE.Vector2(0.036, 0.02),
    new THREE.Vector2(0.058, 0.048),
    new THREE.Vector2(0.068, 0.086),
    new THREE.Vector2(0.064, 0.088),
    new THREE.Vector2(0.054, 0.048),
    new THREE.Vector2(0.028, 0.022),
    new THREE.Vector2(0, 0.02),
  ];
  const cup = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(cupPts, 24)), porcelainMat);
  cup.castShadow = true;

  const rim = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.066, 0.0024, 6, 24)), goldTrimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.086;

  const handle = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(0.062, 0.074, 0),
          new THREE.Vector3(0.094, 0.074, 0),
          new THREE.Vector3(0.092, 0.044, 0),
          new THREE.Vector3(0.05, 0.034, 0),
        ],
        0.0055,
        0.0045,
        12,
        6,
      ),
    ),
    porcelainMat,
  );
  handle.castShadow = true;

  const tea = new THREE.Mesh(builder.geo(new THREE.CircleGeometry(0.058, 20)), teaMat);
  tea.rotation.x = -Math.PI / 2;
  tea.position.y = 0.074;

  // Delicate rising steam wisps
  const steamMat = builder.stdMat({
    color: '#ffffff',
    transparent: true,
    opacity: 0.28,
    roughness: 0.9,
    depthWrite: false,
  });
  for (let s = 0; s < 2; s++) {
    const dx = s === 0 ? -0.015 : 0.018;
    const steamGeo = builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(dx, 0.085, 0),
          new THREE.Vector3(dx + 0.014, 0.145, 0.008),
          new THREE.Vector3(dx - 0.01, 0.215, -0.008),
          new THREE.Vector3(dx + 0.006, 0.275, 0.004),
        ],
        0.01,
        0.002,
        12,
        6,
      ),
    );
    const wisp = new THREE.Mesh(steamGeo, steamMat);
    set.add(wisp);
    builder.floatingObjects.push({
      mesh: wisp,
      phase: s * 2.1 + x,
      ampY: 0.018,
      speed: 1.45,
      baseY: 0,
      spinY: s === 0 ? 0.45 : -0.38,
    });
  }

  set.add(saucer, cup, rim, handle, tea);
  parent.add(set);
}

/* -------------------------------------------------------------------------- */
/* MONTH 09: SEPTEMBER · EQUINOX ("Oat linen & russet bookmark")              */
/* -------------------------------------------------------------------------- */

function addEquinoxSwallows(builder: DioramaBuilder): void {
  const birdMat = builder.stdMat({
    color: '#5a4a42',
    roughness: 0.72,
    fog: false,
  });
  const breastMat = builder.stdMat({
    color: '#d8be9e',
    roughness: 0.78,
    fog: false,
  });

  const bodyPts = [
    new THREE.Vector2(0, -0.14),
    new THREE.Vector2(0.032, -0.05),
    new THREE.Vector2(0.038, 0.03),
    new THREE.Vector2(0.026, 0.095),
    new THREE.Vector2(0, 0.13),
  ];
  const bodyGeo = builder.geo(new THREE.LatheGeometry(bodyPts, 10));
  bodyGeo.rotateX(Math.PI / 2);

  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0);
  tailShape.lineTo(-0.075, -0.12);
  tailShape.lineTo(-0.015, -0.055);
  tailShape.lineTo(0, -0.065);
  tailShape.lineTo(0.015, -0.055);
  tailShape.lineTo(0.075, -0.12);
  tailShape.closePath();
  const tailGeo = builder.geo(new THREE.ShapeGeometry(tailShape, 2));
  tailGeo.rotateX(-Math.PI / 2);

  const spots = [
    { x: -4.9, y: 4.65, z: -12.6, ry: 0.55, sc: 0.85, ph: 0.2 },
    { x: -4.15, y: 4.92, z: -13.1, ry: 0.52, sc: 0.75, ph: 1.5 },
    { x: -5.65, y: 4.42, z: -13.4, ry: 0.58, sc: 0.72, ph: 2.7 },
  ];

  for (const sp of spots) {
    const bird = new THREE.Group();
    bird.position.set(sp.x, sp.y, sp.z);
    bird.rotation.set(0.12, sp.ry, 0.08);
    bird.scale.setScalar(sp.sc);

    const body = new THREE.Mesh(bodyGeo, birdMat);
    const chest = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.032, 8, 8)), breastMat);
    chest.scale.set(0.95, 0.72, 1.35);
    chest.position.set(0, -0.014, 0.025);

    const tail = new THREE.Mesh(tailGeo, birdMat);
    tail.position.set(0, 0.005, -0.12);
    bird.add(body, chest, tail);

    for (const side of [-1, 1] as const) {
      const wingPivot = new THREE.Group();
      wingPivot.position.set(side * 0.028, 0.01, 0.02);
      const ws = new THREE.Shape();
      ws.moveTo(0, 0.035);
      ws.quadraticCurveTo(0.15 * side, 0.06, 0.34 * side, -0.045);
      ws.quadraticCurveTo(0.19 * side, -0.06, 0.07 * side, -0.055);
      ws.lineTo(0, -0.04);
      ws.closePath();
      const wingGeo = builder.geo(new THREE.ShapeGeometry(ws, 4));
      wingGeo.rotateX(-Math.PI / 2);
      const wing = new THREE.Mesh(wingGeo, birdMat);
      wingPivot.add(wing);
      bird.add(wingPivot);

      builder.swayingObjects.push({
        mesh: wingPivot,
        phase: sp.ph,
        amp: 0.28,
        axis: 'z',
        baseRot: side * 0.14,
      });
    }

    builder.floatingObjects.push({
      mesh: bird,
      phase: sp.ph,
      ampY: 0.14,
      speed: 1.15,
      baseY: sp.y,
    });
    builder.group.add(bird);
  }
}

function addWillowWattleFence(builder: DioramaBuilder, floorY: number): void {
  const fence = new THREE.Group();
  const radius = 4.45;
  const stakeCount = 17;
  const startAngle = Math.PI * 1.13;
  const endAngle = Math.PI * 1.87;

  const stakeMat = builder.stdMat({
    map: createWoodTexture(builder, '#684c32', '#442e1b', 9101),
    roughness: 0.9,
  });
  const rodDarkMat = builder.stdMat({ color: '#7b5b3c', roughness: 0.86 });
  const rodLightMat = builder.stdMat({ color: '#94704c', roughness: 0.84 });

  const stakeAngles: number[] = [];
  const stakeHeights: number[] = [];

  for (let i = 0; i < stakeCount; i++) {
    const t = i / (stakeCount - 1);
    const a = THREE.MathUtils.lerp(startAngle, endAngle, t);
    const x = Math.cos(a) * radius;
    const z = Math.sin(a) * radius;
    // Keep fence lower directly behind the glass jar (|x| < 1.8) for clean silhouette
    const centerDip = Math.abs(x) < 1.85 ? 0.62 : 0.78;
    const h = centerDip + (i % 2 === 0 ? 0.04 : 0);
    stakeAngles.push(a);
    stakeHeights.push(h);

    const stakeGeo = builder.geo(
      createTaperedTubeGeometry(
        [new THREE.Vector3(x, floorY - 0.03, z), new THREE.Vector3(x, floorY + h, z)],
        0.034,
        0.025,
        6,
        7,
      ),
    );
    const stake = new THREE.Mesh(stakeGeo, stakeMat);
    stake.castShadow = true;
    stake.receiveShadow = true;
    fence.add(stake);
  }

  // Woven horizontal willow courses alternating in/out around stakes
  const courses = 6;
  for (let c = 0; c < courses; c++) {
    const frac = (c + 0.7) / (courses + 0.4);
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < stakeCount; i++) {
      const a = stakeAngles[i];
      const h = stakeHeights[i] * 0.9;
      const weaveOffset = ((i + c) % 2 === 0 ? 1 : -1) * 0.028;
      const r = radius + weaveOffset;
      pts.push(new THREE.Vector3(Math.cos(a) * r, floorY + 0.05 + h * frac, Math.sin(a) * r));
    }
    const rodGeo = builder.geo(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.014, 5, false),
    );
    const rod = new THREE.Mesh(rodGeo, c % 2 === 0 ? rodDarkMat : rodLightMat);
    rod.castShadow = true;
    fence.add(rod);
  }

  // Trailing bramble/ivy leaves at both end posts
  const ivyGeo = builder.geo(createBotanicalLeafGeometry(0.055, 0.095, true));
  const ivyMat = builder.stdMat({ color: '#8a5834', roughness: 0.75, side: THREE.DoubleSide });
  for (const endIdx of [0, stakeCount - 1]) {
    const a = stakeAngles[endIdx];
    const ex = Math.cos(a) * radius;
    const ez = Math.sin(a) * radius;
    for (let k = 0; k < 5; k++) {
      const leaf = new THREE.Mesh(ivyGeo, ivyMat);
      leaf.position.set(
        ex + (k - 2) * 0.05,
        floorY + 0.42 + (k % 3) * 0.12,
        ez + (k % 2 === 0 ? 0.04 : -0.04),
      );
      leaf.rotation.set(0.35 + k * 0.2, a + k * 0.8, 0.2);
      fence.add(leaf);
    }
  }

  builder.group.add(fence);
}

function attachOrchardFruitsToTree(
  treeGroup: THREE.Group,
  assets: ReturnType<typeof createAppleAssets>,
  seed: number,
): void {
  const rng = createRng(seed);
  // Anchored cleanly beneath lower & mid boughs of addDeciduousTree({ species: 'oak' })
  const fruitAnchors: [number, number, number][] = [
    [0.52, 1.76, 0.24],
    [0.82, 2.04, 0.18],
    [0.95, 2.18, 0.12],
    [-0.56, 1.92, -0.14],
    [-0.86, 2.22, -0.1],
    [-0.98, 2.34, -0.05],
    [0.24, 2.38, -0.36],
    [-0.36, 2.16, 0.42],
    [-0.5, 2.54, 0.56],
    [0.18, 2.55, 0.28],
    [0.68, 1.88, 0.34],
    [-0.7, 2.08, 0.14],
  ];

  for (const [fx, fy, fz] of fruitAnchors) {
    const fruit = buildFruitGroup(assets, 1.32 + rng() * 0.26, true);
    fruit.position.set(
      fx + (rng() - 0.5) * 0.16,
      fy - 0.12 - rng() * 0.08,
      fz + (rng() - 0.5) * 0.16,
    );
    fruit.rotation.set((rng() - 0.5) * 0.2, rng() * Math.PI * 2, (rng() - 0.5) * 0.2);
    treeGroup.add(fruit);
  }
}

function addEquinoxOrchardVignette(
  builder: DioramaBuilder,
  floorY: number,
  appleAssets: ReturnType<typeof createAppleAssets>,
  pearAssets: ReturnType<typeof createPearAssets>,
): void {
  // 1. Slatted Wooden Orchard Crate brimming with apples & pears
  const crate = new THREE.Group();
  crate.position.set(-2.98, floorY, 0.94);
  crate.rotation.y = 0.42;

  const crateWoodMat = builder.stdMat({
    map: createWoodTexture(builder, '#a9845a', '#7c5935', 9201),
    roughness: 0.86,
  });

  const cw = 0.58;
  const ch = 0.32;
  const cd = 0.42;

  // 4 corner posts
  const postGeo = builder.geo(new THREE.BoxGeometry(0.036, ch, 0.036));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const p = new THREE.Mesh(postGeo, crateWoodMat);
      p.position.set(sx * (cw * 0.5 - 0.022), ch * 0.5, sz * (cd * 0.5 - 0.022));
      p.castShadow = true;
      p.receiveShadow = true;
      crate.add(p);
    }
  }

  // Bottom deck planks
  const botGeo = builder.geo(new THREE.BoxGeometry(cw - 0.02, 0.02, 0.11));
  for (let b = -1; b <= 1; b++) {
    const bp = new THREE.Mesh(botGeo, crateWoodMat);
    bp.position.set(0, 0.015, b * 0.125);
    bp.receiveShadow = true;
    crate.add(bp);
  }

  // 3 horizontal side slats on front & back + ends
  const fbSlatGeo = builder.geo(new THREE.BoxGeometry(cw, 0.072, 0.018));
  const lrSlatGeo = builder.geo(new THREE.BoxGeometry(0.018, 0.072, cd));
  for (let tier = 0; tier < 3; tier++) {
    const sy = 0.055 + tier * 0.102;
    for (const sz of [-1, 1]) {
      const slat = new THREE.Mesh(fbSlatGeo, crateWoodMat);
      slat.position.set(0, sy, sz * (cd * 0.5 - 0.009));
      slat.castShadow = true;
      slat.receiveShadow = true;
      crate.add(slat);
    }
    for (const sx of [-1, 1]) {
      const slat = new THREE.Mesh(lrSlatGeo, crateWoodMat);
      slat.position.set(sx * (cw * 0.5 - 0.009), sy, 0);
      slat.castShadow = true;
      slat.receiveShadow = true;
      crate.add(slat);
    }
  }

  // Harvested crimson apples & golden pears heaped cleanly inside crate
  const rng = createRng(9205);
  const cratePositions: [number, number, number, boolean][] = [
    [-0.16, 0.14, -0.08, true],
    [-0.02, 0.15, -0.1, false],
    [0.14, 0.14, -0.08, true],
    [-0.17, 0.14, 0.07, false],
    [0.0, 0.15, 0.08, true],
    [0.16, 0.14, 0.07, false],
    [-0.09, 0.23, -0.01, true],
    [0.08, 0.23, 0.01, false],
    [-0.01, 0.26, 0.02, true],
    [0.17, 0.22, -0.04, true],
    [-0.16, 0.22, 0.02, false],
  ];
  for (const [fx, fy, fz, isApple] of cratePositions) {
    const f = buildFruitGroup(isApple ? appleAssets : pearAssets, 1.48, true);
    f.position.set(fx, fy, fz);
    f.rotation.set((rng() - 0.5) * 0.45, rng() * Math.PI * 2, (rng() - 0.5) * 0.45);
    crate.add(f);
  }
  builder.group.add(crate);

  // 2. Woven Harvest Basket brimming with apples & pears
  const basket = new THREE.Group();
  basket.position.set(-2.42, floorY, 1.28);
  basket.rotation.y = -0.32;

  const wickerMat = builder.stdMat({ map: createWickerTexture(builder), roughness: 0.85 });
  const willowRimMat = builder.stdMat({ color: '#7a5632', roughness: 0.82 });

  const basketPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.14, 0),
    new THREE.Vector2(0.19, 0.11),
    new THREE.Vector2(0.24, 0.22),
    new THREE.Vector2(0.22, 0.22),
    new THREE.Vector2(0.17, 0.11),
    new THREE.Vector2(0.12, 0.02),
    new THREE.Vector2(0, 0.02),
  ];
  const basketBody = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(basketPts, 22)), wickerMat);
  basketBody.castShadow = true;
  basketBody.receiveShadow = true;

  const basketRim = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.23, 0.018, 8, 24)), willowRimMat);
  basketRim.rotation.x = Math.PI / 2;
  basketRim.position.y = 0.22;

  const basketHandle = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(-0.22, 0.21, 0),
          new THREE.Vector3(-0.18, 0.41, 0),
          new THREE.Vector3(0, 0.47, 0),
          new THREE.Vector3(0.18, 0.41, 0),
          new THREE.Vector3(0.22, 0.21, 0),
        ],
        0.014,
        0.014,
        18,
        7,
      ),
    ),
    willowRimMat,
  );
  basketHandle.castShadow = true;

  const basketFruits: [number, number, number, boolean][] = [
    [-0.08, 0.11, -0.05, true],
    [0.08, 0.11, -0.04, false],
    [-0.06, 0.11, 0.07, false],
    [0.07, 0.11, 0.06, true],
    [0.0, 0.18, 0.0, true],
    [-0.09, 0.17, 0.02, false],
    [0.09, 0.17, 0.01, true],
  ];
  for (const [fx, fy, fz, isApple] of basketFruits) {
    const f = buildFruitGroup(isApple ? appleAssets : pearAssets, 1.42, true);
    f.position.set(fx, fy, fz);
    f.rotation.set((rng() - 0.5) * 0.4, rng() * Math.PI * 2, (rng() - 0.5) * 0.4);
    basket.add(f);
  }
  basket.add(basketBody, basketRim, basketHandle);
  builder.group.add(basket);

  // Two freshly picked apples resting right on the meadow beside the basket
  for (const [ax, az, rot] of [
    [-2.22, 1.38, 0.4],
    [-2.62, 1.42, -0.7],
  ] as const) {
    const loose = buildFruitGroup(appleAssets, 1.38, true);
    loose.position.set(ax, floorY, az);
    loose.rotation.set(0.15, rot, -0.1);
    builder.group.add(loose);
  }

  // 3. Vintage Brass-Pan Equinox Balance Scale (symbolizing equal day & night)
  const scaleRoot = new THREE.Group();
  scaleRoot.position.set(-2.34, floorY, 0.56);
  scaleRoot.rotation.y = 0.36;

  const walnutMat = builder.stdMat({
    map: createWoodTexture(builder, '#513422', '#2f1c11', 9220),
    roughness: 0.65,
  });
  const brassMat = builder.stdMat({ color: '#cfa14e', roughness: 0.28, metalness: 0.82 });

  const basePts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.135, 0),
    new THREE.Vector2(0.135, 0.02),
    new THREE.Vector2(0.112, 0.036),
    new THREE.Vector2(0.088, 0.048),
    new THREE.Vector2(0, 0.048),
  ];
  const base = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(basePts, 20)), walnutMat);
  base.castShadow = true;
  base.receiveShadow = true;

  const colPts = [
    new THREE.Vector2(0, 0.046),
    new THREE.Vector2(0.036, 0.046),
    new THREE.Vector2(0.02, 0.1),
    new THREE.Vector2(0.026, 0.14),
    new THREE.Vector2(0.015, 0.28),
    new THREE.Vector2(0.024, 0.38),
    new THREE.Vector2(0.014, 0.43),
    new THREE.Vector2(0.028, 0.455),
    new THREE.Vector2(0, 0.48),
  ];
  const column = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(colPts, 16)), brassMat);
  column.castShadow = true;
  scaleRoot.add(base, column);

  // Pivoting beam + hanging dual brass pans
  const beamGroup = new THREE.Group();
  beamGroup.position.set(0, 0.435, 0);

  const beamShape = new THREE.Shape();
  beamShape.moveTo(-0.24, 0);
  beamShape.lineTo(-0.04, 0.018);
  beamShape.lineTo(0, 0.036);
  beamShape.lineTo(0.04, 0.018);
  beamShape.lineTo(0.24, 0);
  beamShape.lineTo(0.04, -0.014);
  beamShape.lineTo(-0.04, -0.014);
  beamShape.closePath();
  const beamGeo = builder.geo(
    new THREE.ExtrudeGeometry(beamShape, {
      depth: 0.014,
      bevelEnabled: true,
      bevelSize: 0.002,
      bevelThickness: 0.002,
      bevelSegments: 1,
    }),
  );
  beamGeo.translate(0, 0, -0.007);
  const beam = new THREE.Mesh(beamGeo, brassMat);
  beam.castShadow = true;
  beamGroup.add(beam);

  const panPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.055, 0.002),
    new THREE.Vector2(0.095, 0.018),
    new THREE.Vector2(0.105, 0.024),
    new THREE.Vector2(0.098, 0.026),
    new THREE.Vector2(0.05, 0.007),
    new THREE.Vector2(0, 0.005),
  ];
  const panGeo = builder.geo(new THREE.LatheGeometry(panPts, 20));
  const chainMat = builder.stdMat({ color: '#b88b3e', roughness: 0.35, metalness: 0.78 });

  for (const side of [-1, 1] as const) {
    const panAssembly = new THREE.Group();
    panAssembly.position.set(side * 0.225, 0, 0);

    const hook = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.012, 0.003, 6, 12)), brassMat);
    hook.position.y = -0.012;
    panAssembly.add(hook);

    const panY = -0.225;
    for (let w = 0; w < 3; w++) {
      const wa = (w / 3) * Math.PI * 2;
      const chainGeo = builder.geo(
        createTaperedTubeGeometry(
          [
            new THREE.Vector3(0, -0.018, 0),
            new THREE.Vector3(Math.cos(wa) * 0.094, panY + 0.024, Math.sin(wa) * 0.094),
          ],
          0.0025,
          0.0025,
          4,
          4,
        ),
      );
      panAssembly.add(new THREE.Mesh(chainGeo, chainMat));
    }

    const pan = new THREE.Mesh(panGeo, brassMat);
    pan.position.y = panY;
    pan.castShadow = true;
    pan.receiveShadow = true;
    panAssembly.add(pan);

    // Apples on left pan, pears on right pan in gentle equinox poise
    const panFruitAssets = side === -1 ? appleAssets : pearAssets;
    for (const [fx, fz] of [
      [-0.032, 0.012],
      [0.032, -0.014],
    ] as const) {
      const pf = buildFruitGroup(panFruitAssets, 0.95, true);
      pf.position.set(fx, panY + 0.008, fz);
      pf.rotation.y = side * 0.8 + fx * 10;
      panAssembly.add(pf);
    }

    beamGroup.add(panAssembly);
  }

  scaleRoot.add(beamGroup);
  builder.swayingObjects.push({
    mesh: beamGroup,
    phase: 0.9,
    amp: 0.026,
    axis: 'z',
  });
  builder.group.add(scaleRoot);
}

function addEquinoxBenchVignette(builder: DioramaBuilder, floorY: number): void {
  const bench = new THREE.Group();
  bench.position.set(2.75, floorY, 0.85);
  bench.rotation.y = -0.52;

  const oakMat = builder.stdMat({
    map: createWoodTexture(builder, '#8d6542', '#5b3c22', 9301),
    roughness: 0.8,
  });

  const bw = 1.28;
  const bd = 0.46;
  const seatY = 0.42;

  // 4 bench legs (back legs rise seamlessly into backrest uprights)
  const frontLegGeo = builder.geo(new THREE.BoxGeometry(0.055, seatY, 0.055));
  const backPostGeo = builder.geo(new THREE.BoxGeometry(0.055, 0.86, 0.055));
  for (const sx of [-1, 1]) {
    const fl = new THREE.Mesh(frontLegGeo, oakMat);
    fl.position.set(sx * (bw * 0.5 - 0.07), seatY * 0.5, bd * 0.5 - 0.055);
    fl.castShadow = true;
    fl.receiveShadow = true;

    const bl = new THREE.Mesh(backPostGeo, oakMat);
    bl.position.set(sx * (bw * 0.5 - 0.07), 0.43, -bd * 0.5 + 0.055);
    bl.castShadow = true;
    bl.receiveShadow = true;

    // Stretcher bar & armrest
    const stretcher = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(0.036, 0.038, bd - 0.11)),
      oakMat,
    );
    stretcher.position.set(sx * (bw * 0.5 - 0.07), 0.16, 0);

    const armPost = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.04, 0.21, 0.04)), oakMat);
    armPost.position.set(sx * (bw * 0.5 - 0.07), seatY + 0.105, bd * 0.5 - 0.055);
    const armRest = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.068, 0.032, bd - 0.04)), oakMat);
    armRest.position.set(sx * (bw * 0.5 - 0.07), seatY + 0.21, 0);
    armRest.castShadow = true;

    bench.add(fl, bl, stretcher, armPost, armRest);
  }

  // Apron rail & 3 slatted seat planks
  const apron = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(bw - 0.14, 0.05, 0.035)), oakMat);
  apron.position.set(0, seatY - 0.035, bd * 0.5 - 0.06);
  bench.add(apron);

  const plankGeo = builder.geo(new THREE.BoxGeometry(bw, 0.03, 0.128));
  for (let p = -1; p <= 1; p++) {
    const plank = new THREE.Mesh(plankGeo, oakMat);
    plank.position.set(0, seatY, p * 0.145);
    plank.castShadow = true;
    plank.receiveShadow = true;
    bench.add(plank);
  }

  // Backrest top & bottom rails + vertical spindle slats
  for (const ry of [0.58, 0.82]) {
    const rail = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(bw - 0.1, 0.044, 0.036)), oakMat);
    rail.position.set(0, ry, -bd * 0.5 + 0.055);
    rail.castShadow = true;
    bench.add(rail);
  }
  const spindleGeo = builder.geo(new THREE.BoxGeometry(0.038, 0.24, 0.02));
  for (let s = -4; s <= 4; s++) {
    const sp = new THREE.Mesh(spindleGeo, oakMat);
    sp.position.set(s * 0.115, 0.7, -bd * 0.5 + 0.055);
    sp.castShadow = true;
    bench.add(sp);
  }

  // Draped Oat-Linen Runner across seat center-left with soft pleated front drop
  const linenTex = createOatLinenTexture(builder);
  const linenMat = builder.stdMat({
    map: linenTex,
    roughness: 0.92,
    side: THREE.DoubleSide,
  });

  const runnerW = 0.56;
  const segX = 16;
  const segZ = 18;
  const posArr: number[] = [];
  const uvArr: number[] = [];
  const idxArr: number[] = [];

  for (let j = 0; j <= segZ; j++) {
    const v = j / segZ;
    // Path goes across back-to-front seat top, rounds nosing, drapes down front apron
    let cy: number;
    let cz: number;
    if (v < 0.62) {
      const sv = v / 0.62;
      cy = seatY + 0.019;
      cz = THREE.MathUtils.lerp(-0.18, 0.23, sv);
    } else {
      const dv = (v - 0.62) / 0.38;
      cy = THREE.MathUtils.lerp(seatY + 0.019, seatY - 0.22, dv);
      cz = 0.23 + Math.sin(dv * Math.PI * 0.5) * 0.032;
    }

    for (let i = 0; i <= segX; i++) {
      const u = i / segX;
      const cx = THREE.MathUtils.lerp(-runnerW * 0.5, runnerW * 0.5, u);
      const dropAmp = v > 0.62 ? (v - 0.62) / 0.38 : 0;
      const ripple = Math.sin(u * Math.PI * 5) * 0.012 * dropAmp;
      posArr.push(cx - 0.14, cy, cz + ripple);
      uvArr.push(u, v);
    }
  }
  for (let j = 0; j < segZ; j++) {
    for (let i = 0; i < segX; i++) {
      const a = j * (segX + 1) + i;
      const b = a + 1;
      const c = a + (segX + 1);
      const d = c + 1;
      idxArr.push(a, c, d, a, d, b);
    }
  }
  const runnerGeo = builder.geo(new THREE.BufferGeometry());
  runnerGeo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  runnerGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
  runnerGeo.setIndex(idxArr);
  runnerGeo.computeVertexNormals();
  const runner = new THREE.Mesh(runnerGeo, linenMat);
  runner.castShadow = true;
  runner.receiveShadow = true;
  bench.add(runner);

  // Open Linen-Bound Equinox Journal with prominent russet silk bookmark ribbon
  const journal = builder.addOpenBook(0, 0, 0, 0, 0.58, {
    coverHex: '#b89f7d',
    pageHex: '#f6f0e3',
    inkHex: '#4f3b2c',
    ribbonHex: '#9e4326',
    illustrated: true,
    tiltX: 0,
  });
  bench.add(journal);
  journal.position.set(-0.14, seatY + 0.024, 0.01);
  journal.rotation.set(0, 0.08, 0);

  // Extra trailing russet silk bookmark ribbon draping gracefully over the linen edge
  const silkTailGeo = builder.geo(
    createTaperedTubeGeometry(
      [
        new THREE.Vector3(-0.035, seatY + 0.034, 0.205),
        new THREE.Vector3(-0.025, seatY + 0.025, 0.242),
        new THREE.Vector3(-0.015, seatY - 0.06, 0.262),
        new THREE.Vector3(-0.008, seatY - 0.175, 0.266),
      ],
      0.013,
      0.016,
      14,
      4,
    ),
  );
  silkTailGeo.scale(1, 1, 0.36);
  const silkTail = new THREE.Mesh(
    silkTailGeo,
    builder.stdMat({ color: '#9e4326', roughness: 0.48 }),
  );
  bench.add(silkTail);

  // Pressed crimson leaf resting cleanly between journal and teacup
  const pressedLeaf = new THREE.Mesh(
    builder.geo(createBotanicalLeafGeometry(0.055, 0.095, false)),
    builder.stdMat({ color: '#a83c26', roughness: 0.72, side: THREE.DoubleSide }),
  );
  pressedLeaf.position.set(0.165, seatY + 0.022, 0.13);
  pressedLeaf.rotation.set(0, 0.65, 0);
  bench.add(pressedLeaf);

  // Steaming Porcelain Teacup & Saucer on right half of seat
  addPorcelainTeacupSet(builder, bench, 0.35, seatY + 0.016, 0.04, -0.35);

  builder.group.add(bench);
}

function buildSeptemberEquinox(builder: DioramaBuilder, floorY: number): void {
  // 1. Sky & Celestial: Golden-hour Equinox Sun + cirrus wisps + migrating swallows
  builder.addSun({
    x: 5.4,
    y: 3.8,
    z: -16.0,
    radius: 1.05,
    coreColor: '#fff6da',
    haloColor: '#e8a258',
    haloOpacity: 0.64,
  });
  builder.addCloudWisps([
    { x: -5.8, y: 5.6, z: -15.5, scale: 3.8, opacity: 0.52, tint: '#fff2e0', driftAmp: 0.07 },
    { x: -0.6, y: 6.2, z: -17.2, scale: 4.5, opacity: 0.46, tint: '#ffeed6', driftAmp: 0.08 },
    { x: 6.4, y: 5.3, z: -15.2, scale: 3.4, opacity: 0.5, tint: '#ffe8cc', driftAmp: 0.06 },
    { x: -8.6, y: 4.7, z: -14.8, scale: 3.1, opacity: 0.44, tint: '#fff4e6', driftAmp: 0.06 },
  ]);
  addEquinoxSwallows(builder);

  // 2. Multi-depth warm oat-and-russet rolling orchard hills
  builder.addHorizonRidge(floorY, '#8b7258', 15.2, 0.55, 1.75, 11);
  builder.addHorizonRidge(floorY, '#ad9276', 19.5, 0.85, 2.35, 14);

  // 3. Oat-linen meadow, curved honey-stone walkway, grass tufts & orchard leaves
  builder.addGroundStage(floorY, 'meadow', '#e4dac7', '#d2b38c', '#b35c36', 12.5);
  builder.addSteppingStones(
    floorY,
    [
      { x: 2.26, z: 2.38, rx: 0.24, rz: 0.19, rot: 0.35 },
      { x: 2.52, z: 1.72, rx: 0.26, rz: 0.2, rot: -0.22 },
      { x: 2.48, z: -0.18, rx: 0.24, rz: 0.18, rot: 0.45 },
      { x: 2.68, z: -0.88, rx: 0.26, rz: 0.21, rot: -0.18 },
      { x: 2.94, z: -1.56, rx: 0.25, rz: 0.19, rot: 0.28 },
      { x: 3.24, z: -2.26, rx: 0.27, rz: 0.2, rot: -0.36 },
    ],
    '#caa878',
    '#8f6b42',
    '#74804a',
    901,
  );
  const orchardLeafGeo = builder.geo(createBotanicalLeafGeometry(0.105, 0.185, false));
  addFlatGroundScatter(
    builder,
    floorY,
    145,
    orchardLeafGeo,
    ['#b35c36', '#cf7f40', '#964729', '#d8a156', '#7d7f46'],
    {
      minRadius: 2.24,
      maxRadius: 7.4,
      scaleRange: [0.75, 1.3],
      yOffset: 0.015,
      seed: 9090,
      allowInFrontCorridor: true,
      tiltAmp: 0.18,
    },
  );
  addMeadowGrassTufts(builder, floorY, 55, ['#7c8a4f', '#9b8d56', '#b88b4f'], 9120);

  // 4. Midground Framing: Apple & Pear Orchard Trees + Woven Willow Wattle Fence + Terracotta Pot
  const appleAssets = createAppleAssets(builder);
  const pearAssets = createPearAssets(builder);

  const leftAppleTree = builder.addDeciduousTree(-3.95, floorY, -2.05, 1.18, {
    species: 'oak',
    leafPalette: ['#6c834c', '#a38246', '#be6938', '#d49a4c'],
    leafClusters: 24,
  });
  attachOrchardFruitsToTree(leftAppleTree, appleAssets, 9401);

  const rightPearTree = builder.addDeciduousTree(4.15, floorY, -2.25, 1.15, {
    species: 'oak',
    leafPalette: ['#6c834c', '#a38246', '#be6938', '#d49a4c'],
    leafClusters: 22,
  });
  attachOrchardFruitsToTree(rightPearTree, pearAssets, 9402);

  builder.addDeciduousTree(-5.4, floorY, -4.5, 1.24, {
    species: 'oak',
    leafPalette: ['#7b8a4e', '#b48b48', '#c46c3a'],
    leafClusters: 18,
  });
  builder.addDeciduousTree(5.3, floorY, -4.6, 1.2, {
    species: 'oak',
    leafPalette: ['#7b8a4e', '#b48b48', '#d49a4c'],
    leafClusters: 18,
  });

  addWillowWattleFence(builder, floorY);

  // Terracotta planter by the left orchard path with golden autumn asters
  builder.addTerracottaVessel(-3.45, floorY, -0.75, 0.85, 'pot', '#b8633e', '#d6b488');
  const asterFlowerGeo = builder.geo(new THREE.CylinderGeometry(0.036, 0.012, 0.018, 7));
  const asterCenterGeo = builder.geo(new THREE.SphereGeometry(0.012, 6, 6));
  const asterMat = builder.stdMat({ color: '#e6b84c', roughness: 0.65 });
  const asterCenterMat = builder.stdMat({ color: '#8f4b23', roughness: 0.8 });
  const stemMat = builder.stdMat({ color: '#586d3c', roughness: 0.85 });
  const asterGroup = new THREE.Group();
  asterGroup.position.set(-3.45, floorY + 0.25, -0.75);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const rad = 0.04 + (i % 2) * 0.05;
    const fh = 0.14 + (i % 3) * 0.04;
    const tx = Math.cos(a) * rad;
    const tz = Math.sin(a) * rad;
    const st = new THREE.Mesh(
      builder.geo(
        createTaperedTubeGeometry(
          [new THREE.Vector3(tx * 0.4, 0, tz * 0.4), new THREE.Vector3(tx, fh, tz)],
          0.005,
          0.003,
          5,
          5,
        ),
      ),
      stemMat,
    );
    const bloom = new THREE.Mesh(asterFlowerGeo, asterMat);
    bloom.position.set(tx, fh, tz);
    bloom.rotation.set((i % 2 === 0 ? 1 : -1) * 0.18, a, 0.14);
    const ctr = new THREE.Mesh(asterCenterGeo, asterCenterMat);
    ctr.position.set(tx, fh + 0.008, tz);
    asterGroup.add(st, bloom, ctr);
  }
  builder.swayingObjects.push({ mesh: asterGroup, phase: 1.4, amp: 0.03 });
  builder.group.add(asterGroup);

  // 5. Foreground Hero Vignette Left: Orchard Crate, Harvest Basket & Brass Balance Scale
  addEquinoxOrchardVignette(builder, floorY, appleAssets, pearAssets);

  // 6. Foreground Hero Vignette Right: Garden Bench, Oat-Linen Runner, Equinox Journal & Teacup
  addEquinoxBenchVignette(builder, floorY);
}

/* -------------------------------------------------------------------------- */
/* MONTH 10: OCTOBER · AMBER ALMANAC ("Warm parchment & maple foliage")       */
/* -------------------------------------------------------------------------- */

function addDryPebbleCreekAndFootbridge(builder: DioramaBuilder, floorY: number): void {
  // Dry pebble creek channel meandering across back-left midground (clear of r < 2.2)
  const creekCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-5.9, floorY + 0.008, -1.75),
    new THREE.Vector3(-4.2, floorY + 0.008, -2.95),
    new THREE.Vector3(-3.0, floorY + 0.008, -3.75),
    new THREE.Vector3(-1.95, floorY + 0.008, -5.2),
  ]);

  const samples = 24;
  const halfWidth = 0.56;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const pt = creekCurve.getPointAt(t);
    const tan = creekCurve.getTangentAt(t);
    const perp = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    const w = halfWidth * (0.9 + 0.16 * Math.sin(t * Math.PI * 3));
    const left = pt.clone().addScaledVector(perp, w);
    const right = pt.clone().addScaledVector(perp, -w);
    positions.push(left.x, left.y, left.z, right.x, right.y, right.z);
    uvs.push(0, t * 4, 1, t * 4);
  }
  for (let i = 0; i < samples; i++) {
    const a = i * 2;
    // Wind CCW viewed from +Y so creek bed normals point upward (+Y) and never backface-cull.
    indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }

  const creekGeo = builder.geo(new THREE.BufferGeometry());
  creekGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  creekGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  creekGeo.setIndex(indices);
  creekGeo.computeVertexNormals();

  const gravelTex = createCanvasTex(
    builder,
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#9f8e7a';
      ctx.fillRect(0, 0, w, h);
      const rng = createRng(10101);
      for (let i = 0; i < 180; i++) {
        ctx.fillStyle = rng() > 0.45 ? '#7c6e5f' : '#bfb09b';
        ctx.globalAlpha = 0.35 + rng() * 0.45;
        ctx.beginPath();
        ctx.ellipse(
          rng() * w,
          rng() * h,
          2 + rng() * 4.5,
          1.5 + rng() * 3.5,
          rng() * Math.PI,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
    [1, 3],
  );
  const creekMesh = new THREE.Mesh(
    creekGeo,
    builder.stdMat({ map: gravelTex, roughness: 0.92 }),
  );
  creekMesh.name = 'october-pebble-creek';
  creekMesh.receiveShadow = true;
  builder.group.add(creekMesh);

  // Smooth river stones lining both creek banks + bed
  const pebbleGeo = builder.geo(new THREE.DodecahedronGeometry(0.09, 1));
  const pebbleMat = builder.stdMat({ color: '#ffffff', roughness: 0.84 });
  const rng = createRng(10202);
  const stoneCount = 42;
  const inst = new THREE.InstancedMesh(pebbleGeo, pebbleMat, stoneCount);
  inst.castShadow = true;
  inst.receiveShadow = true;
  builder.trackDisposable(inst);
  const stonePalette = [
    new THREE.Color('#8e857a'),
    new THREE.Color('#a69682'),
    new THREE.Color('#736c66'),
    new THREE.Color('#b8a082'),
  ];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < stoneCount; i++) {
    const t = i / (stoneCount - 1);
    const pt = creekCurve.getPointAt(t);
    const tan = creekCurve.getTangentAt(t);
    const perp = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    const side = i % 3 === 0 ? (rng() - 0.5) * 0.55 : (i % 2 === 0 ? 1 : -1) * (0.48 + rng() * 0.16);
    const p = pt.clone().addScaledVector(perp, side);
    dummy.position.set(p.x, floorY + 0.022, p.z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(0.85 + rng() * 0.9, 0.36 + rng() * 0.24, 0.75 + rng() * 0.75);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    inst.setColorAt(i, stonePalette[i % stonePalette.length]);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  builder.group.add(inst);

  // Arched Timber Woodland Footbridge spanning the pebble creek at back-left
  const bridge = new THREE.Group();
  bridge.position.set(-3.35, floorY, -3.45);
  bridge.rotation.y = 0.62;

  const cedarMat = builder.stdMat({
    map: createWoodTexture(builder, '#8b5734', '#583219', 10303),
    roughness: 0.84,
  });
  const cedarDarkMat = builder.stdMat({
    map: createWoodTexture(builder, '#6c4123', '#422411', 10304),
    roughness: 0.88,
  });

  const span = 2.05;
  const halfSpan = span * 0.5;
  const width = 0.92;
  const archH = 0.34;

  // Twin curved laminated arch stringer beams
  for (const sz of [-width * 0.5, width * 0.5]) {
    const archPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      const ax = THREE.MathUtils.lerp(-halfSpan, halfSpan, u);
      const ay = Math.sin(u * Math.PI) * archH + 0.04;
      archPts.push(new THREE.Vector3(ax, ay, sz));
    }
    const stringer = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(archPts, 0.042, 0.042, 18, 6)),
      cedarDarkMat,
    );
    stringer.castShadow = true;
    stringer.receiveShadow = true;
    bridge.add(stringer);

    // Curved top handrail
    const railPts = archPts.map((p) => new THREE.Vector3(p.x, p.y + 0.54, p.z));
    const rail = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(railPts, 0.032, 0.032, 18, 6)),
      cedarMat,
    );
    rail.castShadow = true;
    bridge.add(rail);
  }

  // 13 curved timber deck planks
  const plankGeo = builder.geo(new THREE.BoxGeometry(0.135, 0.032, width + 0.06));
  for (let p = 0; p < 13; p++) {
    const u = (p + 0.5) / 13;
    const px = THREE.MathUtils.lerp(-halfSpan + 0.06, halfSpan - 0.06, u);
    const py = Math.sin(u * Math.PI) * archH + 0.068;
    const slope = Math.cos(u * Math.PI) * (Math.PI / span) * archH;
    const plank = new THREE.Mesh(plankGeo, cedarMat);
    plank.position.set(px, py, 0);
    plank.rotation.z = Math.atan(slope);
    plank.castShadow = true;
    plank.receiveShadow = true;
    bridge.add(plank);
  }

  // 6 chamfered posts with beveled pyramid finials & intermediate balusters
  const postGeo = builder.geo(new THREE.BoxGeometry(0.072, 0.68, 0.072));
  const capGeo = builder.geo(new THREE.ConeGeometry(0.056, 0.05, 4));
  for (const u of [0.02, 0.5, 0.98]) {
    const px = THREE.MathUtils.lerp(-halfSpan, halfSpan, u);
    const py = Math.sin(u * Math.PI) * archH;
    for (const sz of [-width * 0.5, width * 0.5]) {
      const post = new THREE.Mesh(postGeo, cedarDarkMat);
      post.position.set(px, py + 0.34, sz);
      post.castShadow = true;
      const cap = new THREE.Mesh(capGeo, cedarMat);
      cap.position.set(px, py + 0.705, sz);
      cap.rotation.y = Math.PI / 4;
      bridge.add(post, cap);
    }
  }
  const balusterGeo = builder.geo(new THREE.BoxGeometry(0.03, 0.5, 0.03));
  for (const u of [0.18, 0.34, 0.66, 0.82]) {
    const px = THREE.MathUtils.lerp(-halfSpan, halfSpan, u);
    const py = Math.sin(u * Math.PI) * archH + 0.31;
    for (const sz of [-width * 0.5, width * 0.5]) {
      const bal = new THREE.Mesh(balusterGeo, cedarMat);
      bal.position.set(px, py, sz);
      bridge.add(bal);
    }
  }

  builder.group.add(bridge);
}

function addGoldenGinkgoCanopyAccents(
  builder: DioramaBuilder,
  treeGroup: THREE.Group,
  seed: number,
): void {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(-0.075, 0.095);
  s.quadraticCurveTo(-0.04, 0.135, -0.006, 0.105);
  s.lineTo(0, 0.078);
  s.lineTo(0.006, 0.105);
  s.quadraticCurveTo(0.04, 0.135, 0.075, 0.095);
  s.closePath();

  const geo = builder.geo(new THREE.ShapeGeometry(s, 3));
  const mat = builder.stdMat({ color: '#ffffff', roughness: 0.68, side: THREE.DoubleSide });
  const count = 90;
  const inst = new THREE.InstancedMesh(geo, mat, count);
  inst.castShadow = true;
  builder.trackDisposable(inst);

  const anchors = [
    new THREE.Vector3(0.08, 2.35, 0.05),
    new THREE.Vector3(0.62, 2.05, 0.2),
    new THREE.Vector3(-0.64, 2.22, -0.14),
    new THREE.Vector3(0.28, 2.68, -0.4),
    new THREE.Vector3(-0.36, 2.48, 0.44),
  ];
  const palette = [
    new THREE.Color('#f0c240'),
    new THREE.Color('#e3a72e'),
    new THREE.Color('#f6d763'),
    new THREE.Color('#d48b28'),
  ];
  const rng = createRng(seed);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const a = anchors[i % anchors.length];
    const theta = rng() * Math.PI * 2;
    const rad = 0.1 + rng() * 0.48;
    dummy.position.set(
      a.x + Math.cos(theta) * rad,
      a.y + (rng() - 0.35) * 0.38,
      a.z + Math.sin(theta) * rad,
    );
    dummy.rotation.set((rng() - 0.5) * 1.6, rng() * Math.PI * 2, (rng() - 0.5) * 1.6);
    dummy.scale.setScalar(0.95 + rng() * 0.6);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    inst.setColorAt(i, palette[i % palette.length]);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  treeGroup.add(inst);
}

function addOctoberAlmanacPedestal(builder: DioramaBuilder, floorY: number): void {
  const stand = new THREE.Group();
  stand.position.set(-2.65, floorY, 0.9);
  stand.rotation.y = 0.34;

  const cedarMat = builder.stdMat({
    map: createWoodTexture(builder, '#8a4c28', '#522913', 10401),
    roughness: 0.72,
  });
  const brassMat = builder.stdMat({ color: '#cfa04c', roughness: 0.28, metalness: 0.82 });

  // Turned stepped base & fluted pedestal column reaching cleanly into lectern cradle
  const basePts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.24, 0),
    new THREE.Vector2(0.24, 0.03),
    new THREE.Vector2(0.19, 0.065),
    new THREE.Vector2(0.12, 0.095),
    new THREE.Vector2(0.08, 0.14),
    new THREE.Vector2(0.068, 0.34),
    new THREE.Vector2(0.092, 0.4),
    new THREE.Vector2(0.062, 0.46),
    new THREE.Vector2(0.072, 0.68),
    new THREE.Vector2(0.135, 0.755),
    new THREE.Vector2(0, 0.755),
  ];
  const pillar = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(basePts, 10)), cedarMat);
  pillar.castShadow = true;
  pillar.receiveShadow = true;
  stand.add(pillar);

  // Carved corbel bracket under the tilted lectern board
  const corbel = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.28, 0.08, 0.24)), cedarMat);
  corbel.position.set(0, 0.735, 0);
  corbel.castShadow = true;
  stand.add(corbel);

  // Brass collar rings around turned shaft
  for (const ry of [0.14, 0.4, 0.68]) {
    const ring = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.078, 0.008, 6, 16)), brassMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = ry;
    stand.add(ring);
  }

  // Slanted carved lectern shelf + bottom lip stop
  const deskTilt = 0.26;
  const lectern = new THREE.Group();
  lectern.position.set(0, 0.76, 0);
  lectern.rotation.x = deskTilt;

  const board = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.8, 0.032, 0.48)), cedarMat);
  board.castShadow = true;
  board.receiveShadow = true;
  const lip = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.8, 0.042, 0.024)), cedarMat);
  lip.position.set(0, 0.022, 0.228);
  lip.castShadow = true;
  lectern.add(board, lip);

  // Open Illuminated Amber Almanac resting flush on slanted board
  const almanac = builder.addOpenBook(0, 0, 0, 0, 0.56, {
    coverHex: '#7d3a1e',
    pageHex: '#f5ebd6',
    inkHex: '#4f2f1a',
    ribbonHex: '#c87724',
    illustrated: true,
    tiltX: 0,
  });
  lectern.add(almanac);
  almanac.position.set(-0.1, 0.018, -0.01);
  almanac.rotation.set(0, 0.04, 0);

  // Brass pocket astrolabe / compass on right corner of lectern board
  const compass = new THREE.Group();
  compass.position.set(0.28, 0.016, 0.09);
  compass.rotation.y = -0.25;

  const casingPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.068, 0),
    new THREE.Vector2(0.072, 0.012),
    new THREE.Vector2(0.066, 0.026),
    new THREE.Vector2(0.058, 0.026),
    new THREE.Vector2(0.056, 0.014),
    new THREE.Vector2(0, 0.014),
  ];
  const casing = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(casingPts, 24)), brassMat);
  casing.castShadow = true;

  const dialTex = createCanvasTex(builder, 128, 128, (ctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    ctx.fillStyle = '#f4ebd6';
    ctx.beginPath();
    ctx.arc(cx, cy, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4a301c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 52, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const rIn = i % 4 === 0 ? 34 : 44;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
      ctx.lineTo(cx + Math.cos(a) * 52, cy + Math.sin(a) * 52);
      ctx.stroke();
    }
  });
  const dial = new THREE.Mesh(
    builder.geo(new THREE.CircleGeometry(0.056, 20)),
    builder.stdMat({ map: dialTex, roughness: 0.4 }),
  );
  dial.rotation.x = -Math.PI / 2;
  dial.position.y = 0.015;

  const needleShape = new THREE.Shape();
  needleShape.moveTo(0, 0.044);
  needleShape.lineTo(0.008, 0);
  needleShape.lineTo(0, -0.044);
  needleShape.lineTo(-0.008, 0);
  needleShape.closePath();
  const needleGeo = builder.geo(new THREE.ShapeGeometry(needleShape, 2));
  needleGeo.rotateX(-Math.PI / 2);
  const needle = new THREE.Mesh(
    needleGeo,
    builder.stdMat({ color: '#8f291c', roughness: 0.35, metalness: 0.5 }),
  );
  needle.position.y = 0.018;
  needle.rotation.y = 0.55;

  const glassCover = new THREE.Mesh(
    builder.geo(new THREE.CircleGeometry(0.058, 20)),
    builder.stdMat({ color: '#eef5f8', transparent: true, opacity: 0.25, roughness: 0.08 }),
  );
  glassCover.rotation.x = -Math.PI / 2;
  glassCover.position.y = 0.025;

  const thumbRing = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.016, 0.004, 6, 12)),
    brassMat,
  );
  thumbRing.rotation.x = Math.PI / 2;
  thumbRing.position.set(0, 0.014, -0.082);

  compass.add(casing, dial, needle, glassCover, thumbRing);
  lectern.add(compass);
  stand.add(lectern);

  // Buckled Leather Field Satchel resting against the pedestal base
  const satchel = new THREE.Group();
  satchel.position.set(-0.28, 0.006, 0.18);
  satchel.rotation.set(-0.18, 0.42, 0.06);

  const leatherMat = builder.stdMat({
    map: createWoodTexture(builder, '#6a381e', '#452210', 10420),
    roughness: 0.66,
  });
  const leatherDarkMat = builder.stdMat({ color: '#472412', roughness: 0.72 });

  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-0.16, 0);
  bodyShape.lineTo(0.16, 0);
  bodyShape.quadraticCurveTo(0.18, 0.02, 0.17, 0.22);
  bodyShape.lineTo(-0.17, 0.22);
  bodyShape.quadraticCurveTo(-0.18, 0.02, -0.16, 0);
  const bodyGeo = builder.geo(
    new THREE.ExtrudeGeometry(bodyShape, {
      depth: 0.09,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
    }),
  );
  bodyGeo.translate(0, 0.012, -0.045);
  const satchelBody = new THREE.Mesh(bodyGeo, leatherMat);
  satchelBody.castShadow = true;
  satchelBody.receiveShadow = true;

  // Curved front flap
  const flapShape = new THREE.Shape();
  flapShape.moveTo(-0.175, 0.24);
  flapShape.lineTo(0.175, 0.24);
  flapShape.lineTo(0.172, 0.11);
  flapShape.quadraticCurveTo(0, 0.085, -0.172, 0.11);
  flapShape.closePath();
  const flapGeo = builder.geo(
    new THREE.ExtrudeGeometry(flapShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelSize: 0.005,
      bevelThickness: 0.005,
      bevelSegments: 1,
    }),
  );
  const flap = new THREE.Mesh(flapGeo, leatherDarkMat);
  flap.position.z = 0.046;
  flap.castShadow = true;

  // Twin vertical leather straps + brass roller buckles
  const strapGeo = builder.geo(new THREE.BoxGeometry(0.026, 0.17, 0.014));
  const buckleGeo = builder.geo(new THREE.TorusGeometry(0.016, 0.004, 6, 4));
  for (const sx of [-0.09, 0.09]) {
    const strap = new THREE.Mesh(strapGeo, leatherDarkMat);
    strap.position.set(sx, 0.14, 0.062);
    const buckle = new THREE.Mesh(buckleGeo, brassMat);
    buckle.position.set(sx, 0.085, 0.072);
    buckle.rotation.z = Math.PI / 4;
    satchel.add(strap, buckle);
  }

  // Rolled leather carry handle + tucked parchment scroll
  const handle = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(-0.07, 0.23, 0),
          new THREE.Vector3(-0.04, 0.295, 0),
          new THREE.Vector3(0.04, 0.295, 0),
          new THREE.Vector3(0.07, 0.23, 0),
        ],
        0.011,
        0.011,
        10,
        6,
      ),
    ),
    leatherDarkMat,
  );
  const scroll = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.02, 0.02, 0.26, 12)),
    builder.stdMat({ color: '#ede0c4', roughness: 0.8 }),
  );
  scroll.rotation.z = -0.58;
  scroll.position.set(0.16, 0.21, -0.02);

  satchel.add(satchelBody, flap, handle, scroll);
  stand.add(satchel);
  builder.group.add(stand);
}

function addOctoberTeapotBoulderVignette(builder: DioramaBuilder, floorY: number): void {
  // Copper Storm Lantern on Curved Cedar Post (1 warm PointLight)
  builder.addWeatherLantern(2.85, floorY, 0.55, 1.0, {
    metalHex: '#b56738',
    flameHex: '#ffbe55',
    lightIntensity: 0.72,
    postHeight: 1.55,
    rotY: Math.PI * 0.88,
  });

  // Sculpted Mossy Woodland Boulder beside the lantern post
  const boulderGeo = builder.geo(new THREE.SphereGeometry(0.46, 22, 16));
  const pos = boulderGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const a = Math.atan2(vz, vx);
    const ridge = 1 + 0.14 * Math.sin(a * 3 + 0.6) + 0.08 * Math.cos(a * 5 - 1.1);
    // Natural flat tabletop boulder ledge at upper surface
    const flattenedY = vy > 0.16 ? 0.16 + (vy - 0.16) * 0.12 : vy;
    pos.setXYZ(i, vx * ridge * 1.12, flattenedY * 0.82, vz * ridge * 0.94);
  }
  boulderGeo.computeVertexNormals();

  const boulderMat = builder.stdMat({
    map: createStoneTexture(builder, '#857d73', '#625a52', '#a89f93', 10501),
    roughness: 0.9,
  });
  const boulder = new THREE.Mesh(boulderGeo, boulderMat);
  boulder.position.set(2.58, floorY + 0.18, 0.96);
  boulder.castShadow = true;
  boulder.receiveShadow = true;
  builder.group.add(boulder);

  // Velvety moss cushions clinging to the boulder flanks
  const mossMat = builder.stdMat({ color: '#5b6f3d', roughness: 0.94 });
  const mossGeo = builder.geo(new THREE.SphereGeometry(0.14, 10, 8));
  for (const [mx, my, mz, sx, sy, sz] of [
    [2.22, floorY + 0.08, 1.06, 1.3, 0.45, 1.1],
    [2.94, floorY + 0.07, 1.08, 1.1, 0.4, 1.2],
    [2.44, floorY + 0.24, 1.28, 0.9, 0.35, 0.8],
  ] as const) {
    const moss = new THREE.Mesh(mossGeo, mossMat);
    moss.position.set(mx, my, mz);
    moss.scale.set(sx, sy, sz);
    moss.receiveShadow = true;
    builder.group.add(moss);
  }

  // Glazed Stoneware Teapot resting flush on top of the flat boulder ledge (y ~ floorY + 0.338)
  const ledgeY = floorY + 0.338;
  const teapot = new THREE.Group();
  teapot.position.set(2.52, ledgeY, 0.94);
  teapot.rotation.y = -0.58;

  const glazeTex = createCanvasTex(builder, 128, 128, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#964b25');
    grad.addColorStop(0.45, '#c47233');
    grad.addColorStop(0.85, '#7a5130');
    grad.addColorStop(1, '#593b24');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    const rng = createRng(10550);
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = 'rgba(245, 210, 150, 0.2)';
      ctx.fillRect(rng() * w, rng() * h, 1.8, 1.8);
    }
  });
  const potMat = builder.stdMat({ map: glazeTex, roughness: 0.3, metalness: 0.06 });

  const potPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.085, 0),
    new THREE.Vector2(0.135, 0.062),
    new THREE.Vector2(0.128, 0.122),
    new THREE.Vector2(0.072, 0.158),
    new THREE.Vector2(0.082, 0.172),
    new THREE.Vector2(0.066, 0.172),
    new THREE.Vector2(0.056, 0.155),
  ];
  const body = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(potPts, 24)), potMat);
  body.castShadow = true;
  body.receiveShadow = true;

  const lidPts = [
    new THREE.Vector2(0.064, 0.16),
    new THREE.Vector2(0.072, 0.174),
    new THREE.Vector2(0.036, 0.188),
    new THREE.Vector2(0.012, 0.194),
    new THREE.Vector2(0.022, 0.212),
    new THREE.Vector2(0, 0.22),
  ];
  const lid = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(lidPts, 20)), potMat);
  lid.castShadow = true;

  const spout = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(-0.11, 0.075, 0),
          new THREE.Vector3(-0.165, 0.105, 0),
          new THREE.Vector3(-0.185, 0.152, 0),
          new THREE.Vector3(-0.205, 0.164, 0),
        ],
        0.02,
        0.01,
        14,
        8,
      ),
    ),
    potMat,
  );
  spout.castShadow = true;

  const handle = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(0.08, 0.14, 0),
          new THREE.Vector3(0.175, 0.155, 0),
          new THREE.Vector3(0.185, 0.085, 0),
          new THREE.Vector3(0.115, 0.048, 0),
        ],
        0.013,
        0.012,
        14,
        8,
      ),
    ),
    potMat,
  );
  handle.castShadow = true;

  // Delicate rising steam wisps from teapot spout & lid
  const steamMat = builder.stdMat({
    color: '#fff6ea',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  for (let s = 0; s < 2; s++) {
    const sx = s === 0 ? -0.2 : -0.185;
    const wisp = new THREE.Mesh(
      builder.geo(
        createTaperedTubeGeometry(
          [
            new THREE.Vector3(sx, 0.175, 0),
            new THREE.Vector3(sx - 0.01, 0.24, 0.01),
            new THREE.Vector3(sx + 0.012, 0.315, -0.01),
            new THREE.Vector3(sx - 0.005, 0.38, 0.006),
          ],
          0.012,
          0.002,
          12,
          6,
        ),
      ),
      steamMat,
    );
    teapot.add(wisp);
    builder.floatingObjects.push({
      mesh: wisp,
      phase: s * 1.9 + 0.5,
      ampY: 0.02,
      speed: 1.5,
      baseY: 0,
      spinY: s === 0 ? 0.35 : -0.35,
    });
  }

  teapot.add(body, lid, spout, handle);
  builder.group.add(teapot);

  // Small stoneware teacup beside teapot on the boulder
  const cupPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.028, 0),
    new THREE.Vector2(0.042, 0.045),
    new THREE.Vector2(0.037, 0.046),
    new THREE.Vector2(0.025, 0.008),
    new THREE.Vector2(0, 0.008),
  ];
  const stoneCup = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(cupPts, 18)), potMat);
  stoneCup.position.set(2.74, ledgeY - 0.004, 1.03);
  stoneCup.castShadow = true;
  builder.group.add(stoneCup);

  // Sculpted Oak Acorn & Mahogany Chestnut Cluster (capped cross-hatched acorns!)
  const acornNutPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.004, 0.008),
    new THREE.Vector2(0.024, 0.028),
    new THREE.Vector2(0.026, 0.056),
    new THREE.Vector2(0.018, 0.072),
    new THREE.Vector2(0, 0.075),
  ];
  const acornNutGeo = builder.geo(new THREE.LatheGeometry(acornNutPts, 14));
  const acornNutMat = builder.stdMat({ color: '#8a5228', roughness: 0.34, metalness: 0.05 });

  const cupuleTex = createCanvasTex(builder, 64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#4e3520';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#332012';
    ctx.lineWidth = 1.5;
    for (let i = -h; i < w + h; i += 8) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + h, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i, h);
      ctx.lineTo(i + h, 0);
      ctx.stroke();
    }
  });
  const cupulePts = [
    new THREE.Vector2(0.027, 0.048),
    new THREE.Vector2(0.03, 0.062),
    new THREE.Vector2(0.023, 0.078),
    new THREE.Vector2(0.008, 0.085),
    new THREE.Vector2(0.004, 0.104),
    new THREE.Vector2(0, 0.105),
  ];
  const cupuleGeo = builder.geo(new THREE.LatheGeometry(cupulePts, 14));
  const cupuleMat = builder.stdMat({ map: cupuleTex, roughness: 0.88 });

  const chestnutPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.022, 0.004),
    new THREE.Vector2(0.032, 0.022),
    new THREE.Vector2(0.025, 0.044),
    new THREE.Vector2(0.006, 0.054),
    new THREE.Vector2(0, 0.056),
  ];
  const chestnutGeo = builder.geo(new THREE.LatheGeometry(chestnutPts, 14));
  chestnutGeo.scale(1.15, 0.88, 0.85);
  const chestnutMat = builder.stdMat({ color: '#5b2412', roughness: 0.2, metalness: 0.08 });

  const acornSpots: [number, number, number, number, number][] = [
    [2.76, ledgeY + 0.022, 0.84, 1.15, 0.4],
    [2.82, ledgeY + 0.02, 0.9, 1.05, -1.1],
    [2.38, floorY + 0.028, 1.24, 1.28, 0.85],
    [2.46, floorY + 0.026, 1.28, 1.12, -0.5],
  ];
  for (const [ax, ay, az, asc, arot] of acornSpots) {
    const acorn = new THREE.Group();
    acorn.position.set(ax, ay, az);
    acorn.rotation.set(Math.PI * 0.44, arot, 0.2);
    acorn.scale.setScalar(asc);
    const nut = new THREE.Mesh(acornNutGeo, acornNutMat);
    nut.castShadow = true;
    const cap = new THREE.Mesh(cupuleGeo, cupuleMat);
    cap.castShadow = true;
    acorn.add(nut, cap);
    builder.group.add(acorn);
  }

  for (const [cx, cy, cz, crot] of [
    [2.3, floorY + 0.006, 1.18, 0.35],
    [2.41, floorY + 0.006, 1.32, -0.9],
  ] as const) {
    const nut = new THREE.Mesh(chestnutGeo, chestnutMat);
    nut.position.set(cx, cy, cz);
    nut.rotation.set(0.25, crot, -0.15);
    nut.castShadow = true;
    builder.group.add(nut);
  }
}

function buildOctoberAlmanac(builder: DioramaBuilder, floorY: number): void {
  // 1. Sky & Celestial: Crisp golden-amber October afternoon Sun + sunlit autumn cloud wisps
  builder.addSun({
    x: -5.6,
    y: 4.3,
    z: -16.0,
    radius: 1.12,
    coreColor: '#fff5d4',
    haloColor: '#e68c3a',
    haloOpacity: 0.66,
  });
  builder.addCloudWisps([
    { x: -1.8, y: 5.9, z: -16.5, scale: 4.0, opacity: 0.52, tint: '#ffeede', driftAmp: 0.07 },
    { x: 4.8, y: 5.4, z: -15.6, scale: 4.4, opacity: 0.56, tint: '#ffebd2', driftAmp: 0.08 },
    { x: 8.2, y: 4.8, z: -14.8, scale: 3.3, opacity: 0.45, tint: '#ffe4c4', driftAmp: 0.06 },
    { x: -8.8, y: 5.1, z: -15.4, scale: 3.2, opacity: 0.46, tint: '#fff2e2', driftAmp: 0.06 },
  ]);

  // 2. Layered burnt-amber & russet mountain ridges
  builder.addHorizonRidge(floorY, '#82482c', 15.2, 0.65, 2.05, 13);
  builder.addHorizonRidge(floorY, '#a66942', 19.5, 0.95, 2.75, 16);

  // 3. Flagstone woodland walk, dry pebble creek & rich drifts of 5-lobed maple leaves
  builder.addGroundStage(floorY, 'flagstone', '#ddd0be', '#c4aa8e', '#9b5c34', 12.5);
  addDryPebbleCreekAndFootbridge(builder, floorY);

  const mapleLeafGeo = createPalmateMapleLeafGeometry(builder, 1.0);
  addFlatGroundScatter(
    builder,
    floorY,
    190,
    mapleLeafGeo,
    ['#c94224', '#de6e28', '#e8a436', '#b3321e', '#a85124'],
    {
      minRadius: 2.22,
      maxRadius: 7.4,
      scaleRange: [0.78, 1.38],
      yOffset: 0.015,
      seed: 10099,
      allowInFrontCorridor: true,
      tiltAmp: 0.2,
    },
  );

  // 4. Vibrant Sugar Maple & Golden Ginkgo Trees
  builder.addDeciduousTree(-4.2, floorY, -1.75, 1.22, {
    species: 'maple',
    leafPalette: ['#c94224', '#de6e28', '#e8a436', '#b3321e'],
    leafClusters: 26,
  });
  builder.addDeciduousTree(4.1, floorY, -2.15, 1.18, {
    species: 'maple',
    leafPalette: ['#c94224', '#de6e28', '#e8a436', '#b3321e'],
    leafClusters: 26,
  });
  const ginkgoTree = builder.addDeciduousTree(5.15, floorY, -4.35, 1.12, {
    species: 'oak',
    leafPalette: ['#e8b838', '#f2cc52', '#d49a2a'],
    leafClusters: 14,
  });
  addGoldenGinkgoCanopyAccents(builder, ginkgoTree, 10601);

  builder.addDeciduousTree(-5.5, floorY, -4.6, 1.26, {
    species: 'maple',
    leafPalette: ['#b3321e', '#c94224', '#de6e28'],
    leafClusters: 20,
  });

  // 5. Foreground Vignette Left: Carved Cedar Almanac Pedestal, Illuminated Almanac, Compass & Satchel
  addOctoberAlmanacPedestal(builder, floorY);

  // 6. Foreground Vignette Right: Copper Storm Lantern, Mossy Boulder, Teapot & Acorn/Chestnut Cluster
  addOctoberTeapotBoulderVignette(builder, floorY);
}

/* -------------------------------------------------------------------------- */
/* MONTH 11: NOVEMBER · SLATE STUDY ("Cool stone & brass nib")               */
/* -------------------------------------------------------------------------- */

function addSlateCourtyardBalustrade(builder: DioramaBuilder, floorY: number): void {
  const wall = new THREE.Group();
  const radius = 4.4;
  const startA = Math.PI * 1.15;
  const endA = Math.PI * 1.85;

  const slateMat = builder.stdMat({
    map: createStoneTexture(builder, '#686e7d', '#4b505d', '#878e9e', 11101),
    roughness: 0.78,
  });
  const slateDarkMat = builder.stdMat({
    map: createStoneTexture(builder, '#515663', '#383c47', '#6c7282', 11102),
    roughness: 0.82,
  });

  // Continuous curved stone plinth curb & molded coping top rail
  const arcPts: THREE.Vector3[] = [];
  const segs = 28;
  for (let i = 0; i <= segs; i++) {
    const a = THREE.MathUtils.lerp(startA, endA, i / segs);
    arcPts.push(new THREE.Vector3(Math.cos(a) * radius, floorY, Math.sin(a) * radius));
  }

  const curbPts = arcPts.map((p) => new THREE.Vector3(p.x, floorY + 0.06, p.z));
  const curbGeo = builder.geo(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curbPts), 48, 0.085, 6, false),
  );
  curbGeo.scale(1, 0.7, 1);
  const curb = new THREE.Mesh(curbGeo, slateDarkMat);
  curb.receiveShadow = true;
  curb.castShadow = true;

  const railPts = arcPts.map((p) => new THREE.Vector3(p.x, floorY + 0.62, p.z));
  const railGeo = builder.geo(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts), 48, 0.072, 6, false),
  );
  railGeo.scale(1, 0.56, 1);
  const rail = new THREE.Mesh(railGeo, slateMat);
  rail.castShadow = true;
  rail.receiveShadow = true;
  wall.add(curb, rail);

  // Turned stone balusters along the curved rail
  const balPts = [
    new THREE.Vector2(0.056, 0),
    new THREE.Vector2(0.056, 0.045),
    new THREE.Vector2(0.03, 0.08),
    new THREE.Vector2(0.054, 0.21),
    new THREE.Vector2(0.03, 0.36),
    new THREE.Vector2(0.026, 0.44),
    new THREE.Vector2(0.052, 0.49),
    new THREE.Vector2(0.052, 0.52),
  ];
  const balGeo = builder.geo(new THREE.LatheGeometry(balPts, 12));

  const pierAngles = [startA, THREE.MathUtils.lerp(startA, endA, 0.34), THREE.MathUtils.lerp(startA, endA, 0.66), endA];
  const balCount = 18;
  for (let i = 0; i < balCount; i++) {
    const a = THREE.MathUtils.lerp(startA + 0.06, endA - 0.06, i / (balCount - 1));
    if (pierAngles.some((pa) => Math.abs(pa - a) < 0.075)) continue;
    const bal = new THREE.Mesh(balGeo, slateMat);
    bal.position.set(Math.cos(a) * radius, floorY + 0.09, Math.sin(a) * radius);
    bal.castShadow = true;
    wall.add(bal);
  }

  // Carved stone piers & turned sphere finials at outer ends
  const pierGeo = builder.geo(new THREE.BoxGeometry(0.24, 0.72, 0.24));
  const capGeo = builder.geo(new THREE.BoxGeometry(0.3, 0.065, 0.3));
  const finialOrbGeo = builder.geo(new THREE.SphereGeometry(0.085, 14, 12));
  const finialNeckGeo = builder.geo(new THREE.CylinderGeometry(0.045, 0.065, 0.055, 12));

  for (let p = 0; p < pierAngles.length; p++) {
    const a = pierAngles[p];
    const px = Math.cos(a) * radius;
    const pz = Math.sin(a) * radius;

    const pier = new THREE.Mesh(pierGeo, slateDarkMat);
    pier.position.set(px, floorY + 0.36, pz);
    pier.rotation.y = -a;
    pier.castShadow = true;
    pier.receiveShadow = true;

    const cap = new THREE.Mesh(capGeo, slateMat);
    cap.position.set(px, floorY + 0.74, pz);
    cap.rotation.y = -a;
    cap.castShadow = true;
    wall.add(pier, cap);

    if (p === 0 || p === pierAngles.length - 1) {
      const neck = new THREE.Mesh(finialNeckGeo, slateMat);
      neck.position.set(px, floorY + 0.8, pz);
      const orb = new THREE.Mesh(finialOrbGeo, slateMat);
      orb.position.set(px, floorY + 0.895, pz);
      orb.castShadow = true;
      wall.add(neck, orb);
    }
  }

  builder.group.add(wall);
}

function addNovemberSlateStudyDesk(builder: DioramaBuilder, floorY: number): void {
  const desk = new THREE.Group();
  desk.position.set(-2.78, floorY, 0.96);
  desk.rotation.y = 0.35;

  const slateTopMat = builder.stdMat({
    map: createStoneTexture(builder, '#4a505c', '#313640', '#697182', 11201),
    roughness: 0.44,
    metalness: 0.14,
  });
  const oakMat = builder.stdMat({
    map: createWoodTexture(builder, '#3d332c', '#241d18', 11202),
    roughness: 0.74,
  });
  const brassMat = builder.stdMat({ color: '#c89b48', roughness: 0.26, metalness: 0.82 });

  const dw = 1.24;
  const dd = 0.68;
  const topY = 0.66;

  // Chamfered dark-slate tabletop
  const slateShape = new THREE.Shape();
  const hw = dw * 0.5;
  const hd = dd * 0.5;
  slateShape.moveTo(-hw + 0.02, -hd);
  slateShape.lineTo(hw - 0.02, -hd);
  slateShape.lineTo(hw, -hd + 0.02);
  slateShape.lineTo(hw, hd - 0.02);
  slateShape.lineTo(hw - 0.02, hd);
  slateShape.lineTo(-hw + 0.02, hd);
  slateShape.lineTo(-hw, hd - 0.02);
  slateShape.lineTo(-hw, -hd + 0.02);
  slateShape.closePath();

  const slateGeo = builder.geo(
    new THREE.ExtrudeGeometry(slateShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelSize: 0.012,
      bevelThickness: 0.01,
      bevelSegments: 2,
    }),
  );
  slateGeo.rotateX(Math.PI / 2);
  const tabletop = new THREE.Mesh(slateGeo, slateTopMat);
  tabletop.position.y = topY - 0.01;
  tabletop.castShadow = true;
  tabletop.receiveShadow = true;
  desk.add(tabletop);

  // Dark fumed-oak apron box + 2 front drawers with turned brass knobs
  const apron = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(dw - 0.14, 0.105, dd - 0.12)), oakMat);
  apron.position.y = topY - 0.1;
  apron.castShadow = true;
  desk.add(apron);

  const drawerGeo = builder.geo(new THREE.BoxGeometry(0.42, 0.072, 0.018));
  const knobGeo = builder.geo(new THREE.SphereGeometry(0.014, 10, 10));
  for (const dx of [-0.25, 0.25]) {
    const face = new THREE.Mesh(drawerGeo, oakMat);
    face.position.set(dx, topY - 0.1, (dd - 0.12) * 0.5 + 0.008);
    const knob = new THREE.Mesh(knobGeo, brassMat);
    knob.position.set(dx, topY - 0.1, (dd - 0.12) * 0.5 + 0.026);
    desk.add(face, knob);
  }

  // 4 turned fumed-oak desk legs with brass foot ferrules seated flush on floor
  const legPts = [
    new THREE.Vector2(0.018, 0),
    new THREE.Vector2(0.022, 0.08),
    new THREE.Vector2(0.02, 0.24),
    new THREE.Vector2(0.036, 0.42),
    new THREE.Vector2(0.026, 0.5),
    new THREE.Vector2(0.038, 0.58),
  ];
  const legGeo = builder.geo(new THREE.LatheGeometry(legPts, 12));
  const ferruleGeo = builder.geo(new THREE.CylinderGeometry(0.021, 0.019, 0.045, 12));

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const lx = sx * (dw * 0.5 - 0.1);
      const lz = sz * (dd * 0.5 - 0.09);
      const leg = new THREE.Mesh(legGeo, oakMat);
      leg.position.set(lx, 0, lz);
      leg.castShadow = true;
      const ferrule = new THREE.Mesh(ferruleGeo, brassMat);
      ferrule.position.set(lx, 0.0225, lz);
      desk.add(leg, ferrule);
    }
  }

  // Leather Desk Blotter Pad + ruled study parchment sheet
  const blotterX = 0.06;
  const blotterZ = 0.05;
  const blotterMat = builder.stdMat({ color: '#2b282b', roughness: 0.62 });
  const blotter = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.56, 0.012, 0.36)), blotterMat);
  blotter.position.set(blotterX, topY + 0.006, blotterZ);
  blotter.receiveShadow = true;
  desk.add(blotter);

  const cornerGeo = builder.geo(new THREE.BoxGeometry(0.045, 0.015, 0.045));
  for (const cx of [-0.26, 0.26]) {
    for (const cz of [-0.16, 0.16]) {
      const corner = new THREE.Mesh(cornerGeo, brassMat);
      corner.position.set(blotterX + cx, topY + 0.007, blotterZ + cz);
      desk.add(corner);
    }
  }

  const sheetTex = createCanvasTex(builder, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#f2ece0';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#5a5046';
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.5;
    for (let r = 20; r < h - 18; r += 13) {
      ctx.beginPath();
      ctx.moveTo(14, r);
      ctx.lineTo(w - (r > 88 ? 46 : 16), r);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });
  const sheet = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.32, 0.004, 0.24)),
    builder.stdMat({ map: sheetTex, roughness: 0.85 }),
  );
  sheet.position.set(blotterX - 0.04, topY + 0.014, blotterZ - 0.02);
  sheet.rotation.y = 0.08;
  desk.add(sheet);

  // Faceted Glass Inkwell & Dip Pen (reparented into deskGroup)
  const inkwell = builder.addInkwellAndQuill(0, 0, 0, 0, 0.96, 'brass-nib');
  desk.add(inkwell);
  inkwell.position.set(0.28, topY, -0.16);
  inkwell.rotation.y = -0.25;

  // Bespoke Turned Cedar Penholder & Brass Dip-Pen Nib resting on a brass pen cradle
  const rest = new THREE.Group();
  rest.position.set(0.02, topY + 0.012, 0.16);
  rest.rotation.y = 0.18;
  const cradleGeo = builder.geo(new THREE.BoxGeometry(0.09, 0.014, 0.024));
  const cradle = new THREE.Mesh(cradleGeo, brassMat);
  cradle.position.y = 0.007;
  rest.add(cradle);

  const penPts = [
    new THREE.Vector2(0.007, 0),
    new THREE.Vector2(0.011, 0.04),
    new THREE.Vector2(0.013, 0.09),
    new THREE.Vector2(0.009, 0.18),
    new THREE.Vector2(0.005, 0.24),
  ];
  const penHandleGeo = builder.geo(new THREE.LatheGeometry(penPts, 12));
  penHandleGeo.rotateZ(-Math.PI / 2);
  const penHandle = new THREE.Mesh(
    penHandleGeo,
    builder.stdMat({
      map: createWoodTexture(builder, '#784024', '#4a2210', 11220),
      roughness: 0.45,
    }),
  );
  penHandle.position.set(-0.08, 0.023, 0);
  penHandle.castShadow = true;

  const ferrule = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.011, 0.01, 0.032, 12)),
    brassMat,
  );
  ferrule.rotation.z = Math.PI / 2;
  ferrule.position.set(-0.095, 0.023, 0);

  const nibShape = new THREE.Shape();
  nibShape.moveTo(0, 0);
  nibShape.lineTo(-0.018, 0.012);
  nibShape.lineTo(-0.068, 0.002);
  nibShape.lineTo(-0.068, -0.002);
  nibShape.lineTo(-0.018, -0.012);
  nibShape.closePath();
  const nibGeo = builder.geo(
    new THREE.ExtrudeGeometry(nibShape, { depth: 0.004, bevelEnabled: false }),
  );
  nibGeo.rotateX(Math.PI / 2);
  const nib = new THREE.Mesh(nibGeo, brassMat);
  nib.position.set(-0.11, 0.025, 0);
  const inkSlit = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.038, 0.005, 0.0022)),
    builder.stdMat({ color: '#1b1d24', roughness: 0.4 }),
  );
  inkSlit.position.set(-0.155, 0.023, 0);
  rest.add(penHandle, ferrule, nib, inkSlit);
  desk.add(rest);

  // Brass & Glass Magnifying Loupe resting flush on dark-slate desk beside blotter
  const loupe = new THREE.Group();
  loupe.position.set(0.39, topY, 0.06);
  loupe.rotation.y = -0.62;

  const bezel = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.062, 0.0085, 10, 24)),
    brassMat,
  );
  bezel.rotation.x = Math.PI / 2;
  bezel.position.y = 0.009;
  bezel.castShadow = true;

  const lensGeo = builder.geo(new THREE.SphereGeometry(0.056, 20, 12));
  lensGeo.scale(1, 0.16, 1);
  const lens = new THREE.Mesh(
    lensGeo,
    builder.stdMat({
      color: '#e8f4fa',
      roughness: 0.06,
      metalness: 0.12,
      transparent: true,
      opacity: 0.45,
    }),
  );
  lens.position.y = 0.009;

  const loupeCollar = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.011, 0.013, 0.028, 10)),
    brassMat,
  );
  loupeCollar.rotation.x = Math.PI / 2;
  loupeCollar.position.set(0, 0.009, 0.078);

  const loupeHandlePts = [
    new THREE.Vector2(0.008, 0),
    new THREE.Vector2(0.013, 0.045),
    new THREE.Vector2(0.015, 0.11),
    new THREE.Vector2(0.009, 0.145),
    new THREE.Vector2(0, 0.15),
  ];
  const loupeHandleGeo = builder.geo(new THREE.LatheGeometry(loupeHandlePts, 12));
  loupeHandleGeo.rotateX(Math.PI / 2);
  const loupeHandle = new THREE.Mesh(
    loupeHandleGeo,
    builder.stdMat({ color: '#4c2618', roughness: 0.42 }),
  );
  loupeHandle.position.set(0, 0.01, 0.09);
  loupeHandle.castShadow = true;
  loupe.add(bezel, lens, loupeCollar, loupeHandle);
  desk.add(loupe);

  // Stacked Bound Archival Folios on left side of desk
  const folios = [
    { w: 0.28, h: 0.048, d: 0.36, y: 0, rot: 0.05, col: '#343c4b' },
    { w: 0.26, h: 0.042, d: 0.34, y: 0.05, rot: -0.09, col: '#5c2d29' },
    { w: 0.24, h: 0.038, d: 0.31, y: 0.094, rot: 0.14, col: '#4d3b2d' },
  ];
  const pageMat = builder.stdMat({ color: '#ebe2cf', roughness: 0.86 });
  for (const f of folios) {
    const fg = new THREE.Group();
    fg.position.set(-0.39, topY + f.y, -0.05);
    fg.rotation.y = f.rot;

    const coverMat = builder.stdMat({ color: f.col, roughness: 0.68 });
    const botBoard = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(f.w, 0.008, f.d)), coverMat);
    botBoard.position.y = 0.004;
    const topBoard = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(f.w, 0.008, f.d)), coverMat);
    topBoard.position.y = f.h - 0.004;
    const block = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(f.w - 0.022, f.h - 0.016, f.d - 0.02)),
      pageMat,
    );
    block.position.set(0.008, f.h * 0.5, 0);
    const spine = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(f.h * 0.5, f.h * 0.5, f.d, 10, 1, false, 0, Math.PI)),
      coverMat,
    );
    spine.rotation.x = Math.PI / 2;
    spine.rotation.z = Math.PI;
    spine.position.set(-f.w * 0.5 + 0.006, f.h * 0.5, 0);

    // Brass clasp & gilt spine bands
    for (const bz of [-f.d * 0.28, 0, f.d * 0.28]) {
      const band = new THREE.Mesh(
        builder.geo(new THREE.CylinderGeometry(f.h * 0.52, f.h * 0.52, 0.014, 10, 1, false, 0, Math.PI)),
        brassMat,
      );
      band.rotation.x = Math.PI / 2;
      band.rotation.z = Math.PI;
      band.position.set(-f.w * 0.5 + 0.005, f.h * 0.5, bz);
      fg.add(band);
    }

    fg.add(botBoard, topBoard, block, spine);
    desk.add(fg);
  }

  builder.group.add(desk);
}

function addNovemberLanternAndSlatePlinth(builder: DioramaBuilder, floorY: number): void {
  // Wrought-Iron & Brass Storm Lantern casting warm amber contrast against cool slate
  builder.addWeatherLantern(2.82, floorY, 0.52, 1.0, {
    metalHex: '#252932',
    flameHex: '#ffba52',
    lightIntensity: 0.78,
    postHeight: 1.45,
    rotY: Math.PI * 0.88,
  });

  // Carved Slate Plinth beside the storm lantern
  const plinth = new THREE.Group();
  plinth.position.set(2.52, floorY, 0.96);
  plinth.rotation.y = -0.34;

  const slateMat = builder.stdMat({
    map: createStoneTexture(builder, '#5b6170', '#3d424f', '#7a8294', 11301),
    roughness: 0.58,
    metalness: 0.12,
  });
  const slateDarkMat = builder.stdMat({
    map: createStoneTexture(builder, '#434854', '#2c303a', '#5f6675', 11302),
    roughness: 0.65,
  });

  const plinthBase = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.46, 0.08, 0.46)), slateDarkMat);
  plinthBase.position.y = 0.04;
  plinthBase.castShadow = true;
  plinthBase.receiveShadow = true;

  const plinthShaft = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.34, 0.3, 0.34)), slateMat);
  plinthShaft.position.y = 0.23;
  plinthShaft.castShadow = true;
  plinthShaft.receiveShadow = true;

  const plinthCap = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.44, 0.06, 0.44)), slateDarkMat);
  plinthCap.position.y = 0.41;
  plinthCap.castShadow = true;
  plinthCap.receiveShadow = true;
  plinth.add(plinthBase, plinthShaft, plinthCap);

  // Stacked Stoneware Ink Bottles & Brass Wax Seal on top of the plinth (localY = 0.44)
  const capTop = 0.44;
  const corkMat = builder.stdMat({ color: '#9c7852', roughness: 0.9 });
  const brassMat = builder.stdMat({ color: '#cfa04c', roughness: 0.26, metalness: 0.82 });

  const bottleSpecs: {
    x: number;
    z: number;
    pts: THREE.Vector2[];
    col: string;
    corkY: number;
  }[] = [
    {
      x: -0.08,
      z: -0.05,
      col: '#516278',
      corkY: 0.21,
      pts: [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.052, 0),
        new THREE.Vector2(0.056, 0.12),
        new THREE.Vector2(0.022, 0.17),
        new THREE.Vector2(0.026, 0.21),
        new THREE.Vector2(0.018, 0.21),
      ],
    },
    {
      x: 0.07,
      z: -0.03,
      col: '#967c56',
      corkY: 0.145,
      pts: [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.048, 0),
        new THREE.Vector2(0.054, 0.07),
        new THREE.Vector2(0.024, 0.12),
        new THREE.Vector2(0.026, 0.145),
        new THREE.Vector2(0.018, 0.145),
      ],
    },
    {
      x: -0.01,
      z: 0.09,
      col: '#393e46',
      corkY: 0.175,
      pts: [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.042, 0),
        new THREE.Vector2(0.046, 0.11),
        new THREE.Vector2(0.02, 0.15),
        new THREE.Vector2(0.023, 0.175),
        new THREE.Vector2(0.016, 0.175),
      ],
    },
  ];

  for (const b of bottleSpecs) {
    const bMat = builder.stdMat({ color: b.col, roughness: 0.36, metalness: 0.08 });
    const bottle = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(b.pts, 16)), bMat);
    bottle.position.set(b.x, capTop, b.z);
    bottle.castShadow = true;
    const cork = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(0.018, 0.014, 0.032, 10)),
      corkMat,
    );
    cork.position.set(b.x, capTop + b.corkY + 0.008, b.z);
    plinth.add(bottle, cork);
  }

  // Turned brass wax-seal stamp beside a crimson wax seal disc
  const stampBase = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.02, 0.024, 0.018, 12)),
    brassMat,
  );
  stampBase.position.set(0.11, capTop + 0.009, 0.09);
  const stampHandle = new THREE.Mesh(
    builder.geo(new THREE.SphereGeometry(0.022, 10, 10)),
    builder.stdMat({ color: '#47281a', roughness: 0.48 }),
  );
  stampHandle.scale.set(0.85, 1.5, 0.85);
  stampHandle.position.set(0.11, capTop + 0.046, 0.09);
  plinth.add(stampBase, stampHandle);

  builder.group.add(plinth);

  // Stoneware Jug with Dry Silver Honesty (Lunaria) Seed-Pod Stems beside plinth
  builder.addTerracottaVessel(2.96, floorY, 1.1, 0.84, 'jug', '#4b5260', '#8c94a3');

  const stemsGroup = new THREE.Group();
  stemsGroup.position.set(2.96, floorY + 0.44, 1.1);
  const stemMat = builder.stdMat({ color: '#5b5046', roughness: 0.88 });
  const podMat = builder.stdMat({
    color: '#e8eaef',
    roughness: 0.24,
    metalness: 0.22,
    transparent: true,
    opacity: 0.84,
    side: THREE.DoubleSide,
  });
  const podGeo = builder.geo(new THREE.CircleGeometry(0.042, 14));
  podGeo.scale(0.86, 1.16, 1);

  const stemTargets: [number, number, number][] = [
    [-0.14, 0.46, 0.08],
    [0.08, 0.56, -0.1],
    [0.2, 0.42, 0.12],
    [-0.04, 0.62, 0.04],
    [0.14, 0.48, -0.02],
  ];
  for (let s = 0; s < stemTargets.length; s++) {
    const [tx, ty, tz] = stemTargets[s];
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(tx * 0.45, ty * 0.55, tz * 0.45),
      new THREE.Vector3(tx, ty, tz),
    ]);
    const st = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(curve.getPoints(8), 0.006, 0.0025, 10, 5)),
      stemMat,
    );
    stemsGroup.add(st);

    for (const u of [0.58, 0.78, 0.98]) {
      const p = curve.getPointAt(u);
      const pod = new THREE.Mesh(podGeo, podMat);
      pod.position.set(
        p.x + (u === 0.78 ? 0.032 : -0.024),
        p.y + (u === 0.98 ? 0.02 : 0),
        p.z + (s % 2 === 0 ? 0.02 : -0.02),
      );
      pod.rotation.set((s - 2) * 0.18, s * 0.9 + u * 2.1, (u - 0.5) * 0.4);
      stemsGroup.add(pod);
    }
  }

  builder.swayingObjects.push({ mesh: stemsGroup, phase: 2.3, amp: 0.035, axis: 'z' });
  builder.group.add(stemsGroup);
}

function buildNovemberSlateStudy(builder: DioramaBuilder, floorY: number): void {
  // 1. Sky & Celestial: Diffused pale winter-edge Sun + faint high waxing crescent Moon + pewter mist clouds
  builder.addSun({
    x: 5.8,
    y: 3.1,
    z: -17.5,
    radius: 0.95,
    coreColor: '#faf6ee',
    haloColor: '#d9d0c2',
    haloOpacity: 0.44,
  });
  builder.addMoon({
    x: -5.4,
    y: 5.6,
    z: -16.5,
    radius: 0.58,
    phase: 'crescent',
    tint: '#f3f5fa',
    haloColor: '#c8d0e0',
    haloOpacity: 0.16,
    skyTint: '#dbdce4',
    crescentSide: 1,
  });
  builder.addCloudWisps([
    { x: -3.2, y: 4.9, z: -15.6, scale: 4.5, opacity: 0.48, tint: '#d5d9e4', driftAmp: 0.06 },
    { x: 2.8, y: 5.5, z: -16.8, scale: 4.2, opacity: 0.44, tint: '#dcdfe8', driftAmp: 0.07 },
    { x: 7.4, y: 4.4, z: -15.2, scale: 3.6, opacity: 0.46, tint: '#cfd4e0', driftAmp: 0.05 },
    { x: -7.8, y: 4.1, z: -14.8, scale: 3.8, opacity: 0.44, tint: '#d2d6e2', driftAmp: 0.06 },
  ]);

  // 2. Charcoal-slate & pewter layered mountain ridges
  builder.addHorizonRidge(floorY, '#596070', 15.2, 0.72, 2.25, 13);
  builder.addHorizonRidge(floorY, '#767d8e', 19.5, 1.05, 2.95, 16);

  // 3. Damp dark-slate courtyard, glistening rain puddles & sparse late-fallen bronze leaves
  builder.addGroundStage(floorY, 'slate', '#b8bcc7', '#9aa0b0', '#767b8d', 12.5);

  builder.addWaterPool(-1.95, floorY, -2.55, 0.95, 0.62, '#7e8699', '#adb4c4', {
    animated: true,
    shimmerHex: '#edf2fa',
    seed: 1101,
  });
  builder.addWaterPool(2.85, floorY, 1.95, 0.85, 0.55, '#7e8699', '#adb4c4', {
    animated: true,
    shimmerHex: '#edf2fa',
    seed: 1102,
  });
  builder.addWaterPool(-3.15, floorY, 2.15, 0.72, 0.46, '#7e8699', '#adb4c4', {
    animated: true,
    shimmerHex: '#edf2fa',
    seed: 1103,
  });

  const lateLeafGeo = builder.geo(createBotanicalLeafGeometry(0.095, 0.175, false));
  addFlatGroundScatter(
    builder,
    floorY,
    75,
    lateLeafGeo,
    ['#8a6a4b', '#6e543c', '#9c7d5e', '#594638'],
    {
      minRadius: 2.25,
      maxRadius: 7.2,
      scaleRange: [0.7, 1.2],
      yOffset: 0.014,
      seed: 11099,
      allowInFrontCorridor: true,
      tiltAmp: 0.14,
    },
  );

  // 4. Midground Framing: Bare Late-Autumn Ash/Ironwood Trees & Carved Slate Courtyard Balustrade
  builder.addDeciduousTree(-4.15, floorY, -2.05, 1.18, {
    species: 'bare',
    barkColor: '#47454a',
    barkRidgeColor: '#29282c',
    leafPalette: ['#8a6a4b', '#6e543c'],
    leafClusters: 6,
  });
  builder.addDeciduousTree(4.25, floorY, -2.25, 1.14, {
    species: 'bare',
    barkColor: '#47454a',
    barkRidgeColor: '#29282c',
    leafPalette: ['#8a6a4b', '#6e543c'],
    leafClusters: 5,
  });
  builder.addDeciduousTree(-5.45, floorY, -4.55, 1.24, {
    species: 'bare',
    barkColor: '#47454a',
    barkRidgeColor: '#29282c',
    leafPalette: ['#8a6a4b', '#6e543c'],
    leafClusters: 4,
  });

  addSlateCourtyardBalustrade(builder, floorY);

  // 5. Foreground Vignette Left: Carved Dark-Slate Study Desk, Brass Pen Nib, Magnifying Loupe & Folios
  addNovemberSlateStudyDesk(builder, floorY);

  // 6. Foreground Vignette Right: Wrought-Iron Storm Lantern, Slate Plinth, Stoneware Bottles & Honesty Stems
  addNovemberLanternAndSlatePlinth(builder, floorY);
}

/* -------------------------------------------------------------------------- */
/* Public Dispatcher                                                          */
/* -------------------------------------------------------------------------- */

/**
 * Builds the monthly 3D diorama environments for September (`month-09`),
 * October (`month-10`), and November (`month-11`).
 */
export function buildAutumnMonthsDiorama(
  builder: DioramaBuilder,
  atmosphereId: string,
  floorY: number,
): boolean {
  if (atmosphereId === 'month-09') {
    buildSeptemberEquinox(builder, floorY);
    return true;
  }
  if (atmosphereId === 'month-10') {
    buildOctoberAlmanac(builder, floorY);
    return true;
  }
  if (atmosphereId === 'month-11') {
    buildNovemberSlateStudy(builder, floorY);
    return true;
  }
  return false;
}
