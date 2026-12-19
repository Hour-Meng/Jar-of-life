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
/*  Shared Procedural Geometry, Scatter & Foliage Helpers                     */
/* -------------------------------------------------------------------------- */

/**
 * Re-orients an InstancedMesh returned by `builder.addGroundScatter` using
 * YXZ Euler order so upright flora (built along +Y) and pre-flattened ground
 * scatter stay properly seated on floorY with 360° yaw and gentle natural tilt.
 */
function orientScatterUpright(
  inst: THREE.InstancedMesh,
  seed: number,
  tiltAmp = 0.18,
  yShift = 0,
): void {
  const rng = createRng(seed);
  const mat = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3();
  const dummy = new THREE.Object3D();
  dummy.rotation.order = 'YXZ';

  for (let i = 0; i < inst.count; i++) {
    inst.getMatrixAt(i, mat);
    mat.decompose(pos, quat, scl);
    dummy.position.set(pos.x, pos.y + yShift, pos.z);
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
}

/**
 * Builds an un-tracked curved grass blade mesh tapering cleanly from base to tip.
 */
function createRawGrassBladeGeo(
  height: number,
  baseWidth: number,
  arch: number,
  segments = 5,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const w = baseWidth * (1 - Math.pow(t, 0.85)) * 0.5;
    const py = t * height;
    const pz = arch * t * t;
    positions.push(-w, py, pz, w, py, pz);
    uvs.push(0, t, 1, t);
  }

  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b, b, c, d);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a multi-blade curved grass tuft geometry standing upright along +Y.
 */
function createGrassTuftGeometry(
  builder: DioramaBuilder,
  bladeCount: number,
  baseHeight: number,
  seed: number,
): THREE.BufferGeometry {
  const rng = createRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < bladeCount; i++) {
    const angle = (i / bladeCount) * Math.PI * 2 + (rng() - 0.5) * 0.45;
    const h = baseHeight * (0.75 + rng() * 0.5);
    const blade = createRawGrassBladeGeo(h, 0.022 + rng() * 0.008, 0.04 + rng() * 0.05);
    blade.rotateX(0.12 + rng() * 0.16);
    blade.rotateY(angle);
    blade.translate(Math.cos(angle) * 0.015, 0, Math.sin(angle) * 0.015);
    parts.push(blade);
  }
  return mergeAndTrack(builder, parts);
}

/**
 * Builds an upright twin-cotyledon spring sprout geometry (stem + two small unfurling leaves).
 */
function createSpringShootGeometry(builder: DioramaBuilder): THREE.BufferGeometry {
  const stem = createTaperedTubeGeometry(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.005, 0.045, 0.003),
      new THREE.Vector3(0, 0.09, 0),
    ],
    0.007,
    0.004,
    6,
    5,
  );
  const l1 = createBotanicalLeafGeometry(0.036, 0.062, false);
  l1.rotateX(-0.35);
  l1.rotateY(0.25);
  l1.translate(0, 0.085, 0);

  const l2 = createBotanicalLeafGeometry(0.034, 0.058, false);
  l2.rotateX(-0.4);
  l2.rotateY(Math.PI + 0.35);
  l2.translate(0, 0.085, 0);

  return mergeAndTrack(builder, [stem, l1, l2]);
}

/**
 * Builds a sculpted 3-leaf clover cluster geometry (3 notched obcordate leaflets
 * held horizontally atop a slender petiole stem).
 */
function createCloverClusterGeometry(builder: DioramaBuilder): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const stem = createTaperedTubeGeometry(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.004, 0.038, 0.002),
      new THREE.Vector3(0, 0.072, 0),
    ],
    0.005,
    0.0035,
    5,
    5,
  );
  parts.push(stem);

  // Heart-tipped obcordate clover leaflet shape
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(0.026, 0.012, 0.032, 0.042, 0.014, 0.052);
  leafShape.quadraticCurveTo(0, 0.044, -0.014, 0.052);
  leafShape.bezierCurveTo(-0.032, 0.042, -0.026, 0.012, 0, 0);

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.25;
    const leaf = new THREE.ShapeGeometry(leafShape, 4);
    leaf.rotateX(-Math.PI * 0.44);
    leaf.rotateY(a);
    leaf.translate(Math.sin(a) * 0.005, 0.072, Math.cos(a) * 0.005);
    parts.push(leaf);
  }
  return mergeAndTrack(builder, parts);
}

/**
 * Builds a cupped 5-petal golden buttercup blossom head geometry centered at (0, 0, 0).
 */
function createButtercupFlowerHeadGeo(builder: DioramaBuilder): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const pShape = new THREE.Shape();
  pShape.moveTo(0, 0);
  pShape.bezierCurveTo(0.022, 0.014, 0.024, 0.042, 0, 0.046);
  pShape.bezierCurveTo(-0.024, 0.042, -0.022, 0.014, 0, 0);

  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const petal = new THREE.ShapeGeometry(pShape, 4);
    petal.rotateX(-Math.PI * 0.34);
    petal.rotateY(a);
    parts.push(petal);
  }
  const center = new THREE.SphereGeometry(0.011, 6, 5);
  center.scale(1, 0.65, 1);
  center.translate(0, 0.006, 0);
  parts.push(center);

  return mergeAndTrack(builder, parts);
}

/**
 * Builds the matching green stalk & basal leaflet geometry for instanced buttercups.
 */
function createButtercupStemGeo(builder: DioramaBuilder): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const stalk = createTaperedTubeGeometry(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.008, 0.075, -0.006),
      new THREE.Vector3(0, 0.145, 0),
    ],
    0.0055,
    0.0035,
    6,
    5,
  );
  parts.push(stalk);

  for (let i = 0; i < 2; i++) {
    const leaf = createBotanicalLeafGeometry(0.036, 0.068, true);
    leaf.rotateX(-0.48);
    leaf.rotateY(i * Math.PI + 0.6);
    leaf.translate(0, 0.018, 0);
    parts.push(leaf);
  }
  return mergeAndTrack(builder, parts);
}

/**
 * Adds a low-profile leafy botanical shrub cluster for framing garden edges and walls.
 */
function addGardenShrub(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  scale: number,
  leafHexes: string[],
  blossomHex?: string,
  seed = 404,
): void {
  const g = new THREE.Group();
  g.position.set(x, floorY, z);
  g.scale.setScalar(scale);

  const rng = createRng(seed);
  const twigMat = builder.stdMat({ color: '#4b3b2d', roughness: 0.9 });
  const leafMat = builder.stdMat({ color: '#ffffff', roughness: 0.74, side: THREE.DoubleSide });
  const leafGeo = builder.geo(createBotanicalLeafGeometry(0.095, 0.18, false));

  for (let b = 0; b < 5; b++) {
    const a = (b / 5) * Math.PI * 2 + rng() * 0.4;
    const r = 0.22 + rng() * 0.16;
    const h = 0.28 + rng() * 0.18;
    const twig = new THREE.Mesh(
      builder.geo(
        createTaperedTubeGeometry(
          [
            new THREE.Vector3(0, -0.02, 0),
            new THREE.Vector3(Math.cos(a) * r * 0.5, h * 0.55, Math.sin(a) * r * 0.5),
            new THREE.Vector3(Math.cos(a) * r, h, Math.sin(a) * r),
          ],
          0.022,
          0.008,
          6,
          5,
        ),
      ),
      twigMat,
    );
    twig.castShadow = true;
    g.add(twig);
  }

  const leafCount = 68;
  const inst = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
  inst.castShadow = true;
  inst.receiveShadow = true;
  builder.trackDisposable(inst);
  const palette = leafHexes.map((h) => new THREE.Color(h));
  const dummy = new THREE.Object3D();

  for (let i = 0; i < leafCount; i++) {
    const a = rng() * Math.PI * 2;
    const rad = 0.06 + Math.pow(rng(), 0.6) * 0.34;
    const py = 0.08 + rng() * 0.36 * (1 - rad * 0.45);
    dummy.position.set(Math.cos(a) * rad, py, Math.sin(a) * rad);
    dummy.rotation.set(-0.35 + (rng() - 0.5) * 0.8, a + (rng() - 0.5) * 0.8, (rng() - 0.5) * 0.6);
    dummy.scale.setScalar(0.75 + rng() * 0.55);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    inst.setColorAt(i, palette[i % palette.length]);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  g.add(inst);

  if (blossomHex) {
    const bShape = new THREE.Shape();
    for (let p = 0; p < 5; p++) {
      const a0 = (p / 5) * Math.PI * 2;
      const aMid = a0 + Math.PI / 5;
      const x1 = Math.cos(a0) * 0.008;
      const y1 = Math.sin(a0) * 0.008;
      const cx = Math.cos(aMid) * 0.036;
      const cy = Math.sin(aMid) * 0.036;
      const x2 = Math.cos(a0 + (Math.PI * 2) / 5) * 0.008;
      const y2 = Math.sin(a0 + (Math.PI * 2) / 5) * 0.008;
      if (p === 0) bShape.moveTo(x1, y1);
      bShape.quadraticCurveTo(cx, cy, x2, y2);
    }
    bShape.closePath();
    const bGeo = builder.geo(new THREE.ShapeGeometry(bShape, 2));
    const bMat = builder.stdMat({ color: blossomHex, roughness: 0.55, side: THREE.DoubleSide });
    const bInst = new THREE.InstancedMesh(bGeo, bMat, 24);
    builder.trackDisposable(bInst);
    for (let i = 0; i < 24; i++) {
      const a = rng() * Math.PI * 2;
      const rad = 0.14 + rng() * 0.25;
      dummy.position.set(Math.cos(a) * rad, 0.2 + rng() * 0.25, Math.sin(a) * rad);
      dummy.rotation.set(-0.6 + (rng() - 0.5) * 0.8, a, (rng() - 0.5) * 0.6);
      dummy.scale.setScalar(0.8 + rng() * 0.4);
      dummy.updateMatrix();
      bInst.setMatrixAt(i, dummy.matrix);
    }
    bInst.instanceMatrix.needsUpdate = true;
    g.add(bInst);
  }

  builder.swayingObjects.push({ mesh: g, phase: x * 0.7 + z, amp: 0.016 });
  builder.group.add(g);
}

/**
 * Adds localized swaying meadow grass & flower clumps around the perimeter.
 */
function addSwayingMeadowClumps(
  builder: DioramaBuilder,
  floorY: number,
  positions: { x: number; z: number; scale: number }[],
  bladeColors: string[],
  seed: number,
): void {
  const rng = createRng(seed);
  const tuftGeo = createGrassTuftGeometry(builder, 7, 0.26, seed + 17);
  const mats = bladeColors.map((c) =>
    builder.stdMat({ color: c, roughness: 0.76, side: THREE.DoubleSide }),
  );
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i];
    if (!isClearOfJarCorridor(p.x, p.z, 2.2)) continue;
    const tuft = new THREE.Mesh(tuftGeo, mats[i % mats.length]);
    tuft.position.set(p.x, floorY, p.z);
    tuft.rotation.y = rng() * Math.PI * 2;
    tuft.scale.setScalar(p.scale);
    tuft.castShadow = true;
    builder.swayingObjects.push({
      mesh: tuft,
      phase: p.x * 1.1 + p.z * 0.9,
      amp: 0.055,
      axis: i % 2 === 0 ? 'z' : 'x',
    });
    builder.group.add(tuft);
  }
}

/* -------------------------------------------------------------------------- */
/*  MONTH 03: MARCH · FIRST SPROUT                                            */
/* -------------------------------------------------------------------------- */

/**
 * Builds a cedar timber garden cold-frame cloche box with dark soil cultivation rows,
 * tiny sprouting green cotyledons, and twin glazed sashes (one propped open on a wooden stay).
 */
