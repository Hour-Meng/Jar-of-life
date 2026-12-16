import * as THREE from 'three';
import {
  createRng,
  createTaperedTubeGeometry,
  type DioramaBuilder,
} from './dioramaKit';

/* -------------------------------------------------------------------------- */
/* Shared Procedural Textures & Atmospheric Helpers                           */
/* -------------------------------------------------------------------------- */

function createWeatheredStoneTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rng = createRng(31019);
    ctx.fillStyle = '#2b252d';
    ctx.fillRect(0, 0, w, h);

    const rows = 8;
    const rowH = h / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 4;
      const colW = w / cols;
      const offset = r % 2 === 0 ? 0 : colW * 0.5;
      for (let c = -1; c <= cols; c++) {
        const bx = c * colW + offset + 2;
        const by = r * rowH + 2;
        const shade = Math.floor(38 + rng() * 24);
        ctx.fillStyle = `rgb(${shade + 4}, ${shade}, ${shade + 8})`;
        ctx.fillRect(bx, by, colW - 4, rowH - 4);
      }
    }

    // Subtle weathering speckles and mossy lichen toward lower edge
    for (let i = 0; i < 240; i++) {
      const x = rng() * w;
      const y = rng() * h;
      const rad = 1.5 + rng() * 5;
      const isMoss = y > h * 0.68 && rng() > 0.45;
      ctx.fillStyle = isMoss
        ? `rgba(68, 92, 52, ${0.18 + rng() * 0.24})`
        : `rgba(18, 14, 20, ${0.16 + rng() * 0.22})`;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = builder.tex(new THREE.CanvasTexture(canvas));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWoodGrainTexture(
  builder: DioramaBuilder,
  baseHex: string,
  streakHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rng = createRng(44091);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 95; i++) {
      ctx.fillStyle = streakHex;
      ctx.globalAlpha = 0.16 + rng() * 0.24;
      ctx.fillRect(rng() * 128, rng() * 256, 1.5 + rng() * 2.5, 20 + rng() * 55);
    }
    ctx.globalAlpha = 1;
  }
  const tex = builder.tex(new THREE.CanvasTexture(canvas));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftDotTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.6)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = builder.tex(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addTwilightStars(
  builder: DioramaBuilder,
  seed: number,
  count: number,
  primaryHex: string,
  secondaryHex: string,
): void {
  const rng = createRng(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const c1 = new THREE.Color(primaryHex);
  const c2 = new THREE.Color(secondaryHex);

  for (let i = 0; i < count; i++) {
    const angle = -Math.PI * 0.92 + rng() * Math.PI * 0.84; // Behind & flanking hemisphere
    const radius = 14.5 + rng() * 5.0;
    const y = 3.8 + rng() * 6.2;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(angle) * radius;

    const col = rng() > 0.35 ? c1 : c2;
    const b = 0.55 + rng() * 0.45;
    colors[i * 3] = col.r * b;
    colors[i * 3 + 1] = col.g * b;
    colors[i * 3 + 2] = col.b * b;
  }

  const geo = builder.geo(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = builder.mat(
    new THREE.PointsMaterial({
      size: 0.22,
      map: createSoftDotTexture(builder),
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
  );

  builder.group.add(new THREE.Points(geo, mat));
}

/* -------------------------------------------------------------------------- */
/* EVENT 1: HALLOWEEN · SAMHAIN EVE                                           */
/* -------------------------------------------------------------------------- */

function createScallopedBatWingGeometry(side: 1 | -1): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0.03);
  s.lineTo(0.14 * side, 0.14);
  // Thumb spur at wrist joint
  s.lineTo(0.19 * side, 0.21);
  s.lineTo(0.22 * side, 0.15);
  // Sweeping upper patagium edge to outer wingtip
  s.quadraticCurveTo(0.42 * side, 0.16, 0.62 * side, 0.05);
  // 3 scalloped trailing arcs between finger tips
  s.quadraticCurveTo(0.47 * side, -0.02, 0.38 * side, -0.15);
  s.quadraticCurveTo(0.28 * side, -0.05, 0.19 * side, -0.17);
  s.quadraticCurveTo(0.1 * side, -0.08, 0, -0.15);
  s.closePath();

  return new THREE.ExtrudeGeometry(s, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 1,
  });
}

function addFlyingBat(
  builder: DioramaBuilder,
  x: number,
  y: number,
  z: number,
  rotY: number,
  scale: number,
  phase: number,
): void {
  const batRoot = new THREE.Group();
  batRoot.position.set(x, y, z);
  batRoot.rotation.set(0.4, rotY, sideTiltFromPhase(phase));
  batRoot.scale.setScalar(scale);

  const furMat = builder.mat(
    new THREE.MeshStandardMaterial({
      color: '#17111c',
      emissive: '#140c1a',
      emissiveIntensity: 0.22,
      roughness: 0.82,
      fog: false,
    }),
  );
  const membraneMat = builder.mat(
    new THREE.MeshStandardMaterial({
      color: '#221728',
      emissive: '#1d1124',
      emissiveIntensity: 0.2,
      roughness: 0.65,
      fog: false,
    }),
  );
  const boneMat = builder.mat(
    new THREE.MeshStandardMaterial({
      color: '#110c14',
      roughness: 0.7,
      fog: false,
    }),
  );
  const eyeMat = builder.mat(
    new THREE.MeshBasicMaterial({
      color: '#ff9d3b',
      fog: false,
    }),
  );

  // Tapered furry body aligned along +Z flight forward
  const bodyPts = [
    new THREE.Vector2(0, -0.16),
    new THREE.Vector2(0.048, -0.06),
    new THREE.Vector2(0.064, 0.03),
    new THREE.Vector2(0.05, 0.11),
    new THREE.Vector2(0, 0.15),
  ];
  const bodyGeo = builder.geo(new THREE.LatheGeometry(bodyPts, 12));
  bodyGeo.rotateX(Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, furMat);
  batRoot.add(body);

  // Head + pointed ears
  const head = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.056, 12, 10)), furMat);
  head.scale.set(1.0, 0.92, 1.15);
  head.position.set(0, 0.02, 0.16);
  batRoot.add(head);

  const earGeo = builder.geo(new THREE.ConeGeometry(0.022, 0.065, 6));
  for (const side of [-1, 1] as const) {
    const ear = new THREE.Mesh(earGeo, furMat);
    ear.position.set(side * 0.032, 0.072, 0.155);
    ear.rotation.z = -side * 0.26;
    ear.rotation.x = 0.14;
    batRoot.add(ear);

    const eye = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.008, 6, 6)), eyeMat);
    eye.position.set(side * 0.022, 0.028, 0.212);
    batRoot.add(eye);
  }

  // Hinged left & right scalloped ExtrudeGeometry wings with bone struts
  for (const side of [-1, 1] as const) {
    const wingPivot = new THREE.Group();
    wingPivot.position.set(side * 0.048, 0.015, 0.05);

    const wingGeo = builder.geo(createScallopedBatWingGeometry(side));
    wingGeo.translate(0, 0, -0.007);
    wingGeo.rotateX(Math.PI / 2);
    const wingMesh = new THREE.Mesh(wingGeo, membraneMat);
    wingPivot.add(wingMesh);

    const armGeo = builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(0, 0.008, 0.03),
          new THREE.Vector3(0.2 * side, 0.008, 0.15),
        ],
        0.015,
        0.011,
        5,
        5,
      ),
    );
    wingPivot.add(new THREE.Mesh(armGeo, boneMat));

    const fingerTargets = [
      new THREE.Vector3(0.61 * side, 0.004, 0.05),
      new THREE.Vector3(0.38 * side, 0.002, -0.15),
      new THREE.Vector3(0.19 * side, 0.002, -0.17),
    ];
    for (const tip of fingerTargets) {
      const ribGeo = builder.geo(
        createTaperedTubeGeometry(
          [new THREE.Vector3(0.2 * side, 0.008, 0.15), tip],
          0.011,
          0.004,
          6,
          5,
        ),
      );
      wingPivot.add(new THREE.Mesh(ribGeo, boneMat));
    }

    batRoot.add(wingPivot);
    builder.swayingObjects.push({
      mesh: wingPivot,
      phase: side === 1 ? phase : phase + Math.PI,
      amp: 0.34,
      axis: 'z',
      baseRot: side * 0.14,
    });
  }

  builder.floatingObjects.push({
    mesh: batRoot,
    phase,
    ampY: 0.18,
    speed: 1.55,
    baseY: y,
  });
  builder.group.add(batRoot);
}

function sideTiltFromPhase(phase: number): number {
  return phase > 1 ? -0.14 : 0.14;
}

function createAutumnLeafGeometry(builder: DioramaBuilder): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -0.09);
  s.lineTo(0.008, -0.035);
  s.quadraticCurveTo(0.048, -0.045, 0.068, -0.01);
  s.quadraticCurveTo(0.042, 0.006, 0.075, 0.038);
  s.quadraticCurveTo(0.035, 0.038, 0.042, 0.078);
  s.quadraticCurveTo(0.014, 0.062, 0, 0.098);
  s.quadraticCurveTo(-0.014, 0.062, -0.042, 0.078);
  s.quadraticCurveTo(-0.035, 0.038, -0.075, 0.038);
  s.quadraticCurveTo(-0.042, 0.006, -0.068, -0.01);
  s.quadraticCurveTo(-0.048, -0.045, -0.008, -0.035);
  s.closePath();

  const geo = builder.geo(new THREE.ShapeGeometry(s, 3));
  geo.rotateX(-Math.PI / 2);

  // Subtle organic cupping so fallen leaves catch warm candle rim light
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    pos.setY(i, (vx * vx + vz * vz) * 1.45);
  }
  geo.computeVertexNormals();
  return geo;
}

function addScatteredAutumnLeaves(builder: DioramaBuilder, floorY: number): void {
  const leafGeo = createAutumnLeafGeometry(builder);
  const leafMat = builder.stdMat({
    color: '#ffffff',
    roughness: 0.78,
    side: THREE.DoubleSide,
  });

  const count = 160;
  const inst = new THREE.InstancedMesh(leafGeo, leafMat, count);
  inst.receiveShadow = true;

  const palette = [
    new THREE.Color('#c84d18'),
    new THREE.Color('#dc7522'),
    new THREE.Color('#a83918'),
    new THREE.Color('#d4902a'),
    new THREE.Color('#803319'),
  ];

  const rng = createRng(103192);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < count; i++) {
    let lx: number;
    let lz: number;

    if (i < 60) {
      // Drifts beneath the two gnarled oak trees
      const onLeft = i % 2 === 0;
      const cx = onLeft ? -4.3 : 4.2;
      const cz = onLeft ? -2.4 : -2.6;
      const a = rng() * Math.PI * 2;
      const r = 0.4 + Math.pow(rng(), 0.65) * 2.1;
      lx = cx + Math.cos(a) * r;
      lz = cz + Math.sin(a) * r;
    } else {
      // Scattered across the cobblestone courtyard (avoiding center plinth r < 2.2)
      const a = rng() * Math.PI * 2;
      const r = 2.24 + Math.pow(rng(), 0.72) * 5.2;
      lx = Math.cos(a) * r;
      lz = Math.sin(a) * r;
    }

    dummy.position.set(lx, floorY + 0.012 + rng() * 0.01, lz);
    dummy.rotation.set(
      (rng() - 0.5) * 0.22,
      rng() * Math.PI * 2,
      (rng() - 0.5) * 0.22,
    );
    dummy.scale.setScalar(0.85 + rng() * 0.75);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    inst.setColorAt(i, palette[i % palette.length]);
  }

  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  builder.group.add(inst);
}

