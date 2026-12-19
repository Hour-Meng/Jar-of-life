import * as THREE from 'three';
import {
  DioramaBuilder,
  createRng,
  createTaperedTubeGeometry,
} from './dioramaKit';

/**
 * Helper to create a procedural CanvasTexture and immediately register it
 * with the DioramaBuilder for guaranteed GPU disposal on theme switch.
 */
function makeCanvasTexture(
  builder: DioramaBuilder,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  srgb = true,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    draw(ctx, width, height);
  }
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return builder.tex(tex);
}

/* -------------------------------------------------------------------------- */
/*  LUNAR NEW YEAR TEXTURES & SCULPTED GEOMETRY                               */
/* -------------------------------------------------------------------------- */

function createHongbaoTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  return makeCanvasTexture(builder, 256, 384, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#c41d1d');
    grad.addColorStop(0.5, '#a81418');
    grad.addColorStop(1, '#850e12');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle silk wave pattern
    ctx.strokeStyle = 'rgba(246, 198, 92, 0.14)';
    ctx.lineWidth = 1.4;
    for (let y = 24; y < h; y += 36) {
      for (let x = 24; x < w; x += 48) {
        ctx.beginPath();
        ctx.arc(x, y, 20, Math.PI, 0);
        ctx.stroke();
      }
    }

    // Ornate double gold border
    ctx.strokeStyle = '#ebc05e';
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(22, 22, w - 44, h - 44);

    // Gold diamond seal in lower-center
    const cx = w * 0.5;
    const cy = h * 0.58;
    const r = 56;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#cf2420';
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.strokeStyle = '#f5d276';
    ctx.lineWidth = 5;
    ctx.strokeRect(-r, -r, r * 2, r * 2);
    ctx.lineWidth = 2;
    ctx.strokeRect(-r + 8, -r + 8, r * 2 - 16, r * 2 - 16);
    ctx.restore();

    // Stylized gold calligraphic "福" (Fu / Blessing) strokes inside diamond
    ctx.strokeStyle = '#fce08b';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5.5;
    ctx.save();
    ctx.translate(cx, cy);
    // Left radical (示)
    ctx.beginPath();
    ctx.moveTo(-26, -24);
    ctx.lineTo(-16, -18);
    ctx.moveTo(-32, -8);
    ctx.lineTo(-12, -10);
    ctx.lineTo(-24, 14);
    ctx.moveTo(-21, 0);
    ctx.lineTo(-21, 28);
    ctx.moveTo(-21, 4);
    ctx.lineTo(-11, 13);
    ctx.stroke();
    // Right component (畐): roof bar, mouth, field
    ctx.beginPath();
    ctx.moveTo(-2, -23);
    ctx.lineTo(28, -23);
    ctx.stroke();
    ctx.strokeRect(3, -14, 20, 11);
    ctx.strokeRect(0, 4, 26, 22);
    ctx.beginPath();
    ctx.moveTo(13, 4);
    ctx.lineTo(13, 26);
    ctx.moveTo(0, 15);
    ctx.lineTo(26, 15);
    ctx.stroke();
    ctx.restore();
  });
}

function createFirecrackerTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  return makeCanvasTexture(builder, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#cc1c1a';
    ctx.fillRect(0, 0, w, h);

    // Top & bottom metallic gold foil cuffs
    const cuffGradTop = ctx.createLinearGradient(0, 0, 0, 22);
    cuffGradTop.addColorStop(0, '#f5d271');
    cuffGradTop.addColorStop(1, '#c48b28');
    ctx.fillStyle = cuffGradTop;
    ctx.fillRect(0, 0, w, 20);
    ctx.fillRect(0, h - 20, w, 20);

    // Gold decorative band & auspicious flecks
    ctx.fillStyle = '#f2cb66';
    ctx.fillRect(0, 24, w, 3);
    ctx.fillRect(0, h - 27, w, 3);
    const rng = createRng(202602);
    for (let i = 0; i < 26; i++) {
      ctx.globalAlpha = 0.35 + rng() * 0.45;
      ctx.fillRect(rng() * w, 30 + rng() * (h - 60), 3, 3);
    }
    ctx.globalAlpha = 1;
  });
}

function createKongmingLanternTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  return makeCanvasTexture(builder, 256, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#ff8e3b');
    grad.addColorStop(0.55, '#ffb756');
    grad.addColorStop(0.88, '#ffe699');
    grad.addColorStop(1, '#fff5cf');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle rice-paper horizontal rib seams
    ctx.strokeStyle = 'rgba(138, 46, 14, 0.25)';
    ctx.lineWidth = 2;
    for (let y = 32; y < h; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    for (let x = 32; x < w; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
  });
}

function createPorcelainPotTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  return makeCanvasTexture(builder, 256, 128, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#2a6f75');
    grad.addColorStop(0.5, '#1d5359');
    grad.addColorStop(1, '#12363b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Gold fretwork rim band
    ctx.strokeStyle = '#e8c068';
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 10, w, 16);
    for (let x = 0; x < w; x += 24) {
      ctx.strokeRect(x + 4, 13, 14, 10);
    }

    // Subtle lotus petal glaze relief
    ctx.strokeStyle = 'rgba(165, 224, 219, 0.22)';
    ctx.lineWidth = 2;
    for (let x = 16; x < w; x += 32) {
      ctx.beginPath();
      ctx.arc(x, h * 0.72, 16, Math.PI, 0);
      ctx.stroke();
    }
  });
}

/**
 * Sculpts a genuine boat-shaped Chinese gold sycee ingot (*yuanbao*)
 * using a flared LatheGeometry bowl deformed into upturned prow/stern wings.
 */
function createSyceeBowlGeometry(builder: DioramaBuilder): THREE.BufferGeometry {
  const profile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.085, 0.0),
    new THREE.Vector2(0.095, 0.022),
    new THREE.Vector2(0.142, 0.072),
    new THREE.Vector2(0.158, 0.092),
    new THREE.Vector2(0.138, 0.102),
    new THREE.Vector2(0.112, 0.088),
    new THREE.Vector2(0.068, 0.056),
    new THREE.Vector2(0.0, 0.052),
  ];
  const geo = builder.geo(new THREE.LatheGeometry(profile, 36));
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const maxHalfX = 0.158 * 1.62;

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);

    const sx = vx * 1.62;
    const nx = Math.min(1, Math.abs(sx) / maxHalfX);
    const topFactor = THREE.MathUtils.smoothstep(vy, 0.02, 0.095);

    const sz = vz * 0.78 * (1 - 0.18 * nx * nx * topFactor);
    const sy = vy + topFactor * 0.082 * Math.pow(nx, 1.85);

    pos.setXYZ(i, sx, sy, sz);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpts a gently arched, pointed botanical leaf blade for kumquat or bamboo foliage.
 */
function createLeafBladeGeometry(
  builder: DioramaBuilder,
  length: number,
  width: number,
  droop = 0.025,
): THREE.BufferGeometry {
  const positions = new Float32Array([
    0, 0, 0, // 0 stem base
    -width * 0.48, 0.008, length * 0.32, // 1 left mid-base
    width * 0.48, 0.008, length * 0.32, // 2 right mid-base
    0, 0.016, length * 0.44, // 3 center ridge
    -width * 0.36, -droop * 0.35, length * 0.7, // 4 left taper
    width * 0.36, -droop * 0.35, length * 0.7, // 5 right taper
    0, -droop, length, // 6 pointed tip
  ]);
  const indices = [
    0, 1, 3,
    0, 3, 2,
    1, 4, 3,
    3, 5, 2,
    4, 6, 3,
    3, 6, 5,
  ];
  const geo = builder.geo(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/* -------------------------------------------------------------------------- */
/*  LUNAR NEW YEAR SUB-BUILDERS                                               */
/* -------------------------------------------------------------------------- */

function addLunarBackdropAndSkyLanterns(builder: DioramaBuilder, floorY: number): void {
  builder.addGroundStage(floorY, 'flagstone', '#291215', '#3d191c', '#d48d46', 12.5);
  builder.addHorizonRidge(floorY, '#1c0b0d', 18, 0.7, 2.0, 10);

  // Subtle curved stone courtyard terrace curb in back-flanks (outside plinth r=2.15)
  const curbMat = builder.stdMat({ color: '#452827', roughness: 0.88 });
  const curbGeo = builder.geo(new THREE.TorusGeometry(4.45, 0.08, 8, 48, Math.PI * 1.15));
  curbGeo.rotateX(Math.PI / 2);
  curbGeo.rotateY(Math.PI * 0.925);
  const curb = new THREE.Mesh(curbGeo, curbMat);
  curb.position.y = floorY + 0.04;
  curb.receiveShadow = true;
  builder.group.add(curb);

  // Distant curved-roof traditional Chinese pavilion silhouettes on horizon
  const pavMat = builder.mat(
    new THREE.MeshBasicMaterial({ color: '#1a090b', fog: false }),
  );
  const windowGlowMat = builder.mat(
    new THREE.MeshBasicMaterial({ color: '#ffae4d', fog: false }),
  );

  const pavSpecs = [
    { angle: -Math.PI * 0.78, dist: 16.2, scale: 1.05, tiers: 2 },
    { angle: -Math.PI * 0.62, dist: 16.8, scale: 1.32, tiers: 3 },
    { angle: -Math.PI * 0.36, dist: 16.6, scale: 1.25, tiers: 3 },
    { angle: -Math.PI * 0.2, dist: 15.9, scale: 0.98, tiers: 2 },
  ];

  // Swept upturned pagoda roof silhouette shape (extruded)
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-1.35, 0.04);
  roofShape.quadraticCurveTo(-0.55, 0.14, 0, 0.52);
  roofShape.quadraticCurveTo(0.55, 0.14, 1.35, 0.04);
  roofShape.lineTo(1.22, -0.05);
  roofShape.quadraticCurveTo(0, 0.12, -1.22, -0.05);
  roofShape.closePath();
  const roofGeo = builder.geo(
    new THREE.ExtrudeGeometry(roofShape, { depth: 0.85, bevelEnabled: false }),
  );
  roofGeo.translate(0, 0, -0.425);

  const towerBodyGeo = builder.geo(new THREE.BoxGeometry(1.45, 1.05, 0.9));
  const spireGeo = builder.geo(new THREE.ConeGeometry(0.1, 0.65, 6));
  const winGeo = builder.geo(new THREE.PlaneGeometry(0.18, 0.24));

  for (const spec of pavSpecs) {
    const pav = new THREE.Group();
    pav.position.set(
      Math.cos(spec.angle) * spec.dist,
      floorY - 0.05,
      Math.sin(spec.angle) * spec.dist,
    );
    pav.rotation.y = -spec.angle - Math.PI / 2;
    pav.scale.setScalar(spec.scale);

    for (let t = 0; t < spec.tiers; t++) {
      const tierScale = Math.pow(0.78, t);
      const baseY = 0.52 + t * 0.96;

      const body = new THREE.Mesh(towerBodyGeo, pavMat);
      body.position.y = baseY;
      body.scale.setScalar(tierScale);
      pav.add(body);

      const roof = new THREE.Mesh(roofGeo, pavMat);
      roof.position.y = baseY + 0.45 * tierScale;
      roof.scale.setScalar(tierScale * 1.06);
      pav.add(roof);

      const win = new THREE.Mesh(winGeo, windowGlowMat);
      win.position.set(0, baseY + 0.02, 0.46 * tierScale);
      win.scale.setScalar(tierScale);
      pav.add(win);
    }

    const spire = new THREE.Mesh(spireGeo, pavMat);
    spire.position.y = 0.52 + spec.tiers * 0.96 + 0.22;
    pav.add(spire);
    builder.group.add(pav);
  }

  // Rising golden Kongming sky lanterns in the distant backdrop
  const kongmingTex = createKongmingLanternTexture(builder);
  const kongmingMat = builder.mat(
    new THREE.MeshBasicMaterial({
      map: kongmingTex,
      fog: false,
      side: THREE.DoubleSide,
    }),
  );
  const rimMat = builder.mat(new THREE.MeshBasicMaterial({ color: '#4f1e10', fog: false }));
  const flameDotMat = builder.mat(new THREE.MeshBasicMaterial({ color: '#fff5b8', fog: false }));

  const profile = [
    new THREE.Vector2(0.11, -0.22),
    new THREE.Vector2(0.17, 0.04),
    new THREE.Vector2(0.16, 0.19),
    new THREE.Vector2(0.06, 0.26),
    new THREE.Vector2(0.0, 0.27),
  ];
  const lanternBodyGeo = builder.geo(new THREE.LatheGeometry(profile, 14));
  const lanternRimGeo = builder.geo(new THREE.TorusGeometry(0.11, 0.008, 6, 14));
  lanternRimGeo.rotateX(Math.PI / 2);
  const emberGeo = builder.geo(new THREE.SphereGeometry(0.032, 8, 6));

  const skyLanternCoords = [
    [-9.2, 3.6, -13.5, 0.92],
    [-6.6, 5.2, -14.8, 0.78],
    [-4.3, 4.4, -12.2, 0.85],
    [-2.1, 6.2, -15.4, 0.68],
    [1.8, 5.8, -14.6, 0.72],
    [4.4, 4.7, -12.6, 0.88],
    [6.8, 6.1, -15.2, 0.75],
    [9.4, 3.9, -13.4, 0.9],
    [-7.8, 2.9, -9.8, 0.98],
    [7.6, 3.2, -9.6, 0.96],
    [0.2, 6.7, -16.2, 0.65],
    [-5.4, 6.9, -16.0, 0.64],
  ];

  for (let i = 0; i < skyLanternCoords.length; i++) {
    const [lx, ly, lz, sc] = skyLanternCoords[i];
    const sk = new THREE.Group();
    sk.position.set(lx, ly, lz);
    sk.scale.setScalar(sc);

    const body = new THREE.Mesh(lanternBodyGeo, kongmingMat);
    const rim = new THREE.Mesh(lanternRimGeo, rimMat);
    rim.position.y = -0.22;
    const ember = new THREE.Mesh(emberGeo, flameDotMat);
    ember.position.y = -0.17;

    sk.add(body, rim, ember);
    builder.group.add(sk);
    builder.floatingObjects.push({
      mesh: sk,
      phase: i * 0.95,
      ampY: 0.14 + (i % 3) * 0.04,
      speed: 0.55 + (i % 4) * 0.12,
      baseY: ly,
      spinY: 0.12 * (i % 2 === 0 ? 1 : -1),
    });
  }
}

function createFirecrackerString(builder: DioramaBuilder): THREE.Group {
  const root = new THREE.Group();
  const cordMat = builder.stdMat({ color: '#c41e1a', roughness: 0.72 });
  const goldMat = builder.stdMat({
    color: '#efc55e',
    roughness: 0.25,
    metalness: 0.78,
  });

  // Top auspicious diamond medallion hanging directly from the bracket hook
  const topDiamond = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.14, 0.14, 0.025)), cordMat);
  topDiamond.rotation.z = Math.PI / 4;
  topDiamond.position.y = -0.11;
  const topBorder = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.155, 0.155, 0.015)), goldMat);
  topBorder.rotation.z = Math.PI / 4;
  topBorder.position.y = -0.11;
  const hangerRing = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.024, 0.006, 6, 12)), goldMat);
  hangerRing.position.y = -0.01;
  root.add(topBorder, topDiamond, hangerRing);

  // Braided central red cord descending from diamond
  const stringLen = 1.65;
  const centralCord = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(0, -0.18, 0),
          new THREE.Vector3(0.015, -0.65, 0.01),
          new THREE.Vector3(-0.01, -1.25, 0),
          new THREE.Vector3(0, -0.18 - stringLen, 0),
        ],
        0.014,
        0.01,
        16,
        6,
      ),
    ),
    cordMat,
  );
  root.add(centralCord);

  // InstancedMesh of 46 festive red-and-gold firecracker cylinders braided along the cord
  const crackerTex = createFirecrackerTexture(builder);
  const crackerGeo = builder.geo(new THREE.CylinderGeometry(0.032, 0.032, 0.165, 10));
  const crackerMat = builder.stdMat({ map: crackerTex, roughness: 0.45 });
  const count = 46;
  const inst = new THREE.InstancedMesh(crackerGeo, crackerMat, count);
  inst.castShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const y = THREE.MathUtils.lerp(-0.26, -1.68, t);
    const spiralAngle = i * 2.15;
    const radialOffset = 0.056;
    dummy.position.set(
      Math.cos(spiralAngle) * radialOffset,
      y,
      Math.sin(spiralAngle) * radialOffset,
    );
    // Point firecracker cylinder outward and slightly downward in herringbone pattern
    dummy.rotation.set(0, -spiralAngle, Math.PI * 0.36);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  root.add(inst);

  // Bottom golden knot & red silk tassel
  const botKnot = new THREE.Mesh(builder.geo(new THREE.OctahedronGeometry(0.036, 0)), goldMat);
  botKnot.position.y = -0.18 - stringLen - 0.02;
  const botTassel = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.014, 0.042, 0.18, 10)), cordMat);
  botTassel.position.y = -0.18 - stringLen - 0.12;
  root.add(botKnot, botTassel);

  return root;
}