function addTimberColdFrame(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  rotY: number,
): void {
  const frame = new THREE.Group();
  frame.position.set(x, floorY, z);
  frame.rotation.y = rotY;

  const plankTex = createCanvasTex(builder, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#9c7853';
    ctx.fillRect(0, 0, w, h);
    const rng = createRng(3031);
    for (let p = 0; p < 6; p++) {
      const py = (p / 6) * h;
      ctx.fillStyle = p % 2 === 0 ? 'rgba(130, 96, 62, 0.28)' : 'rgba(176, 138, 96, 0.2)';
      ctx.fillRect(0, py, w, h / 6);
      ctx.fillStyle = 'rgba(66, 44, 24, 0.45)';
      ctx.fillRect(0, py, w, 2);
      for (let g = 0; g < 10; g++) {
        ctx.strokeStyle = 'rgba(78, 52, 28, 0.24)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        const gy = py + 5 + rng() * (h / 6 - 10);
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(w * 0.35, gy + (rng() - 0.5) * 6, w * 0.7, gy + (rng() - 0.5) * 6, w, gy);
        ctx.stroke();
      }
    }
  });
  const woodMat = builder.stdMat({ map: plankTex, roughness: 0.84 });
  const trimWoodMat = builder.stdMat({ color: '#84613f', roughness: 0.8 });
  const brassMat = builder.stdMat({ color: '#c49d56', roughness: 0.3, metalness: 0.75 });
  const glassMat = builder.stdMat({
    color: '#eef7f1',
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.34,
  });

  const width = 1.28;
  const depth = 0.82;
  const backH = 0.54;
  const frontH = 0.32;
  const wallT = 0.045;
  const slopeAngle = Math.atan2(backH - frontH, depth);

  // Sloped side walls extruded cleanly
  const sideShape = new THREE.Shape();
  sideShape.moveTo(-depth * 0.5, 0);
  sideShape.lineTo(depth * 0.5, 0);
  sideShape.lineTo(depth * 0.5, frontH);
  sideShape.lineTo(-depth * 0.5, backH);
  sideShape.closePath();

  const sideGeo = builder.geo(
    new THREE.ExtrudeGeometry(sideShape, {
      depth: wallT,
      bevelEnabled: true,
      bevelSize: 0.005,
      bevelThickness: 0.005,
      bevelSegments: 1,
    }),
  );
  sideGeo.rotateY(Math.PI / 2);
  for (const sx of [-1, 1]) {
    const wall = new THREE.Mesh(sideGeo, woodMat);
    wall.position.set(sx * (width * 0.5 - wallT * 0.5) - wallT * 0.5, 0, 0);
    wall.castShadow = true;
    wall.receiveShadow = true;
    frame.add(wall);
  }

  // Front & back planked walls
  const backWall = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(width - wallT * 1.4, backH, wallT)),
    woodMat,
  );
  backWall.position.set(0, backH * 0.5, -depth * 0.5 + wallT * 0.5);
  backWall.castShadow = true;
  backWall.receiveShadow = true;

  const frontWall = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(width - wallT * 1.4, frontH, wallT)),
    woodMat,
  );
  frontWall.position.set(0, frontH * 0.5, depth * 0.5 - wallT * 0.5);
  frontWall.castShadow = true;
  frontWall.receiveShadow = true;

  // Center mullion ridge beam connecting front & back walls
  const slopeLen = Math.hypot(depth, backH - frontH);
  const centerBeam = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.05, 0.045, slopeLen)),
    trimWoodMat,
  );
  centerBeam.position.set(0, (backH + frontH) * 0.5 - 0.018, 0);
  centerBeam.rotation.x = slopeAngle;
  frame.add(backWall, frontWall, centerBeam);

  // Dark rich garden soil bed + 3 furrowed planting rows + young green sprouts inside
  const soilMat = builder.stdMat({ color: '#3b2b1e', roughness: 0.96 });
  const soilBase = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(width - wallT * 2.2, 0.16, depth - wallT * 2.2)),
    soilMat,
  );
  soilBase.position.set(0, 0.08, 0);
  soilBase.receiveShadow = true;
  frame.add(soilBase);

  const rowGeo = builder.geo(new THREE.CylinderGeometry(0.048, 0.075, width - wallT * 3, 10));
  rowGeo.rotateZ(Math.PI / 2);
  const shootGeo = createSpringShootGeometry(builder);
  const sproutMat = builder.stdMat({ color: '#8ac95e', roughness: 0.65, side: THREE.DoubleSide });

  for (let r = -1; r <= 1; r++) {
    const rz = r * 0.21;
    const ridge = new THREE.Mesh(rowGeo, soilMat);
    ridge.position.set(0, 0.16, rz);
    ridge.scale.set(1, 0.55, 1.3);
    ridge.receiveShadow = true;
    frame.add(ridge);

    for (let s = -3; s <= 3; s++) {
      if (s === 0) continue;
      const sprout = new THREE.Mesh(shootGeo, sproutMat);
      sprout.position.set(s * 0.155, 0.185, rz + ((s + r) % 2) * 0.018);
      sprout.rotation.y = (s * 1.4 + r) * 0.9;
      sprout.scale.setScalar(0.85 + ((Math.abs(s) + Math.abs(r)) % 3) * 0.14);
      frame.add(sprout);
    }
  }

  // Twin glazed sashes (left closed, right propped open at 26° on notched wooden stay)
  const buildSash = (sashW: number, sashD: number): THREE.Group => {
    const sash = new THREE.Group();
    const railT = 0.032;
    const topRail = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(sashW, 0.026, railT)), trimWoodMat);
    topRail.position.set(0, 0, railT * 0.5);
    const botRail = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(sashW, 0.026, railT)), trimWoodMat);
    botRail.position.set(0, 0, sashD - railT * 0.5);
    const leftStile = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(railT, 0.026, sashD)), trimWoodMat);
    leftStile.position.set(-sashW * 0.5 + railT * 0.5, 0, sashD * 0.5);
    const rightStile = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(railT, 0.026, sashD)), trimWoodMat);
    rightStile.position.set(sashW * 0.5 - railT * 0.5, 0, sashD * 0.5);
    const muntinV = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.016, 0.022, sashD - railT)), trimWoodMat);
    muntinV.position.set(0, 0, sashD * 0.5);
    const muntinH = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(sashW - railT, 0.022, 0.016)), trimWoodMat);
    muntinH.position.set(0, 0, sashD * 0.5);

    const glass = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(sashW - railT * 1.4, 0.008, sashD - railT * 1.4)),
      glassMat,
    );
    glass.position.set(0, 0, sashD * 0.5);

    const handle = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.022, 0.005, 6, 12, Math.PI)), brassMat);
    handle.position.set(0, 0.016, sashD - 0.022);
    handle.rotation.x = Math.PI * 0.3;

    for (const part of [topRail, botRail, leftStile, rightStile, muntinV, muntinH]) {
      part.castShadow = true;
    }
    sash.add(topRail, botRail, leftStile, rightStile, muntinV, muntinH, glass, handle);
    return sash;
  };

  const sashW = width * 0.485;
  const sashD = slopeLen + 0.04;
  const leftSash = buildSash(sashW, sashD);
  leftSash.position.set(-width * 0.25, backH + 0.008, -depth * 0.5 - 0.01);
  leftSash.rotation.x = slopeAngle;

  const rightSash = buildSash(sashW, sashD);
  rightSash.position.set(width * 0.25, backH + 0.008, -depth * 0.5 - 0.01);
  rightSash.rotation.x = slopeAngle - 0.44; // Propped open ~25 deg

  // Wooden notched prop stick supporting the open right sash
  const propStick = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.026, 0.36, 0.026)),
    trimWoodMat,
  );
  propStick.position.set(width * 0.44, frontH + 0.16, depth * 0.44);
  propStick.rotation.x = 0.18;
  propStick.castShadow = true;

  // Brass hinges along back edge
  const hingeGeo = builder.geo(new THREE.BoxGeometry(0.036, 0.012, 0.04));
  for (const hx of [-width * 0.36, -width * 0.14, width * 0.14, width * 0.36]) {
    const h = new THREE.Mesh(hingeGeo, brassMat);
    h.position.set(hx, backH + 0.016, -depth * 0.5 + 0.01);
    frame.add(h);
  }

  frame.add(leftSash, rightSash, propStick);
  builder.group.add(frame);
}

/**
 * Builds a woven wicker seed-basket with braided rim, curved carrying handle,
 * printed seed packets, and soil-filled terracotta pots sprouting coiled fern
 * fiddleheads, paired with a forged steel-and-ash garden trowel on a timber plank.
 */
function addMarchSeedBasketAndTrowel(
  builder: DioramaBuilder,
  floorY: number,
): void {
  // 1. Woven Wicker Seed-Basket (-2.88, floorY, 0.85)
  const basket = new THREE.Group();
  basket.position.set(-2.88, floorY, 0.85);
  basket.rotation.y = 0.38;

  const wickerTex = createCanvasTex(
    builder,
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#a87d4b';
      ctx.fillRect(0, 0, w, h);
      const cell = 16;
      for (let row = 0; row < h / cell; row++) {
        for (let col = 0; col < w / cell; col++) {
          const x = col * cell;
          const y = row * cell;
          const horiz = (row + col) % 2 === 0;
          ctx.fillStyle = horiz ? '#c59c68' : '#8b6337';
          ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
          ctx.fillStyle = 'rgba(54, 34, 15, 0.32)';
          if (horiz) ctx.fillRect(x, y + cell - 3, cell, 3);
          else ctx.fillRect(x + cell - 3, y, 3, cell);
        }
      }
    },
    [2, 1],
  );
  const wickerMat = builder.stdMat({ map: wickerTex, roughness: 0.88 });
  const braidMat = builder.stdMat({ color: '#9c7140', roughness: 0.84 });

  const basketProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.22, 0),
    new THREE.Vector2(0.31, 0.16),
    new THREE.Vector2(0.35, 0.32),
    new THREE.Vector2(0.31, 0.32),
    new THREE.Vector2(0.27, 0.16),
    new THREE.Vector2(0.19, 0.04),
    new THREE.Vector2(0, 0.04),
  ];
  const body = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(basketProfile, 26)), wickerMat);
  body.castShadow = true;
  body.receiveShadow = true;

  const rim = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.33, 0.028, 10, 28)), braidMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.32;
  rim.castShadow = true;

  const handle = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(-0.33, 0.31, 0),
          new THREE.Vector3(-0.26, 0.56, 0),
          new THREE.Vector3(0, 0.66, 0),
          new THREE.Vector3(0.26, 0.56, 0),
          new THREE.Vector3(0.33, 0.31, 0),
        ],
        0.022,
        0.022,
        22,
        8,
      ),
    ),
    braidMat,
  );
  handle.castShadow = true;

  // Kraft seed packets & folded burlap liner peeking inside basket
  const soilBed = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.27, 0.21, 0.16, 18)),
    builder.stdMat({ color: '#473425', roughness: 0.96 }),
  );
  soilBed.position.y = 0.13;

  const packetConfigs = [
    { x: -0.09, y: 0.26, z: -0.04, rx: -0.25, ry: 0.2, rz: 0.16, color: '#efe6cf', label: '#6d9458' },
    { x: 0.04, y: 0.28, z: 0.03, rx: 0.2, ry: -0.35, rz: -0.14, color: '#e9dcc0', label: '#8a6c9e' },
    { x: 0.13, y: 0.25, z: -0.06, rx: -0.15, ry: 0.55, rz: -0.2, color: '#f2ead4', label: '#d8a832' },
  ];
  for (const pk of packetConfigs) {
    const pkTex = createCanvasTex(builder, 64, 96, (ctx, w, h) => {
      ctx.fillStyle = pk.color;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#73654e';
      ctx.lineWidth = 2;
      ctx.strokeRect(5, 5, w - 10, h - 10);
      ctx.fillStyle = pk.label;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.42, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5c5040';
      ctx.fillRect(14, h * 0.68, w - 28, 3);
      ctx.fillRect(18, h * 0.77, w - 36, 3);
    });
    const packet = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(0.14, 0.19, 0.016)),
      builder.stdMat({ map: pkTex, roughness: 0.8 }),
    );
    packet.position.set(pk.x, pk.y, pk.z);
    packet.rotation.set(pk.rx, pk.ry, pk.rz);
    packet.castShadow = true;
    basket.add(packet);
  }

  basket.add(body, rim, handle, soilBed);
  builder.group.add(basket);

  // 2. Three Terracotta Seedling Pots with Coiled Fern Fiddleheads & Young Shoots
  const potSpecs = [
    { x: -2.36, z: 1.06, scale: 0.62, fiddleCount: 3, shootCount: 2, glaze: '#be643f' },
    { x: -2.62, z: 1.28, scale: 0.54, fiddleCount: 2, shootCount: 3, glaze: '#b45937' },
    { x: -3.26, z: 1.14, scale: 0.58, fiddleCount: 3, shootCount: 1, glaze: '#c76e49' },
  ];
  const fiddleMat = builder.stdMat({ color: '#78a84e', roughness: 0.62 });
  const fiddleTipMat = builder.stdMat({ color: '#a8cf6e', roughness: 0.58 });
  const shootGeo = createSpringShootGeometry(builder);
  const shootMat = builder.stdMat({ color: '#8ec45f', roughness: 0.65, side: THREE.DoubleSide });
  const pinnaGeo = builder.geo(createBotanicalLeafGeometry(0.022, 0.045, false));

  for (let pIdx = 0; pIdx < potSpecs.length; pIdx++) {
    const sp = potSpecs[pIdx];
    builder.addTerracottaVessel(sp.x, floorY, sp.z, sp.scale, 'pot', sp.glaze, '#e2c49a');

    const soilY = floorY + 0.31 * sp.scale;
    const potFlora = new THREE.Group();
    potFlora.position.set(sp.x, soilY, sp.z);

    for (let f = 0; f < sp.fiddleCount; f++) {
      const a = (f / sp.fiddleCount) * Math.PI * 2 + pIdx * 0.9;
      const ox = Math.cos(a) * 0.045 * sp.scale;
      const oz = Math.sin(a) * 0.045 * sp.scale;

      // Logarithmic coiled fern fiddlehead crozier via createTaperedTubeGeometry
      const fiddleH = (0.24 + f * 0.035) * sp.scale;
      const pts: THREE.Vector3[] = [];
      // Straight rising stem portion
      pts.push(new THREE.Vector3(0, -0.01, 0));
      pts.push(new THREE.Vector3(0.012 * sp.scale, fiddleH * 0.45, 0));
      // Tight logarithmic spiral coil at the apex
      const coilCenterY = fiddleH * 0.72;
      const coilBaseR = 0.078 * sp.scale;
      for (let k = 0; k <= 14; k++) {
        const u = k / 14;
        const theta = -Math.PI * 0.5 + u * Math.PI * 2.85;
        const r = coilBaseR * Math.exp(-u * 1.35);
        const cx = 0.012 * sp.scale + coilBaseR * 0.38 + Math.cos(theta) * r;
        const cy = coilCenterY + Math.sin(theta) * r;
        pts.push(new THREE.Vector3(cx, cy, 0));
      }

      const crozierGroup = new THREE.Group();
      crozierGroup.position.set(ox, 0, oz);
      crozierGroup.rotation.y = a;

      const stemMesh = new THREE.Mesh(
        builder.geo(createTaperedTubeGeometry(pts, 0.015 * sp.scale, 0.0045 * sp.scale, 28, 7)),
        fiddleMat,
      );
      stemMesh.castShadow = true;
      crozierGroup.add(stemMesh);

      // Tiny inner bud bead at spiral eye
      const lastPt = pts[pts.length - 1];
      const eyeBead = new THREE.Mesh(
        builder.geo(new THREE.SphereGeometry(0.011 * sp.scale, 8, 8)),
        fiddleTipMat,
      );
      eyeBead.position.copy(lastPt);
      crozierGroup.add(eyeBead);

      // Unfurling paired fern pinnae along lower half of stem
      for (const side of [-1, 1]) {
        const pLeaf = new THREE.Mesh(pinnaGeo, fiddleTipMat);
        pLeaf.position.set(0.006 * sp.scale, fiddleH * 0.28, side * 0.004);
        pLeaf.rotation.set(-0.35, side * 1.1, 0);
        pLeaf.scale.setScalar(sp.scale * 1.25);
        crozierGroup.add(pLeaf);
      }

      builder.swayingObjects.push({
        mesh: crozierGroup,
        phase: sp.x + f * 1.3,
        amp: 0.04,
      });
      potFlora.add(crozierGroup);
    }

    for (let s = 0; s < sp.shootCount; s++) {
      const sa = s * 2.1 + pIdx;
      const shoot = new THREE.Mesh(shootGeo, shootMat);
      shoot.position.set(Math.cos(sa) * 0.065 * sp.scale, -0.005, Math.sin(sa) * 0.065 * sp.scale);
      shoot.rotation.y = sa;
      shoot.scale.setScalar(sp.scale * 1.45);
      potFlora.add(shoot);
    }

    builder.group.add(potFlora);
  }

  // 3. Weathered Timber Plank + Forged Steel-and-Ash Hand Trowel (-2.48, floorY, 0.56)
  const plankGroup = new THREE.Group();
  plankGroup.position.set(-2.48, floorY, 0.56);
  plankGroup.rotation.y = -0.34;

  const plankTex = createCanvasTex(builder, 256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#9b866d';
    ctx.fillRect(0, 0, w, h);
    const rng = createRng(3099);
    for (let i = 0; i < 24; i++) {
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(68, 52, 38, 0.36)' : 'rgba(182, 166, 144, 0.25)';
      ctx.lineWidth = 1.5;
      const y = (i / 24) * h;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * 0.3, y + (rng() - 0.5) * 8, w * 0.7, y + (rng() - 0.5) * 8, w, y);
      ctx.stroke();
    }
  });
  const plank = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.56, 0.036, 0.2)),
    builder.stdMat({ map: plankTex, roughness: 0.88 }),
  );
  plank.position.y = 0.018;
  plank.castShadow = true;
  plank.receiveShadow = true;
  plankGroup.add(plank);

  // Sculpted hand trowel resting atop the plank (y = 0.036)
  const trowel = new THREE.Group();
  trowel.position.set(-0.02, 0.036, 0.01);
  trowel.rotation.y = 0.24;

  const steelMat = builder.stdMat({ color: '#9ca4aa', roughness: 0.3, metalness: 0.82 });
  const ashWoodMat = builder.stdMat({ color: '#d8be96', roughness: 0.58 });
  const brassMat = builder.stdMat({ color: '#c49d54', roughness: 0.28, metalness: 0.8 });

  // Concave cupped leaf-shaped steel trowel blade
  const uSegs = 6;
  const vSegs = 8;
  const bPos: number[] = [];
  const bIdx: number[] = [];
  for (let j = 0; j <= vSegs; j++) {
    const v = j / vSegs; // 0 = tang heel, 1 = pointed tip
    const wEnv = Math.sin(Math.pow(v, 0.52) * Math.PI) * (1 - 0.15 * v);
    const bladeZ = v * 0.21;
    const tipCurlY = 0.014 * Math.pow(v, 1.5);
    for (let i = 0; i <= uSegs; i++) {
      const su = (i / uSegs) * 2 - 1;
      const px = su * 0.048 * wEnv;
      const cupY = Math.abs(su) * 0.016 * wEnv + tipCurlY;
      bPos.push(px, cupY + 0.008, bladeZ);
    }
  }
  for (let j = 0; j < vSegs; j++) {
    for (let i = 0; i < uSegs; i++) {
      const a = j * (uSegs + 1) + i;
      const b = a + 1;
      const c = a + (uSegs + 1);
      const d = c + 1;
      bIdx.push(a, c, d, a, d, b);
    }
  }
  const bladeGeo = builder.geo(new THREE.BufferGeometry());
  bladeGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
  bladeGeo.setIndex(bIdx);
  bladeGeo.computeVertexNormals();
  const bladeMesh = new THREE.Mesh(bladeGeo, steelMat);
  bladeMesh.castShadow = true;

  // Cranked forged tang connecting blade heel to ferrule
  const tang = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(0, 0.01, 0.005),
          new THREE.Vector3(0, 0.024, -0.025),
          new THREE.Vector3(0, 0.026, -0.055),
        ],
        0.007,
        0.006,
        8,
        6,
      ),
    ),
    steelMat,
  );

  // Brass ferrule collar + turned ash-wood ergonomic handle
  const ferrule = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.014, 0.011, 0.024, 10)),
    brassMat,
  );
  ferrule.rotation.x = Math.PI / 2;
  ferrule.position.set(0, 0.026, -0.065);

  const handlePts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.013, 0),
    new THREE.Vector2(0.018, 0.04),
    new THREE.Vector2(0.015, 0.08),
    new THREE.Vector2(0.021, 0.12),
    new THREE.Vector2(0.014, 0.142),
    new THREE.Vector2(0, 0.148),
  ];
  const handleGeo = builder.geo(new THREE.LatheGeometry(handlePts, 14));
  handleGeo.rotateX(-Math.PI / 2);
  const handleMesh = new THREE.Mesh(handleGeo, ashWoodMat);
  handleMesh.position.set(0, 0.026, -0.077);
  handleMesh.castShadow = true;

  trowel.add(bladeMesh, tang, ferrule, handleMesh);
  plankGroup.add(trowel);
  builder.group.add(plankGroup);
}