function addPerchedRavenOnBranch(builder: DioramaBuilder, treeGroup: THREE.Group): void {
  // Exact match to DioramaBuilder.addGnarledTree boughs[0] curve
  const boughCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.04, 1.65, -0.03),
    new THREE.Vector3(0.55, 2.15, 0.25),
    new THREE.Vector3(1.02, 2.65, 0.14),
    new THREE.Vector3(1.32, 2.95, 0.32),
  ]);
  const t = 0.62;
  const perchPoint = boughCurve.getPointAt(t);
  const branchRadius = THREE.MathUtils.lerp(0.08, 0.018, t);

  const raven = new THREE.Group();
  raven.position.set(perchPoint.x, perchPoint.y + branchRadius, perchPoint.z);
  raven.rotation.y = 0.62;

  const plumageMat = builder.stdMat({
    color: '#14131b',
    roughness: 0.38,
    metalness: 0.22,
  });
  const beakMat = builder.stdMat({
    color: '#1e1e26',
    roughness: 0.3,
    metalness: 0.15,
  });
  const eyeMat = builder.stdMat({
    color: '#0e0e14',
    emissive: '#384560',
    emissiveIntensity: 0.35,
    roughness: 0.08,
    metalness: 0.5,
  });

  // Legs gripping the top circumference of the branch
  for (const side of [-1, 1] as const) {
    const legGeo = builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(side * 0.036, -0.008, 0),
          new THREE.Vector3(side * 0.038, 0.055, -0.01),
          new THREE.Vector3(side * 0.04, 0.105, 0.005),
        ],
        0.009,
        0.013,
        6,
        6,
      ),
    );
    raven.add(new THREE.Mesh(legGeo, beakMat));

    // Curved front talons + rear hallux wrapping branch surface
    for (const toeAngle of [-0.28, 0, 0.28]) {
      const toeGeo = builder.geo(
        createTaperedTubeGeometry(
          [
            new THREE.Vector3(side * 0.036, -0.004, 0.004),
            new THREE.Vector3(side * 0.036 + toeAngle * 0.04, -0.012, 0.032),
            new THREE.Vector3(side * 0.036 + toeAngle * 0.05, -0.028, 0.044),
          ],
          0.006,
          0.0025,
          5,
          5,
        ),
      );
      raven.add(new THREE.Mesh(toeGeo, beakMat));
    }
    const rearToe = builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(side * 0.036, -0.004, -0.004),
          new THREE.Vector3(side * 0.036, -0.024, -0.032),
        ],
        0.006,
        0.0025,
        4,
        5,
      ),
    );
    raven.add(new THREE.Mesh(rearToe, beakMat));
  }

  // Sculpted torso pitched backward ~32 deg
  const bodyPts = [
    new THREE.Vector2(0, -0.14),
    new THREE.Vector2(0.055, -0.07),
    new THREE.Vector2(0.088, 0.02),
    new THREE.Vector2(0.084, 0.11),
    new THREE.Vector2(0.052, 0.19),
    new THREE.Vector2(0, 0.22),
  ];
  const bodyGeo = builder.geo(new THREE.LatheGeometry(bodyPts, 14));
  const body = new THREE.Mesh(bodyGeo, plumageMat);
  body.position.set(0, 0.155, 0.01);
  body.rotation.x = 0.56;
  body.castShadow = true;
  raven.add(body);

  // Folded overlapping wing shells along flanks
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.12);
  wingShape.quadraticCurveTo(0.068, 0.07, 0.062, -0.08);
  wingShape.quadraticCurveTo(0.035, -0.22, -0.018, -0.27);
  wingShape.quadraticCurveTo(-0.038, -0.14, -0.022, 0.04);
  wingShape.closePath();

  const wingGeo = builder.geo(
    new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
    }),
  );
  wingGeo.rotateY(Math.PI / 2);

  for (const side of [-1, 1] as const) {
    const wing = new THREE.Mesh(wingGeo, plumageMat);
    wing.position.set(side * 0.068, 0.18, 0.025);
    wing.rotation.x = 0.52;
    wing.rotation.y = side * 0.14;
    wing.rotation.z = -side * 0.08;
    wing.castShadow = true;
    raven.add(wing);
  }

  // Fanned tail feathers extending down & back along spine
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.095, -0.075);
  tailGroup.rotation.x = 0.88;
  const featherGeo = builder.geo(new THREE.BoxGeometry(0.028, 0.22, 0.009));
  for (let f = -2; f <= 2; f++) {
    const feather = new THREE.Mesh(featherGeo, plumageMat);
    feather.position.set(f * 0.014, -0.1, 0);
    feather.rotation.z = f * 0.11;
    tailGroup.add(feather);
  }
  raven.add(tailGroup);

  // Head + stout curved corvid beak + eyes (animated head curiosity tilt)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.285, 0.072);

  const skull = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.058, 14, 12)), plumageMat);
  skull.scale.set(0.92, 0.96, 1.16);
  skull.castShadow = true;
  headGroup.add(skull);

  const upperBeakGeo = builder.geo(
    createTaperedTubeGeometry(
      [
        new THREE.Vector3(0, 0.004, 0.048),
        new THREE.Vector3(0, -0.002, 0.105),
        new THREE.Vector3(0, -0.019, 0.155),
      ],
      0.023,
      0.003,
      10,
      8,
    ),
  );
  headGroup.add(new THREE.Mesh(upperBeakGeo, beakMat));

  const lowerBeakGeo = builder.geo(
    createTaperedTubeGeometry(
      [
        new THREE.Vector3(0, -0.014, 0.044),
        new THREE.Vector3(0, -0.016, 0.128),
      ],
      0.015,
      0.0025,
      8,
      7,
    ),
  );
  headGroup.add(new THREE.Mesh(lowerBeakGeo, beakMat));

  for (const side of [-1, 1] as const) {
    const eye = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.01, 8, 8)), eyeMat);
    eye.position.set(side * 0.038, 0.014, 0.036);
    headGroup.add(eye);
  }

  raven.add(headGroup);
  builder.swayingObjects.push({
    mesh: headGroup,
    phase: 0.7,
    amp: 0.065,
    axis: 'z',
    baseRot: 0.05,
  });

  treeGroup.add(raven);
}

function addWroughtIronLantern(
  builder: DioramaBuilder,
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  armDirX: number,
  armDirZ: number,
  ironMat: THREE.Material,
  glassMat: THREE.Material,
  phase: number,
): void {
  const postRoot = new THREE.Group();
  postRoot.position.set(x, y, z);

  // Cast-iron collar base mounted cleanly onto stone pillar cap
  const collar = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.08, 0.11, 0.1, 8)),
    ironMat,
  );
  collar.position.y = 0.05;
  postRoot.add(collar);

  // Curved gooseneck iron post arching outward and forward
  const armPoints = [
    new THREE.Vector3(0, 0.08, 0),
    new THREE.Vector3(0, 0.62, 0),
    new THREE.Vector3(armDirX * 0.14, 0.92, armDirZ * 0.14),
    new THREE.Vector3(armDirX * 0.36, 0.96, armDirZ * 0.36),
    new THREE.Vector3(armDirX * 0.44, 0.82, armDirZ * 0.44),
  ];
  const crook = new THREE.Mesh(
    builder.geo(createTaperedTubeGeometry(armPoints, 0.042, 0.02, 20, 8)),
    ironMat,
  );
  crook.castShadow = true;
  postRoot.add(crook);

  // Forged S-scroll support brace beneath gooseneck
  const scrollPts = [
    new THREE.Vector3(0, 0.46, 0),
    new THREE.Vector3(armDirX * 0.16, 0.64, armDirZ * 0.16),
    new THREE.Vector3(armDirX * 0.24, 0.88, armDirZ * 0.24),
  ];
  postRoot.add(
    new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(scrollPts, 0.015, 0.012, 12, 6)),
      ironMat,
    ),
  );

  // Swaying hanging hexagonal beveled-glass lantern cage
  const hangPivot = new THREE.Group();
  hangPivot.position.set(armDirX * 0.44, 0.82, armDirZ * 0.44);

  const ring = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.036, 0.008, 6, 12)), ironMat);
  ring.position.y = -0.025;
  hangPivot.add(ring);

  const spire = new THREE.Mesh(builder.geo(new THREE.ConeGeometry(0.028, 0.075, 6)), ironMat);
  spire.position.y = -0.065;
  hangPivot.add(spire);

  const roof = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.03, 0.195, 0.12, 6)), ironMat);
  roof.position.y = -0.14;
  roof.castShadow = true;
  hangPivot.add(roof);

  // Beveled glass panes
  const glass = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.155, 0.112, 0.27, 6, 1, true)),
    glassMat,
  );
  glass.position.y = -0.335;
  hangPivot.add(glass);

  // 6 forged corner mullions + top/bottom rims
  const mullionGeo = builder.geo(new THREE.CylinderGeometry(0.01, 0.008, 0.28, 5));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const mullion = new THREE.Mesh(mullionGeo, ironMat);
    mullion.position.set(Math.cos(a) * 0.136, -0.335, Math.sin(a) * 0.136);
    mullion.rotation.z = -Math.cos(a) * 0.14;
    mullion.rotation.x = Math.sin(a) * 0.14;
    hangPivot.add(mullion);
  }

  const basePan = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.122, 0.07, 0.06, 6)),
    ironMat,
  );
  basePan.position.y = -0.49;
  hangPivot.add(basePan);

  const dropFinial = new THREE.Mesh(builder.geo(new THREE.ConeGeometry(0.026, 0.07, 6)), ironMat);
  dropFinial.rotation.x = Math.PI;
  dropFinial.position.y = -0.55;
  hangPivot.add(dropFinial);

  const burnerCup = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.036, 0.024, 0.045, 6)),
    ironMat,
  );
  burnerCup.position.y = -0.435;
  hangPivot.add(burnerCup);

  builder.addFlame(0, -0.412, 0, '#ffae3b', 0.92, 1.05, hangPivot);
  builder.swayingObjects.push({
    mesh: hangPivot,
    phase,
    amp: 0.045,
    axis: 'z',
  });

  postRoot.add(hangPivot);
  parent.add(postRoot);
}