function addLunarArchwayPillars(builder: DioramaBuilder, floorY: number): void {
  const lacquerMat = builder.stdMat({
    color: '#9e1717',
    roughness: 0.28,
    metalness: 0.12,
  });
  const darkTimberMat = builder.stdMat({ color: '#241414', roughness: 0.72 });
  const roofTileMat = builder.stdMat({
    color: '#1f191d',
    roughness: 0.56,
    metalness: 0.22,
  });
  const stoneMat = builder.stdMat({ color: '#9c9288', roughness: 0.85 });
  const goldMat = builder.stdMat({
    color: '#e5b958',
    roughness: 0.28,
    metalness: 0.78,
  });

  // Swept upturned pagoda wing roof extrusion profile (swept along local Z)
  const wingRoofShape = new THREE.Shape();
  wingRoofShape.moveTo(-1.38, 0.28);
  wingRoofShape.bezierCurveTo(-0.78, 0.08, -0.36, 0.22, 0.0, 0.62);
  wingRoofShape.bezierCurveTo(0.36, 0.22, 0.78, 0.08, 1.38, 0.28);
  wingRoofShape.lineTo(1.26, 0.12);
  wingRoofShape.bezierCurveTo(0.72, 0.0, 0.34, 0.1, 0.0, 0.38);
  wingRoofShape.bezierCurveTo(-0.34, 0.1, -0.72, 0.0, -1.26, 0.12);
  wingRoofShape.closePath();

  const wingRoofGeo = builder.geo(
    new THREE.ExtrudeGeometry(wingRoofShape, {
      depth: 0.88,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 2,
    }),
  );
  wingRoofGeo.translate(0, 0, -0.44);

  const drumProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.36, 0.0),
    new THREE.Vector2(0.36, 0.1),
    new THREE.Vector2(0.32, 0.12),
    new THREE.Vector2(0.35, 0.24),
    new THREE.Vector2(0.28, 0.36),
    new THREE.Vector2(0.24, 0.4),
    new THREE.Vector2(0.0, 0.4),
  ];
  const drumGeo = builder.geo(new THREE.LatheGeometry(drumProfile, 16));
  const colGeo = builder.geo(new THREE.CylinderGeometry(0.18, 0.2, 3.65, 20));
  const collarRingGeo = builder.geo(new THREE.TorusGeometry(0.195, 0.024, 8, 20));
  collarRingGeo.rotateX(Math.PI / 2);

  const sides: (-1 | 1)[] = [-1, 1];
  for (const side of sides) {
    const pillarGroup = new THREE.Group();
    pillarGroup.position.set(side * 3.85, floorY, -2.6);
    pillarGroup.rotation.y = side * -0.18;

    // Carved stone drum base (zhuchu) + octagonal foundation slab
    const slab = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(0.44, 0.48, 0.1, 8)),
      stoneMat,
    );
    slab.position.y = 0.05;
    slab.receiveShadow = true;

    const drum = new THREE.Mesh(drumGeo, stoneMat);
    drum.position.y = 0.08;
    drum.castShadow = true;
    drum.receiveShadow = true;

    // Main vermilion lacquer column
    const column = new THREE.Mesh(colGeo, lacquerMat);
    column.position.y = 0.46 + 1.825;
    column.castShadow = true;

    const lowCollar = new THREE.Mesh(collarRingGeo, goldMat);
    lowCollar.position.y = 0.56;
    const highCollar = new THREE.Mesh(collarRingGeo, goldMat);
    highCollar.position.y = 3.65;

    // Secondary outer courtyard wing post & low red-lacquer screen wall
    const outerPost = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(0.13, 0.145, 3.95, 16)),
      lacquerMat,
    );
    outerPost.position.set(side * 1.15, 1.975, 0);
    outerPost.castShadow = true;
    const outerBase = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(0.24, 0.28, 0.22, 8)),
      stoneMat,
    );
    outerBase.position.set(side * 1.15, 0.11, 0);

    const tieBeam = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(1.2, 0.16, 0.16)),
      lacquerMat,
    );
    tieBeam.position.set(side * 0.58, 3.05, 0);

    const upperTieBeam = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(1.2, 0.14, 0.16)),
      lacquerMat,
    );
    upperTieBeam.position.set(side * 0.58, 3.55, 0);

    // Carved openwork gold-and-red fretwork panel between beams
    const fretFrame = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(0.92, 0.34, 0.06)),
      goldMat,
    );
    fretFrame.position.set(side * 0.58, 3.3, 0);
    const fretInset = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(0.76, 0.22, 0.075)),
      lacquerMat,
    );
    fretInset.position.set(side * 0.58, 3.3, 0);

    // Stepped dougong timber bracket cluster atop main column
    const dougong1 = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(0.56, 0.14, 0.56)),
      darkTimberMat,
    );
    dougong1.position.y = 3.92;
    const dougong2 = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(0.84, 0.14, 0.68)),
      lacquerMat,
    );
    dougong2.position.y = 4.06;

    // Double-tier upturned curved pagoda eave roof crowning the column bay
    const mainRoof = new THREE.Mesh(wingRoofGeo, roofTileMat);
    mainRoof.position.set(side * 0.28, 4.02, 0);
    mainRoof.scale.set(1.18, 1.12, 1.12);
    mainRoof.castShadow = true;

    const upperRoof = new THREE.Mesh(wingRoofGeo, roofTileMat);
    upperRoof.position.set(side * 0.12, 4.46, 0);
    upperRoof.scale.set(0.76, 0.82, 0.78);
    upperRoof.castShadow = true;

    // Gold ridge cap & upturned dragon-tail corner finials
    const ridgeCap = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(0.055, 0.055, 0.78, 8)),
      goldMat,
    );
    ridgeCap.rotation.x = Math.PI / 2;
    ridgeCap.position.set(side * 0.12, 4.94, 0);

    for (const endDir of [-1, 1]) {
      const finial = new THREE.Mesh(
        builder.geo(
          createTaperedTubeGeometry(
            [
              new THREE.Vector3(side * 0.28 + endDir * 1.44, 4.18, 0),
              new THREE.Vector3(side * 0.28 + endDir * 1.62, 4.34, 0),
              new THREE.Vector3(side * 0.28 + endDir * 1.56, 4.46, 0),
            ],
            0.042,
            0.015,
            8,
            6,
          ),
        ),
        goldMat,
      );
      pillarGroup.add(finial);
    }

    // Inward cantilevered lantern arm (projects toward x = ±2.85, outside |x| < 1.85)
    const armBeam = new THREE.Mesh(
      builder.geo(
        createTaperedTubeGeometry(
          [
            new THREE.Vector3(0, 3.68, 0.04),
            new THREE.Vector3(-side * 0.52, 3.74, 0.14),
            new THREE.Vector3(-side * 0.92, 3.68, 0.18),
          ],
          0.07,
          0.036,
          12,
          8,
        ),
      ),
      lacquerMat,
    );
    const armBracket = new THREE.Mesh(
      builder.geo(
        createTaperedTubeGeometry(
          [
            new THREE.Vector3(0, 3.22, 0.02),
            new THREE.Vector3(-side * 0.34, 3.45, 0.09),
            new THREE.Vector3(-side * 0.62, 3.68, 0.14),
          ],
          0.045,
          0.025,
          10,
          6,
        ),
      ),
      goldMat,
    );
    const armTipCap = new THREE.Mesh(
      builder.geo(new THREE.SphereGeometry(0.055, 10, 10)),
      goldMat,
    );
    armTipCap.position.set(-side * 0.92, 3.68, 0.18);

    // Suspend pleated red-and-gold silk lantern cleanly from the arm tip
    const lanternRadius = 0.28;
    const cordTopOffset = lanternRadius * 1.28 + 0.24;
    builder.addSilkLantern(
      -side * 0.92,
      3.68 - cordTopOffset,
      0.18,
      {
        standHeight: 0,
        bodyColor: '#c9231d',
        glowColor: '#ff7d38',
        radius: lanternRadius,
        parent: pillarGroup,
      },
    );

    // Outer eave silk lantern (smaller amber-gold accent lantern) with eave bracket pin
    const outerRadius = 0.21;
    const outerCordTop = outerRadius * 1.28 + 0.24;
    const outerPin = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(0.016, 0.012, 0.18, 6)),
      goldMat,
    );
    outerPin.position.set(side * 1.18, 4.09, 0.12);
    pillarGroup.add(outerPin);
    builder.addSilkLantern(
      side * 1.18,
      4.02 - outerCordTop,
      0.12,
      {
        standHeight: 0,
        bodyColor: '#d9621e',
        glowColor: '#ffb347',
        radius: outerRadius,
        parent: pillarGroup,
      },
    );

    pillarGroup.add(
      slab,
      drum,
      column,
      lowCollar,
      highCollar,
      outerPost,
      outerBase,
      tieBeam,
      upperTieBeam,
      fretFrame,
      fretInset,
      dougong1,
      dougong2,
      mainRoof,
      upperRoof,
      ridgeCap,
      armBeam,
      armBracket,
      armTipCap,
    );

    // Hang festive braided red firecracker string on the right pillar's inner hook
    if (side === 1) {
      const hookPos = new THREE.Vector3(-0.34, 3.1, 0.22);
      const hookArm = new THREE.Mesh(
        builder.geo(
          createTaperedTubeGeometry(
            [
              new THREE.Vector3(0, 3.12, 0.14),
              hookPos,
            ],
            0.025,
            0.015,
            6,
            6,
          ),
        ),
        goldMat,
      );
      const firecrackerStr = createFirecrackerString(builder);
      firecrackerStr.position.copy(hookPos);
      pillarGroup.add(hookArm, firecrackerStr);
      builder.swayingObjects.push({
        mesh: firecrackerStr,
        phase: 1.4,
        amp: 0.045,
        axis: 'z',
      });
    }

    builder.group.add(pillarGroup);
  }
}