/**
 * Adds a sculpted 6-petal starry spring crocus flower cluster with grass-like
 * white-ribbed leaves and bright saffron-orange stigmas.
 */
function addSpringCrocus(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  petalHex: string,
  scale = 1,
  rotY = 0,
): void {
  const crocus = new THREE.Group();
  crocus.position.set(x, floorY, z);
  crocus.rotation.y = rotY;
  crocus.scale.setScalar(scale);

  const leafMat = builder.stdMat({ color: '#4f7f44', roughness: 0.72, side: THREE.DoubleSide });
  const tubeMat = builder.stdMat({ color: '#d7cde4', roughness: 0.65 });
  const petalMat = builder.stdMat({ color: petalHex, roughness: 0.52, side: THREE.DoubleSide });
  const stigmaMat = builder.stdMat({ color: '#eb7a1e', roughness: 0.45 });

  // Narrow upright grass-like crocus leaves
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.3;
    const blade = builder.geo(createRawGrassBladeGeo(0.14, 0.014, 0.028, 4));
    const leaf = new THREE.Mesh(blade, leafMat);
    leaf.rotation.y = a;
    leaf.rotation.x = 0.24;
    crocus.add(leaf);
  }

  // Slender perianth tube
  const stem = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.085, 0)],
        0.008,
        0.013,
        6,
        6,
      ),
    ),
    tubeMat,
  );
  crocus.add(stem);

  // 6 cupped starry petals in two alternating whorls
  const petalShape = new THREE.Shape();
  petalShape.moveTo(0, 0);
  petalShape.bezierCurveTo(0.028, 0.022, 0.026, 0.068, 0, 0.088);
  petalShape.bezierCurveTo(-0.026, 0.068, -0.028, 0.022, 0, 0);
  const petalGeo = builder.geo(new THREE.ShapeGeometry(petalShape, 5));

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const outer = i % 2 === 0;
    const petal = new THREE.Mesh(petalGeo, petalMat);
    petal.position.set(0, 0.082, 0);
    petal.rotation.order = 'YXZ';
    petal.rotation.set(outer ? 0.68 : 0.46, a, 0);
    petal.castShadow = true;
    crocus.add(petal);
  }

  // Branched saffron-orange stigma inside cup
  const stigmaGeo = builder.geo(new THREE.ConeGeometry(0.008, 0.032, 6));
  for (let s = 0; s < 3; s++) {
    const a = (s / 3) * Math.PI * 2;
    const st = new THREE.Mesh(stigmaGeo, stigmaMat);
    st.position.set(Math.cos(a) * 0.008, 0.115, Math.sin(a) * 0.008);
    st.rotation.z = -Math.cos(a) * 0.28;
    st.rotation.x = Math.sin(a) * 0.28;
    crocus.add(st);
  }

  builder.swayingObjects.push({ mesh: crocus, phase: x * 1.4 + z, amp: 0.035 });
  builder.group.add(crocus);
}

/**
 * Adds an unmistakable cupped-corona trumpet daffodil with glaucous strap leaves,
 * nodding stem, 6 radiating butter-yellow perianth petals, and a fluted golden corona trumpet.
 */
function addTrumpetDaffodil(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  scale = 1,
  rotY = 0,
): void {
  const daffodil = new THREE.Group();
  daffodil.position.set(x, floorY, z);
  daffodil.rotation.y = rotY;
  daffodil.scale.setScalar(scale);

  const leafMat = builder.stdMat({ color: '#5b8a55', roughness: 0.68, side: THREE.DoubleSide });
  const stemMat = builder.stdMat({ color: '#6b9a54', roughness: 0.72 });
  const perianthMat = builder.stdMat({ color: '#fae675', roughness: 0.5, side: THREE.DoubleSide });
  const coronaMat = builder.stdMat({ color: '#f0b624', roughness: 0.45, side: THREE.DoubleSide });

  // Upright glaucous strap leaves
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const blade = builder.geo(createRawGrassBladeGeo(0.26 + (i % 2) * 0.05, 0.026, 0.036, 5));
    const leaf = new THREE.Mesh(blade, leafMat);
    leaf.rotation.y = a;
    leaf.rotation.x = 0.14;
    leaf.castShadow = true;
    daffodil.add(leaf);
  }

  // Slender stem arching slightly into a nodding flower neck
  const stemH = 0.34;
  const stem = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(-0.01, stemH * 0.55, 0.01),
          new THREE.Vector3(0, stemH, 0.028),
        ],
        0.011,
        0.008,
        10,
        7,
      ),
    ),
    stemMat,
  );
  stem.castShadow = true;
  daffodil.add(stem);

  // Flower head tilted slightly forward (+Z)
  const head = new THREE.Group();
  head.position.set(0, stemH, 0.028);
  head.rotation.x = 0.42;

  const calyx = new THREE.Mesh(
    builder.geo(new THREE.ConeGeometry(0.018, 0.042, 8)),
    stemMat,
  );
  calyx.rotation.x = Math.PI / 2;
  calyx.position.z = -0.015;
  head.add(calyx);

  // 6 radiating ovate perianth petals around the corona base
  const pShape = new THREE.Shape();
  pShape.moveTo(0, 0);
  pShape.bezierCurveTo(0.034, 0.016, 0.032, 0.068, 0, 0.088);
  pShape.bezierCurveTo(-0.032, 0.068, -0.034, 0.016, 0, 0);
  const pGeo = builder.geo(new THREE.ShapeGeometry(pShape, 5));

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const petal = new THREE.Mesh(pGeo, perianthMat);
    petal.rotation.z = a;
    petal.rotation.x = -0.14;
    petal.castShadow = true;
    head.add(petal);
  }

  // Sculpted fluted corona trumpet extending forward (+Z) via LatheGeometry
  const coronaProfile = [
    new THREE.Vector2(0.016, 0),
    new THREE.Vector2(0.024, 0.026),
    new THREE.Vector2(0.028, 0.052),
    new THREE.Vector2(0.042, 0.072),
    new THREE.Vector2(0.048, 0.078),
    new THREE.Vector2(0.043, 0.078),
    new THREE.Vector2(0.024, 0.048),
    new THREE.Vector2(0.013, 0.008),
  ];
  const coronaGeo = builder.geo(new THREE.LatheGeometry(coronaProfile, 24));
  const cPos = coronaGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < cPos.count; i++) {
    const vx = cPos.getX(i);
    const vy = cPos.getY(i);
    const vz = cPos.getZ(i);
    if (vy > 0.05) {
      const a = Math.atan2(vz, vx);
      const frill = 1 + 0.1 * Math.sin(a * 6);
      cPos.setXYZ(i, vx * frill, vy + 0.004 * Math.sin(a * 6), vz * frill);
    }
  }
  coronaGeo.computeVertexNormals();
  coronaGeo.rotateX(Math.PI / 2);
  const corona = new THREE.Mesh(coronaGeo, coronaMat);
  corona.castShadow = true;
  head.add(corona);

  daffodil.add(head);
  builder.swayingObjects.push({ mesh: daffodil, phase: x * 0.9 + z * 1.2, amp: 0.032 });
  builder.group.add(daffodil);
}

/**
 * Adds a mossy limestone slab holding an open linen-bound field notebook (`addOpenBook`)
 * and a sharpened cedar graphite pencil, bordered by spring crocuses and trumpet daffodils.
 */