function createGothicSpearFinialGeometry(builder: DioramaBuilder): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0.032, 0.045);
  s.lineTo(0.014, 0.062);
  s.lineTo(0.022, 0.095);
  s.lineTo(0, 0.17);
  s.lineTo(-0.022, 0.095);
  s.lineTo(-0.014, 0.062);
  s.lineTo(-0.032, 0.045);
  s.closePath();

  const geo = builder.geo(
    new THREE.ExtrudeGeometry(s, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.003,
      bevelSegments: 1,
    }),
  );
  geo.translate(0, 0, -0.008);
  return geo;
}

function addCemeteryFenceAndLanterns(builder: DioramaBuilder, floorY: number): void {
  const stoneTex = createWeatheredStoneTexture(builder);
  const stoneMat = builder.stdMat({ map: stoneTex, roughness: 0.9 });
  const ironMat = builder.stdMat({ color: '#1a1920', roughness: 0.42, metalness: 0.72 });
  const lanternGlassMat = builder.stdMat({
    color: '#ffd485',
    emissive: '#ff8d24',
    emissiveIntensity: 0.3,
    transparent: true,
    opacity: 0.36,
    roughness: 0.12,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const pillars = [
    { x: -3.85, z: -1.75, h: 1.56, hasLantern: false },
    { x: -2.35, z: -3.55, h: 1.72, hasLantern: true },
    { x: 2.35, z: -3.55, h: 1.72, hasLantern: true },
    { x: 3.85, z: -1.75, h: 1.56, hasLantern: false },
  ];

  const baseGeo = builder.geo(new THREE.BoxGeometry(0.56, 0.18, 0.56));
  const capGeo = builder.geo(new THREE.BoxGeometry(0.54, 0.14, 0.54));
  const finialOrbGeo = builder.geo(new THREE.SphereGeometry(0.11, 14, 12));

  for (const p of pillars) {
    const pg = new THREE.Group();
    pg.position.set(p.x, floorY, p.z);

    const base = new THREE.Mesh(baseGeo, stoneMat);
    base.position.y = 0.09;
    base.castShadow = true;
    base.receiveShadow = true;

    const shaft = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(0.42, p.h - 0.32, 0.42)),
      stoneMat,
    );
    shaft.position.y = 0.18 + (p.h - 0.32) / 2;
    shaft.castShadow = true;
    shaft.receiveShadow = true;

    const cap = new THREE.Mesh(capGeo, stoneMat);
    cap.position.y = p.h - 0.07;
    cap.castShadow = true;

    pg.add(base, shaft, cap);

    if (p.hasLantern) {
      const dirX = p.x < 0 ? -0.38 : 0.38;
      addWroughtIronLantern(
        builder,
        pg,
        0,
        p.h,
        0,
        dirX,
        0.92,
        ironMat,
        lanternGlassMat,
        p.x * 0.9,
      );
    } else {
      const collar = new THREE.Mesh(
        builder.geo(new THREE.CylinderGeometry(0.08, 0.12, 0.07, 10)),
        stoneMat,
      );
      collar.position.y = p.h + 0.035;
      const orb = new THREE.Mesh(finialOrbGeo, stoneMat);
      orb.position.y = p.h + 0.15;
      orb.castShadow = true;
      pg.add(collar, orb);
    }

    builder.group.add(pg);
  }

  // Fence bays connecting pillars cleanly
  const spearGeo = createGothicSpearFinialGeometry(builder);
  const collarRingGeo = builder.geo(new THREE.TorusGeometry(0.022, 0.007, 6, 10));
  collarRingGeo.rotateX(Math.PI / 2);
  const scrollRingGeo = builder.geo(new THREE.TorusGeometry(0.068, 0.011, 6, 14));

  const bays = [
    { a: pillars[0], b: pillars[1], fenceTop: 1.48 },
    { a: pillars[1], b: pillars[2], fenceTop: 1.12 }, // Slightly lower back bay keeps notes inside jar clear
    { a: pillars[2], b: pillars[3], fenceTop: 1.48 },
  ];

  for (const bay of bays) {
    const dx = bay.b.x - bay.a.x;
    const dz = bay.b.z - bay.a.z;
    const span = Math.hypot(dx, dz) - 0.36;
    const angle = Math.atan2(dx, dz);

    const bayGroup = new THREE.Group();
    bayGroup.position.set((bay.a.x + bay.b.x) / 2, floorY, (bay.a.z + bay.b.z) / 2);
    bayGroup.rotation.y = angle;

    // Low stone wall base + beveled stone coping ledge
    const wall = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.24, 0.28, span)), stoneMat);
    wall.position.y = 0.14;
    wall.castShadow = true;
    wall.receiveShadow = true;

    const coping = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.32, 0.06, span)), stoneMat);
    coping.position.y = 0.31;
    coping.castShadow = true;
    coping.receiveShadow = true;
    bayGroup.add(wall, coping);

    // Horizontal forged iron rails
    const railLow = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.036, 0.032, span)), ironMat);
    railLow.position.y = 0.48;
    const railMid = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.036, 0.032, span)), ironMat);
    railMid.position.y = bay.fenceTop - 0.18;
    const railTop = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.04, 0.034, span)), ironMat);
    railTop.position.y = bay.fenceTop;
    bayGroup.add(railLow, railMid, railTop);

    // Vertical iron pickets + gothic spearheads + decorative forged rings
    const count = Math.max(4, Math.floor(span / 0.28));
    const step = span / (count + 1);
    const picketH = bay.fenceTop - 0.32;
    const picketGeo = builder.geo(new THREE.BoxGeometry(0.022, picketH, 0.022));

    for (let i = 1; i <= count; i++) {
      const pz = -span / 2 + i * step;
      const picket = new THREE.Mesh(picketGeo, ironMat);
      picket.position.set(0, 0.33 + picketH / 2, pz);
      picket.castShadow = true;

      const collar = new THREE.Mesh(collarRingGeo, ironMat);
      collar.position.set(0, bay.fenceTop + 0.02, pz);

      const spear = new THREE.Mesh(spearGeo, ironMat);
      spear.rotation.y = Math.PI / 2;
      spear.position.set(0, bay.fenceTop + 0.02, pz);

      bayGroup.add(picket, collar, spear);

      if (i < count) {
        const scroll = new THREE.Mesh(scrollRingGeo, ironMat);
        scroll.rotation.y = Math.PI / 2;
        scroll.position.set(0, bay.fenceTop - 0.09, pz + step / 2);
        bayGroup.add(scroll);
      }
    }

    builder.group.add(bayGroup);
  }
}

function addBeeswaxCluster(
  builder: DioramaBuilder,
  x: number,
  baseY: number,
  z: number,
  heroLightIntensity: number,
  seed: number,
): void {
  const rng = createRng(seed);
  const puddleMat = builder.stdMat({
    color: '#dfd0af',
    roughness: 0.42,
    emissive: '#382008',
    emissiveIntensity: 0.14,
  });

  // Melted beeswax puddle under candle cluster
  const puddle = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.19, 0.22, 0.016, 14)),
    puddleMat,
  );
  puddle.position.set(x, baseY + 0.008, z);
  builder.group.add(puddle);

  const offsets = [
    { dx: -0.05, dz: 0.02, r: 0.044, h: 0.24 },
    { dx: 0.055, dz: -0.025, r: 0.038, h: 0.17 },
    { dx: 0.01, dz: 0.065, r: 0.032, h: 0.12 },
  ];

  offsets.forEach((c, idx) => {
    const shade = rng() > 0.5 ? '#f2e3c2' : '#e6d3a8';
    builder.addCandle(
      x + c.dx,
      baseY + 0.014,
      z + c.dz,
      c.r,
      c.h,
      shade,
      '#ffb948',
      idx === 0 ? heroLightIntensity : 0,
    );
  });
}

function buildHalloweenDiorama(builder: DioramaBuilder, floorY: number): void {
  // 1. Sky, Moon, Distant Misty Horizon & Flying Bats
  builder.addMoon({
    x: -4.8,
    y: 5.3,
    z: -13.5,
    radius: 1.45,
    phase: 'crescent',
    crescentSide: 1,
    tint: '#f7dba0',
    haloColor: '#d98a42',
    haloOpacity: 0.4,
    skyTint: '#140e18',
  });
  builder.addHorizonRidge(floorY, '#100b14', 17.5, 0.8, 2.4, 13);
  addTwilightStars(builder, 1031, 65, '#ffe3b3', '#b89ec9');

  // Subtle creeping twilight ground-mist wisps behind the cemetery fence
  const mistMat = builder.mat(
    new THREE.MeshBasicMaterial({
      map: createSoftDotTexture(builder),
      color: '#6b4d78',
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const mistGeo = builder.geo(new THREE.PlaneGeometry(5.6, 3.2));
  mistGeo.rotateX(-Math.PI / 2);
  for (const [mx, mz, mp] of [
    [-3.4, -5.2, 0.2],
    [0.2, -5.9, 1.8],
    [3.5, -5.1, 3.4],
  ] as const) {
    const mist = new THREE.Mesh(mistGeo, mistMat);
    mist.position.set(mx, floorY + 0.18, mz);
    builder.group.add(mist);
    builder.floatingObjects.push({
      mesh: mist,
      phase: mp,
      ampY: 0.06,
      speed: 0.55,
      baseY: floorY + 0.18,
    });
  }

  addFlyingBat(builder, -1.9, 4.25, -8.5, 0.68, 0.96, 0.3);
  addFlyingBat(builder, 2.8, 3.85, -7.2, -0.74, 0.86, 2.1);

  // 2. Cobblestone Ground & Scattered Autumn Leaves
  builder.addGroundStage(floorY, 'cobblestone', '#1c1419', '#2b1f26', '#5e4338', 12.5);
  addScatteredAutumnLeaves(builder, floorY);

  // 3. Two Crooked Gnarled Oak Trees & Perched Black Raven
  const leftTree = builder.addGnarledTree(-4.5, floorY, -2.8, 1.08);
  const rightTree = builder.addGnarledTree(4.4, floorY, -3.0, 1.0);
  rightTree.rotation.y = 2.35;
  addPerchedRavenOnBranch(builder, leftTree);

  // 4. Wrought-Iron Cemetery Fence, Stone Corner Pillars & Hanging Post Lanterns
  addCemeteryFenceAndLanterns(builder, floorY);

  // 5. Four Sculpted Ribbed Jack-o'-Lanterns & Beeswax Candle Clusters
  const stoneTex = createWeatheredStoneTexture(builder);
  const stoneSlabMat = builder.stdMat({ map: stoneTex, roughness: 0.9 });

  // Low weathered stone riser slab for left companion pumpkin
  const leftRiser = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.32, 0.35, 0.11, 8)),
    stoneSlabMat,
  );
  leftRiser.position.set(-3.04, floorY + 0.055, 1.1);
  leftRiser.receiveShadow = true;
  leftRiser.castShadow = true;
  builder.group.add(leftRiser);

  builder.addCarvedPumpkin(-2.48, floorY, 1.68, 0.38, 0.42, true);
  builder.addCarvedPumpkin(-3.04, floorY + 0.11, 1.1, 0.25, 0.68, true);
  builder.addCarvedPumpkin(2.52, floorY, 1.56, 0.36, -0.46, true);
  builder.addCarvedPumpkin(2.96, floorY, 0.72, 0.27, -0.22, true);

  // Foreground mossy stone kerb edges with melted beeswax vigil candle clusters
  const kerbGeo = builder.geo(new THREE.BoxGeometry(0.56, 0.11, 0.38));
  const leftKerb = new THREE.Mesh(kerbGeo, stoneSlabMat);
  leftKerb.position.set(-2.24, floorY + 0.055, 0.72);
  leftKerb.rotation.y = 0.32;
  leftKerb.castShadow = true;
  leftKerb.receiveShadow = true;

  const rightKerb = new THREE.Mesh(kerbGeo, stoneSlabMat);
  rightKerb.position.set(2.22, floorY + 0.055, 0.58);
  rightKerb.rotation.y = -0.36;
  rightKerb.castShadow = true;
  rightKerb.receiveShadow = true;

  builder.group.add(leftKerb, rightKerb);

  addBeeswaxCluster(builder, -2.24, floorY + 0.11, 0.72, 0.45, 701);
  addBeeswaxCluster(builder, 2.22, floorY + 0.11, 0.58, 0.45, 702);

  // Carved stone candle ledges abutting the courtyard side of the cemetery walls (clear of pickets)
  const wallLedgeGeo = builder.geo(new THREE.BoxGeometry(0.46, 0.28, 0.42));
  const leftWallLedge = new THREE.Mesh(wallLedgeGeo, stoneSlabMat);
  leftWallLedge.position.set(-2.92, floorY + 0.14, -2.46);
  leftWallLedge.rotation.y = Math.atan2(1.5, -1.8);
  leftWallLedge.castShadow = true;
  leftWallLedge.receiveShadow = true;

  const rightWallLedge = new THREE.Mesh(wallLedgeGeo, stoneSlabMat);
  rightWallLedge.position.set(2.92, floorY + 0.14, -2.46);
  rightWallLedge.rotation.y = Math.atan2(1.5, 1.8);
  rightWallLedge.castShadow = true;
  rightWallLedge.receiveShadow = true;

  builder.group.add(leftWallLedge, rightWallLedge);
  addBeeswaxCluster(builder, -2.92, floorY + 0.28, -2.46, 0, 703);
  addBeeswaxCluster(builder, 2.92, floorY + 0.28, -2.46, 0, 704);
}