function addKumquatTree(builder: DioramaBuilder, floorY: number): void {
  const group = new THREE.Group();
  group.position.set(-2.65, floorY, 0.55);

  const rosewoodMat = builder.stdMat({ color: '#291512', roughness: 0.52 });
  const goldTrimMat = builder.stdMat({
    color: '#d9ac50',
    roughness: 0.3,
    metalness: 0.72,
  });

  // Carved dark rosewood pedestal stand
  const standH = 0.28;
  const topFrame = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.36, 0.34, 0.055, 8)),
    rosewoodMat,
  );
  topFrame.position.y = standH - 0.028;
  topFrame.castShadow = true;
  topFrame.receiveShadow = true;

  const lowerRing = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.28, 0.022, 8, 16)),
    rosewoodMat,
  );
  lowerRing.rotation.x = Math.PI / 2;
  lowerRing.position.y = 0.08;
  group.add(topFrame, lowerRing);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = new THREE.Mesh(
      builder.geo(
        createTaperedTubeGeometry(
          [
            new THREE.Vector3(Math.cos(a) * 0.28, standH - 0.04, Math.sin(a) * 0.28),
            new THREE.Vector3(Math.cos(a) * 0.33, standH * 0.55, Math.sin(a) * 0.33),
            new THREE.Vector3(Math.cos(a) * 0.27, 0.02, Math.sin(a) * 0.27),
          ],
          0.042,
          0.028,
          10,
          8,
        ),
      ),
      rosewoodMat,
    );
    leg.castShadow = true;
    group.add(leg);
  }

  // Glazed celadon-teal porcelain planter pot resting on stand top
  const potTex = createPorcelainPotTexture(builder);
  const potMat = builder.stdMat({
    map: potTex,
    roughness: 0.22,
    metalness: 0.12,
  });
  const potProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.21, 0.0),
    new THREE.Vector2(0.24, 0.06),
    new THREE.Vector2(0.31, 0.24),
    new THREE.Vector2(0.34, 0.36),
    new THREE.Vector2(0.37, 0.39),
    new THREE.Vector2(0.33, 0.41),
    new THREE.Vector2(0.28, 0.37),
    new THREE.Vector2(0.0, 0.34),
  ];
  const pot = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(potProfile, 24)), potMat);
  pot.position.y = standH;
  pot.castShadow = true;
  pot.receiveShadow = true;

  const soilMat = builder.stdMat({ color: '#2b1d14', roughness: 0.96 });
  const soil = new THREE.Mesh(
    builder.geo(new THREE.SphereGeometry(0.28, 16, 10)),
    soilMat,
  );
  soil.scale.set(1, 0.22, 1);
  soil.position.y = standH + 0.35;
  group.add(pot, soil);

  // Twisted woody trunk & branches via createTaperedTubeGeometry
  const barkMat = builder.stdMat({ color: '#4d3627', roughness: 0.88 });
  const trunkPts = [
    new THREE.Vector3(0, standH + 0.34, 0),
    new THREE.Vector3(-0.06, standH + 0.68, 0.04),
    new THREE.Vector3(0.07, standH + 1.06, -0.05),
    new THREE.Vector3(-0.02, standH + 1.38, 0.03),
  ];
  const trunk = new THREE.Mesh(
    builder.geo(createTaperedTubeGeometry(trunkPts, 0.075, 0.032, 16, 8)),
    barkMat,
  );
  trunk.castShadow = true;
  group.add(trunk);

  const branchSpecs = [
    [
      new THREE.Vector3(-0.03, standH + 0.86, 0.02),
      new THREE.Vector3(-0.26, standH + 1.12, 0.18),
      new THREE.Vector3(-0.42, standH + 1.32, 0.24),
    ],
    [
      new THREE.Vector3(0.05, standH + 0.98, -0.03),
      new THREE.Vector3(0.28, standH + 1.24, 0.16),
      new THREE.Vector3(0.45, standH + 1.44, 0.12),
    ],
    [
      new THREE.Vector3(0.04, standH + 1.12, -0.04),
      new THREE.Vector3(0.18, standH + 1.46, -0.24),
      new THREE.Vector3(0.26, standH + 1.72, -0.32),
    ],
    [
      new THREE.Vector3(-0.01, standH + 1.28, 0.02),
      new THREE.Vector3(-0.22, standH + 1.56, -0.18),
      new THREE.Vector3(-0.34, standH + 1.78, -0.24),
    ],
    [
      new THREE.Vector3(-0.02, standH + 1.36, 0.03),
      new THREE.Vector3(0.04, standH + 1.68, 0.14),
      new THREE.Vector3(0.08, standH + 1.92, 0.06),
    ],
  ];

  const crownAnchors: THREE.Vector3[] = [];
  for (const pts of branchSpecs) {
    const b = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(pts, 0.036, 0.012, 12, 7)),
      barkMat,
    );
    b.castShadow = true;
    group.add(b);
    crownAnchors.push(pts[1].clone(), pts[2].clone());
  }

  // Glossy green citrus leaf blades via InstancedMesh
  const rng = createRng(888168);
  const leafGeo = createLeafBladeGeometry(builder, 0.17, 0.085, 0.022);
  const leafMat = builder.stdMat({
    color: '#ffffff',
    roughness: 0.28,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });
  const leavesPerAnchor = 15;
  const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, crownAnchors.length * leavesPerAnchor);
  leafInst.castShadow = true;

  const leafPalette = [
    new THREE.Color('#2d6b34'),
    new THREE.Color('#3c823e'),
    new THREE.Color('#225929'),
    new THREE.Color('#4f9444'),
  ];
  const dummy = new THREE.Object3D();
  let lIdx = 0;
  for (const anchor of crownAnchors) {
    for (let k = 0; k < leavesPerAnchor; k++) {
      const a = rng() * Math.PI * 2;
      const r = 0.03 + rng() * 0.17;
      dummy.position.set(
        anchor.x + Math.cos(a) * r,
        anchor.y + (rng() - 0.35) * 0.18,
        anchor.z + Math.sin(a) * r,
      );
      dummy.rotation.set(
        (rng() - 0.5) * 0.9,
        a + (rng() - 0.5) * 0.8,
        (rng() - 0.5) * 0.6,
      );
      dummy.scale.setScalar(0.82 + rng() * 0.45);
      dummy.updateMatrix();
      leafInst.setMatrixAt(lIdx, dummy.matrix);
      leafInst.setColorAt(lIdx, leafPalette[lIdx % leafPalette.length]);
      lIdx++;
    }
  }
  leafInst.instanceMatrix.needsUpdate = true;
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
  group.add(leafInst);

  // Bright mini-tangerine / kumquat fruits with tiny dark-green calyx stems
  const fruitMat = builder.stdMat({
    color: '#f27813',
    emissive: '#6e2302',
    emissiveIntensity: 0.25,
    roughness: 0.32,
  });
  const calyxMat = builder.stdMat({ color: '#274d20', roughness: 0.7 });
  const fruitGeo = builder.geo(new THREE.SphereGeometry(0.056, 14, 12));
  const stemGeo = builder.geo(new THREE.CylinderGeometry(0.005, 0.007, 0.05, 6));
  const calyxGeo = builder.geo(new THREE.CylinderGeometry(0.022, 0.008, 0.012, 5));

  const fruitOffsets = [
    [-0.36, 1.24, 0.22], [-0.46, 1.36, 0.18], [-0.22, 1.18, 0.25],
    [0.34, 1.32, 0.18], [0.49, 1.4, 0.08], [0.22, 1.22, 0.16],
    [0.24, 1.62, -0.26], [0.34, 1.76, -0.24], [0.12, 1.52, -0.22],
    [-0.28, 1.66, -0.14], [-0.38, 1.74, -0.24], [-0.14, 1.56, -0.18],
    [0.04, 1.84, 0.12], [0.14, 1.9, 0.02], [-0.08, 1.82, 0.08],
    [-0.18, 1.42, 0.18], [0.18, 1.46, 0.22], [0.02, 1.62, 0.24],
    [-0.42, 1.48, 0.06], [0.42, 1.56, -0.05], [0.04, 1.72, -0.14],
  ];

  for (const [fx, fy, fz] of fruitOffsets) {
    const fGroup = new THREE.Group();
    fGroup.position.set(fx, standH + fy, fz);

    const fruit = new THREE.Mesh(fruitGeo, fruitMat);
    fruit.scale.set(1.0, 0.92, 1.0);
    fruit.castShadow = true;

    const calyx = new THREE.Mesh(calyxGeo, calyxMat);
    calyx.position.y = 0.05;
    const stem = new THREE.Mesh(stemGeo, calyxMat);
    stem.position.y = 0.075;

    fGroup.add(fruit, calyx, stem);
    group.add(fGroup);
  }

  // Three tiny miniature red blessing tags hanging from outer branches
  const tagMat = builder.stdMat({
    color: '#c91f1d',
    roughness: 0.45,
    side: THREE.DoubleSide,
  });
  const tagAnchors = [
    [-0.4, standH + 1.32, 0.26],
    [0.42, standH + 1.44, 0.14],
    [0.06, standH + 1.64, 0.2],
  ];
  for (let i = 0; i < tagAnchors.length; i++) {
    const [tx, ty, tz] = tagAnchors[i];
    const tagPivot = new THREE.Group();
    tagPivot.position.set(tx, ty, tz);

    const thread = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(0.003, 0.003, 0.09, 5)),
      goldTrimMat,
    );
    thread.position.y = -0.045;
    const tagCard = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(0.048, 0.092, 0.008)),
      tagMat,
    );
    tagCard.position.y = -0.135;
    tagCard.rotation.y = i * 0.9;
    tagPivot.add(thread, tagCard);
    group.add(tagPivot);
    builder.swayingObjects.push({
      mesh: tagPivot,
      phase: i * 1.3 + 0.4,
      amp: 0.09,
    });
  }

  builder.group.add(group);
}