function addMarchFieldNotebookVignette(builder: DioramaBuilder, floorY: number): void {
  // 1. Mossy Limestone Slab (2.72, floorY, 0.84)
  const slabGroup = new THREE.Group();
  slabGroup.position.set(2.72, floorY, 0.84);
  slabGroup.rotation.y = -0.44;

  const stoneTex = createCanvasTex(builder, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#d3cebf';
    ctx.fillRect(0, 0, w, h);
    const rng = createRng(3071);
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = i % 3 === 0 ? '#9c9684' : '#e6e1d3';
      ctx.globalAlpha = 0.22 + rng() * 0.25;
      ctx.beginPath();
      ctx.arc(rng() * w, rng() * h, 1 + rng() * 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
  const stoneMat = builder.stdMat({ map: stoneTex, roughness: 0.88 });
  const mossMat = builder.stdMat({ color: '#6b9454', roughness: 0.94 });

  const slabGeo = builder.geo(new THREE.CylinderGeometry(0.54, 0.6, 0.14, 16, 2));
  const pos = slabGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const a = Math.atan2(vz, vx);
    const lobe = 1 + 0.08 * Math.sin(a * 3 + 0.7) + 0.05 * Math.cos(a * 5 - 0.4);
    pos.setXYZ(i, vx * lobe, vy, vz * lobe * 0.8);
  }
  slabGeo.computeVertexNormals();
  const slab = new THREE.Mesh(slabGeo, stoneMat);
  slab.position.y = 0.07;
  slab.castShadow = true;
  slab.receiveShadow = true;
  slabGroup.add(slab);

  // Moss cushions hugging base & edge of limestone slab
  const mossGeo = builder.geo(new THREE.SphereGeometry(0.08, 8, 6));
  const mossSpots = [
    { x: -0.44, y: 0.04, z: 0.18, sx: 1.4, sz: 1.1 },
    { x: 0.42, y: 0.05, z: -0.22, sx: 1.6, sz: 1.2 },
    { x: -0.22, y: 0.135, z: -0.34, sx: 1.1, sz: 0.85 },
  ];
  for (const ms of mossSpots) {
    const m = new THREE.Mesh(mossGeo, mossMat);
    m.position.set(ms.x, ms.y, ms.z);
    m.scale.set(ms.sx, 0.35, ms.sz);
    slabGroup.add(m);
  }
  // 3. Sharpened Cedar Graphite Pencil resting beside the notebook on the slab
  const pencil = new THREE.Group();
  pencil.position.set(0.18, 0.151, 0.25);
  pencil.rotation.y = -0.34;

  const cedarBarrel = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.011, 0.011, 0.24, 6)),
    builder.stdMat({ color: '#c98e4c', roughness: 0.62 }),
  );
  cedarBarrel.rotation.z = Math.PI / 2;
  cedarBarrel.castShadow = true;

  const cone = new THREE.Mesh(
    builder.geo(new THREE.ConeGeometry(0.011, 0.036, 10)),
    builder.stdMat({ color: '#ead6b2', roughness: 0.75 }),
  );
  cone.rotation.z = -Math.PI / 2;
  cone.position.x = 0.138;

  const lead = new THREE.Mesh(
    builder.geo(new THREE.ConeGeometry(0.004, 0.014, 8)),
    builder.stdMat({ color: '#2b2d30', roughness: 0.4 }),
  );
  lead.rotation.z = -Math.PI / 2;
  lead.position.x = 0.154;

  const ferrule = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.0115, 0.0115, 0.022, 10)),
    builder.stdMat({ color: '#d4af5a', roughness: 0.28, metalness: 0.78 }),
  );
  ferrule.rotation.z = Math.PI / 2;
  ferrule.position.x = -0.13;

  const eraser = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.01, 0.0105, 0.018, 10)),
    builder.stdMat({ color: '#d88e88', roughness: 0.7 }),
  );
  eraser.rotation.z = Math.PI / 2;
  eraser.position.x = -0.149;

  pencil.add(cedarBarrel, cone, lead, ferrule, eraser);
  slabGroup.add(pencil);
  builder.group.add(slabGroup);

  // 2. Open Linen-Bound Field Notebook resting cleanly atop slab (y = floorY + 0.14)
  builder.addOpenBook(2.7, floorY + 0.14, 0.83, -0.38, 0.74, {
    coverHex: '#ddd4c1',
    pageHex: '#f8f5ea',
    inkHex: '#4f6d43',
    ribbonHex: '#86a670',
    illustrated: true,
  });

  // 4. Spring Crocus & Trumpet Daffodil Patch surrounding the limestone slab
  addTrumpetDaffodil(builder, floorY, 2.32, 0.36, 1.05, 0.35);
  addTrumpetDaffodil(builder, floorY, 2.98, 0.26, 0.94, -0.45);
  addTrumpetDaffodil(builder, floorY, 3.28, 0.76, 1.1, -0.82);
  addTrumpetDaffodil(builder, floorY, 2.38, 1.24, 0.88, 0.72);

  addSpringCrocus(builder, floorY, 2.18, 0.68, '#8763b8', 1.0, 0.2);
  addSpringCrocus(builder, floorY, 2.25, 0.98, '#f0ba3e', 0.92, -0.4);
  addSpringCrocus(builder, floorY, 3.04, 1.24, '#9573c4', 1.05, 0.85);
  addSpringCrocus(builder, floorY, 3.16, 0.44, '#f2c144', 0.95, -0.7);
  addSpringCrocus(builder, floorY, 2.6, 1.38, '#7a58ab', 0.86, 1.2);
}

/* -------------------------------------------------------------------------- */
/*  MONTH 04: APRIL · RAIN & CLAY                                             */
/* -------------------------------------------------------------------------- */

/**
 * Enhances a rain puddle with concentric animated raindrop ripple rings and
 * curved mossy terracotta edge curb stones.
 */
function addRainPuddleRipplesAndCurbs(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  rx: number,
  rz: number,
  seed: number,
): void {
  const rng = createRng(seed);

  // Concentric expanding raindrop rings ShaderMaterial hovering 1mm above puddle water
  const ringMat = builder.mat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uSeed: { value: seed * 0.017 },
        uColor: { value: new THREE.Color('#f5fbfe') },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uSeed;
        uniform vec3 uColor;
        varying vec2 vUv;

        float dropRing(vec2 p, vec2 center, float tOffset) {
          float cycle = fract(uTime * 0.58 + tOffset);
          float d = length(p - center);
          float radius = cycle * 0.44;
          float ring = smoothstep(0.028, 0.0, abs(d - radius));
          float fade = (1.0 - cycle) * smoothstep(0.0, 0.08, cycle);
          return ring * fade;
        }

        void main() {
          float r1 = dropRing(vUv, vec2(-0.22, 0.14), uSeed);
          float r2 = dropRing(vUv, vec2(0.24, -0.12), uSeed + 0.34);
          float r3 = dropRing(vUv, vec2(0.02, 0.25), uSeed + 0.67);
          float alpha = clamp((r1 + r2 + r3) * 0.58, 0.0, 0.65);
          if (length(vUv) > 0.92) alpha = 0.0;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    }),
  );
  builder.shaderMaterials.push(ringMat);

  const discGeo = builder.geo(new THREE.CircleGeometry(1, 32));
  discGeo.rotateX(-Math.PI / 2);
  const disc = new THREE.Mesh(discGeo, ringMat);
  disc.name = 'april-puddle-ripples';
  disc.position.set(x, floorY + 0.017, z);
  disc.scale.set(rx * 0.92, 1, rz * 0.92);
  // Render raindrop ripples cleanly above puddle water (-4) and ground (-6), below rain (0) & glass (3..5).
  disc.renderOrder = -3;
  builder.group.add(disc);

  // Mossy terracotta edge curb blocks framing half of the puddle perimeter
  const clayCurbMat = builder.stdMat({ color: '#a85a3e', roughness: 0.48 });
  const mossMat = builder.stdMat({ color: '#537a47', roughness: 0.88 });
  const curbGeo = builder.geo(new THREE.BoxGeometry(0.2, 0.055, 0.11));
  const mossGeo = builder.geo(new THREE.SphereGeometry(0.05, 7, 5));

  for (let i = 0; i < 6; i++) {
    const a = -Math.PI * 0.85 + (i / 5) * Math.PI * 1.1 + seed * 0.03;
    const cx = x + Math.cos(a) * rx * 1.03;
    const cz = z + Math.sin(a) * rz * 1.03;
    if (!isClearOfJarCorridor(cx, cz, 2.15)) continue;
    const curb = new THREE.Mesh(curbGeo, clayCurbMat);
    curb.position.set(cx, floorY + 0.022, cz);
    curb.rotation.y = -a + Math.PI / 2;
    curb.castShadow = true;
    curb.receiveShadow = true;
    builder.group.add(curb);

    if (i % 2 === 0) {
      const m = new THREE.Mesh(mossGeo, mossMat);
      m.position.set(cx, floorY + 0.048, cz);
      m.scale.set(1.25, 0.35, 0.95);
      m.rotation.y = rng() * Math.PI;
      builder.group.add(m);
    }
  }
}

/**
 * Builds a terracotta-tiled garden pergola eaves corner with scalloped Spanish clay
 * barrel tiles, copper eaves gutter, hanging flared-cup copper rain-chain, and
 * glazed terracotta catch-basin filled with rippling water.
 */
