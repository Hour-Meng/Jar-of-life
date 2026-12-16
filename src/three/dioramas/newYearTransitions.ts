import * as THREE from 'three';
import {
  createRng,
  createStarGeometry,
  createTaperedTubeGeometry,
  type DioramaBuilder,
} from './dioramaKit';

/* -------------------------------------------------------------------------- */
/*  Shared Procedural Geometry & Texture Helpers                              */
/* -------------------------------------------------------------------------- */

/**
 * Generates a crisp architectural curved beam / molding along a horizontal circular arc.
 * `profile` points are [radialOffsetFromR, yOffset] wound counter-clockwise so face
 * normals point cleanly outward with sharp bevel facets.
 */
function createArcMoldingGeometry(
  radius: number,
  profile: [number, number][],
  startAngle: number,
  endAngle: number,
  arcSegments: number,
  yBase: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const nPts = profile.length;
  let vOffset = 0;

  for (let p = 0; p < nPts; p++) {
    const [r0, y0] = profile[p];
    const [r1, y1] = profile[(p + 1) % nPts];
    const dr = r1 - r0;
    const dy = y1 - y0;
    const edgeLen = Math.hypot(dr, dy) || 1;
    // Outward 2D normal in (R, U) plane for CCW profile: (dy, -dr)
    const nr2d = dy / edgeLen;
    const nu2d = -dr / edgeLen;

    for (let i = 0; i < arcSegments; i++) {
      const u0 = i / arcSegments;
      const u1 = (i + 1) / arcSegments;
      const a0 = THREE.MathUtils.lerp(startAngle, endAngle, u0);
      const a1 = THREE.MathUtils.lerp(startAngle, endAngle, u1);

      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);

      const rad0 = radius + r0;
      const rad1 = radius + r1;

      // Quad vertices: (a0,p0), (a0,p1), (a1,p1), (a1,p0)
      positions.push(
        c0 * rad0, yBase + y0, s0 * rad0,
        c0 * rad1, yBase + y1, s0 * rad1,
        c1 * rad1, yBase + y1, s1 * rad1,
        c1 * rad0, yBase + y0, s1 * rad0,
      );

      normals.push(
        c0 * nr2d, nu2d, s0 * nr2d,
        c0 * nr2d, nu2d, s0 * nr2d,
        c1 * nr2d, nu2d, s1 * nr2d,
        c1 * nr2d, nu2d, s1 * nr2d,
      );

      uvs.push(u0 * 6, 0, u0 * 6, 1, u1 * 6, 1, u1 * 6, 0);

      indices.push(vOffset, vOffset + 1, vOffset + 2, vOffset, vOffset + 2, vOffset + 3);
      vOffset += 4;
    }
  }

  // Watertight end caps at startAngle & endAngle
  const capShape = new THREE.Shape();
  for (let p = 0; p < nPts; p++) {
    const [pr, py] = profile[p];
    if (p === 0) capShape.moveTo(pr, py);
    else capShape.lineTo(pr, py);
  }
  capShape.closePath();
  const capTri = THREE.ShapeUtils.triangulateShape(capShape.getPoints(), []);

  const addCap = (angle: number, flip: boolean) => {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const tx = -s * (flip ? -1 : 1);
    const tz = c * (flip ? -1 : 1);
    const startIdx = vOffset;
    for (const [pr, py] of profile) {
      const rr = radius + pr;
      positions.push(c * rr, yBase + py, s * rr);
      normals.push(tx, 0, tz);
      uvs.push(pr + 0.5, py + 0.5);
      vOffset++;
    }
    for (const [a, b, d] of capTri) {
      if (flip) indices.push(startIdx + a, startIdx + d, startIdx + b);
      else indices.push(startIdx + a, startIdx + b, startIdx + d);
    }
  };

  addCap(startAngle, true);
  addCap(endAngle, false);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Generates a classically fluted cylindrical stone/obsidian column shaft.
 */
function createFlutedColumnGeometry(
  radiusTop: number,
  radiusBot: number,
  height: number,
  flutes = 14,
): THREE.CylinderGeometry {
  const radialSegs = flutes * 5;
  const geo = new THREE.CylinderGeometry(radiusTop, radiusBot, height, radialSegs, 3);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const r = Math.hypot(vx, vz);
    if (r > 0.01) {
      // Taper flute depth near top & bottom collars for crisp architectural stops
      const normY = (vy + height * 0.5) / height;
      const fluteMask = THREE.MathUtils.smoothstep(normY, 0.04, 0.12) *
        (1 - THREE.MathUtils.smoothstep(normY, 0.88, 0.96));
      const a = Math.atan2(vz, vx);
      const flute = Math.max(0, Math.sin(a * flutes));
      const scale = 1 - 0.085 * fluteMask * Math.pow(flute, 1.3);
      pos.setX(i, vx * scale);
      pos.setZ(i, vz * scale);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function createRadialGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 126);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.22, 'rgba(255, 245, 210, 0.65)');
    grad.addColorStop(0.55, 'rgba(255, 210, 120, 0.18)');
    grad.addColorStop(1, 'rgba(255, 200, 100, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* -------------------------------------------------------------------------- */
/*  EVENT 1: event-new-year-day (New Year Dawn)                               */
/* -------------------------------------------------------------------------- */

function createFrostLimestoneTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rng = createRng(20260101);
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, '#cfd6e4');
    grad.addColorStop(0.5, '#b8c0d1');
    grad.addColorStop(1, '#9fa8bc');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle sedimentary bands
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(235, 242, 255, 0.14)' : 'rgba(62, 72, 98, 0.12)';
      ctx.fillRect(0, rng() * size, size, 2 + rng() * 6);
    }
    // Mineral & frost flecks
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = rng() > 0.45 ? 'rgba(250, 252, 255, 0.24)' : 'rgba(54, 62, 84, 0.18)';
      ctx.beginPath();
      ctx.arc(rng() * size, rng() * size, 0.8 + rng() * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createVeinedMarbleTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rng = createRng(10101);
    ctx.fillStyle = '#dde2ec';
    ctx.fillRect(0, 0, size, size);

    for (let v = 0; v < 18; v++) {
      ctx.strokeStyle = v % 3 === 0 ? 'rgba(186, 152, 90, 0.26)' : 'rgba(84, 96, 128, 0.22)';
      ctx.lineWidth = 0.8 + rng() * 2.1;
      ctx.beginPath();
      let x = rng() * size;
      let y = 0;
      ctx.moveTo(x, y);
      for (let step = 0; step < 12; step++) {
        x += (rng() - 0.48) * 34;
        y += size / 12;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEclipticBandTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d9b15a';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#5c4114';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 5, w, h - 10);

    for (let i = 0; i < 72; i++) {
      const x = (i / 72) * w;
      const major = i % 6 === 0;
      ctx.beginPath();
      ctx.moveTo(x, major ? 8 : 16);
      ctx.lineTo(x, major ? h - 8 : h - 16);
      ctx.lineWidth = major ? 2.4 : 1.2;
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createJournalCoverTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 340;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rng = createRng(701);
    ctx.fillStyle = '#19223a';
    ctx.fillRect(0, 0, w, h);

    // Fine leather grain
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(rng() * w, rng() * h, 2, 2);
    }

    // Gold-leaf embossed double border
    ctx.strokeStyle = '#dfba64';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.lineWidth = 1.2;
    ctx.strokeRect(26, 26, w - 52, h - 52);

    // Corner filigree squares
    const corners: [number, number][] = [
      [26, 26],
      [w - 26, 26],
      [26, h - 26],
      [w - 26, h - 26],
    ];
    ctx.fillStyle = '#dfba64';
    for (const [cx, cy] of corners) {
      ctx.fillRect(cx - 4, cy - 4, 8, 8);
    }

    // Central dawn compass / starburst medallion
    const mx = w * 0.52;
    const my = h * 0.45;
    ctx.strokeStyle = '#dfba64';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mx, my, 36, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(mx, my, 24, 0, Math.PI * 2);
    ctx.stroke();

    for (let r = 0; r < 8; r++) {
      const a = (r / 8) * Math.PI * 2;
      const len = r % 2 === 0 ? 44 : 28;
      ctx.beginPath();
      ctx.moveTo(mx + Math.cos(a) * 8, my + Math.sin(a) * 8);
      ctx.lineTo(mx + Math.cos(a) * len, my + Math.sin(a) * len);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createJournalPagesTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#efe7d2';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(130, 114, 84, 0.35)';
    ctx.lineWidth = 1.5;
    for (let y = 6; y < 128; y += 8) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(128, y);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addDawnBalustrade(
  builder: DioramaBuilder,
  floorY: number,
  stoneMat: THREE.MeshStandardMaterial,
  brassMat: THREE.MeshStandardMaterial,
): void {
  const radius = 4.45;
  const startAngle = -Math.PI - 0.14;
  const endAngle = 0.14;

  // Continuous curved stone bottom curb resting solidly at floorY
  const curbProfile: [number, number][] = [
    [-0.2, 0],
    [0.2, 0],
    [0.2, 0.1],
    [0.16, 0.15],
    [-0.16, 0.15],
    [-0.2, 0.1],
  ];
  const curbMesh = new THREE.Mesh(
    builder.geo(createArcMoldingGeometry(radius, curbProfile, startAngle, endAngle, 56, floorY)),
    stoneMat,
  );
  curbMesh.castShadow = true;
  curbMesh.receiveShadow = true;
  builder.group.add(curbMesh);

  // Continuous curved molded top handrail
  const railProfile: [number, number][] = [
    [-0.15, 0.72],
    [0.15, 0.72],
    [0.18, 0.78],
    [0.15, 0.85],
    [0.09, 0.88],
    [-0.09, 0.88],
    [-0.15, 0.85],
    [-0.18, 0.78],
  ];
  const railMesh = new THREE.Mesh(
    builder.geo(createArcMoldingGeometry(radius, railProfile, startAngle, endAngle, 56, floorY)),
    stoneMat,
  );
  railMesh.castShadow = true;
  railMesh.receiveShadow = true;
  builder.group.add(railMesh);

  // Brass inlay trim strip along top rail crown
  const brassStripProfile: [number, number][] = [
    [-0.035, 0.88],
    [0.035, 0.88],
    [0.025, 0.896],
    [-0.025, 0.896],
  ];
  const brassStrip = new THREE.Mesh(
    builder.geo(createArcMoldingGeometry(radius, brassStripProfile, startAngle, endAngle, 48, floorY)),
    brassMat,
  );
  builder.group.add(brassStrip);

  // 5 classical stone piers spaced evenly along the arc
  const pierAngles: number[] = [];
  const numPiers = 5;
  for (let i = 0; i < numPiers; i++) {
    pierAngles.push(THREE.MathUtils.lerp(startAngle, endAngle, i / (numPiers - 1)));
  }

  // Turned baluster profile via LatheGeometry (y from 0.145 to 0.73, tightly seated between curb & rail)
  const balusterPts = [
    new THREE.Vector2(0.0, 0.14),
    new THREE.Vector2(0.088, 0.14),
    new THREE.Vector2(0.088, 0.185),
    new THREE.Vector2(0.056, 0.22),
    new THREE.Vector2(0.086, 0.31),
    new THREE.Vector2(0.092, 0.39),
    new THREE.Vector2(0.048, 0.51),
    new THREE.Vector2(0.042, 0.59),
    new THREE.Vector2(0.068, 0.65),
    new THREE.Vector2(0.084, 0.70),
    new THREE.Vector2(0.084, 0.73),
    new THREE.Vector2(0.0, 0.73),
  ];
  const balusterGeo = builder.geo(new THREE.LatheGeometry(balusterPts, 16));

  // Compute baluster angles inside the 4 spans between piers
  const balusterAngles: number[] = [];
  const balustersPerSpan = 6;
  for (let s = 0; s < pierAngles.length - 1; s++) {
    const a0 = pierAngles[s];
    const a1 = pierAngles[s + 1];
    for (let k = 1; k <= balustersPerSpan; k++) {
      const frac = k / (balustersPerSpan + 1);
      balusterAngles.push(THREE.MathUtils.lerp(a0, a1, frac));
    }
  }

  const balusterInst = new THREE.InstancedMesh(balusterGeo, stoneMat, balusterAngles.length);
  balusterInst.castShadow = true;
  balusterInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < balusterAngles.length; i++) {
    const a = balusterAngles[i];
    dummy.position.set(Math.cos(a) * radius, floorY, Math.sin(a) * radius);
    dummy.rotation.set(0, -a, 0);
    dummy.updateMatrix();
    balusterInst.setMatrixAt(i, dummy.matrix);
  }
  balusterInst.instanceMatrix.needsUpdate = true;
  builder.trackDisposable(balusterInst);
  builder.group.add(balusterInst);

  // Turned brass urn/acorn finial geometry for pier tops
  const finialPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.11, 0.0),
    new THREE.Vector2(0.095, 0.03),
    new THREE.Vector2(0.045, 0.06),
    new THREE.Vector2(0.088, 0.12),
    new THREE.Vector2(0.092, 0.175),
    new THREE.Vector2(0.055, 0.225),
    new THREE.Vector2(0.024, 0.255),
    new THREE.Vector2(0.0, 0.29),
  ];
  const finialGeo = builder.geo(new THREE.LatheGeometry(finialPts, 18));

  const pierBaseGeo = builder.geo(new THREE.BoxGeometry(0.46, 0.14, 0.46));
  const pierShaftGeo = builder.geo(new THREE.BoxGeometry(0.36, 0.72, 0.36));
  const pierPanelGeo = builder.geo(new THREE.BoxGeometry(0.385, 0.44, 0.22));
  const pierCapGeo = builder.geo(new THREE.BoxGeometry(0.48, 0.10, 0.48));
  const pierCrownGeo = builder.geo(new THREE.BoxGeometry(0.40, 0.05, 0.40));

  const lanternGlassMat = builder.stdMat({
    color: '#ffe5a3',
    emissive: '#ffb84d',
    emissiveIntensity: 1.35,
    roughness: 0.25,
    transparent: true,
    opacity: 0.9,
  });

  for (let i = 0; i < pierAngles.length; i++) {
    const a = pierAngles[i];
    const pier = new THREE.Group();
    pier.position.set(Math.cos(a) * radius, floorY, Math.sin(a) * radius);
    pier.rotation.y = -a;

    const base = new THREE.Mesh(pierBaseGeo, stoneMat);
    base.position.y = 0.07;
    base.castShadow = true;
    base.receiveShadow = true;

    const shaft = new THREE.Mesh(pierShaftGeo, stoneMat);
    shaft.position.y = 0.50;
    shaft.castShadow = true;
    shaft.receiveShadow = true;

    const panel = new THREE.Mesh(pierPanelGeo, stoneMat);
    panel.position.y = 0.50;

    const cap = new THREE.Mesh(pierCapGeo, stoneMat);
    cap.position.y = 0.91;
    cap.castShadow = true;

    const crown = new THREE.Mesh(pierCrownGeo, stoneMat);
    crown.position.y = 0.985;

    pier.add(base, shaft, panel, cap, crown);

    // Outer two piers hold warm dawn carriage lanterns; inner 3 piers hold brass finials
    if (i === 0 || i === pierAngles.length - 1) {
      const collar = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.08, 0.11, 0.08, 12)), brassMat);
      collar.position.y = 1.05;
      const tray = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.14, 0.09, 0.05, 6)), brassMat);
      tray.position.y = 1.115;

      const glassCore = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.115, 0.09, 0.24, 6)), lanternGlassMat);
      glassCore.position.y = 1.26;

      // 6 slim brass corner struts around lantern glass
      const strutGeo = builder.geo(new THREE.CylinderGeometry(0.01, 0.01, 0.26, 5));
      for (let c = 0; c < 6; c++) {
        const ca = (c / 6) * Math.PI * 2;
        const strut = new THREE.Mesh(strutGeo, brassMat);
        strut.position.set(Math.cos(ca) * 0.115, 1.26, Math.sin(ca) * 0.115);
        pier.add(strut);
      }

      const roofPts = [
        new THREE.Vector2(0.0, 0.16),
        new THREE.Vector2(0.04, 0.12),
        new THREE.Vector2(0.16, 0.03),
        new THREE.Vector2(0.17, 0.0),
        new THREE.Vector2(0.0, 0.0),
      ];
      const roof = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(roofPts, 6)), brassMat);
      roof.position.y = 1.38;

      const capBall = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.032, 10, 10)), brassMat);
      capBall.position.y = 1.56;

      pier.add(collar, tray, glassCore, roof, capBall);
      builder.addFlame(0, 1.16, 0, '#ffcb6b', 0.85, 0.72, pier);
    } else {
      const finial = new THREE.Mesh(finialGeo, brassMat);
      finial.position.y = 1.01;
      finial.castShadow = true;
      pier.add(finial);
    }

    builder.group.add(pier);
  }
}