/* -------------------------------------------------------------------------- */
/* EVENT 2: DÍA DE LOS MUERTOS                                                */
/* -------------------------------------------------------------------------- */

function createRuffledPetalGeometry(builder: DioramaBuilder): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -0.042);
  s.bezierCurveTo(0.032, -0.028, 0.044, 0.015, 0.028, 0.046);
  s.lineTo(0.012, 0.036);
  s.lineTo(0, 0.054);
  s.lineTo(-0.012, 0.036);
  s.lineTo(-0.028, 0.046);
  s.bezierCurveTo(-0.044, 0.015, -0.032, -0.028, 0, -0.042);
  s.closePath();

  const geo = builder.geo(new THREE.ShapeGeometry(s, 3));
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    pos.setY(i, (vx * vx + vz * vz) * 2.1);
  }
  geo.computeVertexNormals();
  return geo;
}

function addMarigoldPetalPathway(builder: DioramaBuilder, floorY: number): void {
  const petalGeo = createRuffledPetalGeometry(builder);
  const petalMat = builder.stdMat({
    color: '#ffffff',
    emissive: '#d96a12',
    emissiveIntensity: 0.28,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });

  const coords: { x: number; z: number; s: number }[] = [];
  const rng = createRng(11022026);

  // Plinth perimeter halo
  for (let i = 0; i < 110; i++) {
    const a = (i / 110) * Math.PI * 2 + (rng() - 0.5) * 0.12;
    const r = 2.04 + rng() * 0.28;
    coords.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, s: 0.8 + rng() * 0.55 });
  }

  // Cardinal cempasúchil petal cross arms (+Z path toward viewer, -Z to ofrenda, ±X flanks)
  const arms = [
    { dx: 0, dz: 1, minR: 2.1, maxR: 5.5, width: 0.64, count: 105 },
    { dx: 0, dz: -1, minR: 2.1, maxR: 2.9, width: 0.56, count: 40 },
    { dx: -1, dz: 0, minR: 2.1, maxR: 4.5, width: 0.52, count: 65 },
    { dx: 1, dz: 0, minR: 2.1, maxR: 4.5, width: 0.52, count: 65 },
  ];

  for (const arm of arms) {
    for (let i = 0; i < arm.count; i++) {
      const dist = arm.minR + rng() * (arm.maxR - arm.minR);
      const spread = (rng() - 0.5) * arm.width * (0.75 + (dist - arm.minR) * 0.16);
      const px = arm.dx !== 0 ? arm.dx * dist : spread;
      const pz = arm.dz !== 0 ? arm.dz * dist : spread;
      coords.push({ x: px, z: pz, s: 0.85 + rng() * 0.65 });
    }
  }

  // Scattered thoughtful clusters near foreground pots & offering mats
  const clusters = [
    { cx: -2.55, cz: 1.45 },
    { cx: 2.55, cz: 1.4 },
    { cx: -2.35, cz: 1.98 },
    { cx: 2.38, cz: 1.92 },
  ];
  for (const cl of clusters) {
    for (let i = 0; i < 16; i++) {
      const a = rng() * Math.PI * 2;
      const r = 0.25 + rng() * 0.55;
      coords.push({ x: cl.cx + Math.cos(a) * r, z: cl.cz + Math.sin(a) * r, s: 0.78 + rng() * 0.5 });
    }
  }

  const inst = new THREE.InstancedMesh(petalGeo, petalMat, coords.length);
  const palette = [
    new THREE.Color('#ff8814'),
    new THREE.Color('#ffa621'),
    new THREE.Color('#ffbf2e'),
    new THREE.Color('#eb6715'),
    new THREE.Color('#ffd345'),
  ];
  const dummy = new THREE.Object3D();

  coords.forEach((pt, idx) => {
    dummy.position.set(pt.x, floorY + 0.012 + rng() * 0.01, pt.z);
    dummy.rotation.set(
      (rng() - 0.5) * 0.18,
      rng() * Math.PI * 2,
      (rng() - 0.5) * 0.18,
    );
    dummy.scale.setScalar(pt.s);
    dummy.updateMatrix();
    inst.setMatrixAt(idx, dummy.matrix);
    inst.setColorAt(idx, palette[idx % palette.length]);
  });

  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  builder.group.add(inst);
}

function createEmbroideredVelvetTexture(
  builder: DioramaBuilder,
  baseDarkHex: string,
  baseLightHex: string,
  trimGoldHex: string,
  accentHex: string,
): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, baseLightHex);
    grad.addColorStop(0.5, baseDarkHex);
    grad.addColorStop(1, baseDarkHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Soft vertical velvet drape folds
    for (let x = 0; x < w; x += 24) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
      ctx.fillRect(x, 0, 8, h);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.fillRect(x + 10, 0, 4, h);
    }

    // Embroidered golden lace diamond & floral band near bottom hem
    const bandY = h * 0.74;
    ctx.strokeStyle = trimGoldHex;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, bandY - 22);
    ctx.lineTo(w, bandY - 22);
    ctx.moveTo(0, bandY + 24);
    ctx.lineTo(w, bandY + 24);
    ctx.stroke();

    for (let x = 16; x < w; x += 32) {
      ctx.fillStyle = trimGoldHex;
      ctx.beginPath();
      ctx.moveTo(x, bandY - 14);
      ctx.lineTo(x + 12, bandY);
      ctx.lineTo(x, bandY + 14);
      ctx.lineTo(x - 12, bandY);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = accentHex;
      ctx.beginPath();
      ctx.arc(x, bandY, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Scalloped gold fringe border along very bottom edge
    ctx.fillStyle = trimGoldHex;
    for (let x = 0; x < w; x += 8) {
      ctx.fillRect(x, h - 18, 4, 18);
    }
  }
  const tex = builder.tex(new THREE.CanvasTexture(canvas));
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPortraitNicheTexture(builder: DioramaBuilder, seed: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Sepia archival portrait background
    const grad = ctx.createRadialGradient(96, 112, 16, 96, 128, 140);
    grad.addColorStop(0, '#f2dfc0');
    grad.addColorStop(0.65, '#cfa87a');
    grad.addColorStop(1, '#5e3c28');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 192, 256);

    // Ornate corner filigree & marigold border inside matte
    ctx.strokeStyle = '#734a2b';
    ctx.lineWidth = 3;
    ctx.strokeRect(14, 14, 164, 228);

    // Dignified vintage portrait silhouette (head + shoulders + collar)
    ctx.fillStyle = '#382219';
    ctx.beginPath();
    ctx.ellipse(96, 92, 28, 34, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(42, 224);
    ctx.quadraticCurveTo(50, 146, 96, 142);
    ctx.quadraticCurveTo(142, 146, 150, 224);
    ctx.closePath();
    ctx.fill();

    // Subtle vintage floral halo behind portrait
    ctx.strokeStyle = seed % 2 === 0 ? '#b85b21' : '#7b305c';
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(96 + Math.cos(a) * 52, 96 + Math.sin(a) * 52, 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const tex = builder.tex(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addGildedPortraitNiche(
  builder: DioramaBuilder,
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  rotY: number,
  seed: number,
): void {
  const frameGroup = new THREE.Group();
  frameGroup.position.set(x, y, z);
  frameGroup.rotation.y = rotY;

  const goldMat = builder.stdMat({
    color: '#dfb04c',
    roughness: 0.28,
    metalness: 0.72,
  });
  const backingMat = builder.stdMat({ color: '#3b2116', roughness: 0.8 });
  const portraitTex = createPortraitNicheTexture(builder, seed);
  const portraitMat = builder.stdMat({ map: portraitTex, roughness: 0.55 });

  // Grounded gilded pedestal easel foot
  const foot = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(w * 0.86, 0.04, 0.14)),
    goldMat,
  );
  foot.position.y = 0.02;
  frameGroup.add(foot);

  const frameBody = new THREE.Group();
  frameBody.position.set(0, 0.04 + h / 2, 0);
  frameBody.rotation.x = -0.08;

  // Backing plate + artwork
  const back = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(w, h, 0.04)), backingMat);
  back.castShadow = true;
  const pic = new THREE.Mesh(
    builder.geo(new THREE.PlaneGeometry(w - 0.1, h - 0.1)),
    portraitMat,
  );
  pic.position.z = 0.022;
  frameBody.add(back, pic);

  // Raised gilded perimeter moldings
  const barThick = 0.055;
  const barDepth = 0.055;
  const topBar = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(w + 0.04, barThick, barDepth)),
    goldMat,
  );
  topBar.position.set(0, h / 2 - barThick / 2, 0.015);
  const botBar = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(w + 0.04, barThick, barDepth)),
    goldMat,
  );
  botBar.position.set(0, -h / 2 + barThick / 2, 0.015);
  const leftBar = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(barThick, h, barDepth)),
    goldMat,
  );
  leftBar.position.set(-w / 2 + barThick / 2, 0, 0.015);
  const rightBar = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(barThick, h, barDepth)),
    goldMat,
  );
  rightBar.position.set(w / 2 - barThick / 2, 0, 0.015);

  // Ornamental carved marigold crest at top of frame
  const crest = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.06, 0.085, 0.045, 8)),
    goldMat,
  );
  crest.rotation.x = Math.PI / 2;
  crest.position.set(0, h / 2 + 0.03, 0.015);

  frameBody.add(topBar, botBar, leftBar, rightBar, crest);
  frameGroup.add(frameBody);
  parent.add(frameGroup);
}