function addTerracottaPergolaAndRainChain(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  rotY: number,
): void {
  const pergola = new THREE.Group();
  pergola.position.set(x, floorY, z);
  pergola.rotation.y = rotY;

  const timberTex = createCanvasTex(builder, 128, 256, (ctx, w, h) => {
    ctx.fillStyle = '#5c4230';
    ctx.fillRect(0, 0, w, h);
    const rng = createRng(4041);
    for (let i = 0; i < 42; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(34, 22, 14, 0.34)' : 'rgba(116, 86, 62, 0.24)';
      ctx.fillRect(rng() * w, rng() * h, 2 + rng() * 3, 24 + rng() * 64);
    }
  });
  const timberMat = builder.stdMat({ map: timberTex, roughness: 0.78 });
  const stoneMat = builder.stdMat({ color: '#9aa4a8', roughness: 0.62 });
  const copperMat = builder.stdMat({
    color: '#b56c45',
    roughness: 0.28,
    metalness: 0.76,
    side: THREE.DoubleSide,
  });
  const tileMatA = builder.stdMat({ color: '#b65838', roughness: 0.44, side: THREE.DoubleSide });
  const tileMatB = builder.stdMat({ color: '#c46644', roughness: 0.42, side: THREE.DoubleSide });

  const spanX = 1.48;
  const roofDepth = 1.05;
  const postH = 2.08;
  const roofTilt = 0.28; // Sloping downward toward +Z (front eaves)

  // Two timber support posts anchored on carved stone plinth shoes
  for (const sx of [-spanX * 0.45, spanX * 0.45]) {
    const shoe = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.22, 0.13, 0.22)), stoneMat);
    shoe.position.set(sx, 0.065, -0.18);
    shoe.castShadow = true;
    shoe.receiveShadow = true;

    const post = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.13, postH, 0.13)), timberMat);
    post.position.set(sx, postH * 0.5 + 0.06, -0.18);
    post.castShadow = true;
    post.receiveShadow = true;

    // Angled knee-brace supporting top lintel beam
    const brace = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.08, 0.46, 0.08)), timberMat);
    brace.position.set(sx + (sx < 0 ? 0.14 : -0.14), postH - 0.14, -0.18);
    brace.rotation.z = sx < 0 ? -0.78 : 0.78;
    brace.castShadow = true;

    pergola.add(shoe, post, brace);
  }

  // Horizontal eaves lintel beam + back ledger beam
  const lintel = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(spanX + 0.28, 0.14, 0.14)), timberMat);
  lintel.position.set(0, postH + 0.04, -0.18);
  lintel.castShadow = true;
  pergola.add(lintel);

  // Sloped roof assembly anchored at lintel height
  const roofGroup = new THREE.Group();
  roofGroup.position.set(0, postH + 0.14, -0.18);
  roofGroup.rotation.x = roofTilt;

  // Exposed rafters with projecting eaves tails
  const rafterGeo = builder.geo(new THREE.BoxGeometry(0.075, 0.1, roofDepth + 0.24));
  for (let r = -2; r <= 2; r++) {
    const rafter = new THREE.Mesh(rafterGeo, timberMat);
    rafter.position.set(r * 0.36, -0.02, 0.12);
    rafter.castShadow = true;
    roofGroup.add(rafter);
  }

  // Roof deck board
  const deck = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(spanX + 0.22, 0.04, roofDepth)),
    timberMat,
  );
  deck.position.set(0, 0.045, 0.1);
  deck.castShadow = true;
  deck.receiveShadow = true;
  roofGroup.add(deck);

  // Authentic scalloped Mediterranean terracotta barrel tiles (pan + overlapping ridge cap courses)
  const tileLen = 0.28;
  const tileR = 0.068;
  // theta in [PI/2, 3*PI/2] has cos(theta) <= 0, so after rotateX(PI/2) it arches UPWARD (+Y)
  const capGeo = builder.geo(
    new THREE.CylinderGeometry(tileR * 0.85, tileR, tileLen, 10, 1, true, Math.PI * 0.5, Math.PI),
  );
  capGeo.rotateX(Math.PI / 2);

  // theta in [-PI/2, PI/2] has cos(theta) >= 0, so after rotateX(PI/2) it cradles DOWNWARD (-Y)
  const panGeo = builder.geo(
    new THREE.CylinderGeometry(tileR, tileR * 0.88, tileLen, 10, 1, true, -Math.PI * 0.5, Math.PI),
  );
  panGeo.rotateX(Math.PI / 2);

  const cols = 10;
  const courses = 4;
  for (let c = 0; c < courses; c++) {
    const cz = -roofDepth * 0.34 + c * 0.225;
    const cy = 0.075 + (courses - 1 - c) * 0.012;
    for (let k = 0; k < cols; k++) {
      const cx = -spanX * 0.5 + (k + 0.5) * (spanX / cols);
      const pan = new THREE.Mesh(panGeo, (k + c) % 2 === 0 ? tileMatA : tileMatB);
      pan.position.set(cx, cy + 0.048, cz);
      pan.castShadow = true;
      roofGroup.add(pan);

      if (k < cols - 1) {
        const cap = new THREE.Mesh(capGeo, (k + c) % 2 === 0 ? tileMatB : tileMatA);
        cap.position.set(cx + (spanX / cols) * 0.5, cy + 0.024, cz);
        cap.rotation.x = -0.06;
        cap.castShadow = true;
        roofGroup.add(cap);
      }
    }
  }

  // Half-round copper rain gutter along the front eaves edge (cradling downward)
  const gutterGeo = builder.geo(
    new THREE.CylinderGeometry(0.052, 0.052, spanX + 0.26, 12, 1, true, -Math.PI * 0.5, Math.PI),
  );
  gutterGeo.rotateX(Math.PI / 2);
  gutterGeo.rotateY(Math.PI / 2);
  const gutter = new THREE.Mesh(gutterGeo, copperMat);
  gutter.position.set(0, 0.032, roofDepth * 0.5 + 0.14);
  roofGroup.add(gutter);
  pergola.add(roofGroup);

  // Pergola-local coordinates of front-right gutter corner for rain-chain drop
  const gutterLocalY = 0.032;
  const gutterLocalZ = roofDepth * 0.5 + 0.14;
  const eavesLocalZ =
    -0.18 + gutterLocalY * Math.sin(roofTilt) + gutterLocalZ * Math.cos(roofTilt);
  const eavesLocalY =
    postH + 0.14 + gutterLocalY * Math.cos(roofTilt) - gutterLocalZ * Math.sin(roofTilt);
  const chainX = spanX * 0.48;

  // Copper spout drop collar + linked flared tulip cups (Copper Rain-Chain)
  const chainGroup = new THREE.Group();
  chainGroup.position.set(chainX, eavesLocalY - 0.03, eavesLocalZ);

  const cupProfile = [
    new THREE.Vector2(0.014, 0),
    new THREE.Vector2(0.024, 0.018),
    new THREE.Vector2(0.048, 0.068),
    new THREE.Vector2(0.056, 0.095),
    new THREE.Vector2(0.05, 0.095),
    new THREE.Vector2(0.02, 0.024),
    new THREE.Vector2(0.011, 0),
  ];
  const cupGeo = builder.geo(new THREE.LatheGeometry(cupProfile, 16));
  const linkGeo = builder.geo(new THREE.TorusGeometry(0.018, 0.004, 6, 12));

  const cupCount = 9;
  const cupStep = 0.195;
  for (let i = 0; i < cupCount; i++) {
    const cy = -0.11 - i * cupStep;
    const cup = new THREE.Mesh(cupGeo, copperMat);
    cup.position.y = cy;
    cup.castShadow = true;
    chainGroup.add(cup);

    const link = new THREE.Mesh(linkGeo, copperMat);
    link.position.y = cy + 0.11;
    link.rotation.y = (i % 2) * (Math.PI / 2);
    chainGroup.add(link);
  }
  builder.swayingObjects.push({ mesh: chainGroup, phase: x + z, amp: 0.018 });
  pergola.add(chainGroup);

  // Glazed Terracotta Catch-Basin directly underneath the rain-chain
  const basinGroup = new THREE.Group();
  basinGroup.position.set(chainX, 0, eavesLocalZ);
  const basinMat = builder.stdMat({ color: '#b45a3a', roughness: 0.32, metalness: 0.06 });
  const basinProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.26, 0),
    new THREE.Vector2(0.38, 0.2),
    new THREE.Vector2(0.41, 0.38),
    new THREE.Vector2(0.44, 0.42),
    new THREE.Vector2(0.39, 0.42),
    new THREE.Vector2(0.35, 0.22),
    new THREE.Vector2(0.22, 0.06),
    new THREE.Vector2(0, 0.06),
  ];
  const basin = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(basinProfile, 26)), basinMat);
  basin.castShadow = true;
  basin.receiveShadow = true;

  // Catch-basin animated water surface
  const basinWaterMat = builder.mat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color('#6f96a3') },
        uHighlight: { value: new THREE.Color('#eef7fa') },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        uniform vec3 uHighlight;
        varying vec2 vUv;
        void main() {
          float d = length(vUv);
          float ripple = sin(d * 20.0 - uTime * 3.4) * 0.5 + 0.5;
          vec3 col = mix(uColor, uHighlight, smoothstep(0.68, 0.96, ripple) * (1.0 - d) * 0.55);
          gl_FragColor = vec4(col, 0.88);
        }
      `,
    }),
  );
  builder.shaderMaterials.push(basinWaterMat);
  const waterDiscGeo = builder.geo(new THREE.CircleGeometry(0.37, 24));
  waterDiscGeo.rotateX(-Math.PI / 2);
  const waterDisc = new THREE.Mesh(waterDiscGeo, basinWaterMat);
  waterDisc.name = 'april-catch-basin-water';
  waterDisc.position.y = 0.35;
  waterDisc.renderOrder = -4;

  basinGroup.add(basin, waterDisc);
  pergola.add(basinGroup);

  builder.group.add(pergola);
}

/**
 * Builds the April potter's workbench & raised terracotta drying shelf holding
 * freshly thrown terracotta vessels (`addTerracottaVessel`), raw wet clay, and a
 * sculpted copper/terracotta watering can alongside it.
 */
function addAprilPottersWorkbench(builder: DioramaBuilder, floorY: number): void {
  const bench = new THREE.Group();
  bench.position.set(-2.72, floorY, 0.95);
  bench.rotation.y = 0.44;

  const woodTex = createCanvasTex(builder, 256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#8b6848';
    ctx.fillRect(0, 0, w, h);
    const rng = createRng(4088);
    for (let i = 0; i < 26; i++) {
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(56, 38, 22, 0.34)' : 'rgba(166, 134, 98, 0.24)';
      ctx.lineWidth = 1.6;
      const y = (i / 26) * h;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * 0.35, y + (rng() - 0.5) * 6, w * 0.7, y + (rng() - 0.5) * 6, w, y);
      ctx.stroke();
    }
  });
  const oakMat = builder.stdMat({ map: woodTex, roughness: 0.76 });
  const darkOakMat = builder.stdMat({ color: '#6b4d34', roughness: 0.8 });

  const bw = 1.14;
  const bd = 0.54;
  const tableY = 0.62;

  // 4 stout mortised legs + lower stretcher shelf
  const legGeo = builder.geo(new THREE.BoxGeometry(0.068, tableY, 0.068));
  for (const sx of [-bw * 0.43, bw * 0.43]) {
    for (const sz of [-bd * 0.38, bd * 0.38]) {
      const leg = new THREE.Mesh(legGeo, darkOakMat);
      leg.position.set(sx, tableY * 0.5, sz);
      leg.castShadow = true;
      leg.receiveShadow = true;
      bench.add(leg);
    }
  }
  const lowerShelf = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(bw - 0.14, 0.035, bd - 0.12)),
    oakMat,
  );
  lowerShelf.position.set(0, 0.18, 0);
  lowerShelf.castShadow = true;
  lowerShelf.receiveShadow = true;

  // Planked tabletop
  const tabletop = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(bw, 0.048, bd)),
    oakMat,
  );
  tabletop.position.set(0, tableY, 0);
  tabletop.castShadow = true;
  tabletop.receiveShadow = true;

  // Raised slatted drying shelf along the back edge
  const shelfY = tableY + 0.32;
  const uprightGeo = builder.geo(new THREE.BoxGeometry(0.048, 0.34, 0.048));
  for (const sx of [-bw * 0.42, bw * 0.42]) {
    const up = new THREE.Mesh(uprightGeo, darkOakMat);
    up.position.set(sx, tableY + 0.17, -bd * 0.34);
    up.castShadow = true;
    bench.add(up);
  }
  const dryingShelf = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(bw - 0.04, 0.032, 0.24)),
    oakMat,
  );
  dryingShelf.position.set(0, shelfY, -bd * 0.32);
  dryingShelf.castShadow = true;
  dryingShelf.receiveShadow = true;

  // Wet potter's clay lump & wooden shaping rib on tabletop center
  const wetClay = new THREE.Mesh(
    builder.geo(new THREE.SphereGeometry(0.075, 14, 10)),
    builder.stdMat({ color: '#9c5238', roughness: 0.26 }),
  );
  wetClay.scale.set(1.15, 0.68, 1.05);
  wetClay.position.set(-0.02, tableY + 0.052, 0.08);
  wetClay.castShadow = true;

  bench.add(lowerShelf, tabletop, dryingShelf, wetClay);
  builder.group.add(bench);

  // Place freshly thrown terracotta vessels in bench's world frame via local helper positioning
  // Transform helper from bench local (lx, ly, lz) to world space:
  const toWorld = (lx: number, ly: number, lz: number): [number, number, number] => {
    const cos = Math.cos(0.44);
    const sin = Math.sin(0.44);
    return [
      -2.72 + lx * cos + lz * sin,
      floorY + ly,
      0.95 - lx * sin + lz * cos,
    ];
  };

  // Tabletop amphora (left) & jug (right)
  const [ax, ay, az] = toWorld(-0.34, tableY + 0.024, 0.04);
  builder.addTerracottaVessel(ax, ay, az, 0.5, 'amphora', '#b85c3a', '#e6cfb1').rotation.y = 0.35;

  const [jx, jy, jz] = toWorld(0.32, tableY + 0.024, 0.06);
  builder.addTerracottaVessel(jx, jy, jz, 0.54, 'jug', '#a84f31', '#dfb98e').rotation.y = -0.45;

  // Drying shelf terracotta pots
  const [p1x, p1y, p1z] = toWorld(-0.28, shelfY + 0.016, -bd * 0.32);
  builder.addTerracottaVessel(p1x, p1y, p1z, 0.48, 'pot', '#c46642', '#e0c29b');

  const [p2x, p2y, p2z] = toWorld(0.06, shelfY + 0.016, -bd * 0.32);
  builder.addTerracottaVessel(p2x, p2y, p2z, 0.44, 'pot', '#b25636', '#d8b489');

  const [p3x, p3y, p3z] = toWorld(0.34, shelfY + 0.016, -bd * 0.32);
  builder.addTerracottaVessel(p3x, p3y, p3z, 0.46, 'jug', '#c9764f', '#efe0ca').rotation.y = 0.72;

  // Lower stretcher storage pot
  const [bx, by, bz] = toWorld(0.24, 0.198, 0.02);
  builder.addTerracottaVessel(bx, by, bz, 0.46, 'pot', '#9e4c30', '#d6b488');

  // Sculpted Copper & Terracotta Watering Can beside bench (-2.26, floorY, 1.42)
  const can = new THREE.Group();
  can.position.set(-2.26, floorY, 1.42);
  can.rotation.y = -2.28;

  const copperMat = builder.stdMat({ color: '#c47143', roughness: 0.28, metalness: 0.72 });
  const brassMat = builder.stdMat({ color: '#d6b15c', roughness: 0.26, metalness: 0.8 });

  const canProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.135, 0),
    new THREE.Vector2(0.14, 0.23),
    new THREE.Vector2(0.11, 0.265),
    new THREE.Vector2(0.075, 0.27),
    new THREE.Vector2(0.072, 0.255),
    new THREE.Vector2(0, 0.255),
  ];
  const canBody = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(canProfile, 22)), copperMat);
  canBody.castShadow = true;
  canBody.receiveShadow = true;

  const spout = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(0.11, 0.06, 0),
          new THREE.Vector3(0.24, 0.16, 0),
          new THREE.Vector3(0.35, 0.28, 0),
        ],
        0.026,
        0.013,
        12,
        8,
      ),
    ),
    copperMat,
  );
  spout.castShadow = true;

  // Flared brass rose sprinkler head
  const roseGeo = builder.geo(new THREE.ConeGeometry(0.045, 0.055, 14));
  roseGeo.rotateZ(Math.PI * 0.68);
  const rose = new THREE.Mesh(roseGeo, brassMat);
  rose.position.set(0.37, 0.295, 0);

  // Sweeping over-top + rear carry handle
  const carryHandle = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(0.075, 0.265, 0),
          new THREE.Vector3(0.01, 0.4, 0),
          new THREE.Vector3(-0.14, 0.34, 0),
          new THREE.Vector3(-0.21, 0.21, 0),
          new THREE.Vector3(-0.135, 0.1, 0),
        ],
        0.012,
        0.011,
        18,
        8,
      ),
    ),
    brassMat,
  );
  carryHandle.castShadow = true;

  can.add(canBody, spout, rose, carryHandle);
  builder.group.add(can);
}

/**
 * Adds a glossy rain-washed hosta rosette (cordate ribbed leaves with dew droplets)
 * and delicate radiating umbrella ferns around a wet stone bench holding a
 * terracotta inkwell and bamboo calligraphy brush.
 */
function addAprilHostasFernsAndStoneBench(builder: DioramaBuilder, floorY: number): void {
  // 1. Wet Carved Stone Garden Bench (2.78, floorY, 0.72)
  const bench = new THREE.Group();
  bench.position.set(2.78, floorY, 0.72);
  bench.rotation.y = -0.45;

  const wetStoneTex = createCanvasTex(builder, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#8b99a0';
    ctx.fillRect(0, 0, w, h);
    const rng = createRng(4055);
    for (let i = 0; i < 140; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(62, 74, 82, 0.28)' : 'rgba(194, 208, 214, 0.22)';
      ctx.beginPath();
      ctx.arc(rng() * w, rng() * h, 1.5 + rng() * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  const wetStoneMat = builder.stdMat({
    map: wetStoneTex,
    roughness: 0.32,
    metalness: 0.08,
  });

  const pedGeo = builder.geo(new THREE.BoxGeometry(0.14, 0.34, 0.36));
  for (const sx of [-0.34, 0.34]) {
    const ped = new THREE.Mesh(pedGeo, wetStoneMat);
    ped.position.set(sx, 0.17, 0);
    ped.castShadow = true;
    ped.receiveShadow = true;
    bench.add(ped);
  }
  const seat = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.98, 0.075, 0.42)),
    wetStoneMat,
  );
  seat.position.set(0, 0.378, 0);
  seat.castShadow = true;
  seat.receiveShadow = true;
  bench.add(seat);

  // Warm Terracotta Inkwell, inkstone/brush rest & calligraphy brush on wet bench (y = 0.416)
  const benchTopY = 0.416;
  const terraMat = builder.stdMat({ color: '#b65b3a', roughness: 0.36 });
  const inkMat = builder.stdMat({ color: '#171d24', roughness: 0.1 });
  const inkwellProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.055, 0),
    new THREE.Vector2(0.075, 0.045),
    new THREE.Vector2(0.064, 0.088),
    new THREE.Vector2(0.036, 0.105),
    new THREE.Vector2(0.046, 0.118),
    new THREE.Vector2(0.032, 0.118),
    new THREE.Vector2(0.03, 0.08),
  ];
  const inkwell = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(inkwellProfile, 18)), terraMat);
  inkwell.position.set(-0.18, benchTopY, -0.02);
  inkwell.castShadow = true;

  const inkPool = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.029, 0.029, 0.01, 14)), inkMat);
  inkPool.position.set(-0.18, benchTopY + 0.095, -0.02);

  // Carved terracotta brush rest + bamboo brush resting across it
  const rest = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.09, 0.024, 0.028)), terraMat);
  rest.position.set(0.04, benchTopY + 0.012, 0.04);

  const brushHandle = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [new THREE.Vector3(-0.08, benchTopY + 0.012, 0.06), new THREE.Vector3(0.18, benchTopY + 0.03, 0.02)],
        0.006,
        0.009,
        8,
        8,
      ),
    ),
    builder.stdMat({ color: '#b48a54', roughness: 0.52 }),
  );
  brushHandle.castShadow = true;

  const brushTip = new THREE.Mesh(
    builder.geo(new THREE.ConeGeometry(0.009, 0.038, 8)),
    builder.stdMat({ color: '#262326', roughness: 0.4 }),
  );
  brushTip.rotation.z = Math.PI * 0.54;
  brushTip.position.set(-0.096, benchTopY + 0.012, 0.062);

  // Damp cream watercolor paper sheet weighted by a smooth slate river stone
  const sheet = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.26, 0.006, 0.2)),
    builder.stdMat({ color: '#f3eee2', roughness: 0.72 }),
  );
  sheet.position.set(0.22, benchTopY + 0.003, -0.02);
  sheet.rotation.y = 0.14;

  const paperweight = new THREE.Mesh(
    builder.geo(new THREE.SphereGeometry(0.028, 10, 8)),
    builder.stdMat({ color: '#58666e', roughness: 0.24 }),
  );
  paperweight.scale.set(1.2, 0.55, 0.9);
  paperweight.position.set(0.28, benchTopY + 0.016, -0.08);

  bench.add(inkwell, inkPool, rest, brushHandle, brushTip, sheet, paperweight);
  builder.group.add(bench);

  // 2. Broad Glossy Rain-Washed Hosta Rosettes
  const hostaSpots = [
    { x: 2.48, z: 0.02, scale: 0.98, seed: 4101 },
    { x: 3.34, z: 1.04, scale: 0.95, seed: 4102 },
    { x: 2.68, z: 1.24, scale: 0.88, seed: 4103 },
  ];
  const hostaGeo = builder.geo(createBotanicalLeafGeometry(0.22, 0.38, true));
  const dropGeo = builder.geo(new THREE.SphereGeometry(0.013, 8, 6));
  const dropMat = builder.stdMat({
    color: '#eef8fc',
    roughness: 0.06,
    metalness: 0.12,
    transparent: true,
    opacity: 0.82,
  });

  for (const hs of hostaSpots) {
    const rng = createRng(hs.seed);
    const rosette = new THREE.Group();
    rosette.position.set(hs.x, floorY, hs.z);
    rosette.scale.setScalar(hs.scale);

    const leafMatA = builder.stdMat({ color: '#4d7f52', roughness: 0.26, side: THREE.DoubleSide });
    const leafMatB = builder.stdMat({ color: '#6b9d62', roughness: 0.28, side: THREE.DoubleSide });

    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + rng() * 0.25;
      const inner = i % 2 === 0;
      const leaf = new THREE.Mesh(hostaGeo, inner ? leafMatB : leafMatA);
      leaf.position.y = inner ? 0.06 : 0.03;
      leaf.rotation.order = 'YXZ';
      leaf.rotation.set(inner ? -0.52 : -0.26, a, 0);
      leaf.scale.setScalar(inner ? 0.82 : 1.05);
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      rosette.add(leaf);

      if (i % 3 === 0) {
        const drop = new THREE.Mesh(dropGeo, dropMat);
        drop.position.set(Math.sin(a) * 0.16, inner ? 0.12 : 0.075, Math.cos(a) * 0.16);
        drop.scale.set(1.1, 0.72, 1.1);
        rosette.add(drop);
      }
    }
    builder.swayingObjects.push({ mesh: rosette, phase: hs.x, amp: 0.022 });
    builder.group.add(rosette);
  }

  // 3. Delicate Umbrella Ferns (whorls of slender arched fronds atop wiry stalks)
  const fernSpots = [
    { x: 3.24, z: 0.16, scale: 1.05, seed: 4201 },
    { x: 2.24, z: 1.14, scale: 0.85, seed: 4202 },
  ];
  const stemMat = builder.stdMat({ color: '#455736', roughness: 0.65 });
  const frondGeo = builder.geo(createBotanicalLeafGeometry(0.052, 0.21, false));
  const frondMat = builder.stdMat({ color: '#619655', roughness: 0.28, side: THREE.DoubleSide });

  for (const fs of fernSpots) {
    const rng = createRng(fs.seed);
    const clump = new THREE.Group();
    clump.position.set(fs.x, floorY, fs.z);
    clump.scale.setScalar(fs.scale);

    for (let s = 0; s < 3; s++) {
      const sa = (s / 3) * Math.PI * 2 + 0.4;
      const ox = Math.cos(sa) * 0.06;
      const oz = Math.sin(sa) * 0.06;
      const h = 0.28 + s * 0.07;

      const stalk = new THREE.Mesh(
        builder.geo(
          createTaperedTubeGeometry(
            [
              new THREE.Vector3(ox, 0, oz),
              new THREE.Vector3(ox * 1.4, h * 0.55, oz * 1.4),
              new THREE.Vector3(ox * 1.7, h, oz * 1.7),
            ],
            0.009,
            0.005,
            8,
            5,
          ),
        ),
        stemMat,
      );
      stalk.castShadow = true;
      clump.add(stalk);

      const crown = new THREE.Group();
      crown.position.set(ox * 1.7, h, oz * 1.7);
      for (let f = 0; f < 8; f++) {
        const fa = (f / 8) * Math.PI * 2 + rng() * 0.2;
        const frond = new THREE.Mesh(frondGeo, frondMat);
        frond.rotation.order = 'YXZ';
        frond.rotation.set(0.18, fa, 0);
        frond.castShadow = true;
        crown.add(frond);
      }
      clump.add(crown);
    }
    builder.swayingObjects.push({ mesh: clump, phase: fs.x * 1.2 + fs.z, amp: 0.032 });
    builder.group.add(clump);
  }
}

/* -------------------------------------------------------------------------- */
/*  MONTH 05: MAY · MEADOW INK                                                */
/* -------------------------------------------------------------------------- */

/**
 * Builds a curved dry-stone limestone meadow wall across the midground horizon arc
 * (kept low <= 1.05 in the center so the transparent jar stays crisp) with a
 * rustic oak step-through stile off-center on the right flank.
 */
function addDryStoneWallAndStile(builder: DioramaBuilder, floorY: number): void {
  const rng = createRng(5051);
  const radius = 4.55;
  const startAngle = -Math.PI * 0.77; // Back-left
  const endAngle = -Math.PI * 0.23;   // Back-right
  const stileAngle = -Math.PI * 0.34; // Off-center back-right (~x: 2.18, z: -3.99)

  const limestoneColors = ['#d2c7ae', '#c2b69b', '#dcd3bd', '#b6a98e'];
  const stoneBuckets: THREE.BufferGeometry[][] = [[], [], [], []];

  // Build 4 staggered dry-stone masonry courses
  const courses = [
    { y: 0.11, h: 0.22, stepAng: 0.088, depth: 0.38 },
    { y: 0.32, h: 0.2, stepAng: 0.082, depth: 0.35 },
    { y: 0.51, h: 0.18, stepAng: 0.078, depth: 0.32 },
    { y: 0.69, h: 0.18, stepAng: 0.074, depth: 0.3 },
  ];

  for (let cIdx = 0; cIdx < courses.length; cIdx++) {
    const c = courses[cIdx];
    const offset = (cIdx % 2) * (c.stepAng * 0.48);
    for (let a = startAngle + offset; a <= endAngle; a += c.stepAng) {
      // Leave clean masonry pocket where the wooden stile passes through
      if (Math.abs(a - stileAngle) < 0.055 && cIdx >= 1) continue;

      const arcW = radius * c.stepAng * (0.86 + rng() * 0.1);
      const bh = c.h * (0.88 + rng() * 0.18);
      const bd = c.depth * (0.9 + rng() * 0.16);
      const block = new THREE.BoxGeometry(arcW, bh, bd);
      block.rotateX((rng() - 0.5) * 0.06);
      block.rotateZ((rng() - 0.5) * 0.05);
      block.rotateY(-a + Math.PI * 0.5);
      block.translate(Math.cos(a) * radius, floorY + c.y, Math.sin(a) * radius);
      stoneBuckets[(cIdx + Math.floor(rng() * 4)) % 4].push(block);
    }
  }

  // Vertical cock-and-hen coping stones along the top crest (max height ~0.98)
  for (let a = startAngle; a <= endAngle; a += 0.052) {
    if (Math.abs(a - stileAngle) < 0.06) continue;
    const capH = 0.18 + rng() * 0.06;
    const cap = new THREE.BoxGeometry(0.18, capH, 0.28);
    cap.rotateZ((rng() - 0.5) * 0.14);
    cap.rotateY(-a + Math.PI * 0.5);
    cap.translate(Math.cos(a) * radius, floorY + 0.86, Math.sin(a) * radius);
    stoneBuckets[Math.floor(rng() * 4)].push(cap);
  }

  for (let b = 0; b < 4; b++) {
    if (stoneBuckets[b].length === 0) continue;
    const mesh = new THREE.Mesh(
      mergeAndTrack(builder, stoneBuckets[b]),
      builder.stdMat({ color: limestoneColors[b], roughness: 0.92 }),
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    builder.group.add(mesh);
  }

  // Rustic Wooden Stile integrated cleanly at stileAngle
  const stile = new THREE.Group();
  stile.position.set(Math.cos(stileAngle) * radius, floorY, Math.sin(stileAngle) * radius);
  stile.rotation.y = -stileAngle + Math.PI * 0.5;

  const oakMat = builder.stdMat({ color: '#7a5d41', roughness: 0.88 });
  for (const sx of [-0.26, 0.26]) {
    const post = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.09, 1.24, 0.09)), oakMat);
    post.position.set(sx, 0.62, 0.18);
    post.castShadow = true;
    stile.add(post);
  }
  const rail = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.64, 0.055, 0.065)), oakMat);
  rail.position.set(0, 1.18, 0.18);
  rail.castShadow = true;

  // Lower & upper wooden step planks passing through wall
  const lowStep = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.46, 0.045, 0.58)), oakMat);
  lowStep.position.set(0, 0.34, 0);
  lowStep.castShadow = true;

  const topStep = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.46, 0.048, 0.44)), oakMat);
  topStep.position.set(0, 0.66, 0);
  topStep.castShadow = true;

  stile.add(rail, lowStep, topStep);
  builder.group.add(stile);

  // Velvety moss cushions tucked into dry-stone wall crevices & coping
  const wallMossMat = builder.stdMat({ color: '#5f8a4b', roughness: 0.94 });
  const wallMossGeo = builder.geo(new THREE.SphereGeometry(0.085, 8, 6));
  const mossAngles = [-Math.PI * 0.68, -Math.PI * 0.56, -Math.PI * 0.43, -Math.PI * 0.27];
  for (let i = 0; i < mossAngles.length; i++) {
    const a = mossAngles[i];
    const tuft = new THREE.Mesh(wallMossGeo, wallMossMat);
    tuft.position.set(
      Math.cos(a) * (radius - 0.11),
      floorY + (i % 2 === 0 ? 0.78 : 0.42),
      Math.sin(a) * (radius - 0.11),
    );
    tuft.scale.set(1.4, 0.42, 0.9);
    tuft.rotation.y = -a + Math.PI * 0.5;
    builder.group.add(tuft);
  }
}

/**
 * Builds a carved honey-limestone fluted pedestal birdbath filled with shimmering
 * water and a tiny sculpted songbird (Wren) perched naturally on the basin rim.
 */
function addCarvedBirdbathWithSongbird(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
): void {
  const bath = new THREE.Group();
  bath.position.set(x, floorY, z);

  const stoneTex = createCanvasTex(builder, 128, 256, (ctx, w, h) => {
    ctx.fillStyle = '#ddd2b9';
    ctx.fillRect(0, 0, w, h);
    const rng = createRng(5111);
    for (let i = 0; i < 190; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(138, 126, 98, 0.25)' : 'rgba(246, 240, 224, 0.24)';
      ctx.beginPath();
      ctx.arc(rng() * w, rng() * h, 1 + rng() * 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  const stoneMat = builder.stdMat({ map: stoneTex, roughness: 0.84 });

  // Carved fluted pedestal & scalloped basin via LatheGeometry
  const bathProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.32, 0),
    new THREE.Vector2(0.3, 0.06),
    new THREE.Vector2(0.22, 0.11),
    new THREE.Vector2(0.15, 0.17),
    new THREE.Vector2(0.115, 0.38),
    new THREE.Vector2(0.13, 0.56),
    new THREE.Vector2(0.17, 0.65),
    new THREE.Vector2(0.14, 0.7),
    new THREE.Vector2(0.32, 0.77),
    new THREE.Vector2(0.45, 0.84),
    new THREE.Vector2(0.47, 0.88),
    new THREE.Vector2(0.42, 0.885),
    new THREE.Vector2(0.35, 0.82),
    new THREE.Vector2(0.18, 0.785),
    new THREE.Vector2(0, 0.78),
  ];
  const bathGeo = builder.geo(new THREE.LatheGeometry(bathProfile, 32));
  const bPos = bathGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < bPos.count; i++) {
    const vx = bPos.getX(i);
    const vy = bPos.getY(i);
    const vz = bPos.getZ(i);
    const a = Math.atan2(vz, vx);
    if (vy > 0.17 && vy < 0.62) {
      const flute = 1 + 0.055 * Math.cos(a * 12);
      bPos.setXYZ(i, vx * flute, vy, vz * flute);
    } else if (vy > 0.82) {
      const scallop = 1 + 0.032 * Math.sin(a * 10);
      bPos.setXYZ(i, vx * scallop, vy, vz * scallop);
    }
  }
  bathGeo.computeVertexNormals();
  const pedestal = new THREE.Mesh(bathGeo, stoneMat);
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  bath.add(pedestal);

  // Shimmering animated water pool inside basin
  const waterMat = builder.mat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color('#77a6b2') },
        uShimmer: { value: new THREE.Color('#f7fcfd') },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        uniform vec3 uShimmer;
        varying vec2 vUv;
        void main() {
          float d = length(vUv);
          float r = sin(d * 16.0 - uTime * 2.2) * 0.5 + 0.5;
          vec3 col = mix(uColor, uShimmer, smoothstep(0.72, 0.96, r) * (1.0 - d) * 0.48);
          gl_FragColor = vec4(col, 0.86);
        }
      `,
    }),
  );
  builder.shaderMaterials.push(waterMat);
  const waterGeo = builder.geo(new THREE.CircleGeometry(0.4, 28));
  waterGeo.rotateX(-Math.PI / 2);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.name = 'may-birdbath-water';
  waterMesh.position.y = 0.845;
  waterMesh.renderOrder = -4;
  bath.add(waterMesh);

  // Tiny moss patches near pedestal foot
  const mossMat = builder.stdMat({ color: '#5f8b4b', roughness: 0.92 });
  const mossGeo = builder.geo(new THREE.SphereGeometry(0.07, 8, 6));
  for (let m = 0; m < 3; m++) {
    const a = m * 2.1 + 0.5;
    const tuft = new THREE.Mesh(mossGeo, mossMat);
    tuft.position.set(Math.cos(a) * 0.3, 0.015, Math.sin(a) * 0.3);
    tuft.scale.set(1.3, 0.35, 1.0);
    bath.add(tuft);
  }

  // Sculpted Songbird (Wren) perched on the front-right basin rim looking toward jar/water
  const bird = new THREE.Group();
  bird.position.set(0.32, 0.885, 0.28);
  bird.rotation.y = -0.75;

  const backFeatherMat = builder.stdMat({ color: '#7b543c', roughness: 0.62 });
  const wingFeatherMat = builder.stdMat({ color: '#62412e', roughness: 0.66 });
  const breastMat = builder.stdMat({ color: '#e6d8be', roughness: 0.68 });
  const beakMat = builder.stdMat({ color: '#3b332c', roughness: 0.42 });
  const eyeMat = builder.stdMat({ color: '#141416', roughness: 0.12 });
  const legMat = builder.stdMat({ color: '#5a4636', roughness: 0.78 });

  const body = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.048, 14, 12)), backFeatherMat);
  body.scale.set(0.88, 0.94, 1.28);
  body.position.set(0, 0.056, 0);
  body.castShadow = true;

  const breast = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.039, 12, 10)), breastMat);
  breast.scale.set(0.86, 0.9, 0.95);
  breast.position.set(0, 0.048, 0.022);

  const head = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.031, 12, 10)), backFeatherMat);
  head.position.set(0, 0.098, 0.036);

  const beak = new THREE.Mesh(builder.geo(new THREE.ConeGeometry(0.008, 0.03, 8)), beakMat);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.095, 0.072);

  const eyeGeo = builder.geo(new THREE.SphereGeometry(0.0055, 8, 8));
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(s * 0.019, 0.104, 0.054);
    bird.add(eye);
  }

  // Swept folded wings
  const wingGeo = builder.geo(new THREE.SphereGeometry(0.032, 10, 8));
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(wingGeo, wingFeatherMat);
    wing.scale.set(0.32, 0.62, 1.32);
    wing.position.set(s * 0.034, 0.06, -0.012);
    wing.rotation.set(-0.2, s * 0.12, 0);
    bird.add(wing);
  }

  // Pert cocked wren tail feathers
  const tail = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.032, 0.008, 0.072)), wingFeatherMat);
  tail.position.set(0, 0.088, -0.068);
  tail.rotation.x = 0.68;

  // Slender legs gripping the basin rim
  const legGeo = builder.geo(new THREE.CylinderGeometry(0.0032, 0.0032, 0.034, 6));
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(s * 0.014, 0.016, 0);
    bird.add(leg);
  }

  bird.add(body, breast, head, beak, tail);
  builder.swayingObjects.push({ mesh: bird, phase: 2.3, amp: 0.055, axis: 'x', baseRot: 0 });
  bath.add(bird);

  builder.group.add(bath);
}