function addTreasureTray(builder: DioramaBuilder, floorY: number): void {
  const trayGroup = new THREE.Group();
  trayGroup.position.set(2.45, floorY, 0.95);
  trayGroup.rotation.y = -0.35;

  const lacquerMat = builder.stdMat({
    color: '#210d0f',
    roughness: 0.24,
    metalness: 0.14,
  });
  const trayRimMat = builder.stdMat({
    color: '#8f1919',
    roughness: 0.34,
  });
  const goldTrimMat = builder.stdMat({
    color: '#e8bd5a',
    roughness: 0.25,
    metalness: 0.8,
  });

  // Low carved lacquer altar tray stand so offerings catch light cleanly
  const trayHeight = 0.16;
  const footGeo = builder.geo(new THREE.BoxGeometry(0.1, 0.1, 0.1));
  for (const sx of [-0.42, 0.42]) {
    for (const sz of [-0.28, 0.28]) {
      const foot = new THREE.Mesh(footGeo, lacquerMat);
      foot.position.set(sx, 0.05, sz);
      foot.castShadow = true;
      trayGroup.add(foot);
    }
  }

  const trayDeck = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(1.06, 0.055, 0.76)),
    lacquerMat,
  );
  trayDeck.position.y = trayHeight - 0.025;
  trayDeck.castShadow = true;
  trayDeck.receiveShadow = true;
  trayGroup.add(trayDeck);

  // Raised flared lacquer tray rim walls with gold edge trim
  const rimH = 0.055;
  const longRimGeo = builder.geo(new THREE.BoxGeometry(1.1, rimH, 0.036));
  const shortRimGeo = builder.geo(new THREE.BoxGeometry(0.036, rimH, 0.78));
  for (const rz of [-0.38, 0.38]) {
    const rim = new THREE.Mesh(longRimGeo, trayRimMat);
    rim.position.set(0, trayHeight + rimH * 0.4, rz);
    trayGroup.add(rim);
  }
  for (const rx of [-0.53, 0.53]) {
    const rim = new THREE.Mesh(shortRimGeo, trayRimMat);
    rim.position.set(rx, trayHeight + rimH * 0.4, 0);
    trayGroup.add(rim);
  }
  const trimStrip = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(1.08, 0.012, 0.77)),
    goldTrimMat,
  );
  trimStrip.position.y = trayHeight + 0.002;
  trayGroup.add(trimStrip);

  // Sculpted boat-shaped gold sycee ingots (*yuanbao*)
  const syceeGeo = createSyceeBowlGeometry(builder);
  const domeGeo = builder.geo(new THREE.SphereGeometry(0.058, 16, 12));
  const syceeMat = builder.stdMat({
    color: '#fad15e',
    emissive: '#6e4508',
    emissiveIntensity: 0.35,
    roughness: 0.2,
    metalness: 0.88,
  });

  const addSycee = (x: number, y: number, z: number, rotY: number, scale = 1): void => {
    const ingot = new THREE.Group();
    ingot.position.set(x, y, z);
    ingot.rotation.y = rotY;
    ingot.scale.setScalar(scale);

    const boat = new THREE.Mesh(syceeGeo, syceeMat);
    boat.castShadow = true;
    const dome = new THREE.Mesh(domeGeo, syceeMat);
    dome.scale.set(1.22, 0.64, 0.86);
    dome.position.y = 0.075;

    ingot.add(boat, dome);
    trayGroup.add(ingot);
  };

  // Stacked pyramid of 5 sculpted gold yuanbao ingots on the left side of the tray
  const surfaceY = trayHeight + 0.008;
  addSycee(-0.26, surfaceY, -0.13, 0.18, 0.92);
  addSycee(-0.24, surfaceY, 0.14, -0.14, 0.94);
  addSycee(-0.02, surfaceY, 0.01, 0.65, 0.9);
  addSycee(-0.22, surfaceY + 0.104, 0.01, 0.08, 0.88);
  addSycee(-0.1, surfaceY + 0.2, 0.01, -0.35, 0.84);

  // Embossed crimson hongbao envelopes with gold diamond Fu seals on right side of tray
  const hongbaoTex = createHongbaoTexture(builder);
  const hongbaoMat = builder.stdMat({
    map: hongbaoTex,
    roughness: 0.42,
    metalness: 0.12,
  });
  const envBackMat = builder.stdMat({ color: '#9c1418', roughness: 0.55 });
  const envGeo = builder.geo(new THREE.BoxGeometry(0.24, 0.014, 0.35));

  const flapShape = new THREE.Shape();
  flapShape.moveTo(-0.12, 0);
  flapShape.lineTo(0.12, 0);
  flapShape.lineTo(0, 0.095);
  flapShape.closePath();
  const flapGeo = builder.geo(
    new THREE.ExtrudeGeometry(flapShape, { depth: 0.006, bevelEnabled: false }),
  );
  flapGeo.rotateX(Math.PI / 2);

  const hongbaoPlacements = [
    { x: 0.23, y: surfaceY + 0.007, z: 0.07, ry: 0.12, rx: 0, rz: 0 },
    { x: 0.3, y: surfaceY + 0.022, z: -0.02, ry: -0.26, rx: 0, rz: 0.02 },
    { x: 0.32, y: surfaceY + 0.076, z: -0.18, ry: 0.15, rx: -0.44, rz: 0 },
  ];

  for (const hp of hongbaoPlacements) {
    const env = new THREE.Group();
    env.position.set(hp.x, hp.y, hp.z);
    env.rotation.set(hp.rx, hp.ry, hp.rz);

    const body = new THREE.Mesh(envGeo, [
      envBackMat,
      envBackMat,
      hongbaoMat,
      envBackMat,
      envBackMat,
      envBackMat,
    ]);
    body.castShadow = true;

    const flap = new THREE.Mesh(flapGeo, envBackMat);
    flap.position.set(0, 0.012, -0.175);

    const sealDot = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(0.022, 0.022, 0.004, 12)),
      goldTrimMat,
    );
    sealDot.position.set(0, 0.014, -0.082);

    env.add(body, flap, sealDot);
    trayGroup.add(env);
  }

  builder.group.add(trayGroup);
}

function addLunarFlankAccents(builder: DioramaBuilder, floorY: number): void {
  // Left flank (z ~ -0.95): Gilded bronze tripod cloud incense burner (xianglu)
  const censerGroup = new THREE.Group();
  censerGroup.position.set(-2.85, floorY, -0.95);

  const stoneMat = builder.stdMat({ color: '#695f5b', roughness: 0.88 });
  const bronzeMat = builder.stdMat({
    color: '#c9933b',
    roughness: 0.28,
    metalness: 0.82,
  });
  const ashMat = builder.stdMat({ color: '#9c968e', roughness: 0.95 });
  const stickMat = builder.stdMat({ color: '#b53924', roughness: 0.7 });
  const emberMat = builder.mat(new THREE.MeshBasicMaterial({ color: '#ff8f36' }));

  const stonePlinth = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.32, 0.36, 0.14, 12)),
    stoneMat,
  );
  stonePlinth.position.y = 0.07;
  stonePlinth.receiveShadow = true;
  stonePlinth.castShadow = true;
  censerGroup.add(stonePlinth);

  const bowlProfile = [
    new THREE.Vector2(0.0, 0.18),
    new THREE.Vector2(0.14, 0.19),
    new THREE.Vector2(0.24, 0.28),
    new THREE.Vector2(0.23, 0.42),
    new THREE.Vector2(0.17, 0.49),
    new THREE.Vector2(0.22, 0.54),
    new THREE.Vector2(0.19, 0.55),
    new THREE.Vector2(0.14, 0.48),
    new THREE.Vector2(0.0, 0.46),
  ];
  const bowl = new THREE.Mesh(
    builder.geo(new THREE.LatheGeometry(bowlProfile, 24)),
    bronzeMat,
  );
  bowl.position.y = 0.12;
  bowl.castShadow = true;
  censerGroup.add(bowl);

  // Three cabriole tripod legs connecting bowl bottom to stone plinth
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    const leg = new THREE.Mesh(
      builder.geo(
        createTaperedTubeGeometry(
          [
            new THREE.Vector3(Math.cos(a) * 0.16, 0.32, Math.sin(a) * 0.16),
            new THREE.Vector3(Math.cos(a) * 0.21, 0.22, Math.sin(a) * 0.21),
            new THREE.Vector3(Math.cos(a) * 0.17, 0.13, Math.sin(a) * 0.17),
          ],
          0.036,
          0.022,
          10,
          8,
        ),
      ),
      bronzeMat,
    );
    leg.castShadow = true;
    censerGroup.add(leg);
  }

  // Twin curved cloud-scroll handles on left & right of burner
  for (const hSide of [-1, 1]) {
    const handle = new THREE.Mesh(
      builder.geo(
        createTaperedTubeGeometry(
          [
            new THREE.Vector3(hSide * 0.22, 0.45, 0),
            new THREE.Vector3(hSide * 0.31, 0.53, 0),
            new THREE.Vector3(hSide * 0.27, 0.65, 0),
            new THREE.Vector3(hSide * 0.2, 0.61, 0),
          ],
          0.022,
          0.018,
          12,
          6,
        ),
      ),
      bronzeMat,
    );
    censerGroup.add(handle);
  }

  // Ash bed & three glowing joss incense sticks
  const ash = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.145, 0.145, 0.03, 16)),
    ashMat,
  );
  ash.position.y = 0.58;
  censerGroup.add(ash);

  const stickOffsets = [
    [0, 0],
    [-0.045, 0.025],
    [0.045, 0.02],
  ];
  const stickGeo = builder.geo(new THREE.CylinderGeometry(0.005, 0.005, 0.26, 6));
  const emberGeo = builder.geo(new THREE.SphereGeometry(0.009, 6, 6));
  for (let i = 0; i < stickOffsets.length; i++) {
    const [sx, sz] = stickOffsets[i];
    const stick = new THREE.Mesh(stickGeo, stickMat);
    stick.position.set(sx, 0.71, sz);
    stick.rotation.z = (i - 1) * 0.06;
    const tip = new THREE.Mesh(emberGeo, emberMat);
    tip.position.set(sx - (i - 1) * 0.008, 0.84, sz);
    censerGroup.add(stick, tip);
  }

  const censerLight = new THREE.PointLight('#ff9b3d', 0.55, 2.8, 1.8);
  censerLight.position.set(0, 0.78, 0);
  censerGroup.add(censerLight);
  builder.group.add(censerGroup);

  // Right flank (z ~ -0.95): Carved stone & gilded bronze hexagonal temple lantern
  const lanternPedestal = new THREE.Group();
  lanternPedestal.position.set(2.85, floorY, -0.95);

  const base = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.28, 0.34, 0.14, 6)),
    stoneMat,
  );
  base.position.y = 0.07;
  base.castShadow = true;

  const shaft = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.12, 0.15, 0.42, 6)),
    stoneMat,
  );
  shaft.position.y = 0.35;
  shaft.castShadow = true;

  const capTable = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.25, 0.14, 0.1, 6)),
    stoneMat,
  );
  capTable.position.y = 0.6;

  const glowMat = builder.stdMat({
    color: '#ffe099',
    emissive: '#ff952e',
    emissiveIntensity: 1.5,
    roughness: 0.35,
  });
  const chamber = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.13, 0.13, 0.24, 6)),
    glowMat,
  );
  chamber.position.y = 0.76;

  const cornerGeo = builder.geo(new THREE.BoxGeometry(0.032, 0.25, 0.032));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const corner = new THREE.Mesh(cornerGeo, bronzeMat);
    corner.position.set(Math.cos(a) * 0.15, 0.76, Math.sin(a) * 0.15);
    lanternPedestal.add(corner);
  }

  const pagodaRoofProfile = [
    new THREE.Vector2(0.0, 0.2),
    new THREE.Vector2(0.12, 0.13),
    new THREE.Vector2(0.28, 0.04),
    new THREE.Vector2(0.36, 0.06),
    new THREE.Vector2(0.31, 0.0),
  ];
  const roof = new THREE.Mesh(
    builder.geo(new THREE.LatheGeometry(pagodaRoofProfile, 6)),
    stoneMat,
  );
  roof.position.y = 0.88;
  roof.castShadow = true;

  const finial = new THREE.Mesh(
    builder.geo(new THREE.SphereGeometry(0.055, 10, 10)),
    bronzeMat,
  );
  finial.scale.set(1, 1.35, 1);
  finial.position.y = 1.1;

  const pLight = new THREE.PointLight('#ff9f45', 0.85, 3.8, 1.7);
  pLight.position.y = 0.76;

  lanternPedestal.add(base, shaft, capTable, chamber, roof, finial, pLight);
  builder.group.add(lanternPedestal);

  // Outer courtyard standing crane-post silk lanterns framing the wide wings
  const glowHaloTex = makeCanvasTexture(builder, 128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w * 0.48);
    g.addColorStop(0, 'rgba(255, 224, 150, 0.9)');
    g.addColorStop(0.45, 'rgba(255, 138, 60, 0.42)');
    g.addColorStop(1, 'rgba(255, 110, 30, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  const boostStandWarmth = (stand: THREE.Group): void => {
    stand.traverse((obj) => {
      if (obj instanceof THREE.PointLight) {
        obj.color.set('#ff8f40');
        obj.intensity = 2.15;
        obj.distance = 6.4;
        obj.decay = 1.45;
      } else if (
        obj instanceof THREE.Mesh &&
        obj.material instanceof THREE.MeshStandardMaterial &&
        obj.material.emissiveIntensity > 0.5
      ) {
        obj.material.emissive.set('#ff8438');
        obj.material.emissiveIntensity = 1.55;
      }
    });
    const lanternGroup = stand.children.find(
      (c) => c instanceof THREE.Group && c.children.some((g) => g instanceof THREE.PointLight),
    );
    if (lanternGroup) {
      const halo = new THREE.Sprite(
        builder.mat(
          new THREE.SpriteMaterial({
            map: glowHaloTex,
            color: '#ff9647',
            transparent: true,
            opacity: 0.48,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        ),
      );
      halo.scale.set(1.25, 1.4, 1);
      lanternGroup.add(halo);
    }
  };

  const leftStand = builder.addSilkLantern(-4.7, floorY, 0.45, {
    standHeight: 2.65,
    bodyColor: '#c9231d',
    glowColor: '#ff853b',
    radius: 0.23,
  });
  boostStandWarmth(leftStand);

  const rightStand = builder.addSilkLantern(4.7, floorY, 0.45, {
    standHeight: 2.65,
    bodyColor: '#c9231d',
    glowColor: '#ff853b',
    radius: 0.23,
  });
  rightStand.rotation.y = Math.PI;
  boostStandWarmth(rightStand);
}

function buildLunarNewYear(builder: DioramaBuilder, floorY: number): void {
  addLunarBackdropAndSkyLanterns(builder, floorY);
  addLunarArchwayPillars(builder, floorY);
  addKumquatTree(builder, floorY);
  addTreasureTray(builder, floorY);
  addLunarFlankAccents(builder, floorY);
}

/* -------------------------------------------------------------------------- */
/*  TANABATA · STAR CROSSING TEXTURES & SCULPTED GEOMETRY                     */
/* -------------------------------------------------------------------------- */

function createAmanogawaTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  return makeCanvasTexture(builder, 1024, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);

    const rng = createRng(77707);

    // Delicate silky Milky Way glow band (soft alpha so it never washes out behind jar)
    const vGrad = ctx.createLinearGradient(0, 0, 0, h);
    vGrad.addColorStop(0, 'rgba(34, 60, 136, 0)');
    vGrad.addColorStop(0.24, 'rgba(72, 118, 212, 0.08)');
    vGrad.addColorStop(0.42, 'rgba(138, 185, 248, 0.2)');
    vGrad.addColorStop(0.5, 'rgba(196, 222, 255, 0.26)');
    vGrad.addColorStop(0.58, 'rgba(138, 185, 248, 0.2)');
    vGrad.addColorStop(0.76, 'rgba(72, 118, 212, 0.08)');
    vGrad.addColorStop(1, 'rgba(34, 60, 136, 0)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle elongated cosmic nebula wisps stretched along the stream (no circular blotches)
    for (let i = 0; i < 65; i++) {
      const cx = rng() * w;
      const cy = h * 0.5 + (rng() - 0.5) * h * 0.34;
      const rx = 44 + rng() * 90;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((rng() - 0.5) * 0.16);
      ctx.scale(1, 0.26);
      const rad = ctx.createRadialGradient(0, 0, 4, 0, 0, rx);
      const tint = i % 3 === 0 ? '195, 218, 255' : i % 3 === 1 ? '138, 184, 255' : '216, 206, 255';
      rad.addColorStop(0, `rgba(${tint}, ${0.03 + rng() * 0.045})`);
      rad.addColorStop(1, 'rgba(140, 180, 255, 0)');
      ctx.fillStyle = rad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Subtle dark interstellar dust rift meandering down the middle of Amanogawa
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 36; i++) {
      const rx = (i / 35) * w;
      const ry = h * 0.5 + Math.sin(i * 0.45) * h * 0.055 + (rng() - 0.5) * 14;
      const radR = 26 + rng() * 32;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.scale(1.6, 0.35);
      const rGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, radR);
      rGrad.addColorStop(0, 'rgba(0, 0, 0, 0.28)');
      rGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = rGrad;
      ctx.beginPath();
      ctx.arc(0, 0, radR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Soft longitudinal fade at left & right edges so there is no hard ribbon cut
    const hMask = ctx.createLinearGradient(0, 0, w, 0);
    hMask.addColorStop(0, 'rgba(0, 0, 0, 1)');
    hMask.addColorStop(0.14, 'rgba(0, 0, 0, 0)');
    hMask.addColorStop(0.86, 'rgba(0, 0, 0, 0)');
    hMask.addColorStop(1, 'rgba(0, 0, 0, 1)');
    ctx.fillStyle = hMask;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
  });
}

function createStarFlareTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  return makeCanvasTexture(builder, 256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;

    // Soft circular core halo
    const rad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 118);
    rad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    rad.addColorStop(0.14, 'rgba(235, 245, 255, 0.85)');
    rad.addColorStop(0.4, 'rgba(170, 210, 255, 0.28)');
    rad.addColorStop(1, 'rgba(120, 170, 255, 0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, w, h);

    // Sharp 4-point diffraction spikes
    const drawSpike = (angle: number, len: number, thick: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      const g = ctx.createLinearGradient(-len, 0, len, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.38, 'rgba(235,245,255,0.48)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.98)');
      g.addColorStop(0.62, 'rgba(235,245,255,0.48)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-len, 0);
      ctx.quadraticCurveTo(0, -thick, len, 0);
      ctx.quadraticCurveTo(0, thick, -len, 0);
      ctx.fill();
      ctx.restore();
    };
    drawSpike(0, 124, 5.5);
    drawSpike(Math.PI / 2, 124, 5.5);
    drawSpike(Math.PI / 4, 54, 2.5);
    drawSpike(-Math.PI / 4, 54, 2.5);
  });
}

function createBambooStalkTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  return makeCanvasTexture(builder, 128, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#366334');
    grad.addColorStop(0.45, '#598f4d');
    grad.addColorStop(1, '#31592f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const rng = createRng(7071);
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(130, 185, 108, 0.22)' : 'rgba(28, 56, 26, 0.24)';
      ctx.fillRect(rng() * w, 0, 1.2 + rng() * 2, h);
    }
  });
}

function createTanzakuTexture(
  builder: DioramaBuilder,
  baseColor: string,
  borderColor: string,
  seed: number,
): THREE.CanvasTexture {
  return makeCanvasTexture(builder, 128, 384, (ctx, w, h) => {
    const rng = createRng(seed);
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, w, h);

    // Subtle washi fiber flecks
    for (let i = 0; i < 110; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(20,25,45,0.08)';
      ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 6, 1.5);
    }

    // Gold/silver frame border
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    // Top circular eyelet ring + dark puncture dot
    ctx.fillStyle = '#e8cf7d';
    ctx.beginPath();
    ctx.arc(w / 2, 34, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#141a2b';
    ctx.beginPath();
    ctx.arc(w / 2, 34, 6.5, 0, Math.PI * 2);
    ctx.fill();

    // Subtle vertical ink calligraphy brush strokes down the strip
    ctx.strokeStyle = 'rgba(22, 20, 32, 0.72)';
    ctx.lineCap = 'round';
    let cy = 84;
    for (let g = 0; g < 4; g++) {
      const gx = w / 2 + (rng() - 0.5) * 8;
      ctx.lineWidth = 3.5 + rng() * 2;
      ctx.beginPath();
      ctx.moveTo(gx - 12, cy);
      ctx.quadraticCurveTo(gx, cy - 3, gx + 12, cy + 2);
      ctx.moveTo(gx, cy - 10);
      ctx.lineTo(gx - 2, cy + 26);
      if (g % 2 === 0) {
        ctx.moveTo(gx - 10, cy + 12);
        ctx.lineTo(gx + 11, cy + 12);
      } else {
        ctx.moveTo(gx - 9, cy + 16);
        ctx.quadraticCurveTo(gx + 6, cy + 8, gx + 12, cy + 24);
      }
      ctx.stroke();
      cy += 64;
    }
  });
}

function createShojiLatticeTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  return makeCanvasTexture(builder, 128, 192, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w / 2, h * 0.55, 8, w / 2, h * 0.55, w * 0.75);
    grad.addColorStop(0, '#fff5d4');
    grad.addColorStop(0.55, '#ffd485');
    grad.addColorStop(1, '#e09d46');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Crisp dark cedar kumiko lattice bars
    ctx.strokeStyle = '#2d1c14';
    ctx.lineWidth = 5;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.lineWidth = 3.5;
    for (let x = w / 3; x < w - 4; x += w / 3) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = h / 4; y < h - 4; y += h / 4) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  });
}

function createWaterRippleTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  return makeCanvasTexture(builder, 256, 128, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0f1c3a');
    grad.addColorStop(0.5, '#19305e');
    grad.addColorStop(1, '#0f1c3a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const rng = createRng(4049);
    ctx.strokeStyle = 'rgba(155, 200, 255, 0.3)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 36; i++) {
      const rx = rng() * w;
      const ry = 14 + rng() * (h - 28);
      const len = 18 + rng() * 38;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.quadraticCurveTo(rx + len * 0.5, ry + (rng() - 0.5) * 6, rx + len, ry);
      ctx.stroke();
    }
  });
}

/**
 * Builds an unmistakable faceted folded origami paper crane (*orizuru*) geometry.
 */