function createSerratedMarigoldDiscGeometry(
  builder: DioramaBuilder,
  outerR: number,
  cupHeight: number,
  petals = 14,
): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const steps = petals * 2;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r = i % 2 === 0 ? outerR : outerR * 0.68;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();

  const geo = builder.geo(new THREE.ShapeGeometry(s, 1));
  geo.rotateX(-Math.PI / 2);

  // Cup edges upward so stacked layers form a lush ruffled pom-pom blossom
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const radialNorm = Math.min(1, Math.hypot(vx, vz) / outerR);
    pos.setY(i, Math.pow(radialNorm, 1.5) * cupHeight);
  }
  geo.computeVertexNormals();
  return geo;
}

function addMarigoldFlowerHead(
  builder: DioramaBuilder,
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  scale: number,
  seed: number,
): void {
  const bloom = new THREE.Group();
  bloom.position.set(x, y, z);
  bloom.scale.setScalar(scale);

  const layers = [
    { r: 0.125, y: 0.0, cup: 0.035, col: '#e3580a', rot: 0.0 },
    { r: 0.112, y: 0.022, cup: 0.038, col: '#f57611', rot: 0.24 },
    { r: 0.092, y: 0.044, cup: 0.035, col: '#ff9617', rot: 0.51 },
    { r: 0.068, y: 0.066, cup: 0.03, col: '#ffb524', rot: 0.79 },
    { r: 0.044, y: 0.086, cup: 0.022, col: '#ffd242', rot: 1.05 },
  ];

  layers.forEach((layer, idx) => {
    const discGeo = createSerratedMarigoldDiscGeometry(builder, layer.r, layer.cup, 14 - idx);
    const discMat = builder.stdMat({
      color: layer.col,
      emissive: '#a64204',
      emissiveIntensity: 0.14,
      roughness: 0.62,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(discGeo, discMat);
    mesh.position.y = layer.y;
    mesh.rotation.y = layer.rot + seed;
    mesh.castShadow = true;
    bloom.add(mesh);
  });

  parent.add(bloom);
}

function addOfrendaAltar(builder: DioramaBuilder, floorY: number): void {
  const ofrenda = new THREE.Group();
  ofrenda.position.set(0, floorY, -3.45);

  const plumClothTex = createEmbroideredVelvetTexture(
    builder,
    '#2c1238',
    '#491f5c',
    '#eab442',
    '#e8317c',
  );
  plumClothTex.repeat.set(3, 1);
  const cobaltClothTex = createEmbroideredVelvetTexture(
    builder,
    '#162452',
    '#243a80',
    '#f2be49',
    '#22bdb6',
  );
  cobaltClothTex.repeat.set(2, 1);

  const plumMat = builder.stdMat({ map: plumClothTex, roughness: 0.85 });
  const cobaltMat = builder.stdMat({ map: cobaltClothTex, roughness: 0.82 });
  const darkWoodMat = builder.stdMat({ color: '#2b1812', roughness: 0.78 });

  // Tier 1: Wide velvet-draped altar base
  const tier1H = 0.82;
  const tier1 = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(4.8, tier1H, 1.28)),
    plumMat,
  );
  tier1.position.y = tier1H / 2;
  tier1.castShadow = true;
  tier1.receiveShadow = true;
  ofrenda.add(tier1);

  // Subtle sculpted top runner board on Tier 1
  const top1 = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(4.86, 0.04, 1.34)),
    darkWoodMat,
  );
  top1.position.y = tier1H;
  top1.receiveShadow = true;
  ofrenda.add(top1);

  // Tier 2: Upper cobalt-draped altar step
  const tier2H = 0.62;
  const tier2 = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(3.45, tier2H, 0.74)),
    cobaltMat,
  );
  tier2.position.set(0, tier1H + 0.02 + tier2H / 2, -0.22);
  tier2.castShadow = true;
  tier2.receiveShadow = true;
  ofrenda.add(tier2);

  const top2 = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(3.52, 0.04, 0.8)),
    darkWoodMat,
  );
  top2.position.set(0, tier1H + 0.02 + tier2H, -0.22);
  top2.receiveShadow = true;
  ofrenda.add(top2);

  const tier1TopY = tier1H + 0.02;
  const tier2TopY = tier1H + 0.04 + tier2H;

  // Flanking gilded portrait niches on Tier 1 (clearly framing left/right of the jar)
  addGildedPortraitNiche(builder, ofrenda, -1.86, tier1TopY, 0.22, 0.52, 0.68, 0.18, 1);
  addGildedPortraitNiche(builder, ofrenda, 1.86, tier1TopY, 0.22, 0.52, 0.68, -0.18, 2);

  // Central gilded portrait niche crowning Tier 2
  addGildedPortraitNiche(builder, ofrenda, 0, tier2TopY, -0.26, 0.64, 0.82, 0, 3);

  // Tier 1 & Tier 2 marigold flower offerings
  const marigoldSpots = [
    { x: -1.42, y: tier1TopY, z: 0.36, s: 0.92 },
    { x: 1.42, y: tier1TopY, z: 0.36, s: 0.92 },
    { x: -0.95, y: tier2TopY, z: -0.12, s: 0.85 },
    { x: 0.95, y: tier2TopY, z: -0.12, s: 0.85 },
  ];
  marigoldSpots.forEach((m, idx) => {
    addMarigoldFlowerHead(builder, ofrenda, m.x, m.y, m.z, m.s, idx * 0.6);
  });

  builder.group.add(ofrenda);

  // Glowing altar candles placed cleanly in world coordinates atop the ofrenda tiers
  // (2 outer hero PointLights + 1 center warm glow; others set intensity 0 for budget)
  builder.addCandle(-2.22, floorY + tier1TopY, -3.14, 0.055, 0.34, '#f8eed4', '#ffc04d', 0.65);
  builder.addCandle(2.22, floorY + tier1TopY, -3.14, 0.055, 0.34, '#f8eed4', '#ffc04d', 0.65);
  builder.addCandle(-1.58, floorY + tier2TopY, -3.54, 0.048, 0.28, '#f6e7c8', '#ffc04d', 0);
  builder.addCandle(1.58, floorY + tier2TopY, -3.54, 0.048, 0.28, '#f6e7c8', '#ffc04d', 0);
  builder.addCandle(-0.56, floorY + tier2TopY, -3.48, 0.045, 0.24, '#f6e7c8', '#ffc04d', 0.6);
  builder.addCandle(0.56, floorY + tier2TopY, -3.48, 0.045, 0.24, '#f6e7c8', '#ffc04d', 0);
}