/**
 * Builds the May botanical collector's slab: warm honey-limestone plinth holding a
 * slatted oak wooden specimen press (with 4 brass wing-nuts & pressed leaf peeking out),
 * open watercolor botanical journal (`addOpenBook`), inkwell & quill (`addInkwellAndQuill`),
 * and a tiny corked glass specimen vial containing a 3-leaf clover sprig.
 */
function addMayBotanicalPressVignette(builder: DioramaBuilder, floorY: number): void {
  const slabX = 2.72;
  const slabZ = 0.85;
  const slabRot = -0.34;

  // 1. Warm Limestone Garden Slab resting cleanly on a low stepped base plinth (topY = 0.24)
  const slabGroup = new THREE.Group();
  slabGroup.position.set(slabX, floorY, slabZ);
  slabGroup.rotation.y = slabRot;

  const stoneTex = createCanvasTex(builder, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#ded2b6';
    ctx.fillRect(0, 0, w, h);
    const rng = createRng(5202);
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(154, 138, 102, 0.22)' : 'rgba(250, 244, 226, 0.24)';
      ctx.beginPath();
      ctx.arc(rng() * w, rng() * h, 1 + rng() * 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  const stoneMat = builder.stdMat({ map: stoneTex, roughness: 0.84 });

  const plinthBlock = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(1.16, 0.14, 0.64)),
    stoneMat,
  );
  plinthBlock.position.y = 0.07;
  plinthBlock.castShadow = true;
  plinthBlock.receiveShadow = true;

  const topSlab = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(1.32, 0.1, 0.76)),
    stoneMat,
  );
  topSlab.position.y = 0.19;
  topSlab.castShadow = true;
  topSlab.receiveShadow = true;

  slabGroup.add(plinthBlock, topSlab);

  // 2. Wooden Botanical Specimen Press on right side of slab (y = 0.24)
  const topY = 0.24;
  const press = new THREE.Group();
  press.position.set(0.32, topY, 0.04);
  press.rotation.y = 0.16;

  const oakTex = createCanvasTex(builder, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#9c7348';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(58, 36, 18, 0.28)';
    for (let i = 0; i < h; i += 14) {
      ctx.fillRect(0, i, w, 2);
    }
  });
  const oakMat = builder.stdMat({ map: oakTex, roughness: 0.72 });
  const blotterMat = builder.stdMat({ color: '#f3ebd8', roughness: 0.9 });
  const cardMat = builder.stdMat({ color: '#bfa57c', roughness: 0.88 });
  const brassMat = builder.stdMat({ color: '#d4ac54', roughness: 0.26, metalness: 0.82 });

  const pw = 0.4;
  const pd = 0.48;

  // Bottom & top slatted press boards (slats + cross cleats)
  const buildBoard = (by: number): void => {
    for (let s = -1; s <= 1; s++) {
      const slat = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.11, 0.018, pd)), oakMat);
      slat.position.set(s * 0.125, by, 0);
      slat.castShadow = true;
      press.add(slat);
    }
    for (const cz of [-pd * 0.36, pd * 0.36]) {
      const cleat = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(pw, 0.02, 0.06)), oakMat);
      cleat.position.set(0, by + (by > 0.05 ? 0.014 : -0.008), cz);
      cleat.castShadow = true;
      press.add(cleat);
    }
  };
  buildBoard(0.012);
  buildBoard(0.128);

  // Stacked blotter sheets & corrugated cardboard layers inside press
  for (let l = 0; l < 4; l++) {
    const sheet = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(pw - 0.05, 0.018, pd - 0.06)),
      l % 2 === 0 ? blotterMat : cardMat,
    );
    sheet.position.set(0, 0.032 + l * 0.022, 0);
    press.add(sheet);
  }

  // Pressed botanical fern frond & golden clover leaf peeking cleanly from middle blotter seam
  const pressedLeaf = new THREE.Mesh(
    builder.geo(createBotanicalLeafGeometry(0.09, 0.18, false)),
    builder.stdMat({ color: '#5b8a4e', roughness: 0.72, side: THREE.DoubleSide }),
  );
  pressedLeaf.position.set(-0.04, 0.072, 0.15);
  pressedLeaf.rotation.set(0.04, 0.35, 0);
  press.add(pressedLeaf);

  const pressedClover = new THREE.Mesh(
    createCloverClusterGeometry(builder),
    builder.stdMat({ color: '#6b9d5a', roughness: 0.72, side: THREE.DoubleSide }),
  );
  pressedClover.position.set(0.14, 0.088, 0.08);
  pressedClover.rotation.set(Math.PI * 0.48, 0, -1.1);
  pressedClover.scale.setScalar(1.3);
  press.add(pressedClover);

  // 4 Brass Corner Bolts & Wing-Nuts
  const rodGeo = builder.geo(new THREE.CylinderGeometry(0.011, 0.011, 0.19, 8));
  const collarGeo = builder.geo(new THREE.CylinderGeometry(0.018, 0.018, 0.016, 10));
  const wingGeo = builder.geo(new THREE.BoxGeometry(0.054, 0.016, 0.01));
  for (const bx of [-pw * 0.43, pw * 0.43]) {
    for (const bz of [-pd * 0.41, pd * 0.41]) {
      const rod = new THREE.Mesh(rodGeo, brassMat);
      rod.position.set(bx, 0.095, bz);
      const collar = new THREE.Mesh(collarGeo, brassMat);
      collar.position.set(bx, 0.155, bz);
      const wing = new THREE.Mesh(wingGeo, brassMat);
      wing.position.set(bx, 0.162, bz);
      wing.rotation.y = (bx + bz) * 2.2;
      press.add(rod, collar, wing);
    }
  }
  slabGroup.add(press);

  // 3. Tiny Glass Specimen Vial with Cork Stopper & Clover Sprig inside (on slab center-front)
  const vial = new THREE.Group();
  vial.position.set(0.03, topY, 0.24);

  const glassMat = builder.stdMat({
    color: '#e8f5f2',
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.42,
  });
  const vialProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.038, 0),
    new THREE.Vector2(0.04, 0.115),
    new THREE.Vector2(0.028, 0.135),
    new THREE.Vector2(0.034, 0.148),
    new THREE.Vector2(0.025, 0.148),
  ];
  const vialBody = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(vialProfile, 18)), glassMat);
  vialBody.castShadow = true;

  const cork = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.028, 0.022, 0.034, 12)),
    builder.stdMat({ color: '#b88a58', roughness: 0.88 }),
  );
  cork.position.y = 0.155;

  const sprig = new THREE.Mesh(
    createCloverClusterGeometry(builder),
    builder.stdMat({ color: '#58944f', roughness: 0.6, side: THREE.DoubleSide }),
  );
  sprig.position.set(0, 0.015, 0);
  sprig.scale.setScalar(1.05);

  vial.add(vialBody, cork, sprig);
  slabGroup.add(vial);
  builder.group.add(slabGroup);

  // 4. Open Watercolor Botanical Journal & Inkwell + Quill positioned squarely on slab left
  const toWorld = (lx: number, ly: number, lz: number): [number, number, number] => {
    const cos = Math.cos(slabRot);
    const sin = Math.sin(slabRot);
    return [
      slabX + lx * cos + lz * sin,
      floorY + ly,
      slabZ - lx * sin + lz * cos,
    ];
  };

  const [bx, by, bz] = toWorld(-0.27, topY, 0.04);
  builder.addOpenBook(bx, by, bz, slabRot + 0.12, 0.72, {
    coverHex: '#596e4b',
    pageHex: '#fbf8ed',
    inkHex: '#3f5a38',
    ribbonHex: '#cca449',
    illustrated: true,
  });

  const [ix, iy, iz] = toWorld(-0.08, topY, -0.22);
  builder.addInkwellAndQuill(ix, iy, iz, slabRot - 0.25, 0.92, 'quill');
}