function addArmillarySphere(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  brassMat: THREE.MeshStandardMaterial,
): void {
  const root = new THREE.Group();
  root.position.set(x, floorY, z);

  const marbleTex = builder.tex(createVeinedMarbleTexture());
  const marbleMat = builder.stdMat({ map: marbleTex, roughness: 0.42, metalness: 0.06 });
  const eclipticTex = builder.tex(createEclipticBandTexture());
  const eclipticMat = builder.stdMat({
    map: eclipticTex,
    roughness: 0.3,
    metalness: 0.78,
    side: THREE.DoubleSide,
  });

  // Stepped fluted marble pedestal
  const plinth1 = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.72, 0.12, 0.72)), marbleMat);
  plinth1.position.y = 0.06;
  plinth1.castShadow = true;
  plinth1.receiveShadow = true;

  const plinth2 = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.58, 0.08, 0.58)), marbleMat);
  plinth2.position.y = 0.16;
  plinth2.castShadow = true;

  const baseTorus = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.245, 0.032, 10, 24)), marbleMat);
  baseTorus.rotation.x = Math.PI / 2;
  baseTorus.position.y = 0.22;

  const shaft = new THREE.Mesh(
    builder.geo(createFlutedColumnGeometry(0.20, 0.23, 0.78, 12)),
    marbleMat,
  );
  shaft.position.y = 0.62;
  shaft.castShadow = true;
  shaft.receiveShadow = true;

  const neckTorus = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.215, 0.028, 10, 24)), brassMat);
  neckTorus.rotation.x = Math.PI / 2;
  neckTorus.position.y = 1.01;

  const capital = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.60, 0.09, 0.60)), marbleMat);
  capital.position.y = 1.075;
  capital.castShadow = true;
  capital.receiveShadow = true;

  const brassPlate = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.24, 0.27, 0.05, 24)), brassMat);
  brassPlate.position.y = 1.145;

  root.add(plinth1, plinth2, baseTorus, shaft, neckTorus, capital, brassPlate);

  // Armillary cradle & sphere centered at y = 1.72 above floorY
  const centerY = 1.72;
  const horizonR = 0.46;

  // 4 curved brass scroll brackets rising from pedestal plate to horizon ring
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const legPts = [
      new THREE.Vector3(Math.cos(a) * 0.16, 1.16, Math.sin(a) * 0.16),
      new THREE.Vector3(Math.cos(a) * 0.38, 1.38, Math.sin(a) * 0.38),
      new THREE.Vector3(Math.cos(a) * horizonR, centerY - 0.02, Math.sin(a) * horizonR),
    ];
    const leg = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(legPts, 0.022, 0.015, 14, 8)),
      brassMat,
    );
    leg.castShadow = true;
    root.add(leg);
  }

  // Fixed flat Horizon Ring
  const horizonRing = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(horizonR, 0.022, 10, 48)),
    brassMat,
  );
  horizonRing.rotation.x = Math.PI / 2;
  horizonRing.position.y = centerY;
  horizonRing.castShadow = true;
  root.add(horizonRing);

  // Fixed vertical Outer Meridian Ring seated cleanly into cradle bottom
  const stemHub = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.032, 0.048, 0.18, 12)),
    brassMat,
  );
  stemHub.position.y = 1.24;
  root.add(stemHub);

  const outerMeridian = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.41, 0.018, 10, 48)),
    brassMat,
  );
  outerMeridian.position.y = centerY;
  outerMeridian.rotation.y = 0.38;
  outerMeridian.castShadow = true;
  root.add(outerMeridian);

  // Rotating tilted celestial sphere assembly
  const sphereAssembly = new THREE.Group();
  sphereAssembly.position.y = centerY;
  sphereAssembly.rotation.z = 0.41; // ~23.5 deg Earth axial tilt
  sphereAssembly.rotation.x = 0.14;

  const innerSpinGroup = new THREE.Group();
  sphereAssembly.add(innerSpinGroup);

  // Equatorial & Colure rings
  const eqRing = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.36, 0.014, 10, 44)), brassMat);
  eqRing.rotation.x = Math.PI / 2;

  const colureA = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.35, 0.013, 10, 44)), brassMat);
  const colureB = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.35, 0.013, 10, 44)), brassMat);
  colureB.rotation.y = Math.PI / 2;

  // Wide graduated Ecliptic zodiac band tilted at 23.4 deg relative to equator
  const eclipticBand = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.33, 0.33, 0.068, 44, 1, true)),
    eclipticMat,
  );
  eclipticBand.rotation.z = 0.41;

  // Inner tropic rings
  const tropicN = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.28, 0.01, 8, 36)), brassMat);
  tropicN.rotation.x = Math.PI / 2;
  tropicN.position.y = 0.14;
  const tropicS = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.28, 0.01, 8, 36)), brassMat);
  tropicS.rotation.x = Math.PI / 2;
  tropicS.position.y = -0.14;

  // Polar axis needle passing cleanly through sphere poles with North arrowhead & South feather
  const axisShaft = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.011, 0.011, 1.06, 8)), brassMat);
  const arrowTip = new THREE.Mesh(builder.geo(new THREE.ConeGeometry(0.032, 0.10, 8)), brassMat);
  arrowTip.position.y = 0.56;
  const tailFin = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.036, 0.012, 0.08, 8)), brassMat);
  tailFin.position.y = -0.52;

  // Central golden sun orb on hub
  const sunMat = builder.stdMat({
    color: '#ffe28a',
    emissive: '#f5b842',
    emissiveIntensity: 0.65,
    roughness: 0.18,
    metalness: 0.65,
  });
  const centralSun = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.078, 18, 16)), sunMat);

  // Two delicate orbiting celestial pearl beads attached via fine radial arms
  const arm1 = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.006, 0.006, 0.19, 6)), brassMat);
  arm1.rotation.z = Math.PI / 2;
  arm1.position.x = 0.095;
  const pearl1 = new THREE.Mesh(
    builder.geo(new THREE.SphereGeometry(0.026, 12, 12)),
    builder.stdMat({ color: '#f4f0e4', roughness: 0.22, metalness: 0.15 }),
  );
  pearl1.position.x = 0.19;

  const arm2 = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.006, 0.006, 0.24, 6)), brassMat);
  arm2.rotation.x = Math.PI / 2;
  arm2.position.set(0, 0.06, -0.12);
  const planet2 = new THREE.Mesh(
    builder.geo(new THREE.SphereGeometry(0.022, 12, 12)),
    builder.stdMat({ color: '#6b91d4', roughness: 0.26, metalness: 0.35 }),
  );
  planet2.position.set(0, 0.06, -0.24);

  innerSpinGroup.add(
    eqRing,
    colureA,
    colureB,
    eclipticBand,
    tropicN,
    tropicS,
    axisShaft,
    arrowTip,
    tailFin,
    centralSun,
    arm1,
    pearl1,
    arm2,
    planet2,
  );

  root.add(sphereAssembly);
  builder.floatingObjects.push({
    mesh: innerSpinGroup,
    phase: 0,
    ampY: 0,
    speed: 1,
    baseY: 0,
    spinY: 0.18,
  });

  builder.group.add(root);
}