function createPapelPicadoStencilTexture(
  builder: DioramaBuilder,
  patternIndex: number,
): THREE.CanvasTexture {
  const w = 256;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Solid white paper body (tinted by material color)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    // Subtle tissue crease sheen
    ctx.fillStyle = 'rgba(235, 235, 235, 0.32)';
    for (let y = 18; y < h - 24; y += 34) {
      ctx.fillRect(0, y, w, 2);
    }

    // Punch authentic lacy geometric cutouts by erasing alpha to 0
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000000';

    // Scalloped semicircular cutouts along bottom edge
    const scallops = 8;
    const sw = w / scallops;
    for (let i = 0; i < scallops; i++) {
      const cx = (i + 0.5) * sw;
      // Carve inverted triangles between scallops so bottom edge forms crisp lacy waves
      ctx.beginPath();
      ctx.moveTo(i * sw, h);
      ctx.lineTo(i * sw, h - 14);
      ctx.quadraticCurveTo(cx, h - 3, (i + 1) * sw, h - 14);
      ctx.lineTo((i + 1) * sw, h);
      ctx.closePath();
      ctx.fill();

      // Tiny lace pinhole above each scallop
      ctx.beginPath();
      ctx.arc(cx, h - 26, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Side border diamond lace holes
    for (let y = 26; y <= h - 42; y += 24) {
      for (const bx of [16, w - 16]) {
        ctx.beginPath();
        ctx.moveTo(bx, y - 6);
        ctx.lineTo(bx + 6, y);
        ctx.lineTo(bx, y + 6);
        ctx.lineTo(bx - 6, y);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Top border eyelet slits
    for (let x = 28; x <= w - 28; x += 28) {
      ctx.beginPath();
      ctx.arc(x, 16, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    const cx = w / 2;
    const cy = h * 0.47;

    if (patternIndex % 3 === 0) {
      // Floral rosette & radial teardrop cutouts
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(
          cx + Math.cos(a) * 34,
          cy + Math.sin(a) * 30,
          13,
          6.5,
          a,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, 11, 0, Math.PI * 2);
      ctx.fill();

      // Corner diamond cutouts
      for (const ox of [-68, 68]) {
        for (const oy of [-32, 30]) {
          ctx.beginPath();
          ctx.moveTo(cx + ox, cy + oy - 11);
          ctx.lineTo(cx + ox + 11, cy + oy);
          ctx.lineTo(cx + ox, cy + oy + 11);
          ctx.lineTo(cx + ox - 11, cy + oy);
          ctx.closePath();
          ctx.fill();
        }
      }
    } else if (patternIndex % 3 === 1) {
      // Traditional calavera/sunburst geometric lattice
      // Eyes
      ctx.beginPath();
      ctx.arc(cx - 18, cy - 8, 9, 0, Math.PI * 2);
      ctx.arc(cx + 18, cy - 8, 9, 0, Math.PI * 2);
      ctx.fill();
      // Nose triangle
      ctx.beginPath();
      ctx.moveTo(cx, cy + 2);
      ctx.lineTo(cx + 6, cy + 12);
      ctx.lineTo(cx - 6, cy + 12);
      ctx.closePath();
      ctx.fill();
      // Mouth slits
      for (let tx = -16; tx <= 16; tx += 8) {
        ctx.fillRect(cx + tx - 2, cy + 20, 4, 10);
      }
      // Sunburst cutout rays framing skull
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 44, cy + Math.sin(a) * 38);
        ctx.lineTo(cx + Math.cos(a - 0.14) * 62, cy + Math.sin(a - 0.14) * 52);
        ctx.lineTo(cx + Math.cos(a + 0.14) * 62, cy + Math.sin(a + 0.14) * 52);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      // Lattice fretwork + heart & scroll cutouts
      ctx.beginPath();
      ctx.moveTo(cx, cy + 28);
      ctx.bezierCurveTo(cx + 34, cy + 8, cx + 30, cy - 26, cx, cy - 8);
      ctx.bezierCurveTo(cx - 30, cy - 26, cx - 34, cy + 8, cx, cy + 28);
      ctx.fill();

      for (const ox of [-64, -40, 40, 64]) {
        for (let oy = -26; oy <= 26; oy += 26) {
          ctx.beginPath();
          ctx.arc(cx + ox, cy + oy, 7.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.globalCompositeOperation = 'source-over';
  }

  const tex = builder.tex(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addCarvedTimberPost(
  builder: DioramaBuilder,
  x: number,
  floorY: number,
  z: number,
  height: number,
  woodMat: THREE.Material,
  stoneMat: THREE.Material,
  trimMatA: THREE.Material,
  trimMatB: THREE.Material,
): THREE.Group {
  const post = new THREE.Group();
  post.position.set(x, floorY, z);

  // Grounded stone collar plinth
  const plinth = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.18, 0.23, 0.16, 8)),
    stoneMat,
  );
  plinth.position.y = 0.08;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  post.add(plinth);

  // Lathe-turned carved wooden timber shaft with decorative waistings & finial crown
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.135, 0.15),
    new THREE.Vector2(0.135, 0.55),
    new THREE.Vector2(0.105, 0.65),
    new THREE.Vector2(0.125, 0.72),
    new THREE.Vector2(0.095, 0.8),
    new THREE.Vector2(0.095, height - 0.55),
    new THREE.Vector2(0.125, height - 0.45),
    new THREE.Vector2(0.088, height - 0.35),
    new THREE.Vector2(0.085, height - 0.16),
    new THREE.Vector2(0.115, height - 0.08),
    new THREE.Vector2(0.055, height + 0.02),
    new THREE.Vector2(0, height + 0.08),
  ];
  const shaft = new THREE.Mesh(
    builder.geo(new THREE.LatheGeometry(profile, 14)),
    woodMat,
  );
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  post.add(shaft);

  // Folk painted trim bands around upper & lower turned collars
  const bandGeo = builder.geo(new THREE.TorusGeometry(0.106, 0.015, 8, 16));
  bandGeo.rotateX(Math.PI / 2);

  const lowBand = new THREE.Mesh(bandGeo, trimMatA);
  lowBand.position.y = 0.72;
  const highBand = new THREE.Mesh(bandGeo, trimMatB);
  highBand.position.y = height - 0.45;
  post.add(lowBand, highBand);

  builder.group.add(post);
  return post;
}

function addPapelPicadoStrand(
  builder: DioramaBuilder,
  start: THREE.Vector3,
  end: THREE.Vector3,
  sag: number,
  flagCount: number,
  flagWidth: number,
  flagHeight: number,
  stencilTextures: THREE.CanvasTexture[],
  cordMat: THREE.Material,
  colorOffset: number,
): void {
  const cordPts: THREE.Vector3[] = [];
  const segs = 24;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const pt = new THREE.Vector3().lerpVectors(start, end, u);
    pt.y -= sag * 4 * u * (1 - u);
    cordPts.push(pt);
  }
  const curve = new THREE.CatmullRomCurve3(cordPts);
  const cordMesh = new THREE.Mesh(
    builder.geo(new THREE.TubeGeometry(curve, 32, 0.012, 6, false)),
    cordMat,
  );
  builder.group.add(cordMesh);

  const colors = ['#e8277d', '#f7881b', '#14b5b0', '#f5c722', '#8438c2'];
  const spanAngle = Math.atan2(end.z - start.z, end.x - start.x);

  const flagGeo = builder.geo(new THREE.PlaneGeometry(flagWidth, flagHeight, 4, 4));
  // Shift top edge cleanly onto Y = 0 pivot so swaying rotates cleanly from the cord
  flagGeo.translate(0, -flagHeight / 2, 0);
  // Subtle tissue wave curve along X
  const pos = flagGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const py = pos.getY(i);
    const t = Math.abs(py) / flagHeight;
    pos.setZ(i, Math.sin(t * Math.PI) * 0.025);
  }
  flagGeo.computeVertexNormals();

  for (let f = 0; f < flagCount; f++) {
    const u = (f + 0.7) / (flagCount + 0.4);
    const attachPt = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u);

    const col = colors[(f + colorOffset) % colors.length];
    const tex = stencilTextures[(f + colorOffset) % stencilTextures.length];
    const mat = builder.stdMat({
      color: col,
      map: tex,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.72,
      emissive: col,
      emissiveIntensity: 0.14,
    });

    const flagPivot = new THREE.Group();
    flagPivot.position.copy(attachPt);
    flagPivot.rotation.y = -spanAngle;
    // Slight natural tilt matching local catenary slope
    flagPivot.rotation.z = Math.atan2(tangent.y, Math.hypot(tangent.x, tangent.z)) * 0.45;

    const flagMesh = new THREE.Mesh(flagGeo, mat);
    flagMesh.castShadow = true;
    flagPivot.add(flagMesh);

    builder.swayingObjects.push({
      mesh: flagMesh,
      phase: f * 0.65 + colorOffset * 1.1,
      amp: 0.11,
      axis: 'x',
      baseRot: 0.06,
    });
    builder.group.add(flagPivot);
  }
}

function addPapelPicadoAndPosts(builder: DioramaBuilder, floorY: number): void {
  const woodTex = createWoodGrainTexture(builder, '#3d2419', '#24140d');
  const woodMat = builder.stdMat({ map: woodTex, roughness: 0.86 });
  const stoneMat = builder.stdMat({ color: '#593b34', roughness: 0.9 });
  const trimOrange = builder.stdMat({ color: '#f28b24', roughness: 0.5 });
  const trimTeal = builder.stdMat({ color: '#19a8a2', roughness: 0.5 });
  const cordMat = builder.stdMat({ color: '#d8c3a5', roughness: 0.8 });

  // Main side timber posts (x = ±3.82) + rear ofrenda corner posts (x = ±2.36)
  const mainH = 5.56;
  const rearH = 3.68;
  addCarvedTimberPost(builder, -3.82, floorY, -1.35, mainH, woodMat, stoneMat, trimOrange, trimTeal);
  addCarvedTimberPost(builder, 3.82, floorY, -1.35, mainH, woodMat, stoneMat, trimOrange, trimTeal);
  addCarvedTimberPost(builder, -2.36, floorY, -3.45, rearH, woodMat, stoneMat, trimTeal, trimOrange);
  addCarvedTimberPost(builder, 2.36, floorY, -3.45, rearH, woodMat, stoneMat, trimTeal, trimOrange);

  const stencils = [
    createPapelPicadoStencilTexture(builder, 0),
    createPapelPicadoStencilTexture(builder, 1),
    createPapelPicadoStencilTexture(builder, 2),
  ];

  // Upper grand banner spanning above the jar from left post to right post
  addPapelPicadoStrand(
    builder,
    new THREE.Vector3(-3.82, floorY + mainH - 0.16, -1.35),
    new THREE.Vector3(3.82, floorY + mainH - 0.16, -1.35),
    0.34,
    9,
    0.66,
    0.46,
    stencils,
    cordMat,
    0,
  );

  // Two lower flanking banners framing left & right wings toward the ofrenda
  addPapelPicadoStrand(
    builder,
    new THREE.Vector3(-3.82, floorY + 3.72, -1.35),
    new THREE.Vector3(-2.36, floorY + rearH - 0.18, -3.45),
    0.26,
    4,
    0.48,
    0.35,
    stencils,
    cordMat,
    1,
  );
  addPapelPicadoStrand(
    builder,
    new THREE.Vector3(2.36, floorY + rearH - 0.18, -3.45),
    new THREE.Vector3(3.82, floorY + 3.72, -1.35),
    0.26,
    4,
    0.48,
    0.35,
    stencils,
    cordMat,
    2,
  );
}

function createPaintedTerracottaPotTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#c45b35');
    grad.addColorStop(0.5, '#a84726');
    grad.addColorStop(1, '#7d3018');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Painted folk turquoise/cream zigzag & dot band
    ctx.strokeStyle = '#1bb3ac';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 16) {
      const y = x % 32 === 0 ? 46 : 66;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.fillStyle = '#fae8c8';
    for (let x = 8; x < w; x += 16) {
      ctx.beginPath();
      ctx.arc(x, 56, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#f2b838';
    ctx.fillRect(0, 34, w, 4);
    ctx.fillRect(0, 76, w, 4);
  }
  const tex = builder.tex(new THREE.CanvasTexture(canvas));
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addPottedMarigoldBouquet(
  builder: DioramaBuilder,
  x: number,
  floorY: number,
  z: number,
  scale: number,
): void {
  const potGroup = new THREE.Group();
  potGroup.position.set(x, floorY, z);
  potGroup.scale.setScalar(scale);

  const potTex = createPaintedTerracottaPotTexture(builder);
  const potMat = builder.stdMat({ map: potTex, roughness: 0.72 });
  const soilMat = builder.stdMat({ color: '#2b1b14', roughness: 0.95 });
  const foliageMat = builder.stdMat({
    color: '#2b592d',
    roughness: 0.78,
    side: THREE.DoubleSide,
  });

  // Flared terracotta pot with rolled collar rim
  const potProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.22, 0),
    new THREE.Vector2(0.31, 0.36),
    new THREE.Vector2(0.34, 0.4),
    new THREE.Vector2(0.34, 0.45),
    new THREE.Vector2(0.28, 0.45),
    new THREE.Vector2(0.26, 0.38),
    new THREE.Vector2(0, 0.38),
  ];
  const potMesh = new THREE.Mesh(
    builder.geo(new THREE.LatheGeometry(potProfile, 22)),
    potMat,
  );
  potMesh.castShadow = true;
  potMesh.receiveShadow = true;
  potGroup.add(potMesh);

  const soil = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.265, 0.25, 0.04, 18)),
    soilMat,
  );
  soil.position.y = 0.39;
  potGroup.add(soil);

  // Serrated foliage leaves spilling over pot rim
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.06, 0.12, 0.015, 0.24);
  leafShape.lineTo(0, 0.28);
  leafShape.lineTo(-0.015, 0.24);
  leafShape.quadraticCurveTo(-0.06, 0.12, 0, 0);
  const leafGeo = builder.geo(new THREE.ShapeGeometry(leafShape, 2));
  leafGeo.rotateX(Math.PI / 2);

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.2;
    const leaf = new THREE.Mesh(leafGeo, foliageMat);
    leaf.position.set(Math.cos(a) * 0.2, 0.41, Math.sin(a) * 0.2);
    leaf.rotation.y = -a + Math.PI / 2;
    leaf.rotation.x = 0.42;
    potGroup.add(leaf);
  }

  // Lush dome of 7 multi-layered ruffled cempasúchil flower heads on curved stems
  const blooms = [
    { bx: 0, by: 0.72, bz: 0, s: 1.15 },
    { bx: -0.17, by: 0.62, bz: 0.1, s: 0.96 },
    { bx: 0.18, by: 0.63, bz: 0.08, s: 0.96 },
    { bx: -0.08, by: 0.6, bz: -0.17, s: 0.9 },
    { bx: 0.11, by: 0.6, bz: -0.16, s: 0.9 },
    { bx: 0.02, by: 0.56, bz: 0.2, s: 0.92 },
    { bx: -0.2, by: 0.54, bz: -0.08, s: 0.85 },
  ];

  blooms.forEach((b, idx) => {
    const stemGeo = builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(b.bx * 0.35, 0.39, b.bz * 0.35),
          new THREE.Vector3(b.bx * 0.78, (0.4 + b.by) * 0.52, b.bz * 0.78),
          new THREE.Vector3(b.bx, b.by, b.bz),
        ],
        0.016,
        0.01,
        8,
        6,
      ),
    );
    potGroup.add(new THREE.Mesh(stemGeo, foliageMat));
    addMarigoldFlowerHead(builder, potGroup, b.bx, b.by, b.bz, b.s, idx * 0.8);
  });

  builder.group.add(potGroup);
}