function createOrigamiCraneGeometry(builder: DioramaBuilder): THREE.BufferGeometry {
  const verts = [
    // 0: center top pyramid peak (attachment point)
    0, 0.04, 0,
    // 1: bottom keel
    0, -0.028, 0,
    // 2: front chest
    0, 0.002, 0.048,
    // 3: back hip
    0, 0.002, -0.048,
    // 4: left body edge
    -0.022, 0.006, 0,
    // 5: right body edge
    0.022, 0.006, 0,
    // 6: left wing root front
    -0.018, 0.008, 0.036,
    // 7: left wing root back
    -0.018, 0.008, -0.034,
    // 8: left wing tip
    -0.155, 0.068, -0.014,
    // 9: right wing root front
    0.018, 0.008, 0.036,
    // 10: right wing root back
    0.018, 0.008, -0.034,
    // 11: right wing tip
    0.155, 0.068, -0.014,
    // 12: neck base left
    -0.011, 0.002, 0.042,
    // 13: neck base right
    0.011, 0.002, 0.042,
    // 14: neck crown
    0, 0.098, 0.09,
    // 15: head cheek left
    -0.007, 0.088, 0.095,
    // 16: head cheek right
    0.007, 0.088, 0.095,
    // 17: beak tip
    0, 0.072, 0.132,
    // 18: tail base left
    -0.011, 0.002, -0.042,
    // 19: tail base right
    0.011, 0.002, -0.042,
    // 20: tail tip
    0, 0.094, -0.108,
  ];

  const indices = [
    // Central origami dorsal pyramid + keel
    0, 2, 4,
    0, 4, 3,
    0, 3, 5,
    0, 5, 2,
    1, 4, 2,
    1, 3, 4,
    1, 5, 3,
    1, 2, 5,
    // Left & right swept triangular wings
    6, 8, 7,
    6, 4, 8,
    7, 8, 4,
    9, 10, 11,
    9, 11, 5,
    10, 5, 11,
    // Folded neck & head/beak
    12, 14, 13,
    12, 15, 14,
    13, 14, 16,
    15, 17, 14,
    14, 17, 16,
    15, 16, 17,
    // Folded tail
    18, 19, 20,
    18, 20, 3,
    19, 3, 20,
  ];

  const geo = builder.geo(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/* -------------------------------------------------------------------------- */
/*  TANABATA SUB-BUILDERS                                                     */
/* -------------------------------------------------------------------------- */

function addAmanogawaSky(builder: DioramaBuilder): void {
  const skyGroup = new THREE.Group();

  // Diagonal Amanogawa (Milky Way) nebula ribbon sweeping behind upper backdrop
  // Passes diagonally from lower-left (-13, 2.2) through (0, 5.4) to upper-right (+13, 8.6)
  const riverAngle = Math.atan2(6.4, 26.0);
  const nebulaTex = createAmanogawaTexture(builder);

  const buildArcRibbon = (width: number, height: number, opacity: number, zCenter: number) => {
    const geo = builder.geo(new THREE.PlaneGeometry(width, height, 28, 6));
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = -Math.pow(vx / (width * 0.5), 2) * 2.4;
      pos.setXYZ(i, vx, vy, vz);
    }
    geo.computeVertexNormals();

    const mat = builder.mat(
      new THREE.MeshBasicMaterial({
        map: nebulaTex,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
        side: THREE.DoubleSide,
      }),
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 5.4, zCenter);
    mesh.rotation.z = riverAngle;
    mesh.renderOrder = -2;
    return mesh;
  };

  skyGroup.add(buildArcRibbon(34, 6.4, 0.44, -16.4));
  skyGroup.add(buildArcRibbon(30, 3.0, 0.28, -16.1));

  // Fine dusty twinkling starfield along the diagonal Milky Way + wider night sky
  const starCount = 760;
  const starPos = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const starSizes = new Float32Array(starCount);
  const starPhases = new Float32Array(starCount);

  const rng = createRng(7072026);
  const palette = [
    new THREE.Color('#eef5ff'),
    new THREE.Color('#9fc7ff'),
    new THREE.Color('#ffe5a8'),
    new THREE.Color('#d2c2ff'),
  ];

  for (let i = 0; i < starCount; i++) {
    const inRiver = i < 580;
    let sx: number;
    let sy: number;
    let sz: number;

    if (inRiver) {
      const along = (rng() - 0.5) * 28.0;
      const across = ((rng() + rng() + rng()) / 3 - 0.5) * 4.4;
      const cosA = Math.cos(riverAngle);
      const sinA = Math.sin(riverAngle);
      sx = along * cosA - across * sinA;
      sy = 5.4 + along * sinA + across * cosA;
      sz = -15.8 - (along * along) * 0.012 + (rng() - 0.5) * 1.4;
    } else {
      sx = (rng() - 0.5) * 32;
      sy = 1.4 + rng() * 9.5;
      sz = -15.0 - rng() * 4.5;
    }

    starPos[i * 3] = sx;
    starPos[i * 3 + 1] = sy;
    starPos[i * 3 + 2] = sz;

    const col = palette[Math.floor(rng() * palette.length)];
    starColors[i * 3] = col.r;
    starColors[i * 3 + 1] = col.g;
    starColors[i * 3 + 2] = col.b;

    const tierRoll = rng();
    if (tierRoll < 0.84) {
      starSizes[i] = 1.6 + rng() * 1.8;
    } else if (tierRoll < 0.97) {
      starSizes[i] = 3.4 + rng() * 2.2;
    } else {
      starSizes[i] = 5.6 + rng() * 2.4;
    }
    starPhases[i] = rng() * Math.PI * 2;
  }

  const starGeo = builder.geo(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1));

  const starShader = builder.mat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      vertexColors: true,
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        attribute float aSize;
        attribute float aPhase;
        uniform float uTime;
        varying vec3 vColor;
        varying float vTwinkle;
        void main() {
          vColor = color;
          float tw = 0.62 + 0.38 * sin(uTime * 2.2 + aPhase);
          vTwinkle = tw;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          float px = aSize * (0.85 + 0.25 * tw) * (14.0 / max(1.0, -mvPosition.z));
          gl_PointSize = clamp(px, 1.4, 7.5);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vTwinkle;
        void main() {
          vec2 uv = gl_PointCoord - vec2(0.5);
          float d = length(uv);
          if (d > 0.5) discard;
          float core = exp(-d * d * 72.0);
          float halo = exp(-d * d * 18.0) * 0.16;
          float mask = smoothstep(0.5, 0.28, d);
          gl_FragColor = vec4(vColor, (core + halo) * mask * vTwinkle * 0.88);
        }
      `,
    }),
  );
  builder.shaderMaterials.push(starShader);

  const stars = new THREE.Points(starGeo, starShader);
  stars.renderOrder = -1;
  skyGroup.add(stars);

  // Two extra-bright hero stars: Vega (Orihime) & Altair (Hikoboshi) on opposite banks
  // Positioned cleanly outside the glass jar silhouette projection at z ~ -15
  const flareTex = createStarFlareTexture(builder);
  const addHeroStar = (
    x: number,
    y: number,
    z: number,
    coreHex: string,
    flareHex: string,
    flareScale: number,
    phase: number,
  ) => {
    const hero = new THREE.Group();
    hero.position.set(x, y, z);

    const core = new THREE.Mesh(
      builder.geo(new THREE.SphereGeometry(0.085, 16, 12)),
      builder.mat(new THREE.MeshBasicMaterial({ color: coreHex, fog: false })),
    );
    const flare = new THREE.Sprite(
      builder.mat(
        new THREE.SpriteMaterial({
          map: flareTex,
          color: flareHex,
          transparent: true,
          opacity: 0.94,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        }),
      ),
    );
    flare.scale.set(flareScale, flareScale, 1);

    const outerGlow = new THREE.Sprite(
      builder.mat(
        new THREE.SpriteMaterial({
          map: flareTex,
          color: flareHex,
          transparent: true,
          opacity: 0.24,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        }),
      ),
    );
    outerGlow.scale.set(flareScale * 1.4, flareScale * 1.4, 1);

    hero.add(core, flare, outerGlow);
    skyGroup.add(hero);
    builder.floatingObjects.push({
      mesh: hero,
      phase,
      ampY: 0.05,
      speed: 1.4,
      baseY: y,
    });
  };

  // Orihime (Vega): brilliant sapphire-white star above-left of the river
  addHeroStar(-4.85, 6.75, -15.0, '#ffffff', '#94ccff', 1.9, 0.2);
  // Hikoboshi (Altair): luminous warm ivory-gold star below-right across the river
  addHeroStar(4.75, 4.35, -15.0, '#fff9e6', '#ffd98a', 1.8, 2.4);

  builder.group.add(skyGroup);
}

function addAndonLantern(
  builder: DioramaBuilder,
  x: number,
  floorY: number,
  z: number,
  shojiTex: THREE.CanvasTexture,
  scale = 1,
  withLight = true,
): void {
  const andon = new THREE.Group();
  andon.position.set(x, floorY, z);
  andon.scale.setScalar(scale);

  const cedarMat = builder.stdMat({ color: '#2b1b14', roughness: 0.72 });
  const shojiMat = builder.stdMat({
    map: shojiTex,
    emissive: '#ffb84d',
    emissiveMap: shojiTex,
    emissiveIntensity: 0.85,
    roughness: 0.65,
  });

  // Base platform & 4 corner feet
  const basePlate = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.32, 0.036, 0.32)),
    cedarMat,
  );
  basePlate.position.y = 0.036;
  basePlate.castShadow = true;

  const footGeo = builder.geo(new THREE.BoxGeometry(0.048, 0.024, 0.048));
  const postGeo = builder.geo(new THREE.BoxGeometry(0.028, 0.44, 0.028));
  for (const px of [-0.125, 0.125]) {
    for (const pz of [-0.125, 0.125]) {
      const foot = new THREE.Mesh(footGeo, cedarMat);
      foot.position.set(px, 0.012, pz);
      const post = new THREE.Mesh(postGeo, cedarMat);
      post.position.set(px, 0.27, pz);
      andon.add(foot, post);
    }
  }

  // Translucent lattice paper shade core
  const shade = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.23, 0.38, 0.23)),
    shojiMat,
  );
  shade.position.y = 0.265;

  // Top frame & gently sloped pyramidal cedar cap roof
  const topFrame = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.3, 0.03, 0.3)),
    cedarMat,
  );
  topFrame.position.y = 0.485;

  const roofCap = new THREE.Mesh(
    builder.geo(new THREE.ConeGeometry(0.24, 0.085, 4)),
    cedarMat,
  );
  roofCap.rotation.y = Math.PI / 4;
  roofCap.position.y = 0.54;

  const finial = new THREE.Mesh(
    builder.geo(new THREE.SphereGeometry(0.022, 8, 8)),
    cedarMat,
  );
  finial.position.y = 0.59;

  andon.add(basePlate, shade, topFrame, roofCap, finial);

  if (withLight) {
    const light = new THREE.PointLight('#ffc46b', 0.8, 3.6, 1.7);
    light.position.y = 0.28;
    andon.add(light);
  }

  builder.group.add(andon);
}

function addTanabataGardenAndBridge(builder: DioramaBuilder, floorY: number): void {
  builder.addGroundStage(floorY, 'flagstone', '#141d38', '#1e2c52', '#6e96d9', 12.5);
  builder.addHorizonRidge(floorY, '#0d142a', 18.5, 0.7, 2.4, 12);

  // Winding celestial stream curving behind the plinth (r >= 3.2 everywhere)
  const streamPts = [
    new THREE.Vector3(-7.6, 0, -2.5),
    new THREE.Vector3(-4.4, 0, -3.55),
    new THREE.Vector3(-1.85, 0, -4.15),
    new THREE.Vector3(0.4, 0, -4.3),
    new THREE.Vector3(2.6, 0, -3.75),
    new THREE.Vector3(5.2, 0, -3.1),
    new THREE.Vector3(8.2, 0, -2.35),
  ];
  const streamCurve = new THREE.CatmullRomCurve3(streamPts);
  const segs = 48;
  const streamPos: number[] = [];
  const streamUvs: number[] = [];
  const streamIdx: number[] = [];
  const streamHalfW = 0.68;

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = streamCurve.getPointAt(t);
    const tan = streamCurve.getTangentAt(t);
    const perpX = -tan.z;
    const perpZ = tan.x;
    const wMod = streamHalfW * (0.9 + 0.18 * Math.sin(t * Math.PI * 3));

    streamPos.push(p.x - perpX * wMod, floorY + 0.014, p.z - perpZ * wMod);
    streamPos.push(p.x + perpX * wMod, floorY + 0.014, p.z + perpZ * wMod);
    streamUvs.push(t * 4, 0);
    streamUvs.push(t * 4, 1);
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    // Wind CCW viewed from +Y so stream normals point upward (+Y) and never backface-cull.
    streamIdx.push(a, b, c);
    streamIdx.push(b, d, c);
  }

  const streamGeo = builder.geo(new THREE.BufferGeometry());
  streamGeo.setAttribute('position', new THREE.Float32BufferAttribute(streamPos, 3));
  streamGeo.setAttribute('uv', new THREE.Float32BufferAttribute(streamUvs, 2));
  streamGeo.setIndex(streamIdx);
  streamGeo.computeVertexNormals();

  const waterTex = createWaterRippleTexture(builder);
  waterTex.wrapS = THREE.RepeatWrapping;
  waterTex.wrapT = THREE.ClampToEdgeWrapping;
  const waterMat = builder.stdMat({
    map: waterTex,
    roughness: 0.1,
    metalness: 0.58,
    emissive: '#1d3669',
    emissiveIntensity: 0.35,
  });
  const streamMesh = new THREE.Mesh(streamGeo, waterMat);
  streamMesh.name = 'tanabata-celestial-stream';
  streamMesh.receiveShadow = true;
  builder.group.add(streamMesh);

  // Smooth river bank pebbles lining both edges of the stream (InstancedMesh)
  const rng = createRng(9917);
  const pebbleGeo = builder.geo(new THREE.DodecahedronGeometry(0.14, 1));
  const pebbleMat = builder.stdMat({ color: '#45516e', roughness: 0.85 });
  const pebbleCount = 72;
  const pebbles = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCount);
  pebbles.receiveShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < pebbleCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const t = (Math.floor(i / 2) + 0.5) / (pebbleCount / 2);
    const p = streamCurve.getPointAt(t);
    const tan = streamCurve.getTangentAt(t);
    const perpX = -tan.z;
    const perpZ = tan.x;
    const offset = side * (streamHalfW + 0.08 + rng() * 0.12);

    dummy.position.set(p.x + perpX * offset, floorY + 0.03, p.z + perpZ * offset);
    dummy.rotation.set(rng() * 0.4, rng() * Math.PI * 2, rng() * 0.4);
    dummy.scale.set(1.1 + rng() * 0.7, 0.42 + rng() * 0.25, 0.85 + rng() * 0.6);
    dummy.updateMatrix();
    pebbles.setMatrixAt(i, dummy.matrix);
  }
  pebbles.instanceMatrix.needsUpdate = true;
  builder.group.add(pebbles);

  // Sculpted dark-wood arched drum garden bridge (taiko-bashi) spanning the stream
  // Placed at x = -2.1, z = -3.95 so its arched silhouette is cleanly visible beside the jar!
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(-2.05, floorY, -4.05);
  bridgeGroup.rotation.y = 0.24;

  const bridgeWoodMat = builder.stdMat({ color: '#2b1b16', roughness: 0.62 });
  const deckWoodMat = builder.stdMat({ color: '#3b261e', roughness: 0.72 });
  const brassMat = builder.stdMat({
    color: '#d9b15f',
    roughness: 0.26,
    metalness: 0.78,
  });

  const bridgeSpan = 2.05;
  const bridgeHalfW = 0.46;
  const archH = 0.56;
  const archY = (x: number): number => {
    const u = Math.max(-1, Math.min(1, x / (bridgeSpan * 0.5)));
    return Math.max(0, (1 - u * u) * archH);
  };

  // Arched side stringer beams
  for (const sz of [-bridgeHalfW, bridgeHalfW]) {
    const beamPts: THREE.Vector3[] = [];
    for (let s = 0; s <= 12; s++) {
      const bx = THREE.MathUtils.lerp(-bridgeSpan * 0.5, bridgeSpan * 0.5, s / 12);
      beamPts.push(new THREE.Vector3(bx, archY(bx) + 0.05, sz));
    }
    const stringer = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(beamPts, 0.045, 0.045, 18, 8)),
      bridgeWoodMat,
    );
    stringer.castShadow = true;
    bridgeGroup.add(stringer);
  }

  // Stepped individual timber deck planks across the arch
  const plankGeo = builder.geo(new THREE.BoxGeometry(0.11, 0.036, bridgeHalfW * 2.04));
  const plankCount = 15;
  for (let i = 0; i < plankCount; i++) {
    const u = (i / (plankCount - 1)) * 2 - 1;
    const px = u * bridgeSpan * 0.48;
    const py = archY(px) + 0.07;
    const slope = (-2 * u * archH) / (bridgeSpan * 0.5);
    const plank = new THREE.Mesh(plankGeo, deckWoodMat);
    plank.position.set(px, py, 0);
    plank.rotation.z = Math.atan(slope);
    plank.castShadow = true;
    plank.receiveShadow = true;
    bridgeGroup.add(plank);
  }

  // Timber handrail posts with brass giboshi onion finials + curved railings
  const postGeo = builder.geo(new THREE.BoxGeometry(0.05, 0.46, 0.05));
  const giboshiProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.034, 0),
    new THREE.Vector2(0.038, 0.025),
    new THREE.Vector2(0.028, 0.055),
    new THREE.Vector2(0.008, 0.082),
    new THREE.Vector2(0, 0.092),
  ];
  const giboshiGeo = builder.geo(new THREE.LatheGeometry(giboshiProfile, 12));

  for (const sz of [-bridgeHalfW, bridgeHalfW]) {
    const railPts: THREE.Vector3[] = [];
    for (let p = 0; p <= 4; p++) {
      const u = (p / 4) * 2 - 1;
      const px = u * bridgeSpan * 0.48;
      const basePy = archY(px) + 0.06;
      const post = new THREE.Mesh(postGeo, bridgeWoodMat);
      post.position.set(px, basePy + 0.22, sz);
      post.castShadow = true;
      bridgeGroup.add(post);

      if (p === 0 || p === 2 || p === 4) {
        const finial = new THREE.Mesh(giboshiGeo, brassMat);
        finial.position.set(px, basePy + 0.45, sz);
        bridgeGroup.add(finial);
      }
      railPts.push(new THREE.Vector3(px, basePy + 0.4, sz));
    }
    const rail = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(railPts, 0.024, 0.024, 16, 6)),
      bridgeWoodMat,
    );
    bridgeGroup.add(rail);
  }

  // Abutment stone slabs grounding bridge ends cleanly at floorY
  const abutGeo = builder.geo(new THREE.BoxGeometry(0.28, 0.09, bridgeHalfW * 2.2));
  for (const sx of [-bridgeSpan * 0.5, bridgeSpan * 0.5]) {
    const abut = new THREE.Mesh(abutGeo, pebbleMat);
    abut.position.set(sx, 0.035, 0);
    bridgeGroup.add(abut);
  }
  builder.group.add(bridgeGroup);

  // Flat natural slate stepping stones (tobi-ishi) curving across the right stream bank
  const stoneSlabGeo = builder.geo(new THREE.CylinderGeometry(0.26, 0.29, 0.075, 7));
  const stepMat = builder.stdMat({ color: '#4d5873', roughness: 0.88 });
  const steppingCoords = [
    [1.65, -3.55, 1.0],
    [2.15, -3.95, 0.92],
    [2.65, -3.72, 1.05],
    [3.12, -3.35, 0.88],
    [3.42, -2.85, 0.96],
  ];
  for (let i = 0; i < steppingCoords.length; i++) {
    const [sx, sz, sc] = steppingCoords[i];
    const st = new THREE.Mesh(stoneSlabGeo, stepMat);
    st.position.set(sx, floorY + 0.036, sz);
    st.rotation.y = i * 0.7;
    st.scale.set(sc * 1.15, 1, sc * 0.85);
    st.receiveShadow = true;
    builder.group.add(st);
  }

  // Traditional mossy Japanese Tōrō stone garden lantern on the stream bank
  builder.addJapaneseStoneLantern(3.45, floorY, -3.75, 0.88);

  // Floating tōrō nagashi paper water-lanterns drifting gently on the stream
  const floatWoodMat = builder.stdMat({ color: '#382218', roughness: 0.78 });
  const floatPaperMat = builder.stdMat({
    color: '#fff2cf',
    emissive: '#ffbc5e',
    emissiveIntensity: 1.4,
    roughness: 0.5,
  });
  const floatTs = [0.46, 0.54, 0.74];
  for (let i = 0; i < floatTs.length; i++) {
    const p = streamCurve.getPointAt(floatTs[i]);
    const wl = new THREE.Group();
    const yBase = floorY + 0.025;
    wl.position.set(p.x, yBase, p.z);

    const raft = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(0.18, 0.018, 0.18)),
      floatWoodMat,
    );
    const shade = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(0.12, 0.14, 0.12)),
      floatPaperMat,
    );
    shade.position.y = 0.075;
    wl.add(raft, shade);
    builder.group.add(wl);
    builder.floatingObjects.push({
      mesh: wl,
      phase: i * 1.8,
      ampY: 0.008,
      speed: 1.5,
      baseY: yBase,
      spinY: 0.15,
    });
  }

  // Warm glowing square paper *andon* ground lanterns along garden path
  const shojiTex = createShojiLatticeTexture(builder);
  addAndonLantern(builder, -2.55, floorY, 1.35, shojiTex, 1.0, true);
  addAndonLantern(builder, 2.55, floorY, -2.45, shojiTex, 0.92, true);
  addAndonLantern(builder, -0.95, floorY, -3.1, shojiTex, 0.86, true);
  addAndonLantern(builder, 2.85, floorY, 1.65, shojiTex, 0.88, false);
}

function addFukinagashiOrnament(
  builder: DioramaBuilder,
  parent: THREE.Group,
  attachPos: THREE.Vector3,
  streamerColors: string[],
  phase: number,
): void {
  const pivot = new THREE.Group();
  pivot.position.copy(attachPos);

  const cordMat = builder.stdMat({ color: '#e6cf8e', roughness: 0.55 });
  const cord = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.004, 0.004, 0.18, 6)),
    cordMat,
  );
  cord.position.y = -0.09;
  pivot.add(cord);

  // Woven kusudama rosette ball
  const ballY = -0.28;
  const ballMat = builder.stdMat({
    color: streamerColors[0],
    emissive: streamerColors[0],
    emissiveIntensity: 0.18,
    roughness: 0.42,
    flatShading: true,
  });
  const kusudama = new THREE.Mesh(
    builder.geo(new THREE.IcosahedronGeometry(0.115, 1)),
    ballMat,
  );
  kusudama.position.y = ballY;

  const goldRing = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.118, 0.014, 8, 18)),
    builder.stdMat({ color: '#f0c967', roughness: 0.28, metalness: 0.72 }),
  );
  goldRing.rotation.x = Math.PI / 2;
  goldRing.position.y = ballY;
  pivot.add(kusudama, goldRing);

  // 6 flowing colorful ruffled paper streamers hanging down from bottom collar
  const ribbonCount = 6;
  for (let i = 0; i < ribbonCount; i++) {
    const angle = (i / ribbonCount) * Math.PI * 2;
    const len = 0.68 + (i % 2) * 0.14;
    const segsY = 12;
    const geo = builder.geo(new THREE.PlaneGeometry(0.056, len, 1, segsY));
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < pos.count; v++) {
      const py = pos.getY(v);
      const t = 0.5 - py / len; // 0 at top, 1 at bottom tip
      const taper = 1 - t * 0.35;
      const waveZ = Math.sin(t * Math.PI * 3 + i * 1.1) * 0.025 * t;
      pos.setXYZ(v, pos.getX(v) * taper, py - len * 0.5, waveZ);
    }
    geo.computeVertexNormals();

    const rMat = builder.stdMat({
      color: streamerColors[i % streamerColors.length],
      emissive: streamerColors[i % streamerColors.length],
      emissiveIntensity: 0.16,
      roughness: 0.55,
      side: THREE.DoubleSide,
    });
    const ribbonPivot = new THREE.Group();
    ribbonPivot.position.set(
      Math.cos(angle) * 0.068,
      ballY - 0.08,
      Math.sin(angle) * 0.068,
    );
    ribbonPivot.rotation.y = -angle;

    const ribbon = new THREE.Mesh(geo, rMat);
    ribbonPivot.add(ribbon);
    pivot.add(ribbonPivot);

    builder.swayingObjects.push({
      mesh: ribbonPivot,
      phase: phase + i * 0.65,
      amp: 0.085,
      axis: i % 2 === 0 ? 'z' : 'x',
    });
  }

  parent.add(pivot);
  builder.swayingObjects.push({
    mesh: pivot,
    phase,
    amp: 0.045,
    axis: 'z',
  });
}

function addBambooGroveSide(
  builder: DioramaBuilder,
  floorY: number,
  side: -1 | 1,
): void {
  const groveGroup = new THREE.Group();
  const rng = createRng(side === -1 ? 11707 : 22707);

  const stalkTex = createBambooStalkTexture(builder);
  const stalkMat = builder.stdMat({ map: stalkTex, roughness: 0.58 });
  const nodeMat = builder.stdMat({ color: '#70a859', roughness: 0.52 });
  const twigMat = builder.stdMat({ color: '#45753d', roughness: 0.65 });

  // Bamboo stalk bases within x ~ ±3.2..±4.8, curving gently inward high up
  const stalkConfigs = [
    { x: side * 3.35, z: 0.55, h: 3.45, leanX: -side * 0.36, leanZ: 0.12, r: 0.062 },
    { x: side * 3.65, z: -0.35, h: 4.15, leanX: -side * 0.45, leanZ: -0.08, r: 0.068 },
    { x: side * 3.95, z: 0.15, h: 4.55, leanX: -side * 0.52, leanZ: 0.08, r: 0.072 },
    { x: side * 4.25, z: -0.95, h: 4.8, leanX: -side * 0.42, leanZ: -0.14, r: 0.075 },
    { x: side * 3.45, z: -1.55, h: 3.9, leanX: -side * 0.34, leanZ: 0.16, r: 0.064 },
    { x: side * 4.55, z: 0.72, h: 3.7, leanX: -side * 0.38, leanZ: -0.05, r: 0.06 },
    { x: side * 4.65, z: -2.05, h: 4.45, leanX: -side * 0.28, leanZ: 0.14, r: 0.068 },
  ];

  // Shared geometries for bamboo node rings, leaf blades, and hanging decorations
  const unitNodeRingGeo = builder.geo(new THREE.TorusGeometry(1, 0.19, 6, 12));
  const leafGeo = createLeafBladeGeometry(builder, 0.22, 0.044, 0.032);
  const leafMat = builder.stdMat({
    color: '#ffffff',
    roughness: 0.44,
    side: THREE.DoubleSide,
  });

  const leafSprays: { origin: THREE.Vector3; dir: THREE.Vector3; scaleMult: number }[] = [];
  const ornamentHooks: { pos: THREE.Vector3; isForeground: boolean }[] = [];

  for (let sIdx = 0; sIdx < stalkConfigs.length; sIdx++) {
    const cfg = stalkConfigs[sIdx];
    const curvePts = [
      new THREE.Vector3(cfg.x, floorY, cfg.z),
      new THREE.Vector3(cfg.x + cfg.leanX * 0.22, floorY + cfg.h * 0.35, cfg.z + cfg.leanZ * 0.25),
      new THREE.Vector3(cfg.x + cfg.leanX * 0.62, floorY + cfg.h * 0.72, cfg.z + cfg.leanZ * 0.65),
      new THREE.Vector3(cfg.x + cfg.leanX, floorY + cfg.h, cfg.z + cfg.leanZ),
    ];
    const curve = new THREE.CatmullRomCurve3(curvePts);

    const stalkGeo = builder.geo(
      createTaperedTubeGeometry(curvePts, cfg.r, cfg.r * 0.48, 22, 10),
    );
    const stalk = new THREE.Mesh(stalkGeo, stalkMat);
    stalk.castShadow = true;
    groveGroup.add(stalk);

    // Authentic raised bamboo node rings every ~0.55 units along stalk
    const nodeSpacing = 0.55;
    const nodeCount = Math.floor(cfg.h / nodeSpacing);
    const up = new THREE.Vector3(0, 1, 0);

    for (let n = 1; n <= nodeCount; n++) {
      const t = Math.min(0.96, (n * nodeSpacing) / cfg.h);
      const pt = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t);
      const localR = THREE.MathUtils.lerp(cfg.r, cfg.r * 0.48, t);

      const nodeRing = new THREE.Mesh(unitNodeRingGeo, nodeMat);
      nodeRing.scale.setScalar(localR * 1.04);
      nodeRing.position.copy(pt);
      // Orient torus flat perpendicular to stalk tangent
      const quat = new THREE.Quaternion().setFromUnitVectors(up, tangent);
      nodeRing.quaternion.copy(quat);
      nodeRing.rotateX(Math.PI / 2);
      groveGroup.add(nodeRing);

      // Arching slender side twigs sprouting from upper nodes
      if (pt.y - floorY > 1.35 && n % 2 === sIdx % 2) {
        const twigSideAngle =
          (n * 2.1 + sIdx * 1.2) % (Math.PI * 2);
        // Bias prominent foreground twigs inward toward visible center-flank
        const dirX =
          n <= 4 && sIdx < 3
            ? -side * (0.75 + rng() * 0.25)
            : Math.cos(twigSideAngle);
        const dirZ =
          n <= 4 && sIdx < 3
            ? 0.28 + (rng() - 0.5) * 0.35
            : Math.sin(twigSideAngle);
        const twigLen = 0.48 + rng() * 0.34;

        const mid = new THREE.Vector3(
          pt.x + dirX * twigLen * 0.55,
          pt.y + 0.14,
          pt.z + dirZ * twigLen * 0.55,
        );
        const tip = new THREE.Vector3(
          pt.x + dirX * twigLen,
          pt.y + 0.04,
          pt.z + dirZ * twigLen,
        );

        const twig = new THREE.Mesh(
          builder.geo(createTaperedTubeGeometry([pt, mid, tip], 0.013, 0.004, 8, 5)),
          twigMat,
        );
        groveGroup.add(twig);

        const twigDir = new THREE.Vector3().subVectors(tip, pt).normalize();
        leafSprays.push({ origin: mid, dir: twigDir, scaleMult: 1.0 });
        leafSprays.push({ origin: tip, dir: twigDir, scaleMult: 0.95 });

        if (pt.y - floorY >= 1.65 && pt.y - floorY <= 3.75) {
          ornamentHooks.push({
            pos: tip.clone(),
            isForeground: sIdx < 3 && pt.z > -0.6,
          });
        }
      }
    }

    // Feathery upper apical leaf twigs near the top tip of every bamboo stalk
    const apicalTs = [0.87, 0.94, 0.99];
    for (let aIdx = 0; aIdx < apicalTs.length; aIdx++) {
      const pt = curve.getPointAt(apicalTs[aIdx]);
      const angle = sIdx * 1.6 + aIdx * 2.1;
      const len = 0.28 + (1 - aIdx * 0.22) * 0.16;
      const dirX = Math.cos(angle) * 0.72 - side * 0.28;
      const dirZ = Math.sin(angle) * 0.72;
      const mid = new THREE.Vector3(
        pt.x + dirX * len * 0.55,
        pt.y + 0.14,
        pt.z + dirZ * len * 0.55,
      );
      const tip = new THREE.Vector3(
        pt.x + dirX * len,
        pt.y + 0.12 - aIdx * 0.02,
        pt.z + dirZ * len,
      );
      const apicalTwig = new THREE.Mesh(
        builder.geo(createTaperedTubeGeometry([pt, mid, tip], 0.008, 0.0025, 6, 5)),
        twigMat,
      );
      groveGroup.add(apicalTwig);

      const twigDir = new THREE.Vector3().subVectors(tip, pt).normalize();
      const sMult = 0.82 - aIdx * 0.09;
      leafSprays.push({ origin: mid, dir: twigDir, scaleMult: sMult });
      leafSprays.push({ origin: tip, dir: twigDir, scaleMult: sMult * 0.88 });
    }
  }

  // Dense clusters of lanceolate bamboo leaf blades via InstancedMesh
  const leavesPerSpray = 6;
  const totalLeaves = leafSprays.length * leavesPerSpray;
  const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, totalLeaves);
  leafInst.castShadow = true;

  const bambooGreens = [
    new THREE.Color('#4b8543'),
    new THREE.Color('#3a6e35'),
    new THREE.Color('#659e54'),
    new THREE.Color('#2d592a'),
  ];
  const dummy = new THREE.Object3D();
  let lIdx = 0;

  for (const spray of leafSprays) {
    const baseYaw = Math.atan2(spray.dir.x, spray.dir.z);
    for (let k = 0; k < leavesPerSpray; k++) {
      const fanSpread = ((k / (leavesPerSpray - 1)) - 0.5) * 1.45;
      dummy.position.set(
        spray.origin.x + (rng() - 0.5) * 0.04,
        spray.origin.y + (rng() - 0.5) * 0.03,
        spray.origin.z + (rng() - 0.5) * 0.04,
      );
      dummy.rotation.set(
        0.15 + rng() * 0.35,
        baseYaw + fanSpread,
        (rng() - 0.5) * 0.3,
      );
      dummy.scale.setScalar((0.85 + rng() * 0.48) * spray.scaleMult);
      dummy.updateMatrix();
      leafInst.setMatrixAt(lIdx, dummy.matrix);
      leafInst.setColorAt(lIdx, bambooGreens[lIdx % bambooGreens.length]);
      lIdx++;
    }
  }
  leafInst.instanceMatrix.needsUpdate = true;
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
  groveGroup.add(leafInst);

  // Hanging colorful swaying tanzaku wish-paper strips (5 traditional goshiki colors)
  const tanzakuPalette = [
    { name: 'crimson', base: '#d93848', border: '#f5cf76' },
    { name: 'sky', base: '#5aa7eb', border: '#e8f3ff' },
    { name: 'saffron', base: '#f0b843', border: '#fff2ba' },
    { name: 'jade', base: '#45a876', border: '#d9f5d7' },
    { name: 'plum', base: '#9e5ec9', border: '#edd4ff' },
  ];
  const tanzakuMats = tanzakuPalette.map((tp, idx) =>
    builder.stdMat({
      map: createTanzakuTexture(builder, tp.base, tp.border, 500 + idx * 71),
      emissive: tp.base,
      emissiveIntensity: 0.22,
      roughness: 0.52,
      side: THREE.DoubleSide,
    }),
  );

  // Gently curled wish-paper strip geometry anchored cleanly at top eyelet y = 0
  const stripGeo = builder.geo(new THREE.PlaneGeometry(0.11, 0.36, 1, 8));
  const sPos = stripGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sPos.count; i++) {
    const py = sPos.getY(i);
    const t = 0.5 - py / 0.36; // 0 top, 1 bottom
    const curlZ = Math.sin(t * Math.PI * 1.4) * 0.018;
    sPos.setXYZ(i, sPos.getX(i), py - 0.18, curlZ);
  }
  stripGeo.computeVertexNormals();

  const cordMat = builder.stdMat({ color: '#e8d79b', roughness: 0.6 });
  const craneGeo = createOrigamiCraneGeometry(builder);
  const cranePalette = ['#f8f4ec', '#ffd8df', '#a6d2ff', '#ffe49e'];

  // Distribute tanzaku strips, origami cranes & fukinagashi cleanly along twig hooks
  let fukinagashiPlaced = 0;
  let cranePlaced = 0;

  for (let h = 0; h < ornamentHooks.length; h++) {
    const hook = ornamentHooks[h];
    // Reserve 1-2 prominent foreground hooks for fukinagashi paper streamers
    if (hook.isForeground && fukinagashiPlaced < 2 && h % 4 === 1) {
      addFukinagashiOrnament(
        builder,
        groveGroup,
        hook.pos,
        ['#d93848', '#5aa7eb', '#f0b843', '#45a876', '#9e5ec9'],
        h * 0.9 + side,
      );
      fukinagashiPlaced++;
      continue;
    }

    // Reserve 2 hooks per side for folded origami cranes
    if (cranePlaced < 2 && h % 3 === 2) {
      const cranePivot = new THREE.Group();
      cranePivot.position.copy(hook.pos);

      const cThreadLen = 0.16;
      const cThread = new THREE.Mesh(
        builder.geo(new THREE.CylinderGeometry(0.003, 0.003, cThreadLen, 5)),
        cordMat,
      );
      cThread.position.y = -cThreadLen * 0.5;

      const craneMat = builder.stdMat({
        color: cranePalette[(cranePlaced + (side === 1 ? 2 : 0)) % cranePalette.length],
        emissive: '#38466e',
        emissiveIntensity: 0.2,
        roughness: 0.48,
        flatShading: true,
        side: THREE.DoubleSide,
      });
      const craneMesh = new THREE.Mesh(craneGeo, craneMat);
      craneMesh.position.y = -cThreadLen - 0.036;
      craneMesh.rotation.y = side * -0.9 + cranePlaced * 0.7;
      craneMesh.scale.setScalar(1.25);

      cranePivot.add(cThread, craneMesh);
      groveGroup.add(cranePivot);
      builder.swayingObjects.push({
        mesh: cranePivot,
        phase: h * 1.1 + side,
        amp: 0.08,
        axis: 'x',
      });
      cranePlaced++;
      continue;
    }

    // Otherwise hang a colorful tanzaku wish strip cleanly by a visible cord
    const tanPivot = new THREE.Group();
    tanPivot.position.copy(hook.pos);

    const cordLen = 0.08 + (h % 3) * 0.035;
    const cord = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(0.0035, 0.0035, cordLen, 5)),
      cordMat,
    );
    cord.position.y = -cordLen * 0.5;

    const strip = new THREE.Mesh(
      stripGeo,
      tanzakuMats[(h + (side === 1 ? 2 : 0)) % tanzakuMats.length],
    );
    strip.position.y = -cordLen + 0.032;
    strip.rotation.y = (h * 0.85) + (side === -1 ? 0.35 : -0.35);

    tanPivot.add(cord, strip);
    groveGroup.add(tanPivot);
    builder.swayingObjects.push({
      mesh: tanPivot,
      phase: h * 0.85 + side * 0.7,
      amp: 0.095,
      axis: h % 2 === 0 ? 'z' : 'x',
    });
  }

  builder.group.add(groveGroup);
}

function addWishWritingTray(builder: DioramaBuilder, floorY: number): void {
  const trayGroup = new THREE.Group();
  trayGroup.position.set(2.45, floorY, 1.05);
  trayGroup.rotation.y = -0.42;

  const cedarMat = builder.stdMat({ color: '#2b1d17', roughness: 0.58 });
  const slateMat = builder.stdMat({ color: '#1b1d24', roughness: 0.42 });
  const inkMat = builder.stdMat({
    color: '#090a10',
    roughness: 0.1,
    metalness: 0.3,
  });
  const bambooBrushMat = builder.stdMat({ color: '#a88c56', roughness: 0.55 });
  const hairMat = builder.stdMat({ color: '#1a1514', roughness: 0.85 });

  // Low dark cedar writing desk tray resting solidly on floorY
  const trayTopY = 0.12;
  const legGeo = builder.geo(new THREE.BoxGeometry(0.06, trayTopY, 0.06));
  for (const lx of [-0.34, 0.34]) {
    for (const lz of [-0.22, 0.22]) {
      const leg = new THREE.Mesh(legGeo, cedarMat);
      leg.position.set(lx, trayTopY * 0.5, lz);
      leg.castShadow = true;
      trayGroup.add(leg);
    }
  }
  const deck = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.84, 0.036, 0.56)),
    cedarMat,
  );
  deck.position.y = trayTopY;
  deck.castShadow = true;
  deck.receiveShadow = true;
  trayGroup.add(deck);

  // Stack of blank colorful tanzaku wish-paper slips ready to write
  const slipColors = ['#d93848', '#5aa7eb', '#f0b843', '#45a876', '#9e5ec9'];
  const slipGeo = builder.geo(new THREE.BoxGeometry(0.11, 0.008, 0.36));
  for (let i = 0; i < slipColors.length; i++) {
    const slip = new THREE.Mesh(
      slipGeo,
      builder.stdMat({ color: slipColors[i], roughness: 0.6 }),
    );
    slip.position.set(-0.18 + i * 0.014, trayTopY + 0.02 + i * 0.009, 0.02);
    slip.rotation.y = (i - 2) * 0.09;
    trayGroup.add(slip);
  }

  // Carved black slate suzuri inkstone + glossy ink pool + bamboo brush
  const inkstone = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.18, 0.034, 0.28)),
    slateMat,
  );
  inkstone.position.set(0.2, trayTopY + 0.035, -0.04);
  const inkWell = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.13, 0.008, 0.12)),
    inkMat,
  );
  inkWell.position.set(0.2, trayTopY + 0.052, 0.01);

  const brushHandle = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.01, 0.012, 0.28, 8)),
    bambooBrushMat,
  );
  brushHandle.rotation.z = Math.PI / 2;
  brushHandle.rotation.y = 0.25;
  brushHandle.position.set(0.1, trayTopY + 0.06, 0.16);

  const brushTip = new THREE.Mesh(
    builder.geo(new THREE.ConeGeometry(0.013, 0.048, 8)),
    hairMat,
  );
  brushTip.rotation.z = Math.PI / 2;
  brushTip.rotation.y = 0.25;
  brushTip.position.set(-0.055, trayTopY + 0.06, 0.2);

  const brushRest = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.036, 0.022, 0.052)),
    slateMat,
  );
  brushRest.position.set(0.13, trayTopY + 0.028, 0.15);
  brushRest.rotation.y = 0.25;

  // Small resting folded origami crane on tray corner
  const craneMesh = new THREE.Mesh(
    createOrigamiCraneGeometry(builder),
    builder.stdMat({
      color: '#f8f0dc',
      roughness: 0.5,
      flatShading: true,
      side: THREE.DoubleSide,
    }),
  );
  craneMesh.position.set(0.24, trayTopY + 0.048, 0.18);
  craneMesh.rotation.y = -0.8;
  craneMesh.scale.setScalar(1.05);

  trayGroup.add(inkstone, inkWell, brushHandle, brushTip, brushRest, craneMesh);
  builder.group.add(trayGroup);
}

function buildTanabata(builder: DioramaBuilder, floorY: number): void {
  addAmanogawaSky(builder);
  addTanabataGardenAndBridge(builder, floorY);
  addBambooGroveSide(builder, floorY, -1);
  addBambooGroveSide(builder, floorY, 1);
  addWishWritingTray(builder, floorY);
}

/* -------------------------------------------------------------------------- */
/*  PUBLIC ENTRYPOINT                                                         */
/* -------------------------------------------------------------------------- */

export function buildEastAsianFestivalsDiorama(
  builder: DioramaBuilder,
  atmosphereId: string,
  floorY: number,
): boolean {
  if (atmosphereId === 'event-lunar-new-year') {
    buildLunarNewYear(builder, floorY);
    return true;
  }
  if (atmosphereId === 'event-tanabata') {
    buildTanabata(builder, floorY);
    return true;
  }
  return false;
}