function addWinterPlanterUrn(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  stoneMat: THREE.MeshStandardMaterial,
  brassMat: THREE.MeshStandardMaterial,
): void {
  const urn = new THREE.Group();
  urn.position.set(x, floorY, z);

  // Square stone plinth base
  const plinth = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.52, 0.10, 0.52)), stoneMat);
  plinth.position.y = 0.05;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  urn.add(plinth);

  // Classical Medici Campana Urn silhouette via LatheGeometry
  const urnPts = [
    new THREE.Vector2(0.0, 0.10),
    new THREE.Vector2(0.20, 0.10),
    new THREE.Vector2(0.20, 0.145),
    new THREE.Vector2(0.11, 0.19),
    new THREE.Vector2(0.095, 0.27),
    new THREE.Vector2(0.15, 0.33),
    new THREE.Vector2(0.28, 0.42),
    new THREE.Vector2(0.32, 0.56),
    new THREE.Vector2(0.31, 0.70),
    new THREE.Vector2(0.37, 0.77),
    new THREE.Vector2(0.37, 0.82),
    new THREE.Vector2(0.30, 0.82),
    new THREE.Vector2(0.26, 0.70),
    new THREE.Vector2(0.0, 0.68),
  ];
  const urnMesh = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(urnPts, 28)), stoneMat);
  urnMesh.castShadow = true;
  urnMesh.receiveShadow = true;
  urn.add(urnMesh);

  // Brushed brass decorative waist collar + frost rim ring
  const brassBand = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.285, 0.012, 8, 28)),
    brassMat,
  );
  brassBand.rotation.x = Math.PI / 2;
  brassBand.position.y = 0.43;
  urn.add(brassBand);

  const frostMat = builder.stdMat({ color: '#e8eff8', roughness: 0.52, metalness: 0.08 });
  const frostRim = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.34, 0.022, 8, 28)),
    frostMat,
  );
  frostRim.rotation.x = Math.PI / 2;
  frostRim.scale.set(1, 1, 0.65);
  frostRim.position.y = 0.82;
  urn.add(frostRim);

  // Dark rich soil mound
  const soil = new THREE.Mesh(
    builder.geo(new THREE.SphereGeometry(0.26, 16, 10)),
    builder.stdMat({ color: '#261e1a', roughness: 0.96 }),
  );
  soil.scale.set(1, 0.35, 1);
  soil.position.y = 0.73;
  urn.add(soil);

  // Evergreen cedar / pine sprigs & frosted tips
  const greenMat = builder.stdMat({ color: '#1f4734', roughness: 0.82, side: THREE.DoubleSide });
  const frostLeafMat = builder.stdMat({ color: '#41695c', roughness: 0.75, side: THREE.DoubleSide });
  const stemMat = builder.stdMat({ color: '#3b4a2f', roughness: 0.85 });

  // Sculpted evergreen needle-spray leaf geometry
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.065, 0.11, 0.015, 0.25);
  leafShape.lineTo(0, 0.27);
  leafShape.lineTo(-0.015, 0.25);
  leafShape.quadraticCurveTo(-0.065, 0.11, 0, 0);
  const leafGeo = builder.geo(new THREE.ShapeGeometry(leafShape, 5));

  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + (i % 2) * 0.2;
    const tilt = i < 6 ? 0.38 : 0.78;
    const lenScale = i < 6 ? 1.25 : 1.02;
    const frond = new THREE.Mesh(leafGeo, i % 3 === 0 ? frostLeafMat : greenMat);
    frond.position.set(Math.cos(a) * 0.08, 0.78, Math.sin(a) * 0.08);
    frond.rotation.order = 'YXZ';
    frond.rotation.y = -a + Math.PI / 2;
    frond.rotation.x = tilt;
    frond.scale.setScalar(lenScale);
    frond.castShadow = true;
    urn.add(frond);
  }

  // White Hellebore ("Winter Rose") 5-petal cupped blossoms with golden stamen crowns
  const petalShape = new THREE.Shape();
  petalShape.moveTo(0, 0);
  petalShape.bezierCurveTo(0.048, 0.03, 0.055, 0.095, 0, 0.125);
  petalShape.bezierCurveTo(-0.055, 0.095, -0.048, 0.03, 0, 0);
  const petalGeo = builder.geo(new THREE.ShapeGeometry(petalShape, 5));
  const petalMat = builder.stdMat({
    color: '#f7f4ec',
    emissive: '#383428',
    emissiveIntensity: 0.18,
    roughness: 0.45,
    side: THREE.DoubleSide,
  });
  const stamenMat = builder.stdMat({
    color: '#d9d46a',
    emissive: '#94872c',
    emissiveIntensity: 0.35,
    roughness: 0.4,
  });
  const stamenGeo = builder.geo(new THREE.SphereGeometry(0.011, 6, 6));
  const coreGeo = builder.geo(new THREE.SphereGeometry(0.022, 8, 8));

  const bloomConfigs = [
    { bx: 0.0, by: 1.12, bz: 0.02, rx: 0.35, ry: 0.1, scale: 1.08 },
    { bx: -0.15, by: 1.03, bz: 0.11, rx: 0.62, ry: -0.65, scale: 0.95 },
    { bx: 0.16, by: 1.01, bz: 0.12, rx: 0.65, ry: 0.72, scale: 0.96 },
    { bx: -0.11, by: 0.97, bz: -0.14, rx: 0.55, ry: -2.2, scale: 0.88 },
    { bx: 0.13, by: 0.96, bz: -0.12, rx: 0.58, ry: 2.35, scale: 0.9 },
  ];

  for (const cfg of bloomConfigs) {
    // Organic curved stem rooted in soil
    const stemPts = [
      new THREE.Vector3(cfg.bx * 0.35, 0.75, cfg.bz * 0.35),
      new THREE.Vector3(cfg.bx * 0.75, (0.75 + cfg.by) * 0.52, cfg.bz * 0.75),
      new THREE.Vector3(cfg.bx, cfg.by, cfg.bz),
    ];
    const stem = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(stemPts, 0.013, 0.008, 10, 6)),
      stemMat,
    );
    urn.add(stem);

    const flower = new THREE.Group();
    flower.position.set(cfg.bx, cfg.by, cfg.bz);
    flower.rotation.order = 'YXZ';
    flower.rotation.y = cfg.ry;
    flower.rotation.x = cfg.rx;
    flower.scale.setScalar(cfg.scale);

    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * Math.PI * 2;
      const petal = new THREE.Mesh(petalGeo, petalMat);
      petal.rotation.order = 'YXZ';
      petal.rotation.y = pa;
      petal.rotation.x = 1.12; // Cupped open rosette
      flower.add(petal);
    }

    const core = new THREE.Mesh(coreGeo, stamenMat);
    core.position.y = 0.015;
    flower.add(core);
    for (let s = 0; s < 8; s++) {
      const sa = (s / 8) * Math.PI * 2;
      const dot = new THREE.Mesh(stamenGeo, stamenMat);
      dot.position.set(Math.cos(sa) * 0.028, 0.02, Math.sin(sa) * 0.028);
      flower.add(dot);
    }

    urn.add(flower);
  }

  // Two trailing frost-kissed ivy tendrils draping cleanly over urn lip
  for (const side of [-1, 1]) {
    const vinePts = [
      new THREE.Vector3(side * 0.16, 0.77, 0.15),
      new THREE.Vector3(side * 0.32, 0.83, 0.24),
      new THREE.Vector3(side * 0.37, 0.66, 0.27),
      new THREE.Vector3(side * 0.34, 0.48, 0.24),
    ];
    const vine = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(vinePts, 0.012, 0.005, 12, 5)),
      stemMat,
    );
    urn.add(vine);
  }

  builder.group.add(urn);
}

function addStoneBenchWithJournal(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  rotY: number,
  stoneMat: THREE.MeshStandardMaterial,
  brassMat: THREE.MeshStandardMaterial,
): void {
  const bench = new THREE.Group();
  bench.position.set(x, floorY, z);
  bench.rotation.y = rotY;

  // Sculpted carved limestone bench legs
  for (const side of [-0.36, 0.36]) {
    const legFoot = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.16, 0.06, 0.42)), stoneMat);
    legFoot.position.set(side, 0.03, 0);
    legFoot.castShadow = true;
    legFoot.receiveShadow = true;

    const legBody = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.11, 0.24, 0.34)), stoneMat);
    legBody.position.set(side, 0.18, 0);
    legBody.castShadow = true;

    const legTop = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.15, 0.05, 0.40)), stoneMat);
    legTop.position.set(side, 0.315, 0);

    bench.add(legFoot, legBody, legTop);
  }

  // Beveled stone seat slab (top surface at y = 0.40)
  const seatBase = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(1.02, 0.05, 0.46)), stoneMat);
  seatBase.position.y = 0.365;
  seatBase.castShadow = true;
  seatBase.receiveShadow = true;
  const seatTop = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(1.06, 0.035, 0.50)), stoneMat);
  seatTop.position.y = 0.395;
  seatTop.castShadow = true;
  seatTop.receiveShadow = true;
  bench.add(seatBase, seatTop);

  // Fresh Sealed Archival Journal Book resting squarely on top of the bench (y = 0.4125)
  const book = new THREE.Group();
  book.position.set(-0.14, 0.413, 0.01);
  book.rotation.y = 0.18;

  const coverTex = builder.tex(createJournalCoverTexture());
  const pagesTex = builder.tex(createJournalPagesTexture());
  const coverMat = builder.stdMat({ map: coverTex, roughness: 0.52, metalness: 0.12 });
  const spineMat = builder.stdMat({ color: '#171f36', roughness: 0.55 });
  const pagesMat = builder.stdMat({ map: pagesTex, roughness: 0.78 });
  const waxMat = builder.stdMat({ color: '#a82924', roughness: 0.38, metalness: 0.08 });
  const ribbonMat = builder.stdMat({ color: '#b5342b', roughness: 0.62 });

  const bw = 0.34;
  const bh = 0.064;
  const bd = 0.45;

  const botBoard = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(bw, 0.01, bd)), spineMat);
  botBoard.position.y = 0.005;
  botBoard.castShadow = true;

  const pagesBlock = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(bw - 0.02, bh - 0.02, bd - 0.022)), pagesMat);
  pagesBlock.position.set(0.006, bh * 0.5, 0);

  const topBoard = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(bw, 0.01, bd)), coverMat);
  topBoard.position.y = bh - 0.005;
  topBoard.castShadow = true;

  // Rounded ribbed book spine on the left (-X edge)
  const spine = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(bh * 0.5, bh * 0.5, bd, 14, 1, false, Math.PI, Math.PI)),
    spineMat,
  );
  spine.rotation.x = Math.PI / 2;
  spine.position.set(-bw * 0.5, bh * 0.5, 0);

  // Raised gold-banded spine hubs wrapping cleanly around the -X spine
  for (const hz of [-0.14, -0.05, 0.05, 0.14]) {
    const hub = new THREE.Mesh(
      builder.geo(new THREE.TorusGeometry(bh * 0.52, 0.005, 6, 12, Math.PI)),
      brassMat,
    );
    hub.rotation.z = Math.PI / 2;
    hub.position.set(-bw * 0.5, bh * 0.5, hz);
    book.add(hub);
  }

  // Crimson silk bookmark ribbon emerging from bottom page edge
  const bookmark = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.024, 0.004, 0.09)), ribbonMat);
  bookmark.position.set(0.05, 0.012, bd * 0.5 + 0.032);
  bookmark.rotation.y = 0.12;

  // Sealed satin ribbon belly-band & stamped crimson wax seal
  const band = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(bw + 0.012, bh + 0.008, 0.042)), ribbonMat);
  band.position.set(0, bh * 0.5, 0.09);

  const sealRim = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.042, 0.046, 0.012, 16)), waxMat);
  sealRim.position.set(0.02, bh + 0.008, 0.09);
  const sealRing = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.032, 0.006, 6, 16)), waxMat);
  sealRing.rotation.x = Math.PI / 2;
  sealRing.position.set(0.02, bh + 0.013, 0.09);

  book.add(botBoard, pagesBlock, topBoard, spine, bookmark, band, sealRim, sealRing);
  bench.add(book);

  // Sculpted Brass Fountain Pen resting cleanly on the stone bench beside the journal
  const pen = new THREE.Group();
  pen.position.set(0.24, 0.427, 0.04);
  pen.rotation.y = -0.35;

  const lacquerMat = builder.stdMat({ color: '#1b243d', roughness: 0.22, metalness: 0.45 });
  const barrelPts = [
    new THREE.Vector2(0.0, -0.14),
    new THREE.Vector2(0.009, -0.135),
    new THREE.Vector2(0.014, -0.02),
    new THREE.Vector2(0.014, 0.06),
    new THREE.Vector2(0.011, 0.07),
    new THREE.Vector2(0.010, 0.115),
    new THREE.Vector2(0.0, 0.115),
  ];
  const barrelGeo = builder.geo(new THREE.LatheGeometry(barrelPts, 14));
  barrelGeo.rotateX(Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, lacquerMat);
  barrel.castShadow = true;

  // Brass mid-ring, grip collar, end finial & pocket clip
  const midRing = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.015, 0.015, 0.016, 14)), brassMat);
  midRing.rotation.x = Math.PI / 2;
  midRing.position.z = 0.06;

  const endCap = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.009, 0.011, 0.024, 12)), brassMat);
  endCap.rotation.x = Math.PI / 2;
  endCap.position.z = -0.135;

  const clip = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.004, 0.005, 0.11)), brassMat);
  clip.position.set(0, 0.016, -0.05);

  // Pointed golden fountain pen nib
  const nibShape = new THREE.Shape();
  nibShape.moveTo(0, 0);
  nibShape.lineTo(0.009, 0.012);
  nibShape.lineTo(0.005, 0.046);
  nibShape.lineTo(0, 0.056);
  nibShape.lineTo(-0.005, 0.046);
  nibShape.lineTo(-0.009, 0.012);
  nibShape.closePath();
  const nibGeo = builder.geo(new THREE.ShapeGeometry(nibShape, 2));
  nibGeo.rotateX(Math.PI / 2);
  const nib = new THREE.Mesh(nibGeo, brassMat);
  nib.position.set(0, 0.002, 0.114);

  pen.add(barrel, midRing, endCap, clip, nib);
  bench.add(pen);

  builder.group.add(bench);
}