function addVeladoraCandle(
  builder: DioramaBuilder,
  x: number,
  floorY: number,
  z: number,
  radius: number,
  height: number,
  glassHex: string,
  lightIntensity: number,
): void {
  // Inner wax candle + animated flame
  builder.addCandle(
    x,
    floorY + 0.014,
    z,
    radius * 0.74,
    height * 0.74,
    '#f8edd2',
    '#ffbe45',
    lightIntensity,
  );

  // Outer translucent amber glass vigil jar cylinder
  const jarGroup = new THREE.Group();
  jarGroup.position.set(x, floorY, z);

  const glassMat = builder.stdMat({
    color: glassHex,
    emissive: '#f08c24',
    emissiveIntensity: 0.2,
    transparent: true,
    opacity: 0.34,
    roughness: 0.1,
    metalness: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const wall = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(radius, radius * 0.93, height, 18, 1, true)),
    glassMat,
  );
  wall.position.y = height / 2 + 0.008;

  const baseDisc = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(radius * 0.93, radius * 0.91, 0.016, 18)),
    glassMat,
  );
  baseDisc.position.y = 0.008;

  const rim = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(radius, 0.006, 6, 18)),
    glassMat,
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = height + 0.008;

  // Traditional gold-bordered paper wrap label on lower third
  const labelMat = builder.stdMat({
    color: '#d99e3b',
    roughness: 0.55,
    side: THREE.DoubleSide,
  });
  const label = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(radius * 1.01, radius * 0.99, height * 0.22, 18, 1, true)),
    labelMat,
  );
  label.position.y = height * 0.2 + 0.01;

  jarGroup.add(wall, baseDisc, rim, label);
  builder.group.add(jarGroup);
}

function createCalaveraTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Royal-icing ivory base
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#fff9ee');
    bg.addColorStop(0.65, '#f7ebd5');
    bg.addColorStop(1, '#e6d4b5');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Front face (+Z) aligns at u = 0.25 -> x = 128
    const fx = w * 0.25;

    // Subtle temple scrollwork wrapping both sides
    for (const dir of [-1, 1]) {
      const tx = fx + dir * 68;
      ctx.strokeStyle = '#18a6a0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(tx, 102, 22, 0, Math.PI * 1.5);
      ctx.stroke();

      ctx.fillStyle = '#e32779';
      ctx.beginPath();
      ctx.arc(tx, 102, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Floral forehead scrollwork & crown marigold medallion
    ctx.strokeStyle = '#e32779';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(fx - 38, 86);
    ctx.quadraticCurveTo(fx - 20, 62, fx, 78);
    ctx.quadraticCurveTo(fx + 20, 62, fx + 38, 86);
    ctx.stroke();

    ctx.strokeStyle = '#18a6a0';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(fx - 30, 96);
    ctx.quadraticCurveTo(fx - 14, 78, fx, 90);
    ctx.quadraticCurveTo(fx + 14, 78, fx + 30, 96);
    ctx.stroke();

    // Crown sunburst diamond
    ctx.fillStyle = '#f59c1d';
    ctx.beginPath();
    ctx.moveTo(fx, 44);
    ctx.lineTo(fx + 10, 58);
    ctx.lineTo(fx, 72);
    ctx.lineTo(fx - 10, 58);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#5a217a';
    ctx.beginPath();
    ctx.arc(fx, 58, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Cheerful marigold-petal eye rings around deep plum eye hollows
    for (const side of [-1, 1]) {
      const ex = fx + side * 26;
      const ey = 122;

      for (let p = 0; p < 12; p++) {
        const a = (p / 12) * Math.PI * 2;
        ctx.fillStyle = p % 2 === 0 ? '#ff8c1a' : '#ffc52e';
        ctx.beginPath();
        ctx.arc(ex + Math.cos(a) * 16.5, ey + Math.sin(a) * 16.5, 5.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Outer teal ring + deep plum eye cavity + cheerful iris ring
      ctx.fillStyle = '#2c113d';
      ctx.beginPath();
      ctx.arc(ex, ey, 13.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#18b5b0';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(ex, ey, 8.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#f5c724';
      ctx.beginPath();
      ctx.arc(ex, ey, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Inverted heart nose cavity in magenta
    ctx.fillStyle = '#c91e6b';
    ctx.beginPath();
    ctx.moveTo(fx, 136);
    ctx.quadraticCurveTo(fx + 10, 148, fx + 5, 155);
    ctx.lineTo(fx, 149);
    ctx.lineTo(fx - 5, 155);
    ctx.quadraticCurveTo(fx - 10, 148, fx, 136);
    ctx.closePath();
    ctx.fill();

    // Cheek floral rosettes
    for (const side of [-1, 1]) {
      const cx = fx + side * 38;
      const cy = 154;
      for (let p = 0; p < 6; p++) {
        const a = (p / 6) * Math.PI * 2;
        ctx.fillStyle = '#e32779';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * 7, cy + Math.sin(a) * 7, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffc52e';
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Grinning royal-icing jaw teeth + colorful folk stitches
    ctx.fillStyle = '#2d143b';
    ctx.beginPath();
    ctx.roundRect(fx - 26, 168, 52, 24, 10);
    ctx.fill();

    ctx.fillStyle = '#fff9ee';
    for (let tx = -18; tx <= 18; tx += 9) {
      ctx.beginPath();
      ctx.roundRect(fx + tx - 3.2, 171, 6.4, 18, 2.5);
      ctx.fill();
    }

    // Chin petal flourish
    ctx.fillStyle = '#18a6a0';
    ctx.beginPath();
    ctx.arc(fx, 206, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff8c1a';
    ctx.beginPath();
    ctx.arc(fx - 11, 204, 3.5, 0, Math.PI * 2);
    ctx.arc(fx + 11, 204, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = builder.tex(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addCalaveraSugarSkull(
  builder: DioramaBuilder,
  x: number,
  baseY: number,
  z: number,
  radius: number,
  rotY: number,
): void {
  const skullGroup = new THREE.Group();
  skullGroup.position.set(x, baseY, z);
  skullGroup.rotation.y = rotY;

  // Scalloped cobalt-and-gold ceramic base coaster
  const coasterMat = builder.stdMat({ color: '#1b2c66', roughness: 0.45 });
  const rimMat = builder.stdMat({ color: '#e6b03c', roughness: 0.3, metalness: 0.55 });
  const coaster = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(radius * 1.05, radius * 1.12, 0.032, 16)),
    coasterMat,
  );
  coaster.position.y = 0.016;
  const coasterRim = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(radius * 1.05, 0.012, 8, 20)),
    rimMat,
  );
  coasterRim.rotation.x = Math.PI / 2;
  coasterRim.position.y = 0.028;
  skullGroup.add(coaster, coasterRim);

  // Deformed anatomical skull sphere (cranium, concave eye hollows, cheekbones, tapered jaw)
  const skullGeo = builder.geo(new THREE.SphereGeometry(radius, 44, 32));
  const pos = skullGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let vx = pos.getX(i);
    let vy = pos.getY(i);
    let vz = pos.getZ(i);

    const nx = vx / radius;
    const ny = vy / radius;
    const nz = vz / radius;

    // Cranium elongated front-to-back, slightly narrowed temples
    vz *= 1.12;
    vx *= 0.94;

    if (ny > -0.1 && ny < 0.42 && Math.abs(nx) > 0.55) {
      vx *= 0.91;
    }

    // Taper & project lower jawbone for crisp skull silhouette
    if (ny < -0.12) {
      const jawT = Math.min(1, (-0.12 - ny) / 0.88);
      vx *= 1 - jawT * 0.42;
      if (nz > 0.15) {
        vz += radius * 0.16 * (1 - jawT * 0.35);
      }
      vy -= radius * 0.14 * jawT;
    }

    // Subtle concave eye socket indentations aligned with painted marigold eye rings
    if (nz > 0.65 && Math.abs(ny - 0.06) < 0.28) {
      for (const side of [-1, 1]) {
        const dx = nx - side * 0.34;
        const dy = ny - 0.06;
        const d2 = dx * dx + dy * dy;
        if (d2 < 0.08) {
          vz -= radius * 0.11 * (1 - d2 / 0.08);
        }
      }
    }

    pos.setXYZ(i, vx, vy, vz);
  }
  skullGeo.computeVertexNormals();

  const calaveraTex = createCalaveraTexture(builder);
  const skullMat = builder.stdMat({
    map: calaveraTex,
    roughness: 0.42,
    metalness: 0.04,
  });

  const skullMesh = new THREE.Mesh(skullGeo, skullMat);
  skullMesh.position.y = 0.032 + radius * 1.06;
  skullMesh.castShadow = true;
  skullMesh.receiveShadow = true;
  skullGroup.add(skullMesh);

  builder.group.add(skullGroup);
}

function addCopalIncenseChalice(
  builder: DioramaBuilder,
  x: number,
  baseY: number,
  z: number,
): void {
  const chalice = new THREE.Group();
  chalice.position.set(x, baseY, z);

  // Burnished Barro Negro (black glazed ceramic) profile
  const barroNegroMat = builder.stdMat({
    color: '#1b1a22',
    roughness: 0.18,
    metalness: 0.28,
  });
  const goldTrimMat = builder.stdMat({
    color: '#dca63e',
    roughness: 0.35,
    metalness: 0.65,
  });

  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.14, 0),
    new THREE.Vector2(0.12, 0.035),
    new THREE.Vector2(0.055, 0.08),
    new THREE.Vector2(0.042, 0.16),
    new THREE.Vector2(0.062, 0.2),
    new THREE.Vector2(0.048, 0.24),
    new THREE.Vector2(0.16, 0.31),
    new THREE.Vector2(0.195, 0.42),
    new THREE.Vector2(0.175, 0.43),
    new THREE.Vector2(0.145, 0.33),
    new THREE.Vector2(0, 0.31),
  ];
  const body = new THREE.Mesh(
    builder.geo(new THREE.LatheGeometry(profile, 24)),
    barroNegroMat,
  );
  body.castShadow = true;
  body.receiveShadow = true;
  chalice.add(body);

  // Decorative gold neck ring & rim accent
  const neckRing = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.062, 0.008, 8, 18)),
    goldTrimMat,
  );
  neckRing.rotation.x = Math.PI / 2;
  neckRing.position.y = 0.2;
  chalice.add(neckRing);

  // Glowing hot charcoal embers + copal resin chunks inside chalice bowl
  const emberMat = builder.stdMat({
    color: '#4a1b0d',
    emissive: '#ff5e14',
    emissiveIntensity: 1.4,
    roughness: 0.75,
  });
  const embers = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.12, 0.1, 0.04, 14)),
    emberMat,
  );
  embers.position.y = 0.335;
  chalice.add(embers);
  builder.pulsingEmissives.push({
    material: emberMat,
    baseIntensity: 1.35,
    amp: 0.35,
    speed: 2.8,
    phase: 0.4,
  });

  const resinMat = builder.stdMat({
    color: '#ebd59b',
    emissive: '#ff8a24',
    emissiveIntensity: 0.25,
    roughness: 0.38,
  });
  const resinGeo = builder.geo(new THREE.DodecahedronGeometry(0.032, 0));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.3;
    const nugget = new THREE.Mesh(resinGeo, resinMat);
    nugget.position.set(Math.cos(a) * 0.045, 0.365, Math.sin(a) * 0.045);
    nugget.rotation.set(i * 0.8, i * 1.1, 0);
    chalice.add(nugget);
  }

  // Delicate spiraling aromatic copal smoke wisps rising from chalice
  const smokeMat = builder.stdMat({
    color: '#ebe0f5',
    emissive: '#8f6aa8',
    emissiveIntensity: 0.16,
    transparent: true,
    opacity: 0.24,
    roughness: 0.9,
    depthWrite: false,
  });
  for (let w = 0; w < 2; w++) {
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 18; s++) {
      const t = s / 18;
      const angle = t * Math.PI * 2.6 + w * Math.PI;
      const rad = 0.015 + t * 0.075;
      pts.push(new THREE.Vector3(Math.cos(angle) * rad, 0.38 + t * 0.65, Math.sin(angle) * rad));
    }
    const wisp = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(pts, 0.018, 0.005, 22, 6)),
      smokeMat,
    );
    chalice.add(wisp);
    builder.floatingObjects.push({
      mesh: wisp,
      phase: w * 1.8,
      ampY: 0.035,
      speed: 1.4,
      baseY: 0,
      spinY: 0.45,
    });
  }

  builder.group.add(chalice);
}

function createBreadCrustTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rng = createRng(5192);
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#c27128');
    grad.addColorStop(0.5, '#d98a3b');
    grad.addColorStop(1, '#9c4f18');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);

    // Sugar-dusted caramel sparkles & golden bake mottling
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = rng() > 0.35 ? 'rgba(255, 236, 196, 0.34)' : 'rgba(130, 56, 14, 0.24)';
      ctx.beginPath();
      ctx.arc(rng() * 256, rng() * 128, 1 + rng() * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = builder.tex(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addPanDeMuertoOnPlatter(
  builder: DioramaBuilder,
  x: number,
  floorY: number,
  z: number,
  rotY: number,
): void {
  const platterGroup = new THREE.Group();
  platterGroup.position.set(x, floorY, z);
  platterGroup.rotation.y = rotY;

  // Cobalt-and-cream ceramic offering platter
  const platterMat = builder.stdMat({ color: '#1b2b63', roughness: 0.36 });
  const platterRimMat = builder.stdMat({ color: '#f2dec0', roughness: 0.45 });
  const plateProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.24, 0),
    new THREE.Vector2(0.32, 0.036),
    new THREE.Vector2(0.3, 0.044),
    new THREE.Vector2(0.22, 0.016),
    new THREE.Vector2(0, 0.016),
  ];
  const plate = new THREE.Mesh(
    builder.geo(new THREE.LatheGeometry(plateProfile, 24)),
    platterMat,
  );
  plate.castShadow = true;
  plate.receiveShadow = true;

  const rim = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.31, 0.01, 8, 24)),
    platterRimMat,
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.04;
  platterGroup.add(plate, rim);

  // Sculpted domed pan de muerto loaf
  const breadGroup = new THREE.Group();
  breadGroup.position.y = 0.016;

  const crustTex = createBreadCrustTexture(builder);
  const breadMat = builder.stdMat({
    map: crustTex,
    roughness: 0.64,
  });
  const sugarBoneMat = builder.stdMat({
    color: '#e59a4a',
    roughness: 0.54,
  });

  const loafProfile: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const angle = t * (Math.PI / 2);
    const r = Math.cos(angle) * 0.225;
    const py = Math.sin(angle) * 0.145;
    loafProfile.push(new THREE.Vector2(r, py));
  }
  const loaf = new THREE.Mesh(
    builder.geo(new THREE.LatheGeometry(loafProfile, 24)),
    breadMat,
  );
  loaf.castShadow = true;
  loaf.receiveShadow = true;
  breadGroup.add(loaf);

  // Two crossed dough bone-strips hugging the loaf dome + 4 knuckle teardrops
  const knuckleGeo = builder.geo(new THREE.SphereGeometry(0.028, 10, 10));
  for (const angleY of [0, Math.PI / 2]) {
    const boneArch = new THREE.Group();
    boneArch.rotation.y = angleY;

    const bonePts: THREE.Vector3[] = [];
    for (let s = 0; s <= 12; s++) {
      const u = s / 12;
      const theta = THREE.MathUtils.lerp(-Math.PI * 0.42, Math.PI * 0.42, u);
      const r = 0.232;
      bonePts.push(new THREE.Vector3(Math.sin(theta) * r, Math.cos(theta) * 0.152, 0));
    }
    const strip = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(bonePts, 0.016, 0.016, 16, 8)),
      sugarBoneMat,
    );
    strip.castShadow = true;
    boneArch.add(strip);

    for (const dir of [-1, 1]) {
      const knuckle = new THREE.Mesh(knuckleGeo, sugarBoneMat);
      knuckle.scale.set(1.15, 0.9, 1.15);
      knuckle.position.set(dir * 0.17, 0.088, 0);
      boneArch.add(knuckle);

      const midKnuckle = new THREE.Mesh(knuckleGeo, sugarBoneMat);
      midKnuckle.scale.setScalar(0.85);
      midKnuckle.position.set(dir * 0.09, 0.138, 0);
      boneArch.add(midKnuckle);
    }

    breadGroup.add(boneArch);
  }

  // Central dough "cráneo" sphere crowning the crossed bones
  const crownBall = new THREE.Mesh(
    builder.geo(new THREE.SphereGeometry(0.042, 12, 10)),
    sugarBoneMat,
  );
  crownBall.scale.set(1.05, 0.88, 1.05);
  crownBall.position.y = 0.168;
  crownBall.castShadow = true;
  breadGroup.add(crownBall);

  platterGroup.add(breadGroup);
  builder.group.add(platterGroup);
}

function buildDiaMuertosDiorama(builder: DioramaBuilder, floorY: number): void {
  // 1. Warm Terrace Courtyard, Distant Hill Ridge & Cempasúchil Petal Cross
  builder.addGroundStage(floorY, 'terrace', '#211528', '#331e36', '#e88b2e', 12.5);
  builder.addHorizonRidge(floorY, '#180e1f', 18, 0.6, 1.9, 11);
  addTwilightStars(builder, 1102, 70, '#ffd891', '#d69fe0');
  addMarigoldPetalPathway(builder, floorY);

  // 2. Two-Tier Velvet-Draped Ofrenda Altar & Gilded Portrait Niches
  addOfrendaAltar(builder, floorY);

  // 3. Carved Timber Posts & Lacy Strung Papel Picado Banners
  addPapelPicadoAndPosts(builder, floorY);

  // 4. Lush Ruffled Cempasúchil Bouquets in Painted Terracotta Pots
  addPottedMarigoldBouquet(builder, -2.58, floorY, 1.32, 1.08);
  addPottedMarigoldBouquet(builder, 2.62, floorY, 1.24, 1.04);
  addPottedMarigoldBouquet(builder, -2.56, floorY, -2.42, 0.84);
  addPottedMarigoldBouquet(builder, 2.56, floorY, -2.42, 0.84);

  // 5. Tall Glass-Jar Veladora Vigil Candles (1 hero light per side + companions)
  addVeladoraCandle(builder, -2.22, floorY, 0.55, 0.088, 0.36, '#ffb84d', 0.55);
  addVeladoraCandle(builder, -2.45, floorY, 0.78, 0.075, 0.28, '#ff9838', 0);
  addVeladoraCandle(builder, 2.24, floorY, 0.52, 0.088, 0.36, '#ffb84d', 0.55);
  addVeladoraCandle(builder, 2.46, floorY, 0.74, 0.075, 0.28, '#ff9838', 0);

  // 6. Embroidered Offering Mat (Front-Left): Painted Calavera Skull + Black Copal Chalice
  const matTex = createEmbroideredVelvetTexture(
    builder,
    '#341642',
    '#522369',
    '#f2bd46',
    '#1bb5ad',
  );
  const runnerMat = builder.stdMat({ map: matTex, roughness: 0.85 });
  const leftMat = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.95, 0.022, 0.68)),
    runnerMat,
  );
  leftMat.position.set(-2.55, floorY + 0.011, 1.88);
  leftMat.rotation.y = 0.34;
  leftMat.receiveShadow = true;
  builder.group.add(leftMat);

  addCalaveraSugarSkull(builder, -2.34, floorY + 0.022, 1.98, 0.24, 0.42);
  addCopalIncenseChalice(builder, -2.8, floorY + 0.022, 1.72);

  // 7. Front-Right Ceramic Offering Platter with Sculpted Pan de Muerto
  addPanDeMuertoOnPlatter(builder, 2.4, floorY, 1.9, -0.32);
}

/* -------------------------------------------------------------------------- */
/* Public Module Entry Point                                                  */
/* -------------------------------------------------------------------------- */

export function buildAutumnSpiritsDiorama(
  builder: DioramaBuilder,
  atmosphereId: string,
  floorY: number,
): boolean {
  if (atmosphereId === 'event-halloween') {
    buildHalloweenDiorama(builder, floorY);
    return true;
  }
  if (atmosphereId === 'event-dia-muertos') {
    buildDiaMuertosDiorama(builder, floorY);
    return true;
  }
  return false;
}