/* -------------------------------------------------------------------------- */
/*  Main Monthly Spring Builder Entrypoint                                    */
/* -------------------------------------------------------------------------- */

/**
 * Builds bespoke seasonal 3D dioramas for the spring calendar months:
 * - `'month-03'` — March · First Sprout
 * - `'month-04'` — April · Rain & Clay
 * - `'month-05'` — May · Meadow Ink
 */
export function buildSpringMonthsDiorama(
  builder: DioramaBuilder,
  atmosphereId: string,
  floorY: number,
): boolean {
  if (atmosphereId === 'month-03') {
    // 1. Sky & Celestial: Fresh pale-gold morning sun + drifting spring cloud wisps
    builder.addSun({
      x: -5.8,
      y: 6.5,
      z: -15.8,
      radius: 0.92,
      coreColor: '#fffce8',
      haloColor: '#e8e5a8',
      haloOpacity: 0.56,
    });
    builder.addCloudWisps([
      { x: -7.8, y: 5.7, z: -15.2, scale: 4.1, opacity: 0.62, tint: '#fafcf6', driftAmp: 0.06 },
      { x: -1.6, y: 6.6, z: -16.2, scale: 4.6, opacity: 0.56, tint: '#f3f7ee', driftAmp: 0.07 },
      { x: 4.8, y: 5.9, z: -14.8, scale: 4.3, opacity: 0.64, tint: '#fafcf6', driftAmp: 0.05 },
      { x: 8.6, y: 4.8, z: -13.6, scale: 3.5, opacity: 0.5, tint: '#e9f0e2', driftAmp: 0.06 },
      { x: -9.8, y: 4.7, z: -13.4, scale: 3.4, opacity: 0.52, tint: '#eef4e8', driftAmp: 0.05 },
    ]);

    // 2. Multi-depth celadon-sage rolling horizon ridges
    builder.addHorizonRidge(floorY, '#99b38f', 15.2, 0.65, 2.0, 11);
    builder.addHorizonRidge(floorY, '#b5cab0', 19.5, 1.15, 2.85, 15);

    // 3. Meadow ground stage, winding stepping stones & instanced grass/shoots
    builder.addGroundStage(floorY, 'meadow', '#dce4d4', '#c2d6b6', '#e7ede1', 12.5);
    builder.addSteppingStones(
      floorY,
      [
        { x: -2.14, z: 2.38, rx: 0.24, rz: 0.19, rot: 0.28 },
        { x: -2.12, z: 1.56, rx: 0.25, rz: 0.2, rot: -0.22 },
        { x: -2.15, z: 0.08, rx: 0.23, rz: 0.19, rot: 0.36 },
        { x: -2.42, z: -0.58, rx: 0.26, rz: 0.2, rot: -0.18 },
        { x: -2.72, z: -1.4, rx: 0.25, rz: 0.19, rot: 0.42 },
        { x: -2.92, z: -2.12, rx: 0.24, rz: 0.18, rot: -0.31 },
      ],
      '#c2beae',
      '#8f8b7a',
      '#7da36a',
      303,
    );

    const grassTuftGeo = createGrassTuftGeometry(builder, 5, 0.2, 3009);
    const grassInst = builder.addGroundScatter(
      floorY,
      320,
      grassTuftGeo,
      ['#8ab86a', '#a3cc7a', '#7aa65a', '#b6d98c'],
      {
        minRadius: 2.22,
        maxRadius: 7.4,
        scaleRange: [0.65, 1.25],
        yOffset: 0,
        seed: 3011,
        allowInFrontCorridor: false,
      },
    );
    orientScatterUpright(grassInst, 3012, 0.18);

    const shootGeo = createSpringShootGeometry(builder);
    const shootInst = builder.addGroundScatter(
      floorY,
      130,
      shootGeo,
      ['#9ed06e', '#b8de86', '#82b658'],
      {
        minRadius: 2.25,
        maxRadius: 6.8,
        scaleRange: [0.75, 1.3],
        yOffset: 0,
        seed: 3022,
        allowInFrontCorridor: false,
      },
    );
    orientScatterUpright(shootInst, 3023, 0.14);

    addSwayingMeadowClumps(
      builder,
      floorY,
      [
        { x: -3.55, z: 0.25, scale: 1.05 },
        { x: -3.72, z: -1.15, scale: 1.15 },
        { x: -1.95, z: -2.75, scale: 0.95 },
        { x: 1.98, z: -2.65, scale: 1.0 },
        { x: 3.45, z: -0.45, scale: 1.12 },
        { x: 3.72, z: 1.35, scale: 1.0 },
        { x: -2.05, z: 2.85, scale: 0.95 },
        { x: 2.25, z: 2.45, scale: 1.08 },
      ],
      ['#8ab86a', '#a3cc7a', '#95c470'],
      3039,
    );

    // 4. Midground: Silver Birch Grove (3 trees) + understory shrubs + Timber Cold-Frame
    const birchOpts = {
      species: 'birch' as const,
      leafClusters: 14,
      leafPalette: ['#a4cc7a', '#c3de94', '#8eb868'],
    };
    builder.addDeciduousTree(-4.45, floorY, -0.55, 1.12, birchOpts);
    builder.addDeciduousTree(-4.85, floorY, -4.35, 1.24, birchOpts);
    builder.addDeciduousTree(4.15, floorY, -2.35, 1.18, birchOpts);

    addGardenShrub(builder, floorY, -3.95, -2.2, 0.95, ['#7da862', '#9ac474', '#6d9654'], undefined, 3101);
    addGardenShrub(builder, floorY, 3.65, -0.85, 0.9, ['#86b16a', '#a3cc7e'], undefined, 3102);

    addTimberColdFrame(builder, floorY, -2.78, -3.25, 0.42);

    // 5. Foreground Hero Vignettes: Wicker Seed-Basket/Fiddlehead Pots/Trowel + Crocus/Daffodil/Notebook Slab
    addMarchSeedBasketAndTrowel(builder, floorY);
    addMarchFieldNotebookVignette(builder, floorY);

    return true;
  }

  if (atmosphereId === 'month-04') {
    // 1. Sky & Celestial: Diffused misty sun behind layered cool pearl-slate April raincloud wisps
    builder.addSun({
      x: 5.4,
      y: 6.2,
      z: -15.5,
      radius: 0.86,
      coreColor: '#fcf8ef',
      haloColor: '#d4dfe3',
      haloOpacity: 0.44,
    });
    builder.addCloudWisps([
      { x: 4.8, y: 6.1, z: -13.6, scale: 4.8, opacity: 0.72, tint: '#e4ecef', driftAmp: 0.05 },
      { x: -1.4, y: 6.7, z: -14.8, scale: 5.2, opacity: 0.68, tint: '#cfdbe0', driftAmp: 0.06 },
      { x: -6.8, y: 5.6, z: -13.8, scale: 4.6, opacity: 0.74, tint: '#eef3f6', driftAmp: 0.05 },
      { x: 8.6, y: 4.9, z: -12.8, scale: 3.9, opacity: 0.66, tint: '#dbe5ea', driftAmp: 0.04 },
      { x: -9.6, y: 4.6, z: -12.6, scale: 3.8, opacity: 0.64, tint: '#cfdbe0', driftAmp: 0.05 },
      { x: 1.8, y: 5.2, z: -15.2, scale: 4.4, opacity: 0.62, tint: '#eef3f6', driftAmp: 0.04 },
    ]);

    // 2. Misty blue-slate distant hills
    builder.addHorizonRidge(floorY, '#8da4b0', 15.2, 0.72, 2.15, 10);
    builder.addHorizonRidge(floorY, '#aec0c8', 19.5, 1.25, 2.95, 14);

    // 3. Damp courtyard slate stage + 2 Animated Rain Puddles with concentric ripples & terracotta curbs
    builder.addGroundStage(floorY, 'slate', '#d0dadf', '#b7c6cc', '#8ca1aa', 12.5);

    builder.addWaterPool(-3.08, floorY, -0.42, 0.72, 0.52, '#7596a3', '#a6c0ca', {
      animated: true,
      shimmerHex: '#eef8fc',
      rimStoneHex: '#8d999e',
      rimCount: 7,
      seed: 4011,
    });
    addRainPuddleRipplesAndCurbs(builder, floorY, -3.08, -0.42, 0.72, 0.52, 4011);

    builder.addWaterPool(2.76, floorY, 1.98, 0.66, 0.46, '#70919e', '#a3bec9', {
      animated: true,
      shimmerHex: '#eef8fc',
      rimStoneHex: '#89959a',
      rimCount: 6,
      seed: 4022,
    });
    addRainPuddleRipplesAndCurbs(builder, floorY, 2.76, 1.98, 0.66, 0.46, 4022);

    // Damp slate pebbles & moss tufts in courtyard paver seams
    const pebbleGeo = builder.geo(new THREE.DodecahedronGeometry(0.045, 1));
    pebbleGeo.scale(1.1, 0.42, 0.9);
    const pebbleInst = builder.addGroundScatter(
      floorY,
      90,
      pebbleGeo,
      ['#788992', '#8f9ea6', '#5e6f78'],
      {
        minRadius: 2.25,
        maxRadius: 6.8,
        scaleRange: [0.7, 1.35],
        yOffset: 0.012,
        seed: 4031,
        allowInFrontCorridor: false,
      },
    );
    orientScatterUpright(pebbleInst, 4032, 0.12);

    const dampTuftGeo = createGrassTuftGeometry(builder, 4, 0.13, 4035);
    const tuftInst = builder.addGroundScatter(
      floorY,
      110,
      dampTuftGeo,
      ['#557d4d', '#68915c', '#4a6e43'],
      {
        minRadius: 2.3,
        maxRadius: 7.2,
        scaleRange: [0.75, 1.25],
        yOffset: 0,
        seed: 4036,
        allowInFrontCorridor: false,
      },
    );
    orientScatterUpright(tuftInst, 4037, 0.16);

    // 4. Midground: Terracotta-Tiled Garden Pergola Eaves + Copper Rain-Chain (back-left) & Weeping Willow (back-right)
    addTerracottaPergolaAndRainChain(builder, floorY, -3.38, -2.62, 0.38);
    builder.addDeciduousTree(3.58, floorY, -2.48, 1.16, {
      species: 'willow',
      leafPalette: ['#66965d', '#7fad72', '#4f7a48'],
      swayAmp: 0.024,
    });
    addGardenShrub(builder, floorY, 4.25, -0.55, 0.92, ['#53814b', '#67995e'], undefined, 4091);

    // 5. Foreground Hero Vignettes: Potter's Workbench + Watering Can (left) & Hostas/Ferns + Wet Stone Bench (right)
    addAprilPottersWorkbench(builder, floorY);
    addAprilHostasFernsAndStoneBench(builder, floorY);

    return true;
  }

  if (atmosphereId === 'month-05') {
    // 1. Sky & Celestial: Warm golden-green late-spring sun + sunlit cumulus puffs
    builder.addSun({
      x: -5.4,
      y: 6.7,
      z: -15.5,
      radius: 0.96,
      coreColor: '#fffde6',
      haloColor: '#e4e89c',
      haloOpacity: 0.58,
    });
    builder.addCloudWisps([
      { x: -7.5, y: 5.9, z: -15.0, scale: 4.4, opacity: 0.72, tint: '#fffdf4', driftAmp: 0.06 },
      { x: -1.8, y: 6.8, z: -16.0, scale: 4.9, opacity: 0.68, tint: '#f7f7ea', driftAmp: 0.07 },
      { x: 4.6, y: 6.1, z: -14.6, scale: 4.5, opacity: 0.74, tint: '#fffdf4', driftAmp: 0.05 },
      { x: 8.8, y: 5.0, z: -13.4, scale: 3.7, opacity: 0.62, tint: '#f4f5e4', driftAmp: 0.05 },
      { x: -9.8, y: 4.8, z: -13.2, scale: 3.6, opacity: 0.64, tint: '#f5f6e6', driftAmp: 0.06 },
      { x: 1.5, y: 5.3, z: -15.4, scale: 4.0, opacity: 0.58, tint: '#fffdf4', driftAmp: 0.04 },
    ]);

    // 2. Lush green-meadow horizon ridges
    builder.addHorizonRidge(floorY, '#8da677', 15.2, 0.65, 2.0, 12);
    builder.addHorizonRidge(floorY, '#b1c39a', 19.5, 1.15, 2.85, 16);

    // 3. Meadow ground stage, honey-limestone stepping stones & dense 3-layer clover/buttercup/grass carpet
    builder.addGroundStage(floorY, 'meadow', '#dfe3d0', '#bfd0a8', '#ebe7c8', 12.5);
    builder.addSteppingStones(
      floorY,
      [
        { x: 2.08, z: 2.38, rx: 0.24, rz: 0.19, rot: 0.24 },
        { x: 2.06, z: 1.68, rx: 0.25, rz: 0.2, rot: -0.28 },
        { x: 2.18, z: -0.12, rx: 0.24, rz: 0.19, rot: 0.32 },
        { x: 2.14, z: -0.78, rx: 0.26, rz: 0.2, rot: -0.18 },
        { x: 1.82, z: -1.58, rx: 0.25, rz: 0.19, rot: 0.4 },
        { x: 1.15, z: -2.28, rx: 0.24, rz: 0.18, rot: -0.34 },
      ],
      '#d6caa8',
      '#a89974',
      '#6d9954',
      505,
    );

    // Layer A: Dense instanced meadow grass tufts
    const grassGeo = createGrassTuftGeometry(builder, 6, 0.22, 5011);
    const grassInst = builder.addGroundScatter(
      floorY,
      340,
      grassGeo,
      ['#689954', '#7eab62', '#578544', '#92ba72'],
      {
        minRadius: 2.22,
        maxRadius: 7.5,
        scaleRange: [0.7, 1.3],
        yOffset: 0,
        seed: 5012,
        allowInFrontCorridor: false,
      },
    );
    orientScatterUpright(grassInst, 5013, 0.18);

    // Layer B: Rich 3-leaf clover clusters
    const cloverGeo = createCloverClusterGeometry(builder);
    const cloverInst = builder.addGroundScatter(
      floorY,
      280,
      cloverGeo,
      ['#4f8849', '#619b57', '#71ab64', '#447a40'],
      {
        minRadius: 2.22,
        maxRadius: 7.0,
        scaleRange: [0.85, 1.4],
        yOffset: 0,
        seed: 5021,
        allowInFrontCorridor: false,
      },
    );
    orientScatterUpright(cloverInst, 5022, 0.16);

    // Layer C: Golden buttercups (paired yellow blossom heads + green basal stalks)
    const cupHeadGeo = createButtercupFlowerHeadGeo(builder);
    const cupInst = builder.addGroundScatter(
      floorY,
      150,
      cupHeadGeo,
      ['#f5cc2e', '#fbd94c', '#eebb1c'],
      {
        minRadius: 2.25,
        maxRadius: 6.9,
        scaleRange: [0.85, 1.35],
        yOffset: 0.142,
        seed: 5031,
        allowInFrontCorridor: false,
      },
    );
    orientScatterUpright(cupInst, 5032, 0.22);

    const stemGeo = createButtercupStemGeo(builder);
    const stemMat = builder.stdMat({ color: '#5b8f47', roughness: 0.72, side: THREE.DoubleSide });
    const stemInst = new THREE.InstancedMesh(stemGeo, stemMat, cupInst.count);
    builder.trackDisposable(stemInst);
    const m = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3();
    const dummy = new THREE.Object3D();
    for (let i = 0; i < cupInst.count; i++) {
      cupInst.getMatrixAt(i, m);
      m.decompose(pos, quat, scl);
      dummy.position.set(pos.x, floorY, pos.z);
      dummy.quaternion.copy(quat);
      dummy.scale.copy(scl);
      dummy.updateMatrix();
      stemInst.setMatrixAt(i, dummy.matrix);
      // Re-seat blossom head at scaled stem apex height
      dummy.position.set(pos.x, floorY + 0.145 * scl.y, pos.z);
      dummy.updateMatrix();
      cupInst.setMatrixAt(i, dummy.matrix);
    }
    stemInst.instanceMatrix.needsUpdate = true;
    cupInst.instanceMatrix.needsUpdate = true;
    builder.group.add(stemInst);

    // Localized swaying hero meadow clumps
    addSwayingMeadowClumps(
      builder,
      floorY,
      [
        { x: -3.45, z: 0.25, scale: 1.15 },
        { x: -3.68, z: -1.12, scale: 1.1 },
        { x: -2.05, z: -2.78, scale: 1.0 },
        { x: 1.98, z: -2.72, scale: 1.05 },
        { x: 3.55, z: -0.52, scale: 1.15 },
        { x: 3.72, z: 1.48, scale: 1.05 },
        { x: -2.1, z: 2.75, scale: 1.0 },
        { x: 2.45, z: 2.48, scale: 1.05 },
      ],
      ['#689954', '#7eab62', '#578544'],
      5049,
    );

    // 4. Midground: Curved Dry-Stone Wall & Rustic Wooden Stile + Blossoming Hawthorns + Hedgerow Shrubs
    addDryStoneWallAndStile(builder, floorY);

    const hawthornOpts = {
      species: 'hawthorn' as const,
      blossomColor: '#fff9ee',
      leafPalette: ['#628d54', '#7ba668', '#4f7644'],
    };
    builder.addDeciduousTree(-4.18, floorY, -1.92, 1.15, hawthornOpts);
    builder.addDeciduousTree(4.25, floorY, -2.02, 1.18, hawthornOpts);
    builder.addDeciduousTree(-4.95, floorY, -4.25, 1.05, hawthornOpts);

    addGardenShrub(builder, floorY, -3.55, -2.85, 1.05, ['#5c884e', '#73a163'], '#fff9ee', 5061);
    addGardenShrub(builder, floorY, 3.65, -2.95, 1.0, ['#5c884e', '#73a163'], '#fff9ee', 5062);
    addGardenShrub(builder, floorY, -3.72, -0.35, 0.92, ['#628f53', '#7aab68'], '#fff9ee', 5063);
    addGardenShrub(builder, floorY, 3.78, -0.45, 0.94, ['#628f53', '#7aab68'], '#fff9ee', 5064);

    // 5. Foreground Hero Vignettes: Carved Birdbath + Wren (left) & Specimen Press/Journal/Vial Slab (right)
    addCarvedBirdbathWithSongbird(builder, floorY, -2.55, 0.85);
    addMayBotanicalPressVignette(builder, floorY);

    return true;
  }

  return false;
}