function addGroundConfetti(
  builder: DioramaBuilder,
  floorY: number,
  colorsHex: string[],
  seed: number,
  count: number,
): void {
  const rng = createRng(seed);

  // Gently curved metallic foil strip so it catches highlights from every angle
  const stripGeo = builder.geo(new THREE.PlaneGeometry(0.11, 0.036, 3, 1));
  const pos = stripGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    pos.setZ(i, Math.sin((px / 0.055) * Math.PI * 0.5) * 0.008);
  }
  stripGeo.rotateX(-Math.PI / 2);
  stripGeo.computeVertexNormals();

  const stripMat = builder.stdMat({
    color: '#ffffff',
    roughness: 0.28,
    metalness: 0.72,
    side: THREE.DoubleSide,
  });

  const inst = new THREE.InstancedMesh(stripGeo, stripMat, count);
  const palette = colorsHex.map((hex) => new THREE.Color(hex));
  const dummy = new THREE.Object3D();

  let placed = 0;
  let attempts = 0;
  while (placed < count && attempts < count * 5) {
    attempts++;
    const a = rng() * Math.PI * 2;
    const rad = 2.32 + Math.pow(rng(), 0.72) * 5.2;
    const x = Math.cos(a) * rad;
    const z = Math.sin(a) * rad;
    // Keep front central camera corridor cleaner
    if (z > 0.5 && Math.abs(x) < 1.65) continue;

    dummy.position.set(x, floorY + 0.011 + rng() * 0.006, z);
    dummy.rotation.set((rng() - 0.5) * 0.18, rng() * Math.PI * 2, (rng() - 0.5) * 0.18);
    dummy.scale.set(0.75 + rng() * 0.65, 1, 0.8 + rng() * 0.55);
    dummy.updateMatrix();
    inst.setMatrixAt(placed, dummy.matrix);
    inst.setColorAt(placed, palette[placed % palette.length]);
    placed++;
  }
  inst.count = placed;
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  builder.trackDisposable(inst);
  builder.group.add(inst);
}

function createDawnCloudTexture(sunlitHex: string, midHex: string): THREE.CanvasTexture {
  const w = 512;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rng = createRng(6012026);
    ctx.clearRect(0, 0, w, h);

    // Paint soft overlapping horizontal wisps brightest along sunlit underside
    const lobes = [
      { cx: 0.50, cy: 0.56, rx: 195, ry: 34, a: 0.42 },
      { cx: 0.34, cy: 0.52, rx: 135, ry: 28, a: 0.38 },
      { cx: 0.68, cy: 0.54, rx: 145, ry: 26, a: 0.36 },
      { cx: 0.20, cy: 0.60, rx: 92, ry: 18, a: 0.28 },
      { cx: 0.82, cy: 0.58, rx: 88, ry: 17, a: 0.26 },
    ];
    for (const lobe of lobes) {
      for (let sub = 0; sub < 5; sub++) {
        const lx = lobe.cx * w + (rng() - 0.5) * 42;
        const ly = lobe.cy * h + (rng() - 0.5) * 14;
        const rx = lobe.rx * (0.78 + rng() * 0.35);
        const ry = lobe.ry * (0.75 + rng() * 0.35);
        ctx.save();
        ctx.translate(lx, ly);
        ctx.scale(1, ry / rx);
        const grad = ctx.createRadialGradient(0, rx * 0.16, rx * 0.08, 0, 0, rx);
        grad.addColorStop(0, sunlitHex);
        grad.addColorStop(0.45, midHex);
        grad.addColorStop(1, 'rgba(224, 167, 72, 0)');
        ctx.globalAlpha = lobe.a * (0.65 + rng() * 0.35);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildNewYearDayDiorama(builder: DioramaBuilder, floorY: number): void {
  // 1. Sky & Horizon: Golden Dawn Sun rising over layered mountain ridges + warm horizon glow
  builder.addSun({
    x: 3.6,
    y: 2.35,
    z: -15.5,
    radius: 1.55,
    coreColor: '#fff6d8',
    haloColor: '#e0a748',
    haloOpacity: 0.78,
  });

  // Low amber-peach dawn glow band hugging the horizon around the rising sun
  const glowTex = builder.tex(createRadialGlowTexture());
  const dawnBand = new THREE.Sprite(
    builder.mat(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: '#f2a94b',
        transparent: true,
        opacity: 0.36,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    ),
  );
  dawnBand.position.set(2.8, 1.35, -16.8);
  dawnBand.scale.set(20.5, 3.6, 1);
  builder.group.add(dawnBand);

  // Soft elongated golden-amber dawn cloud wisps drifting around the rising sun
  const cloudTexA = builder.tex(
    createDawnCloudTexture('rgba(255, 224, 152, 0.92)', 'rgba(218, 138, 76, 0.42)'),
  );
  const cloudTexB = builder.tex(
    createDawnCloudTexture('rgba(255, 210, 134, 0.88)', 'rgba(186, 114, 86, 0.38)'),
  );
  const cloudConfigs = [
    { x: -2.9, y: 3.15, z: -14.8, sx: 8.8, sy: 1.55, op: 0.72, tex: cloudTexB, phase: 0.2 },
    { x: 3.1, y: 3.55, z: -14.5, sx: 9.8, sy: 1.65, op: 0.78, tex: cloudTexA, phase: 1.5 },
    { x: 7.5, y: 2.4, z: -15.2, sx: 7.8, sy: 1.35, op: 0.68, tex: cloudTexA, phase: 2.8 },
  ];
  for (const cc of cloudConfigs) {
    const wisp = new THREE.Sprite(
      builder.mat(
        new THREE.SpriteMaterial({
          map: cc.tex,
          transparent: true,
          opacity: cc.op,
          depthWrite: false,
          fog: false,
        }),
      ),
    );
    wisp.position.set(cc.x, cc.y, cc.z);
    wisp.scale.set(cc.sx, cc.sy, 1);
    builder.floatingObjects.push({
      mesh: wisp,
      phase: cc.phase,
      ampY: 0.045,
      speed: 0.35,
      baseY: cc.y,
    });
    builder.group.add(wisp);
  }

  builder.addHorizonRidge(floorY, '#1d2238', 18, 0.9, 2.9, 11);
  // Subtle lower foothill silhouette closer in for crisp mountain depth layering
  builder.addHorizonRidge(floorY, '#232a44', 14.2, 0.32, 1.08, 13);

  // Very faint high-sky morning stars fading out on the far upper-left
  const starRng = createRng(101);
  const starPos: number[] = [];
  for (let i = 0; i < 32; i++) {
    const sx = -13 + starRng() * 11;
    const sy = 5.2 + starRng() * 5.2;
    const sz = -14 - starRng() * 6;
    starPos.push(sx, sy, sz);
  }
  const starGeo = builder.geo(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const starMat = builder.mat(
    new THREE.PointsMaterial({
      color: '#fff6de',
      size: 0.085,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      fog: false,
    }),
  );
  builder.group.add(new THREE.Points(starGeo, starMat));

  // 2. Ground: Frost-kissed stone terrace + architectural border ring + metallic confetti
  builder.addGroundStage(floorY, 'flagstone', '#1b2034', '#2a324f', '#d9ad59', 12.5);

  const stoneTex = builder.tex(createFrostLimestoneTexture());
  const stoneMat = builder.stdMat({ map: stoneTex, roughness: 0.76, metalness: 0.05 });
  const brassMat = builder.stdMat({ color: '#d9b05a', roughness: 0.28, metalness: 0.82 });

  // Subtle flush stone-and-brass terrace collar framing the central plinth (r > 2.18)
  const terraceRing = new THREE.Mesh(
    builder.geo(new THREE.RingGeometry(2.18, 2.34, 64)),
    stoneMat,
  );
  terraceRing.rotation.x = -Math.PI / 2;
  terraceRing.position.y = floorY + 0.008;
  terraceRing.receiveShadow = true;
  const brassHairline = new THREE.Mesh(
    builder.geo(new THREE.RingGeometry(2.33, 2.365, 64)),
    brassMat,
  );
  brassHairline.rotation.x = -Math.PI / 2;
  brassHairline.position.y = floorY + 0.009;
  builder.group.add(terraceRing, brassHairline);

  addGroundConfetti(
    builder,
    floorY,
    ['#e6be63', '#f5dca0', '#f7f4ec', '#d9ad59'],
    202601,
    130,
  );

  // 3. Midground & Foreground Hero Architecture & Vignettes
  addDawnBalustrade(builder, floorY, stoneMat, brassMat);
  addArmillarySphere(builder, floorY, -2.75, 0.55, brassMat);
  addWinterPlanterUrn(builder, floorY, 2.75, 0.55, stoneMat, brassMat);
  addStoneBenchWithJournal(builder, floorY, 3.15, 1.68, -0.48, stoneMat, brassMat);

  // Midground frost-dusted winter pines framing left & far-right horizon flanks
  builder.addPineTree(-5.5, floorY, -3.7, 0.92, {
    snowy: true,
    decorated: false,
    foliageColor: '#1a3832',
  });
  builder.addPineTree(-6.6, floorY, -0.8, 0.76, {
    snowy: true,
    decorated: false,
    foliageColor: '#1d3e37',
  });
  builder.addPineTree(6.3, floorY, -2.4, 0.84, {
    snowy: true,
    decorated: false,
    foliageColor: '#1a3832',
  });
}

/* -------------------------------------------------------------------------- */
/*  EVENT 2: event-nye (New Year's Eve Finale)                                */
/* -------------------------------------------------------------------------- */

function createArtDecoWindowTextures(): {
  colorMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = w;
  cCanvas.height = h;
  const cCtx = cCanvas.getContext('2d')!;

  const eCanvas = document.createElement('canvas');
  eCanvas.width = w;
  eCanvas.height = h;
  const eCtx = eCanvas.getContext('2d')!;

  const rng = createRng(123199);

  cCtx.fillStyle = '#0a0e1b';
  cCtx.fillRect(0, 0, w, h);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);

  // Subtle vertical architectural rib shading
  for (let px = 0; px < w; px += 16) {
    cCtx.fillStyle = '#0d1324';
    cCtx.fillRect(px, 0, 3, h);
  }

  // Fine, crisp skyscraper window slits (tiny warm architectural pinpoints, no big blocks)
  const cols = 28;
  const rows = 76;
  const cw = w / cols;
  const rh = h / rows;

  const litColors = ['#d8b263', '#e8cc86', '#b88c3e', '#c9a050'];
  for (let r = 2; r < rows - 2; r++) {
    // Occasional dark mechanical floor bands
    if (r % 19 === 0) continue;
    const isCrownBand = r < 5;
    const rowLitBias = isCrownBand ? 0.34 : 0.16;
    for (let c = 1; c < cols - 1; c++) {
      if (rng() < rowLitBias) {
        const col = litColors[Math.floor(rng() * litColors.length)];
        const wx = c * cw + 5;
        const wy = r * rh + 2;
        const ww = Math.max(2, cw - 11);
        const wh = Math.max(2, rh - 4.2);
        cCtx.fillStyle = col;
        cCtx.fillRect(wx, wy, ww, wh);
        eCtx.fillStyle = col;
        eCtx.fillRect(wx, wy, ww, wh);
      } else {
        cCtx.fillStyle = '#070a14';
        cCtx.fillRect(c * cw + 5, r * rh + 2, Math.max(2, cw - 11), Math.max(2, rh - 4.2));
      }
    }
  }

  const colorMap = new THREE.CanvasTexture(cCanvas);
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.colorSpace = THREE.SRGBColorSpace;

  const emissiveMap = new THREE.CanvasTexture(eCanvas);
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;

  return { colorMap, emissiveMap };
}

function addArtDecoSkyline(builder: DioramaBuilder, floorY: number): void {
  const { colorMap, emissiveMap } = createArtDecoWindowTextures();
  builder.tex(colorMap);
  builder.tex(emissiveMap);

  // Subtle dark #0a0e1b facades with restrained warm architectural window slits
  const towerMatA = builder.stdMat({
    color: '#0a0e1b',
    map: colorMap,
    emissive: '#e6be6c',
    emissiveMap,
    emissiveIntensity: 0.65,
    roughness: 0.88,
    metalness: 0.12,
    fog: false,
  });
  const towerMatB = builder.stdMat({
    color: '#0a0e1b',
    map: colorMap,
    emissive: '#d6ab56',
    emissiveMap,
    emissiveIntensity: 0.58,
    roughness: 0.88,
    metalness: 0.12,
    fog: false,
  });
  const silhouetteMat = builder.mat(
    new THREE.MeshBasicMaterial({ color: '#080b16', side: THREE.DoubleSide, fog: false }),
  );
  const spireMat = builder.stdMat({
    color: '#2c2720',
    emissive: '#a8843c',
    emissiveIntensity: 0.35,
    roughness: 0.45,
    metalness: 0.65,
    fog: false,
  });

  builder.pulsingEmissives.push(
    { material: towerMatA, baseIntensity: 0.65, amp: 0.08, speed: 1.4, phase: 0.0 },
    { material: towerMatB, baseIntensity: 0.58, amp: 0.08, speed: 1.9, phase: 1.7 },
  );

  // Continuous layered lower metropolitan horizon silhouette so there are no empty gaps
  builder.addHorizonRidge(floorY, '#080b16', 22.6, 0.85, 2.05, 18);

  const rng = createRng(19291231);
  // Organically clustered skyline districts around r = 18.5..22.0
  const districtCenters = [
    -Math.PI * 0.86,
    -Math.PI * 0.68,
    -Math.PI * 0.50,
    -Math.PI * 0.32,
    -Math.PI * 0.14,
  ];
  const towerAngles: number[] = [];
  // Dense organic downtown clusters across the visible rear skyline
  for (const center of districtCenters) {
    const clusterCount = 7;
    for (let k = 0; k < clusterCount; k++) {
      towerAngles.push(center + (rng() - 0.5) * 0.34);
    }
  }
  // Fill subtle mid-rise outer ring buildings around the sides and front flanks
  for (let i = 0; i < 18; i++) {
    towerAngles.push(-Math.PI + (i / 18) * Math.PI * 2 + (rng() - 0.5) * 0.12);
  }

  for (let i = 0; i < towerAngles.length; i++) {
    const a = towerAngles[i];
    const sinA = Math.sin(a);
    const isRearDistrict = sinA < 0.08;
    const r = 18.6 + rng() * 3.2;
    const h = isRearDistrict ? 2.1 + Math.pow(rng(), 0.75) * 3.9 : 1.25 + rng() * 1.45;
    const w = 0.85 + rng() * 1.45;
    const d = 0.85 + rng() * 1.15;
    const mat = i % 3 === 0 ? silhouetteMat : i % 2 === 0 ? towerMatA : towerMatB;

    const tower = new THREE.Group();
    tower.position.set(Math.cos(a) * r, floorY - 0.15, Math.sin(a) * r);
    tower.rotation.y = -a + Math.PI / 2;

    const h1 = h * 0.64;
    const tier1 = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(w, h1, d)), mat);
    tier1.position.y = h1 * 0.5;
    tower.add(tier1);

    const h2 = h * 0.24;
    const tier2 = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(w * 0.72, h2, d * 0.72)), mat);
    tier2.position.y = h1 + h2 * 0.5;
    tower.add(tier2);

    if (h > 3.2) {
      const h3 = h * 0.12;
      const tier3 = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(w * 0.44, h3, d * 0.44)), mat);
      tier3.position.y = h1 + h2 + h3 * 0.5;
      tower.add(tier3);
    }

    // Subtle Art-Deco slender spires only on the tallest rear landmark towers
    if (isRearDistrict && h > 4.6) {
      const spireH = 0.55 + rng() * 0.45;
      const spire = new THREE.Mesh(
        builder.geo(new THREE.CylinderGeometry(0.014, 0.055, spireH, 6)),
        spireMat,
      );
      spire.position.y = h + spireH * 0.5;
      tower.add(spire);
    }

    builder.group.add(tower);
  }
}

function addFireworks(builder: DioramaBuilder): void {
  const glowTex = builder.tex(createRadialGlowTexture());
  const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;

  // High midnight starfield behind fireworks (fog: false)
  const starRng = createRng(311299);
  const starPos: number[] = [];
  for (let i = 0; i < 110; i++) {
    const a = starRng() * Math.PI * 2;
    const rad = 14 + starRng() * 14;
    starPos.push(Math.cos(a) * rad, 3.8 + starRng() * 8.5, Math.sin(a) * rad - 4);
  }
  const starGeo = builder.geo(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const starMat = builder.mat(
    new THREE.PointsMaterial({
      map: glowTex,
      color: '#fff4d4',
      size: 0.18,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  builder.group.add(new THREE.Points(starGeo, starMat));

  const bursts = [
    { x: -6.1, y: 6.05, z: -13.8, radius: 1.82, cA: '#f5cc73', cB: '#fff0cc', phase: 0.0, rays: 52 },
    { x: -4.1, y: 4.95, z: -14.2, radius: 1.48, cA: '#fff0cc', cB: '#ffbe78', phase: 1.4, rays: 44 },
    { x: 4.05, y: 5.05, z: -14.2, radius: 1.52, cA: '#f5cc73', cB: '#fff0cc', phase: 2.7, rays: 48 },
    { x: 6.05, y: 6.25, z: -14.4, radius: 1.88, cA: '#ffbe78', cB: '#fff0cc', phase: 0.8, rays: 54 },
    { x: 7.45, y: 4.75, z: -12.8, radius: 1.35, cA: '#f5cc73', cB: '#ffe2a3', phase: 2.1, rays: 40 },
  ];

  // Shared pulsed firework streak shader
  const streakMat = builder.mat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        attribute float aProgress;
        attribute float aPhase;
        attribute vec3 aColor;
        uniform float uTime;
        varying float vProgress;
        varying float vPulse;
        varying vec3 vColor;

        void main() {
          vProgress = aProgress;
          vColor = aColor;
          vPulse = 0.72 + 0.28 * sin(uTime * 1.9 + aPhase);
          float expand = 0.94 + 0.09 * sin(uTime * 1.15 + aPhase);
          vec3 p = position * expand;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying float vProgress;
        varying float vPulse;
        varying vec3 vColor;

        void main() {
          float tailFade = smoothstep(0.02, 0.35, vProgress);
          float headBoost = 0.55 + 0.85 * pow(vProgress, 1.45);
          float alpha = tailFade * headBoost * vPulse * 0.88;
          gl_FragColor = vec4(vColor * (1.05 + 0.35 * vPulse), alpha);
        }
      `,
    }),
  );
  builder.shaderMaterials.push(streakMat);

  // Shared glowing firework spark-tip points shader
  const sparkMat = builder.mat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uMap: { value: glowTex },
        uDpr: { value: dpr },
      },
      vertexShader: `
        attribute float aPhase;
        attribute float aBurstPhase;
        attribute float aSize;
        attribute vec3 aColor;
        uniform float uTime;
        uniform float uDpr;
        varying vec3 vColor;
        varying float vSpark;

        void main() {
          vColor = aColor;
          vSpark = 0.65 + 0.35 * sin(uTime * 2.6 + aPhase);
          float expand = 0.94 + 0.09 * sin(uTime * 1.15 + aBurstPhase);
          vec4 mvPos = modelViewMatrix * vec4(position * expand, 1.0);
          gl_PointSize = clamp(aSize * uDpr * (220.0 / max(1.0, -mvPos.z)), 4.0, 28.0);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        varying vec3 vColor;
        varying float vSpark;

        void main() {
          vec4 tex = texture2D(uMap, gl_PointCoord);
          if (tex.a < 0.02) discard;
          gl_FragColor = vec4(vColor * 1.35, tex.a * vSpark);
        }
      `,
    }),
  );
  builder.shaderMaterials.push(sparkMat);

  for (let bIdx = 0; bIdx < bursts.length; bIdx++) {
    const b = bursts[bIdx];
    const rng = createRng(9000 + bIdx * 131);
    const burstGroup = new THREE.Group();
    burstGroup.position.set(b.x, b.y, b.z);

    const cA = new THREE.Color(b.cA);
    const cB = new THREE.Color(b.cB);

    const positions: number[] = [];
    const progresses: number[] = [];
    const phases: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];

    const tipPositions: number[] = [];
    const tipColors: number[] = [];
    const tipPhases: number[] = [];
    const tipBurstPhases: number[] = [];
    const tipSizes: number[] = [];

    const segsPerRay = 7;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    let vOff = 0;

    for (let r = 0; r < b.rays; r++) {
      // Fibonacci sphere distribution with slight organic jitter
      const ty = 1 - (r / (b.rays - 1)) * 2;
      const radAtY = Math.sqrt(Math.max(0, 1 - ty * ty));
      const theta = goldenAngle * r + (rng() - 0.5) * 0.25;

      const dir = new THREE.Vector3(
        Math.cos(theta) * radAtY,
        ty + (rng() - 0.5) * 0.14,
        Math.sin(theta) * radAtY,
      ).normalize();

      const rayLen = b.radius * (0.74 + rng() * 0.34);
      const droop = 0.22 * rayLen;
      const rayColor = r % 2 === 0 ? cA : cB;

      // Orthogonal ribbon tangent for crisp 3D visibility from any angle
      const upRef = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      const sideA = new THREE.Vector3().crossVectors(dir, upRef).normalize();

      for (let s = 0; s <= segsPerRay; s++) {
        const t = THREE.MathUtils.lerp(0.1, 1.0, s / segsPerRay);
        const p = dir.clone().multiplyScalar(rayLen * t);
        p.y -= droop * t * t;

        // Taper from fine root to glowing wider tip-neck
        const halfW = THREE.MathUtils.lerp(0.005, 0.022, t);
        const pL = p.clone().addScaledVector(sideA, -halfW);
        const pR = p.clone().addScaledVector(sideA, halfW);

        positions.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z);
        progresses.push(t, t);
        phases.push(b.phase, b.phase);
        colors.push(rayColor.r, rayColor.g, rayColor.b, rayColor.r, rayColor.g, rayColor.b);
      }

      for (let s = 0; s < segsPerRay; s++) {
        const i0 = vOff + s * 2;
        const i1 = i0 + 1;
        const i2 = i0 + 2;
        const i3 = i0 + 3;
        indices.push(i0, i2, i1, i1, i2, i3);
      }
      vOff += (segsPerRay + 1) * 2;

      // Glowing spark tip at end of arc
      const tip = dir.clone().multiplyScalar(rayLen);
      tip.y -= droop;
      tipPositions.push(tip.x, tip.y, tip.z);
      tipColors.push(cB.r, cB.g, cB.b);
      tipPhases.push(b.phase + rng() * 0.9);
      tipBurstPhases.push(b.phase);
      tipSizes.push(1.5 + rng() * 1.1);
    }

    const streakGeo = builder.geo(new THREE.BufferGeometry());
    streakGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    streakGeo.setAttribute('aProgress', new THREE.Float32BufferAttribute(progresses, 1));
    streakGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1));
    streakGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(colors, 3));
    streakGeo.setIndex(indices);
    burstGroup.add(new THREE.Mesh(streakGeo, streakMat));

    const sparkGeo = builder.geo(new THREE.BufferGeometry());
    sparkGeo.setAttribute('position', new THREE.Float32BufferAttribute(tipPositions, 3));
    sparkGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(tipColors, 3));
    sparkGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(tipPhases, 1));
    sparkGeo.setAttribute('aBurstPhase', new THREE.Float32BufferAttribute(tipBurstPhases, 1));
    sparkGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(tipSizes, 1));
    burstGroup.add(new THREE.Points(sparkGeo, sparkMat));

    // Soft glowing bloom core sprite
    const coreMat = builder.mat(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: b.cB,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    );
    const coreSprite = new THREE.Sprite(coreMat);
    coreSprite.scale.set(b.radius * 1.15, b.radius * 1.15, 1);
    burstGroup.add(coreSprite);

    builder.group.add(burstGroup);
  }
}

function createClockDialTextures(): {
  colorMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const size = 512;
  const cx = size / 2;
  const cy = size / 2;

  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const cCtx = cCanvas.getContext('2d')!;

  const eCanvas = document.createElement('canvas');
  eCanvas.width = size;
  eCanvas.height = size;
  const eCtx = eCanvas.getContext('2d')!;

  // Backlit champagne-ivory frosted dial background
  const bg = cCtx.createRadialGradient(cx, cy, 20, cx, cy, cx - 8);
  bg.addColorStop(0, '#fff9e6');
  bg.addColorStop(0.68, '#f7e0a3');
  bg.addColorStop(1, '#d9ab50');
  cCtx.fillStyle = bg;
  cCtx.fillRect(0, 0, size, size);

  const eBg = eCtx.createRadialGradient(cx, cy, 20, cx, cy, cx - 8);
  eBg.addColorStop(0, '#fff5d1');
  eBg.addColorStop(0.72, '#f0c869');
  eBg.addColorStop(1, '#ba872d');
  eCtx.fillStyle = eBg;
  eCtx.fillRect(0, 0, size, size);

  // Subtle Art-Deco sunburst hairlines on color dial
  cCtx.strokeStyle = 'rgba(184, 134, 42, 0.25)';
  cCtx.lineWidth = 1.5;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    cCtx.beginPath();
    cCtx.moveTo(cx + Math.cos(a) * 32, cy + Math.sin(a) * 32);
    cCtx.lineTo(cx + Math.cos(a) * 145, cy + Math.sin(a) * 145);
    cCtx.stroke();
  }

  const drawDetails = (ctx: CanvasRenderingContext2D, inkColor: string) => {
    ctx.strokeStyle = inkColor;
    ctx.fillStyle = inkColor;

    // Inner & outer chapter rings
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 232, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 208, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 134, 0, Math.PI * 2);
    ctx.stroke();

    // 60 crisp minute tick marks
    for (let m = 0; m < 60; m++) {
      const a = (m / 60) * Math.PI * 2 - Math.PI / 2;
      const major = m % 5 === 0;
      const rIn = major ? 210 : 218;
      const rOut = 230;
      ctx.lineWidth = major ? 4.5 : 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
      ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
      ctx.stroke();
    }

    // Crisp Roman numerals XII, I..XI
    const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    ctx.font = 'bold 34px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      const rx = cx + Math.cos(a) * 172;
      const ry = cy + Math.sin(a) * 172;
      ctx.save();
      ctx.translate(rx, ry);
      // Keep numerals radially upright around top half, readable everywhere
      ctx.rotate(a + Math.PI / 2);
      ctx.fillText(numerals[i], 0, 0);
      ctx.restore();
    }
  };

  drawDetails(cCtx, '#151926');
  // Mask out numerals and chapter rings from emissive map for razor-sharp night contrast
  drawDetails(eCtx, '#000000');

  const colorMap = new THREE.CanvasTexture(cCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  const emissiveMap = new THREE.CanvasTexture(eCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  return { colorMap, emissiveMap };
}

function addClocktowerArchway(
  builder: DioramaBuilder,
  floorY: number,
  brassMat: THREE.MeshStandardMaterial,
): void {
  const obsidianMat = builder.stdMat({
    color: '#14192b',
    roughness: 0.42,
    metalness: 0.28,
  });
  const beaconGlassMat = builder.stdMat({
    color: '#fff1c7',
    emissive: '#ffc95e',
    emissiveIntensity: 1.55,
    roughness: 0.18,
    metalness: 0.08,
  });
  builder.pulsingEmissives.push({
    material: beaconGlassMat,
    baseIntensity: 1.55,
    amp: 0.25,
    speed: 2.2,
    phase: 0.4,
  });

  const colX = 3.3;
  const colZ = -3.2;
  const capitalTopY = 4.92;

  // Twin flanking fluted obsidian columns with stepped brass capitals & beacon globes
  for (const side of [-1, 1]) {
    const col = new THREE.Group();
    col.position.set(side * colX, floorY, colZ);

    // Stepped Art-Deco base plinth
    const b1 = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.86, 0.16, 0.86)), obsidianMat);
    b1.position.y = 0.08;
    b1.castShadow = true;
    b1.receiveShadow = true;

    const b2 = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.70, 0.14, 0.70)), obsidianMat);
    b2.position.y = 0.23;
    b2.castShadow = true;

    const baseRing = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.32, 0.36, 0.10, 24)), brassMat);
    baseRing.position.y = 0.35;

    // Fluted dark-obsidian column shaft (tall monumental pillars rising to y ~ 4.62)
    const shaft = new THREE.Mesh(
      builder.geo(createFlutedColumnGeometry(0.25, 0.28, 4.22, 14)),
      obsidianMat,
    );
    shaft.position.y = 2.49;
    shaft.castShadow = true;
    shaft.receiveShadow = true;

    // Mid-shaft Art-Deco brass ring collar
    const midBand = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.272, 0.025, 8, 28)), brassMat);
    midBand.rotation.x = Math.PI / 2;
    midBand.position.y = 2.45;

    // Stepped brushed-brass Art-Deco capital
    const capNeck = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.31, 0.25, 0.12, 24)), brassMat);
    capNeck.position.y = 4.64;

    const capStep1 = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.68, 0.10, 0.68)), brassMat);
    capStep1.position.y = 4.75;
    capStep1.castShadow = true;

    const capStep2 = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.82, 0.10, 0.82)), brassMat);
    capStep2.position.y = 4.85;
    capStep2.castShadow = true;

    // Celebratory glowing beacon globe perched on turned brass calyx atop capital
    const calyxPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.20, 0.0),
      new THREE.Vector2(0.14, 0.07),
      new THREE.Vector2(0.08, 0.12),
      new THREE.Vector2(0.16, 0.17),
      new THREE.Vector2(0.0, 0.17),
    ];
    const calyx = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(calyxPts, 18)), brassMat);
    calyx.position.y = capitalTopY;

    const globeY = capitalTopY + 0.35;
    const globe = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.22, 22, 18)), beaconGlassMat);
    globe.position.y = globeY;

    // Delicate brass Art-Deco cage ring & top spire on beacon globe
    const globeEq = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.23, 0.012, 8, 28)), brassMat);
    globeEq.rotation.x = Math.PI / 2;
    globeEq.position.y = globeY;
    const globeMerid = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.23, 0.011, 8, 28)), brassMat);
    globeMerid.position.y = globeY;
    const globeFinial = new THREE.Mesh(builder.geo(new THREE.ConeGeometry(0.055, 0.15, 8)), brassMat);
    globeFinial.position.y = globeY + 0.28;

    const beaconLight = new THREE.PointLight('#ffd275', 1.15, 7.6, 1.5);
    beaconLight.position.y = globeY;

    col.add(
      b1,
      b2,
      baseRing,
      shaft,
      midBand,
      capNeck,
      capStep1,
      capStep2,
      calyx,
      globe,
      globeEq,
      globeMerid,
      globeFinial,
      beaconLight,
    );
    builder.group.add(col);

    // Subtle flanking low obsidian balustrade wing extending outward from column base
    const wing = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(1.4, 0.42, 0.36)), obsidianMat);
    wing.position.set(side * (colX + 1.12), floorY + 0.21, colZ + 0.48);
    wing.rotation.y = side * -0.42;
    wing.castShadow = true;
    wing.receiveShadow = true;
    const wingCap = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(1.44, 0.06, 0.42)), brassMat);
    wingCap.position.set(side * (colX + 1.12), floorY + 0.44, colZ + 0.48);
    wingCap.rotation.y = side * -0.42;
    builder.group.add(wing, wingCap);
  }

  // Arched Brass Chime Truss connecting the two capitals up to the central Midnight Clock
  // Clock center at world Y ~ 5.68 (floorY + 5.86), 100% unobstructed above jar lid!
  const clockY = floorY + 5.86;
  const archSpanLeft: THREE.Vector3[] = [];
  const archSpanRight: THREE.Vector3[] = [];
  const lowerArchLeft: THREE.Vector3[] = [];
  const lowerArchRight: THREE.Vector3[] = [];

  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const lx = THREE.MathUtils.lerp(-colX, 0, t);
    const rx = THREE.MathUtils.lerp(colX, 0, t);
    // Smooth parabolic/catenary arch from capital top (floorY + 4.88) up to clock housing
    const archH = Math.sin(t * Math.PI * 0.5);
    const upperY = THREE.MathUtils.lerp(floorY + 4.88, clockY, Math.pow(archH, 0.85));
    const lowerY = THREE.MathUtils.lerp(floorY + 4.62, clockY - 0.36, Math.pow(archH, 0.85));
    archSpanLeft.push(new THREE.Vector3(lx, upperY, colZ));
    archSpanRight.push(new THREE.Vector3(rx, upperY, colZ));
    lowerArchLeft.push(new THREE.Vector3(lx, lowerY, colZ));
    lowerArchRight.push(new THREE.Vector3(rx, lowerY, colZ));
  }

  for (const pts of [archSpanLeft, archSpanRight]) {
    const beam = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(pts, 0.055, 0.048, 24, 10)),
      brassMat,
    );
    beam.castShadow = true;
    builder.group.add(beam);
  }
  for (const pts of [lowerArchLeft, lowerArchRight]) {
    const rib = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(pts, 0.036, 0.032, 24, 8)),
      brassMat,
    );
    builder.group.add(rib);
  }

  // Vertical Art-Deco truss web struts between upper & lower arch ribs + suspended chimes
  for (let i = 2; i <= 11; i += 2) {
    for (const [upper, lower] of [
      [archSpanLeft, lowerArchLeft],
      [archSpanRight, lowerArchRight],
    ]) {
      const pTop = upper[i];
      const pBot = lower[i];
      const strutLen = pTop.y - pBot.y;
      const strut = new THREE.Mesh(
        builder.geo(new THREE.CylinderGeometry(0.015, 0.015, strutLen, 8)),
        brassMat,
      );
      strut.position.set(pTop.x, (pTop.y + pBot.y) * 0.5, colZ);
      builder.group.add(strut);
    }
  }

  // Suspended graduated tubular golden chime bells hanging from outer flanks of arch
  for (const side of [-1, 1]) {
    const chimeXOffsets = [2.42, 2.22, 2.02];
    const chimeLengths = [0.58, 0.72, 0.86];
    for (let c = 0; c < 3; c++) {
      const cx = side * chimeXOffsets[c];
      const t = 1 - Math.abs(cx) / colX;
      const anchorY = THREE.MathUtils.lerp(floorY + 4.62, clockY - 0.36, Math.pow(Math.sin(t * Math.PI * 0.5), 0.85));

      const chimeGroup = new THREE.Group();
      chimeGroup.position.set(cx, anchorY, colZ);

      const cord = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.008, 0.008, 0.10, 6)), brassMat);
      cord.position.y = -0.05;
      const tube = new THREE.Mesh(
        builder.geo(new THREE.CylinderGeometry(0.036, 0.036, chimeLengths[c], 12)),
        brassMat,
      );
      tube.position.y = -0.10 - chimeLengths[c] * 0.5;
      tube.castShadow = true;

      const cap = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.036, 10, 8)), brassMat);
      cap.position.y = -0.10 - chimeLengths[c];

      chimeGroup.add(cord, tube, cap);
      builder.swayingObjects.push({
        mesh: chimeGroup,
        phase: c * 0.9 + (side > 0 ? 0.5 : 0),
        amp: 0.035,
      });
      builder.group.add(chimeGroup);
    }
  }

  // Grand Glowing Roman-Numeral Midnight Clock Face (set at 11:58!)
  const clockGroup = new THREE.Group();
  clockGroup.position.set(0, clockY, colZ);

  const dialR = 0.43;
  const housing = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(dialR + 0.065, dialR + 0.065, 0.22, 36)),
    obsidianMat,
  );
  housing.rotation.x = Math.PI / 2;
  housing.castShadow = true;

  const frontBezel = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(dialR + 0.032, 0.04, 12, 42)),
    brassMat,
  );
  frontBezel.position.z = 0.105;

  const backBezel = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(dialR + 0.032, 0.036, 10, 36)),
    brassMat,
  );
  backBezel.position.z = -0.105;

  // Compact Art-Deco sunburst rays radiating around top crown of clock housing
  for (let r = -3; r <= 3; r++) {
    const ra = r * 0.24;
    const finH = 0.13 - Math.abs(r) * 0.015;
    const fin = new THREE.Mesh(builder.geo(new THREE.ConeGeometry(0.03, finH, 4)), brassMat);
    fin.position.set(Math.sin(ra) * (dialR + 0.105), Math.cos(ra) * (dialR + 0.105), 0);
    fin.rotation.z = -ra;
    clockGroup.add(fin);
  }

  const { colorMap: dialColor, emissiveMap: dialEmissive } = createClockDialTextures();
  builder.tex(dialColor);
  builder.tex(dialEmissive);

  const dialMat = builder.stdMat({
    map: dialColor,
    emissive: '#ffdf8c',
    emissiveMap: dialEmissive,
    emissiveIntensity: 1.45,
    roughness: 0.28,
  });

  const frontDial = new THREE.Mesh(builder.geo(new THREE.CircleGeometry(dialR, 42)), dialMat);
  frontDial.position.z = 0.115;

  const backDial = new THREE.Mesh(builder.geo(new THREE.CircleGeometry(dialR, 36)), dialMat);
  backDial.rotation.y = Math.PI;
  backDial.position.z = -0.115;

  // 3D Sculpted Obsidian-Gold Clock Hands set at 11:58!
  const handMat = builder.stdMat({
    color: '#181c2b',
    roughness: 0.35,
    metalness: 0.65,
  });

  // Hour hand shape (bold Art-Deco diamond spade pointing +Y)
  const hourShape = new THREE.Shape();
  hourShape.moveTo(0, -0.038);
  hourShape.lineTo(0.028, 0.04);
  hourShape.lineTo(0.015, 0.20);
  hourShape.lineTo(0, 0.265);
  hourShape.lineTo(-0.015, 0.20);
  hourShape.lineTo(-0.028, 0.04);
  hourShape.closePath();
  const hourHand = new THREE.Mesh(builder.geo(new THREE.ShapeGeometry(hourShape)), handMat);
  hourHand.position.z = 0.125;
  // 11:58 -> slightly left of XII
  hourHand.rotation.z = 0.024;

  // Minute hand shape (crisp slender lance pointing +Y)
  const minShape = new THREE.Shape();
  minShape.moveTo(0, -0.045);
  minShape.lineTo(0.02, 0.055);
  minShape.lineTo(0.011, 0.325);
  minShape.lineTo(0, 0.385);
  minShape.lineTo(-0.011, 0.325);
  minShape.lineTo(-0.02, 0.055);
  minShape.closePath();
  const minHand = new THREE.Mesh(builder.geo(new THREE.ShapeGeometry(minShape)), handMat);
  minHand.position.z = 0.132;
  // 58 minutes -> 2 minutes before XII (+12 deg = +0.2094 rad around +Z)
  minHand.rotation.z = (2 / 60) * Math.PI * 2;

  const centerBoss = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.036, 12, 12)), brassMat);
  centerBoss.scale.set(1, 1, 0.55);
  centerBoss.position.z = 0.138;

  clockGroup.add(housing, frontBezel, backBezel, frontDial, backDial, hourHand, minHand, centerBoss);
  builder.group.add(clockGroup);
}

function createChampagneLabelTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f5ecd4';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#b88a2e';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(18, 18, w - 36, h - 36);

    // Art-Deco sunburst crest
    ctx.fillStyle = '#182033';
    ctx.beginPath();
    ctx.arc(w / 2, 52, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#dfb556';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w / 2, 52, 21, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#182033';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('MINUIT', w / 2, 102);

    ctx.fillStyle = '#9e7523';
    ctx.font = '13px Georgia, serif';
    ctx.fillText('GRANDE RÉSERVE', w / 2, 126);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addChampagneIceBucketStand(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  brassMat: THREE.MeshStandardMaterial,
): void {
  const stand = new THREE.Group();
  stand.position.set(x, floorY, z);

  // Turned pedestal stand via LatheGeometry (y = 0 to 0.72)
  const standPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.24, 0.0),
    new THREE.Vector2(0.23, 0.035),
    new THREE.Vector2(0.16, 0.065),
    new THREE.Vector2(0.055, 0.11),
    new THREE.Vector2(0.036, 0.30),
    new THREE.Vector2(0.062, 0.36),
    new THREE.Vector2(0.035, 0.42),
    new THREE.Vector2(0.034, 0.65),
    new THREE.Vector2(0.18, 0.71),
    new THREE.Vector2(0.19, 0.73),
    new THREE.Vector2(0.0, 0.72),
  ];
  const pedestal = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(standPts, 24)), brassMat);
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  stand.add(pedestal);

  // Flared brushed-brass champagne ice bucket seated cleanly in cradle (y = 0.71 to 1.15)
  const bucketPts = [
    new THREE.Vector2(0.0, 0.71),
    new THREE.Vector2(0.155, 0.71),
    new THREE.Vector2(0.165, 0.75),
    new THREE.Vector2(0.145, 0.77),
    new THREE.Vector2(0.195, 0.97),
    new THREE.Vector2(0.235, 1.11),
    new THREE.Vector2(0.252, 1.135),
    new THREE.Vector2(0.235, 1.155),
    new THREE.Vector2(0.215, 1.13),
    new THREE.Vector2(0.17, 0.96),
    new THREE.Vector2(0.0, 0.95),
  ];
  const bucket = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(bucketPts, 28)), brassMat);
  bucket.castShadow = true;
  bucket.receiveShadow = true;
  stand.add(bucket);

  // Dual brass ring handles anchored into sculpted bosses
  const bossGeo = builder.geo(new THREE.SphereGeometry(0.028, 10, 10));
  const ringGeo = builder.geo(new THREE.TorusGeometry(0.052, 0.01, 8, 18));
  for (const side of [-1, 1]) {
    const boss = new THREE.Mesh(bossGeo, brassMat);
    boss.position.set(side * 0.215, 1.03, 0);
    const ring = new THREE.Mesh(ringGeo, brassMat);
    ring.rotation.y = Math.PI / 2;
    ring.rotation.x = side * 0.22;
    ring.position.set(side * 0.235, 0.99, 0);
    stand.add(boss, ring);
  }

  // Crushed translucent ice cubes packed around bottle base
  const iceMat = builder.stdMat({
    color: '#dff0ff',
    roughness: 0.14,
    metalness: 0.08,
    transparent: true,
    opacity: 0.84,
  });
  const iceGeo = builder.geo(new THREE.IcosahedronGeometry(0.042, 0));
  const iceRng = createRng(4412);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + iceRng() * 0.3;
    const rr = 0.07 + iceRng() * 0.11;
    const cube = new THREE.Mesh(iceGeo, iceMat);
    cube.position.set(Math.cos(a) * rr, 1.06 + iceRng() * 0.06, Math.sin(a) * rr);
    cube.rotation.set(iceRng() * 3, iceRng() * 3, iceRng() * 3);
    cube.scale.set(0.8 + iceRng() * 0.5, 0.65 + iceRng() * 0.4, 0.8 + iceRng() * 0.5);
    stand.add(cube);
  }

  // Dark-emerald foil-necked champagne bottle nestled at a festive tilt
  const bottle = new THREE.Group();
  bottle.position.set(0.02, 0.96, 0.01);
  bottle.rotation.z = -0.26;
  bottle.rotation.x = 0.14;

  const emeraldGlassMat = builder.stdMat({
    color: '#113c24',
    roughness: 0.12,
    metalness: 0.16,
  });
  const foilMat = builder.stdMat({
    color: '#ecc766',
    roughness: 0.22,
    metalness: 0.86,
  });

  const bottlePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.078, 0.0),
    new THREE.Vector2(0.082, 0.22),
    new THREE.Vector2(0.074, 0.29),
    new THREE.Vector2(0.044, 0.37),
    new THREE.Vector2(0.025, 0.47),
    new THREE.Vector2(0.024, 0.56),
    new THREE.Vector2(0.0, 0.56),
  ];
  const bottleBody = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(bottlePts, 24)), emeraldGlassMat);
  bottleBody.castShadow = true;
  bottle.add(bottleBody);

  // Gold foil neck hood & mushroom cork silhouette
  const foilPts = [
    new THREE.Vector2(0.044, 0.372),
    new THREE.Vector2(0.027, 0.47),
    new THREE.Vector2(0.027, 0.55),
    new THREE.Vector2(0.032, 0.565),
    new THREE.Vector2(0.029, 0.595),
    new THREE.Vector2(0.018, 0.61),
    new THREE.Vector2(0.0, 0.614),
  ];
  const foilHood = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(foilPts, 20)), foilMat);
  bottle.add(foilHood);

  // Crimson neck ribbon band
  const neckRibbon = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.046, 0.049, 0.022, 20, 1, true)),
    builder.stdMat({ color: '#a82924', roughness: 0.45, side: THREE.DoubleSide }),
  );
  neckRibbon.position.y = 0.378;
  bottle.add(neckRibbon);

  // Vintage paper & gold-bordered front label
  const labelTex = builder.tex(createChampagneLabelTexture());
  const labelMesh = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.0835, 0.0835, 0.13, 20, 1, true, -Math.PI * 0.42, Math.PI * 0.84)),
    builder.stdMat({ map: labelTex, roughness: 0.55 }),
  );
  labelMesh.position.y = 0.175;
  bottle.add(labelMesh);

  stand.add(bottle);
  builder.group.add(stand);
}

function addChampagneFluteTray(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  brassMat: THREE.MeshStandardMaterial,
): void {
  const root = new THREE.Group();
  root.position.set(x, floorY, z);

  const obsidianMat = builder.stdMat({
    color: '#151a2d',
    roughness: 0.35,
    metalness: 0.25,
  });

  // Slender matching Art-Deco cocktail pedestal table so the flutes catch light cleanly
  const tablePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.24, 0.0),
    new THREE.Vector2(0.23, 0.032),
    new THREE.Vector2(0.14, 0.065),
    new THREE.Vector2(0.048, 0.10),
    new THREE.Vector2(0.032, 0.32),
    new THREE.Vector2(0.055, 0.37),
    new THREE.Vector2(0.032, 0.42),
    new THREE.Vector2(0.034, 0.58),
    new THREE.Vector2(0.28, 0.62),
    new THREE.Vector2(0.30, 0.65),
    new THREE.Vector2(0.0, 0.65),
  ];
  const tableBase = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(tablePts, 24)), obsidianMat);
  tableBase.castShadow = true;
  tableBase.receiveShadow = true;
  root.add(tableBase);

  const tableTrim = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.30, 0.012, 8, 28)), brassMat);
  tableTrim.rotation.x = Math.PI / 2;
  tableTrim.position.y = 0.65;
  root.add(tableTrim);

  // Round brushed-brass serving tray resting cleanly on the tabletop (y = 0.658)
  const trayY = 0.658;
  const trayPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.31, 0.0),
    new THREE.Vector2(0.335, 0.024),
    new THREE.Vector2(0.328, 0.044),
    new THREE.Vector2(0.315, 0.044),
    new THREE.Vector2(0.30, 0.016),
    new THREE.Vector2(0.0, 0.016),
  ];
  const trayMesh = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(trayPts, 32)), brassMat);
  trayMesh.position.y = trayY;
  trayMesh.castShadow = true;
  trayMesh.receiveShadow = true;
  root.add(trayMesh);

  // Delicate brass loop handles extending horizontally from left & right tray rim
  const handleGeo = builder.geo(new THREE.TorusGeometry(0.042, 0.008, 8, 14, Math.PI));
  for (const side of [-1, 1]) {
    const h = new THREE.Mesh(handleGeo, brassMat);
    h.rotation.set(Math.PI / 2, side * Math.PI / 2, 0);
    h.position.set(side * 0.328, trayY + 0.036, 0);
    root.add(h);
  }

  // Two tall Crystal Champagne Flutes via LatheGeometry
  const crystalMat = builder.stdMat({
    color: '#eef6ff',
    roughness: 0.06,
    metalness: 0.18,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const champagneMat = builder.stdMat({
    color: '#f5d478',
    emissive: '#c4932f',
    emissiveIntensity: 0.3,
    roughness: 0.12,
    metalness: 0.25,
    transparent: true,
    opacity: 0.88,
  });

  // Tapered flute silhouette: foot -> tall stem -> collar -> elongated tulip bowl
  const flutePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.066, 0.0),
    new THREE.Vector2(0.064, 0.009),
    new THREE.Vector2(0.013, 0.022),
    new THREE.Vector2(0.010, 0.155),
    new THREE.Vector2(0.018, 0.172),
    new THREE.Vector2(0.056, 0.235),
    new THREE.Vector2(0.058, 0.345),
    new THREE.Vector2(0.051, 0.425),
    new THREE.Vector2(0.047, 0.425),
    new THREE.Vector2(0.054, 0.345),
    new THREE.Vector2(0.050, 0.24),
    new THREE.Vector2(0.012, 0.18),
    new THREE.Vector2(0.0, 0.175),
  ];
  const fluteGeo = builder.geo(new THREE.LatheGeometry(flutePts, 24));

  const liquidPts = [
    new THREE.Vector2(0.0, 0.182),
    new THREE.Vector2(0.012, 0.185),
    new THREE.Vector2(0.048, 0.242),
    new THREE.Vector2(0.052, 0.335),
    new THREE.Vector2(0.049, 0.365),
    new THREE.Vector2(0.0, 0.362),
  ];
  const liquidGeo = builder.geo(new THREE.LatheGeometry(liquidPts, 20));
  const bubbleGeo = builder.geo(new THREE.SphereGeometry(0.0045, 6, 6));
  const bubbleMat = builder.stdMat({
    color: '#fff6d6',
    emissive: '#ffe69e',
    emissiveIntensity: 0.8,
  });

  const fluteOffsets: [number, number][] = [
    [-0.105, -0.045],
    [0.105, 0.05],
  ];
  for (let f = 0; f < fluteOffsets.length; f++) {
    const [fx, fz] = fluteOffsets[f];
    const fluteGroup = new THREE.Group();
    fluteGroup.position.set(fx, trayY + 0.016, fz);

    const liquid = new THREE.Mesh(liquidGeo, champagneMat);
    const glass = new THREE.Mesh(fluteGeo, crystalMat);
    glass.renderOrder = 3;

    // Fine rising champagne effervescence bubbles inside liquid
    for (let b = 0; b < 6; b++) {
      const ba = b * 1.4 + f;
      const br = 0.008 + (b % 3) * 0.01;
      const bubble = new THREE.Mesh(bubbleGeo, bubbleMat);
      bubble.position.set(Math.cos(ba) * br, 0.22 + b * 0.024, Math.sin(ba) * br);
      fluteGroup.add(bubble);
    }

    fluteGroup.add(liquid, glass);
    root.add(fluteGroup);
  }

  builder.group.add(root);
}

function addCourtyardStarburstInlay(
  builder: DioramaBuilder,
  floorY: number,
  brassMat: THREE.MeshStandardMaterial,
): void {
  const ringIn = new THREE.Mesh(builder.geo(new THREE.RingGeometry(2.22, 2.26, 64)), brassMat);
  ringIn.rotation.x = -Math.PI / 2;
  ringIn.position.y = floorY + 0.008;

  const ringOut = new THREE.Mesh(builder.geo(new THREE.RingGeometry(4.95, 5.0, 64)), brassMat);
  ringOut.rotation.x = -Math.PI / 2;
  ringOut.position.y = floorY + 0.008;

  // 16 fine radial Art-Deco brass starburst lines inlaid outside the plinth
  const rayGeo = builder.geo(new THREE.PlaneGeometry(0.032, 2.7));
  rayGeo.rotateX(-Math.PI / 2);
  const rays = new THREE.InstancedMesh(rayGeo, brassMat, 16);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const midR = 3.6;
    dummy.position.set(Math.cos(a) * midR, floorY + 0.008, Math.sin(a) * midR);
    dummy.rotation.set(0, -a + Math.PI / 2, 0);
    dummy.updateMatrix();
    rays.setMatrixAt(i, dummy.matrix);
  }
  rays.instanceMatrix.needsUpdate = true;
  builder.trackDisposable(rays);

  builder.group.add(ringIn, ringOut, rays);
}

function addArtDecoTorcheres(
  builder: DioramaBuilder,
  floorY: number,
  brassMat: THREE.MeshStandardMaterial,
): void {
  const shadeMat = builder.stdMat({
    color: '#fff1c9',
    emissive: '#ffca62',
    emissiveIntensity: 1.35,
    roughness: 0.25,
  });

  const shadePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.08, 0.0),
    new THREE.Vector2(0.18, 0.14),
    new THREE.Vector2(0.14, 0.26),
    new THREE.Vector2(0.06, 0.34),
    new THREE.Vector2(0.0, 0.37),
  ];
  const shadeGeo = builder.geo(new THREE.LatheGeometry(shadePts, 16));
  const postGeo = builder.geo(new THREE.CylinderGeometry(0.035, 0.05, 1.95, 12));
  const baseGeo = builder.geo(new THREE.CylinderGeometry(0.12, 0.24, 0.16, 16));

  for (const side of [-1, 1]) {
    const lamp = new THREE.Group();
    lamp.position.set(side * 4.55, floorY, -0.75);

    const base = new THREE.Mesh(baseGeo, brassMat);
    base.position.y = 0.08;
    base.castShadow = true;

    const post = new THREE.Mesh(postGeo, brassMat);
    post.position.y = 1.12;
    post.castShadow = true;

    const shade = new THREE.Mesh(shadeGeo, shadeMat);
    shade.position.y = 2.08;

    const ring = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.18, 0.012, 6, 20)), brassMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 2.22;

    lamp.add(base, post, shade, ring);
    builder.group.add(lamp);
  }
}

function buildNewYearsEveDiorama(builder: DioramaBuilder, floorY: number): void {
  const brassMat = builder.stdMat({ color: '#e3b95c', roughness: 0.25, metalness: 0.85 });

  // 1. Sky & Horizon: Multi-burst 3D Golden & Champagne Fireworks + Art-Deco City Skyline
  addFireworks(builder);
  addArtDecoSkyline(builder, floorY);

  // 2. Ground: Polished obsidian-and-brass starburst courtyard plaza + brass floor rays & confetti
  builder.addGroundStage(floorY, 'zellige', '#131729', '#1e243d', '#e8ba5c', 12.5);
  addCourtyardStarburstInlay(builder, floorY, brassMat);
  addGroundConfetti(
    builder,
    floorY,
    ['#f5cc73', '#fff0cc', '#e8ba5c', '#ffbe78'],
    202612,
    115,
  );

  // Tiny scattered golden star accents near the outer courtyard edges
  const starGeo = builder.geo(createStarGeometry(0.055, 0.022, 0.012));
  const starAccent = new THREE.InstancedMesh(starGeo, brassMat, 14);
  const starRng = createRng(7712);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.3;
    const rr = 3.3 + starRng() * 2.2;
    const sx = Math.cos(a) * rr;
    const sz = Math.sin(a) * rr;
    if (sz > 0.5 && Math.abs(sx) < 1.85) {
      dummy.position.set(sx < 0 ? -2.4 : 2.4, floorY + 0.014, sz);
    } else {
      dummy.position.set(sx, floorY + 0.014, sz);
    }
    dummy.rotation.set(Math.PI / 2, 0, starRng() * Math.PI * 2);
    dummy.updateMatrix();
    starAccent.setMatrixAt(i, dummy.matrix);
  }
  starAccent.instanceMatrix.needsUpdate = true;
  builder.trackDisposable(starAccent);
  builder.group.add(starAccent);

  // 3. Midground & Foreground Hero Props
  addClocktowerArchway(builder, floorY, brassMat);
  addChampagneIceBucketStand(builder, floorY, -2.65, 0.85, brassMat);
  addChampagneFluteTray(builder, floorY, 2.55, 0.85, brassMat);
  addArtDecoTorcheres(builder, floorY, brassMat);
}

/**
 * Builds the 3D seasonal diorama environments for New Year's Day (`event-new-year-day`)
 * and New Year's Eve (`event-nye`). Returns `true` when the atmosphere ID was handled.
 */
export function buildNewYearTransitionsDiorama(
  builder: DioramaBuilder,
  atmosphereId: string,
  floorY: number,
): boolean {
  if (atmosphereId === 'event-new-year-day') {
    buildNewYearDayDiorama(builder, floorY);
    return true;
  }
  if (atmosphereId === 'event-nye') {
    buildNewYearsEveDiorama(builder, floorY);
    return true;
  }
  return false;
}
