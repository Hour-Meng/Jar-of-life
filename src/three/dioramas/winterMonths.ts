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
/*  Shared Procedural Textures & Botanical / Winter Geometry Helpers          */
/* -------------------------------------------------------------------------- */

function createTimberPlankTexture(
  builder: DioramaBuilder,
  baseHex: string,
  grainHex: string,
  plankRows = 7,
  seed = 1201,
): THREE.CanvasTexture {
  return createCanvasTex(builder, 256, 256, (ctx, w, h) => {
    const rng = createRng(seed);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);

    const rowH = h / plankRows;
    for (let r = 0; r < plankRows; r++) {
      const y0 = r * rowH;
      ctx.fillStyle = r % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(0, y0, w, rowH);

      ctx.strokeStyle = grainHex;
      for (let g = 0; g < 14; g++) {
        ctx.globalAlpha = 0.12 + rng() * 0.18;
        ctx.lineWidth = 1 + rng() * 1.4;
        const gy = y0 + 2 + rng() * (rowH - 4);
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(
          w * 0.33,
          gy + (rng() - 0.5) * 4,
          w * 0.66,
          gy + (rng() - 0.5) * 4,
          w,
          gy,
        );
        ctx.stroke();
      }
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = '#1d140e';
      ctx.fillRect(0, y0 + rowH - 2, w, 2);
    }
    ctx.globalAlpha = 1;
  });
}

function createFieldstoneTexture(
  builder: DioramaBuilder,
  mortarHex: string,
  stonePalette: string[],
  seed = 421,
  repeat: [number, number] = [1, 1],
): THREE.CanvasTexture {
  return createCanvasTex(
    builder,
    256,
    256,
    (ctx, w, h) => {
      const rng = createRng(seed);
      ctx.fillStyle = mortarHex;
      ctx.fillRect(0, 0, w, h);

      const rows = 6;
      const rowH = h / rows;
      for (let r = 0; r < rows; r++) {
        let x = r % 2 === 0 ? 0 : -24;
        while (x < w) {
          const sw = 36 + rng() * 34;
          const sh = rowH - 5;
          ctx.fillStyle = stonePalette[Math.floor(rng() * stonePalette.length)];
          ctx.beginPath();
          ctx.roundRect(x + 2, r * rowH + 2, sw - 4, sh, 6);
          ctx.fill();

          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.fillRect(x + 6, r * rowH + 5, sw * 0.55, 4);
          x += sw;
        }
      }
    },
    repeat,
  );
}

function createShingleTexture(builder: DioramaBuilder, baseHex: string, edgeHex: string): THREE.CanvasTexture {
  return createCanvasTex(
    builder,
    256,
    256,
    (ctx, w, h) => {
      const rng = createRng(9912);
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, w, h);
      const rows = 8;
      const cols = 8;
      const rw = w / cols;
      const rh = h / rows;
      for (let r = 0; r < rows; r++) {
        const offset = r % 2 === 0 ? 0 : rw * 0.5;
        for (let c = -1; c <= cols; c++) {
          const x = c * rw + offset;
          const y = r * rh;
          ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.1)';
          ctx.fillRect(x + 1, y + 1, rw - 2, rh - 2);
          ctx.strokeStyle = edgeHex;
          ctx.lineWidth = 1.6;
          ctx.strokeRect(x + 1, y + 1, rw - 2, rh - 2);
        }
      }
    },
    [2, 2],
  );
}

function createWarmWindowTextures(builder: DioramaBuilder): {
  colorTex: THREE.CanvasTexture;
  emissiveTex: THREE.CanvasTexture;
} {
  const drawPane = (ctx: CanvasRenderingContext2D, w: number, h: number, emissive: boolean) => {
    ctx.fillStyle = emissive ? '#000000' : '#2d1e14';
    ctx.fillRect(0, 0, w, h);
    const cols = 2;
    const rows = 3;
    const pad = 10;
    const cellW = (w - pad * (cols + 1)) / cols;
    const cellH = (h - pad * (rows + 1)) / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = pad + c * (cellW + pad);
        const py = pad + r * (cellH + pad);
        const grad = ctx.createRadialGradient(
          px + cellW * 0.5,
          py + cellH * 0.5,
          2,
          px + cellW * 0.5,
          py + cellH * 0.5,
          cellW * 0.9,
        );
        grad.addColorStop(0, emissive ? '#ffe4a3' : '#fff1cf');
        grad.addColorStop(1, emissive ? '#e88b2e' : '#f2aa4c');
        ctx.fillStyle = grad;
        ctx.fillRect(px, py, cellW, cellH);
      }
    }
  };

  const colorTex = createCanvasTex(builder, 128, 160, (ctx, w, h) => drawPane(ctx, w, h, false));
  const emissiveTex = createCanvasTex(builder, 128, 160, (ctx, w, h) => drawPane(ctx, w, h, true));
  return { colorTex, emissiveTex };
}

function createSmokeWispTexture(builder: DioramaBuilder, tintRgba: string): THREE.CanvasTexture {
  return createCanvasTex(builder, 128, 128, (ctx, w, h) => {
    const lobes: [number, number, number, number][] = [
      [w * 0.5, h * 0.5, 50, 0.85],
      [w * 0.39, h * 0.44, 34, 0.48],
      [w * 0.61, h * 0.47, 32, 0.44],
      [w * 0.48, h * 0.36, 32, 0.38],
    ];
    for (const [cx, cy, r, a] of lobes) {
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
      g.addColorStop(0, `rgba(${tintRgba}, ${a})`);
      g.addColorStop(0.55, `rgba(${tintRgba}, ${a * 0.35})`);
      g.addColorStop(1, `rgba(${tintRgba}, 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
  });
}

function createWoodEndGrainTexture(builder: DioramaBuilder, seed: number): THREE.CanvasTexture {
  return createCanvasTex(builder, 160, 160, (ctx, w, h) => {
    const rng = createRng(seed);
    const cx = w * 0.5;
    const cy = h * 0.5;
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, w * 0.5);
    grad.addColorStop(0, '#c89b68');
    grad.addColorStop(0.65, '#dfc092');
    grad.addColorStop(0.88, '#e8d7bc');
    grad.addColorStop(0.95, '#3b2e26');
    grad.addColorStop(1, '#edeae2');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let r = 8; r < w * 0.44; r += 5 + rng() * 3) {
      ctx.strokeStyle = 'rgba(98, 62, 32, 0.38)';
      ctx.lineWidth = 1.2 + rng() * 1.1;
      ctx.beginPath();
      for (let a = 0; a <= Math.PI * 2 + 0.25; a += 0.25) {
        const wob = Math.sin(a * 3 + r * 0.14) * 1.6;
        const px = cx + Math.cos(a) * (r + wob);
        const py = cy + Math.sin(a) * (r + wob);
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(65, 38, 18, 0.48)';
    ctx.lineWidth = 1.4;
    for (let c = 0; c < 3; c++) {
      const ang = c * 2.1 + 0.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ang) * w * 0.34, cy + Math.sin(ang) * w * 0.34);
      ctx.stroke();
    }
  });
}

function createBirchBarkTexture(builder: DioramaBuilder, seed: number): THREE.CanvasTexture {
  return createCanvasTex(builder, 128, 256, (ctx, w, h) => {
    const rng = createRng(seed);
    ctx.fillStyle = '#ece9e1';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 85; i++) {
      ctx.fillStyle = '#332f2c';
      ctx.globalAlpha = 0.28 + rng() * 0.5;
      ctx.fillRect(rng() * w, rng() * h, 14 + rng() * 34, 1.5 + rng() * 3);
    }
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = '#c8bfb2';
      ctx.globalAlpha = 0.35;
      ctx.fillRect(rng() * w, rng() * h, 16 + rng() * 28, 4 + rng() * 6);
    }
    ctx.globalAlpha = 1;
  });
}

function createPineConeGeometry(builder: DioramaBuilder, scale = 1): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 22;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const baseEnv = Math.sin(Math.pow(t, 0.78) * Math.PI) * 0.044 * scale;
    const bract = 1 + 0.16 * Math.sin(t * Math.PI * 10);
    pts.push(new THREE.Vector2(Math.max(0.001, baseEnv * bract), t * 0.135 * scale));
  }
  return builder.geo(new THREE.LatheGeometry(pts, 12));
}

function createPineNeedleGeo(builder: DioramaBuilder): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0.008, 0.045);
  s.lineTo(0, 0.095);
  s.lineTo(-0.008, 0.045);
  s.closePath();
  return builder.geo(new THREE.ShapeGeometry(s, 1));
}

function addEvergreenBoughSprig(
  builder: DioramaBuilder,
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  rotY: number,
  scale: number,
  needleHex = '#2a4a37',
  frostHex = '#eef4f8',
): void {
  const sprig = new THREE.Group();
  sprig.position.set(x, y, z);
  sprig.rotation.y = rotY;
  sprig.scale.setScalar(scale);

  const stemMat = builder.stdMat({ color: '#4d3523', roughness: 0.9 });
  const needleMat = builder.stdMat({ color: needleHex, roughness: 0.78, side: THREE.DoubleSide });
  const frostMat = builder.stdMat({ color: frostHex, roughness: 0.65 });

  const twig = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(0, 0.015, 0),
          new THREE.Vector3(0.02, 0.032, 0.16),
          new THREE.Vector3(0.01, 0.022, 0.34),
        ],
        0.014,
        0.005,
        8,
        5,
      ),
    ),
    stemMat,
  );
  sprig.add(twig);

  const needleGeo = createPineNeedleGeo(builder);
  const needleParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 16; i++) {
    const t = 0.06 + (i / 15) * 0.26;
    for (const side of [-1, 1]) {
      const g = needleGeo.clone();
      g.rotateX(-Math.PI * 0.42);
      g.rotateY(side * (0.55 + (i % 3) * 0.14));
      g.rotateZ(side * 0.25);
      g.translate(side * 0.01, 0.026, t);
      needleParts.push(g);
    }
  }
  const needlesMesh = new THREE.Mesh(mergeAndTrack(builder, needleParts), needleMat);
  needlesMesh.castShadow = true;
  sprig.add(needlesMesh);

  // Subtle frost dusting bead clusters on top of needles
  const frostGeo = builder.geo(new THREE.SphereGeometry(0.02, 6, 5));
  for (let f = 0; f < 4; f++) {
    const fp = new THREE.Mesh(frostGeo, frostMat);
    fp.position.set((f % 2 === 0 ? -1 : 1) * 0.022, 0.034, 0.1 + f * 0.062);
    fp.scale.set(1.4, 0.38, 1.1);
    sprig.add(fp);
  }

  parent.add(sprig);
}

/* -------------------------------------------------------------------------- */
/*  MONTH 12: December · Winter Almanac                                       */
/* -------------------------------------------------------------------------- */

function addWinterStudyShelter(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  rotY: number,
  snowMat: THREE.Material,
): void {
  const shelter = new THREE.Group();
  shelter.position.set(x, floorY, z);
  shelter.rotation.y = rotY;

  const stoneTex = createFieldstoneTexture(
    builder,
    '#7c756c',
    ['#989085', '#877f75', '#a69e92', '#787167'],
    1210,
    [2, 1],
  );
  const stoneMat = builder.stdMat({ map: stoneTex, roughness: 0.92 });
  const timberTex = createTimberPlankTexture(builder, '#634835', '#422e20', 8, 1211);
  const timberMat = builder.stdMat({ map: timberTex, roughness: 0.86 });
  const beamMat = builder.stdMat({ color: '#3b281c', roughness: 0.88 });
  const shingleTex = createShingleTexture(builder, '#3b3532', '#26211f');
  const roofMat = builder.stdMat({ map: shingleTex, roughness: 0.88 });
  const ironMat = builder.stdMat({ color: '#2b2d30', roughness: 0.48, metalness: 0.65 });
  const brassMat = builder.stdMat({ color: '#c79a4b', roughness: 0.32, metalness: 0.78 });

  // Dressed stone foundation plinth anchored below floorY
  const plinth = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(2.34, 0.24, 1.74)), stoneMat);
  plinth.position.y = 0.08;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  shelter.add(plinth);

  const wallW = 2.08;
  const wallH = 1.24;
  const wallD = 1.48;
  const baseTop = 0.2;

  const walls = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(wallW, wallH, wallD)), timberMat);
  walls.position.y = baseTop + wallH * 0.5;
  walls.castShadow = true;
  walls.receiveShadow = true;
  shelter.add(walls);

  // Corner timber posts & horizontal tie beams
  const postGeo = builder.geo(new THREE.BoxGeometry(0.11, wallH + 0.03, 0.11));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, beamMat);
      post.position.set(sx * (wallW * 0.5 - 0.02), baseTop + wallH * 0.5, sz * (wallD * 0.5 - 0.02));
      post.castShadow = true;
      shelter.add(post);
    }
  }

  // Gable end triangles
  const gablePeak = 0.94;
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-wallW * 0.5, 0);
  gableShape.lineTo(wallW * 0.5, 0);
  gableShape.lineTo(0, gablePeak);
  gableShape.closePath();
  const gableGeo = builder.geo(new THREE.ExtrudeGeometry(gableShape, { depth: wallD, bevelEnabled: false }));
  gableGeo.translate(0, 0, -wallD * 0.5);
  const gable = new THREE.Mesh(gableGeo, timberMat);
  gable.position.y = baseTop + wallH;
  gable.castShadow = true;
  shelter.add(gable);

  // Overhanging shingled pitched roof + thick snow cap
  const roofHalfSpan = wallW * 0.5 + 0.28;
  const slopeAngle = Math.atan2(gablePeak, wallW * 0.5);
  const slopeLen = Math.hypot(roofHalfSpan, gablePeak * (roofHalfSpan / (wallW * 0.5))) + 0.05;
  const roofDepth = wallD + 0.44;

  for (const side of [-1, 1]) {
    const midX = side * (roofHalfSpan * 0.5 - 0.01);
    const midY = baseTop + wallH + gablePeak - Math.abs(midX) * Math.tan(slopeAngle) - 0.02;

    const board = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(slopeLen, 0.08, roofDepth)),
      roofMat,
    );
    board.position.set(midX, midY, 0);
    board.rotation.z = -side * slopeAngle;
    board.castShadow = true;
    board.receiveShadow = true;
    shelter.add(board);

    const snowGeo = builder.geo(new THREE.BoxGeometry(slopeLen + 0.03, 0.1, roofDepth + 0.03, 8, 2, 6));
    const spos = snowGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < spos.count; i++) {
      const vx = spos.getX(i);
      const vy = spos.getY(i);
      const vz = spos.getZ(i);
      if (vy > 0) {
        spos.setY(i, vy + 0.022 * Math.cos(vx * 3.5) * Math.cos(vz * 2.8));
      }
    }
    snowGeo.computeVertexNormals();
    const snowCap = new THREE.Mesh(snowGeo, snowMat);
    snowCap.position.set(midX, midY + 0.075, 0);
    snowCap.rotation.z = -side * slopeAngle;
    snowCap.receiveShadow = true;
    shelter.add(snowCap);
  }

  // Horizontal gable tie-beams & bargeboard trim
  const frontZ = wallD * 0.5;
  const tieBeam = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(wallW + 0.08, 0.08, 0.12)), beamMat);
  tieBeam.position.set(0, baseTop + wallH + 0.02, frontZ + 0.02);
  shelter.add(tieBeam);

  // Subtle translucent eave icicles along front lower roof overhangs
  const icicleMat = builder.stdMat({
    color: '#e2eef7',
    roughness: 0.12,
    metalness: 0.06,
    transparent: true,
    opacity: 0.82,
  });
  const icicleGeo = builder.geo(new THREE.ConeGeometry(0.015, 0.1, 5));
  const eaveDropY = baseTop + wallH - Math.tan(slopeAngle) * 0.28 - 0.095;
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const iz = -roofDepth * 0.36 + (k / 3) * (roofDepth * 0.72);
      const ic = new THREE.Mesh(icicleGeo, icicleMat);
      ic.position.set(side * (roofHalfSpan - 0.05), eaveDropY, iz);
      ic.rotation.x = Math.PI;
      ic.scale.y = 0.75 + (k % 2) * 0.3;
      shelter.add(ic);
    }
  }

  // Smooth ridge snow crest
  const ridge = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.085, 0.085, roofDepth + 0.04, 10)),
    snowMat,
  );
  ridge.rotation.x = Math.PI / 2;
  ridge.position.set(0, baseTop + wallH + gablePeak + 0.09, 0);
  shelter.add(ridge);

  // Arched plank door + iron strap hinges + doorstep (no wreath or Christmas decor)
  const doorFrame = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.5, 0.88, 0.06)), beamMat);
  doorFrame.position.set(-0.46, baseTop + 0.44, frontZ + 0.015);
  const doorLeaf = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.42, 0.82, 0.05)), timberMat);
  doorLeaf.position.set(-0.46, baseTop + 0.42, frontZ + 0.032);
  shelter.add(doorFrame, doorLeaf);

  const strapGeo = builder.geo(new THREE.BoxGeometry(0.24, 0.028, 0.015));
  for (const hy of [baseTop + 0.24, baseTop + 0.62]) {
    const strap = new THREE.Mesh(strapGeo, ironMat);
    strap.position.set(-0.54, hy, frontZ + 0.06);
    shelter.add(strap);
  }
  const latch = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.024, 0.006, 6, 12)), brassMat);
  latch.position.set(-0.32, baseTop + 0.42, frontZ + 0.068);
  const doorStep = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.68, 0.1, 0.28)), stoneMat);
  doorStep.position.set(-0.46, 0.04, frontZ + 0.14);
  doorStep.receiveShadow = true;
  shelter.add(latch, doorStep);

  // Small timber porch hood over the door supported by angled knee braces
  const hoodSlope = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.76, 0.055, 0.34)), roofMat);
  hoodSlope.position.set(-0.46, baseTop + 0.96, frontZ + 0.14);
  hoodSlope.rotation.x = 0.28;
  const hoodSnow = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.78, 0.06, 0.36)), snowMat);
  hoodSnow.position.set(-0.46, baseTop + 1.0, frontZ + 0.14);
  hoodSnow.rotation.x = 0.28;
  shelter.add(hoodSlope, hoodSnow);

  // Glowing paned casement study window with timber sill & snow pad
  const { colorTex: winColorTex, emissiveTex: winEmissiveTex } = createWarmWindowTextures(builder);
  const windowMat = builder.stdMat({
    map: winColorTex,
    emissive: '#ffaa44',
    emissiveMap: winEmissiveTex,
    emissiveIntensity: 1.45,
    roughness: 0.28,
  });
  const winPane = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.5, 0.56, 0.04)), windowMat);
  winPane.position.set(0.42, baseTop + 0.66, frontZ + 0.02);
  const winFrame = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.58, 0.64, 0.03)), beamMat);
  winFrame.position.set(0.42, baseTop + 0.66, frontZ + 0.008);
  const winSill = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.64, 0.05, 0.14)), beamMat);
  winSill.position.set(0.42, baseTop + 0.34, frontZ + 0.05);
  const sillSnow = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.6, 0.045, 0.12)), snowMat);
  sillSnow.position.set(0.42, baseTop + 0.38, frontZ + 0.06);
  shelter.add(winFrame, winPane, winSill, sillSnow);

  // Gentle warm glow spill from the study window (kept low intensity so sunlight shadows stay crisp)
  const winLight = new THREE.PointLight('#ffb152', 0.52, 3.6, 1.8);
  winLight.position.set(0.42, baseTop + 0.66, frontZ + 0.28);
  shelter.add(winLight);

  // Stone chimney & terracotta/stone chimney pot releasing rising pine-smoke curls
  const chimX = 0.58;
  const chimZ = -0.26;
  const chimney = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.36, 1.18, 0.36)), stoneMat);
  chimney.position.set(chimX, baseTop + wallH + 0.56, chimZ);
  chimney.castShadow = true;
  const chimCollar = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.44, 0.08, 0.44)), stoneMat);
  chimCollar.position.set(chimX, baseTop + wallH + 1.18, chimZ);
  const potProfile = [
    new THREE.Vector2(0.08, 0),
    new THREE.Vector2(0.11, 0.02),
    new THREE.Vector2(0.09, 0.2),
    new THREE.Vector2(0.115, 0.24),
    new THREE.Vector2(0.085, 0.24),
    new THREE.Vector2(0.075, 0.06),
  ];
  const chimPot = new THREE.Mesh(
    builder.geo(new THREE.LatheGeometry(potProfile, 12)),
    builder.stdMat({ color: '#8c533c', roughness: 0.82 }),
  );
  chimPot.position.set(chimX, baseTop + wallH + 1.22, chimZ);
  shelter.add(chimney, chimCollar, chimPot);

  const smokeTex = createSmokeWispTexture(builder, '226, 222, 214');
  const smokeSpecs = [
    { dx: 0.01, dy: 0.14, dz: 0, s: 0.3, op: 0.32, amp: 0.045 },
    { dx: 0.06, dy: 0.34, dz: -0.02, s: 0.42, op: 0.26, amp: 0.06 },
    { dx: 0.14, dy: 0.58, dz: -0.04, s: 0.54, op: 0.2, amp: 0.075 },
    { dx: 0.24, dy: 0.84, dz: -0.06, s: 0.66, op: 0.15, amp: 0.085 },
    { dx: 0.35, dy: 1.12, dz: -0.09, s: 0.78, op: 0.1, amp: 0.095 },
  ];
  const smokeTopY = baseTop + wallH + 1.46;
  smokeSpecs.forEach((sp, i) => {
    const smMat = builder.mat(
      new THREE.SpriteMaterial({
        map: smokeTex,
        color: '#f2eee6',
        transparent: true,
        opacity: sp.op,
        depthWrite: false,
      }),
    );
    const puff = new THREE.Sprite(smMat);
    const py = smokeTopY + sp.dy;
    puff.position.set(chimX + sp.dx, py, chimZ + sp.dz);
    puff.scale.set(sp.s, sp.s * 0.85, 1);
    puff.renderOrder = 3;
    shelter.add(puff);
    builder.floatingObjects.push({
      mesh: puff,
      phase: i * 1.18,
      ampY: sp.amp,
      speed: 1.05,
      baseY: py,
    });
  });

  builder.group.add(shelter);
}

function addSplitRailSnowFence(
  builder: DioramaBuilder,
  floorY: number,
  snowMat: THREE.Material,
): void {
  const fence = new THREE.Group();
  const woodTex = createTimberPlankTexture(builder, '#705844', '#493728', 4, 1299);
  const woodMat = builder.stdMat({ map: woodTex, roughness: 0.9 });

  const posts: [number, number][] = [
    [2.12, -3.72],
    [2.95, -3.32],
    [3.74, -2.78],
    [4.42, -2.08],
  ];
  const postGeo = builder.geo(new THREE.CylinderGeometry(0.055, 0.068, 0.68, 7));
  const capSnowGeo = builder.geo(new THREE.SphereGeometry(0.065, 8, 6));

  for (const [px, pz] of posts) {
    const post = new THREE.Mesh(postGeo, woodMat);
    post.position.set(px, floorY + 0.31, pz);
    post.castShadow = true;
    post.receiveShadow = true;
    fence.add(post);

    const snowCap = new THREE.Mesh(capSnowGeo, snowMat);
    snowCap.position.set(px, floorY + 0.66, pz);
    snowCap.scale.set(1.0, 0.45, 1.0);
    fence.add(snowCap);
  }

  for (let i = 0; i < posts.length - 1; i++) {
    const [x1, z1] = posts[i];
    const [x2, z2] = posts[i + 1];
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz) + 0.06;
    const angle = Math.atan2(dz, dx);

    for (const railY of [floorY + 0.28, floorY + 0.52]) {
      const rail = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(len, 0.052, 0.042)), woodMat);
      rail.position.set((x1 + x2) * 0.5, railY, (z1 + z2) * 0.5);
      rail.rotation.y = -angle;
      rail.castShadow = true;
      fence.add(rail);
    }

    const railSnow = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(len * 0.96, 0.036, 0.05)), snowMat);
    railSnow.position.set((x1 + x2) * 0.5, floorY + 0.556, (z1 + z2) * 0.5);
    railSnow.rotation.y = -angle;
    fence.add(railSnow);
  }

  builder.group.add(fence);
}

function addAlmanacLecternVignette(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  rotY: number,
): void {
  const vignette = new THREE.Group();
  vignette.position.set(x, floorY, z);
  vignette.rotation.y = rotY;

  const oakTex = createTimberPlankTexture(builder, '#613c26', '#3d2415', 6, 1241);
  const oakMat = builder.stdMat({ map: oakTex, roughness: 0.68 });
  const darkOakMat = builder.stdMat({ color: '#422717', roughness: 0.72 });
  const brassMat = builder.stdMat({ color: '#d1a44f', roughness: 0.26, metalness: 0.84 });
  const glassMat = builder.stdMat({
    color: '#eef6fa',
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.44,
    side: THREE.DoubleSide,
  });
  const sandMat = builder.stdMat({ color: '#e2be76', roughness: 0.75 });

  // Carved lectern stepped base & turned central column (LatheGeometry)
  const colPts = [
    new THREE.Vector2(0.24, 0),
    new THREE.Vector2(0.22, 0.05),
    new THREE.Vector2(0.15, 0.09),
    new THREE.Vector2(0.085, 0.14),
    new THREE.Vector2(0.068, 0.36),
    new THREE.Vector2(0.092, 0.42),
    new THREE.Vector2(0.064, 0.48),
    new THREE.Vector2(0.072, 0.68),
    new THREE.Vector2(0.13, 0.74),
    new THREE.Vector2(0.0, 0.75),
  ];
  const column = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(colPts, 16)), darkOakMat);
  column.castShadow = true;
  column.receiveShadow = true;
  vignette.add(column);

  // Carved wooden scroll brackets under the desk
  for (const bx of [-0.18, 0.18]) {
    const bracket = new THREE.Mesh(
      builder.geo(
        createTaperedTubeGeometry(
          [
            new THREE.Vector3(bx * 0.28, 0.62, 0),
            new THREE.Vector3(bx, 0.72, -0.04),
            new THREE.Vector3(bx * 1.15, 0.77, 0.08),
          ],
          0.028,
          0.016,
          10,
          6,
        ),
      ),
      darkOakMat,
    );
    vignette.add(bracket);
  }

  // Tilted main book-desk board holding the Winter Almanac
  const deskTiltGroup = new THREE.Group();
  deskTiltGroup.position.set(-0.14, 0.79, 0);
  deskTiltGroup.rotation.x = 0.32;

  const deskBoard = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.76, 0.036, 0.56)), oakMat);
  deskBoard.castShadow = true;
  deskBoard.receiveShadow = true;
  const deskLedge = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.76, 0.045, 0.036)), darkOakMat);
  deskLedge.position.set(0, 0.03, 0.262);
  deskTiltGroup.add(deskBoard, deskLedge);

  const almanac = builder.addOpenBook(0, 0, 0, 0, 0.68, {
    coverHex: '#5b2b24',
    pageHex: '#f4ecd9',
    inkHex: '#433227',
    ribbonHex: '#345c46',
    illustrated: true,
  });
  almanac.position.set(0, 0.018, -0.01);
  deskTiltGroup.add(almanac);
  vignette.add(deskTiltGroup);

  // Integrated horizontal side-wing instrument shelf for plumb Hourglass & Compass
  const sideWing = new THREE.Group();
  sideWing.position.set(0.49, 0.74, 0.04);

  const wingBrace = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(-0.38, -0.14, 0),
          new THREE.Vector3(-0.18, -0.06, 0),
          new THREE.Vector3(0.08, -0.02, 0),
        ],
        0.024,
        0.014,
        10,
        6,
      ),
    ),
    darkOakMat,
  );
  const wingSlab = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.44, 0.032, 0.42)), oakMat);
  wingSlab.castShadow = true;
  wingSlab.receiveShadow = true;
  sideWing.add(wingBrace, wingSlab);

  // Turned Brass & Glass Hourglass (x = -0.06, z = -0.06)
  const hg = new THREE.Group();
  hg.position.set(-0.06, 0.016, -0.05);

  const capProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.082, 0),
    new THREE.Vector2(0.082, 0.014),
    new THREE.Vector2(0.064, 0.022),
    new THREE.Vector2(0.0, 0.022),
  ];
  const botPlate = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(capProfile, 18)), brassMat);
  botPlate.castShadow = true;
  const topPlate = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(capProfile, 18)), brassMat);
  topPlate.position.y = 0.285;
  topPlate.rotation.x = Math.PI;
  topPlate.castShadow = true;
  const finial = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.014, 8, 8)), brassMat);
  finial.position.y = 0.296;
  hg.add(botPlate, topPlate, finial);

  // 4 brass colonnette rods + center ring collar
  const rodGeo = builder.geo(new THREE.CylinderGeometry(0.007, 0.007, 0.265, 8));
  const beadGeo = builder.geo(new THREE.SphereGeometry(0.012, 8, 6));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const rx = Math.cos(a) * 0.066;
    const rz = Math.sin(a) * 0.066;
    const rod = new THREE.Mesh(rodGeo, brassMat);
    rod.position.set(rx, 0.142, rz);
    const bead = new THREE.Mesh(beadGeo, brassMat);
    bead.position.set(rx, 0.142, rz);
    hg.add(rod, bead);
  }

  // Paired pinched-waist glass bulbs via LatheGeometry
  const glassPts = [
    new THREE.Vector2(0.052, 0.022),
    new THREE.Vector2(0.056, 0.065),
    new THREE.Vector2(0.042, 0.11),
    new THREE.Vector2(0.011, 0.142),
    new THREE.Vector2(0.042, 0.175),
    new THREE.Vector2(0.056, 0.22),
    new THREE.Vector2(0.052, 0.263),
  ];
  const bulbs = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(glassPts, 20)), glassMat);
  hg.add(bulbs);

  // Golden sand mounds + thin falling sand stream
  const botSand = new THREE.Mesh(builder.geo(new THREE.ConeGeometry(0.046, 0.062, 16)), sandMat);
  botSand.position.y = 0.052;
  const topSand = new THREE.Mesh(builder.geo(new THREE.ConeGeometry(0.036, 0.044, 16)), sandMat);
  topSand.rotation.x = Math.PI;
  topSand.position.y = 0.178;
  const stream = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.0022, 0.0022, 0.11, 6)), sandMat);
  stream.position.y = 0.115;
  hg.add(botSand, topSand, stream);
  sideWing.add(hg);

  // Brass Pocket Compass resting beside hourglass (x = 0.09, z = 0.1)
  const compass = new THREE.Group();
  compass.position.set(0.085, 0.016, 0.095);
  compass.rotation.y = -0.35;

  const caseBase = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.062, 0.064, 0.022, 20)), brassMat);
  caseBase.position.y = 0.011;
  caseBase.castShadow = true;

  const dialTex = createCanvasTex(builder, 128, 128, (ctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    ctx.fillStyle = '#f6eedb';
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.46, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3c3128';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.4, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r0 = i % 4 === 0 ? w * 0.24 : w * 0.34;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * w * 0.4, cy + Math.sin(a) * w * 0.4);
      ctx.stroke();
    }
    ctx.fillStyle = '#a83628';
    ctx.beginPath();
    ctx.moveTo(cx, cy - w * 0.26);
    ctx.lineTo(cx + 6, cy);
    ctx.lineTo(cx - 6, cy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2c3d52';
    ctx.beginPath();
    ctx.moveTo(cx, cy + w * 0.26);
    ctx.lineTo(cx + 6, cy);
    ctx.lineTo(cx - 6, cy);
    ctx.closePath();
    ctx.fill();
  });
  const dialFace = new THREE.Mesh(
    builder.geo(new THREE.CircleGeometry(0.054, 20)),
    builder.stdMat({ map: dialTex, roughness: 0.4 }),
  );
  dialFace.rotation.x = -Math.PI / 2;
  dialFace.position.y = 0.023;

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.022, -0.062);
  lidPivot.rotation.x = -1.85;
  const lidDisc = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.062, 0.062, 0.01, 20)), brassMat);
  lidDisc.position.set(0, 0.005, 0.062);
  lidPivot.add(lidDisc);

  const crownRing = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.016, 0.004, 6, 12)), brassMat);
  crownRing.position.set(0, 0.014, -0.072);
  compass.add(caseBase, dialFace, lidPivot, crownRing);

  sideWing.add(compass);
  vignette.add(sideWing);
  builder.group.add(vignette);
}

function addEmberBrazierHearthVignette(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  snowMat: THREE.Material,
): void {
  const vignette = new THREE.Group();
  vignette.position.set(x, floorY, z);

  const hearthStoneMat = builder.stdMat({ color: '#4d4c4b', roughness: 0.9 });
  const ironMat = builder.stdMat({ color: '#27292c', roughness: 0.46, metalness: 0.72 });
  const ashMat = builder.stdMat({ color: '#231f1d', roughness: 0.95 });
  const emberMat = builder.stdMat({
    color: '#3a1a0e',
    emissive: '#ff5d1c',
    emissiveIntensity: 1.45,
    roughness: 0.65,
  });
  builder.pulsingEmissives.push({
    material: emberMat,
    baseIntensity: 1.35,
    amp: 0.42,
    speed: 3.1,
    phase: 0.7,
  });

  // Sculpted stone hearth pad flush at floorY with soft snow trim
  const padGeo = builder.geo(new THREE.CylinderGeometry(0.62, 0.68, 0.075, 9));
  const pad = new THREE.Mesh(padGeo, hearthStoneMat);
  pad.position.y = 0.032;
  pad.receiveShadow = true;
  pad.castShadow = true;
  vignette.add(pad);

  const rimSnow = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.66, 0.035, 6, 16)), snowMat);
  rimSnow.rotation.x = Math.PI / 2;
  rimSnow.scale.set(1, 1, 0.45);
  rimSnow.position.y = 0.015;
  vignette.add(rimSnow);

  // 3 curved tripod iron legs rooted on hearth pad
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.35;
    const legGeo = builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(Math.cos(a) * 0.39, 0.072, Math.sin(a) * 0.39),
          new THREE.Vector3(Math.cos(a) * 0.33, 0.22, Math.sin(a) * 0.33),
          new THREE.Vector3(Math.cos(a) * 0.26, 0.44, Math.sin(a) * 0.26),
        ],
        0.024,
        0.018,
        10,
        6,
      ),
    );
    const leg = new THREE.Mesh(legGeo, ironMat);
    leg.castShadow = true;
    vignette.add(leg);

    const foot = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.028, 8, 6)), ironMat);
    foot.position.set(Math.cos(a) * 0.39, 0.072, Math.sin(a) * 0.39);
    foot.scale.set(1.2, 0.55, 1.2);
    vignette.add(foot);
  }

  // Scalloped cast-iron brazier bowl via LatheGeometry
  const bowlPts = [
    new THREE.Vector2(0, 0.38),
    new THREE.Vector2(0.18, 0.39),
    new THREE.Vector2(0.32, 0.46),
    new THREE.Vector2(0.39, 0.56),
    new THREE.Vector2(0.45, 0.58),
    new THREE.Vector2(0.41, 0.6),
    new THREE.Vector2(0.33, 0.52),
    new THREE.Vector2(0.0, 0.44),
  ];
  const bowl = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(bowlPts, 24)), ironMat);
  bowl.castShadow = true;
  bowl.receiveShadow = true;
  vignette.add(bowl);

  const rivetGeo = builder.geo(new THREE.SphereGeometry(0.016, 7, 6));
  for (let r = 0; r < 12; r++) {
    const a = (r / 12) * Math.PI * 2;
    const rivet = new THREE.Mesh(rivetGeo, ironMat);
    rivet.position.set(Math.cos(a) * 0.425, 0.57, Math.sin(a) * 0.425);
    vignette.add(rivet);
  }

  // Glowing ember bed + charred charcoal chunks + flickering flame
  const coalBed = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.28, 12, 8)), ashMat);
  coalBed.position.y = 0.48;
  coalBed.scale.set(1.1, 0.24, 1.1);
  vignette.add(coalBed);

  const chunkGeo = builder.geo(new THREE.DodecahedronGeometry(0.055, 0));
  const chunkCoords: [number, number, number, number][] = [
    [0, 0.52, 0, 1.15],
    [-0.12, 0.51, 0.08, 0.95],
    [0.13, 0.5, 0.06, 1.0],
    [-0.07, 0.5, -0.11, 0.9],
    [0.09, 0.51, -0.09, 0.85],
    [0.02, 0.54, 0.14, 0.78],
  ];
  for (const [cx, cy, cz, cs] of chunkCoords) {
    const c = new THREE.Mesh(chunkGeo, emberMat);
    c.position.set(cx, cy, cz);
    c.scale.set(cs, cs * 0.68, cs * 0.9);
    c.rotation.set(cx * 3, cz * 5, 0.4);
    vignette.add(c);
  }

  builder.addFlame(0, 0.55, 0, '#ff9838', 0.88, 1.28, vignette);

  // Stacked split birch firewood beside the hearth (x = 0.68, z = 0.34 in vignette space)
  const woodStack = new THREE.Group();
  woodStack.position.set(0.68, 0, 0.34);
  woodStack.rotation.y = -0.35;

  const barkMat = builder.stdMat({ map: createBirchBarkTexture(builder, 1288), roughness: 0.86 });
  const endMat = builder.stdMat({ map: createWoodEndGrainTexture(builder, 1289), roughness: 0.84 });
  const splitHeartMat = builder.stdMat({ color: '#d7b284', roughness: 0.88, side: THREE.DoubleSide });

  const addBirchSplitLog = (lx: number, ly: number, lz: number, rotZ: number, len = 0.48, rad = 0.068) => {
    const logGroup = new THREE.Group();
    logGroup.position.set(lx, ly, lz);
    logGroup.rotation.z = rotZ;

    // Half-round log body: curved birch bark back + flat split wood face
    const halfCyl = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(rad, rad * 0.96, len, 12, 1, false, 0, Math.PI)),
      [barkMat, endMat, endMat],
    );
    halfCyl.rotation.x = Math.PI / 2;
    halfCyl.castShadow = true;

    const splitFace = new THREE.Mesh(
      builder.geo(new THREE.PlaneGeometry(len, rad * 1.94)),
      splitHeartMat,
    );
    splitFace.rotation.y = -Math.PI / 2;
    logGroup.add(halfCyl, splitFace);
    woodStack.add(logGroup);
  };

  // Cross-sleepers on ground + 3-2-1 stacked split birch logs
  const sleeperGeo = builder.geo(new THREE.BoxGeometry(0.46, 0.035, 0.045));
  for (const sz of [-0.14, 0.14]) {
    const sl = new THREE.Mesh(sleeperGeo, ashMat);
    sl.position.set(0, 0.017, sz);
    woodStack.add(sl);
  }
  addBirchSplitLog(-0.14, 0.075, 0, Math.PI * 0.45);
  addBirchSplitLog(0.0, 0.078, 0.01, -Math.PI * 0.5);
  addBirchSplitLog(0.14, 0.075, -0.01, Math.PI * 0.55);
  addBirchSplitLog(-0.07, 0.155, 0, -Math.PI * 0.35);
  addBirchSplitLog(0.07, 0.155, 0.01, Math.PI * 0.4);
  addBirchSplitLog(0.0, 0.23, 0, Math.PI * 0.52);

  vignette.add(woodStack);

  // Evergreen pine boughs + 3 sculpted pine cones nestled beside firewood
  addEvergreenBoughSprig(builder, vignette, 0.38, 0.01, 0.54, 0.65, 1.05);
  addEvergreenBoughSprig(builder, vignette, 0.56, 0.01, 0.62, 1.15, 0.92);

  const coneGeo = createPineConeGeometry(builder, 1);
  const coneMat = builder.stdMat({ color: '#5c3c26', roughness: 0.88 });
  const coneSpots: [number, number, number, number][] = [
    [0.44, 0.04, 0.68, 0.45],
    [0.57, 0.04, 0.72, -0.35],
    [0.51, 0.04, 0.6, 0.85],
  ];
  for (const [cx, cy, cz, ry] of coneSpots) {
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(cx, cy, cz);
    cone.rotation.set(Math.PI * 0.44, ry, 0.15);
    cone.castShadow = true;
    vignette.add(cone);
  }

  builder.group.add(vignette);
}

/* -------------------------------------------------------------------------- */
/*  MONTH 01: January · Frost Ledger                                          */
/* -------------------------------------------------------------------------- */

function addFrostBirchTree(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  scale: number,
): void {
  const tree = builder.addDeciduousTree(x, floorY, z, scale, {
    species: 'birch',
    barkColor: '#edf2f7',
    barkRidgeColor: '#3a424c',
    leafPalette: [],
    swayAmp: 0.014,
  });

  const crown = tree.children[tree.children.length - 1];
  const twigMat = builder.stdMat({ color: '#a8b7c7', roughness: 0.85 });
  const frostMat = builder.stdMat({ color: '#f2f7fc', roughness: 0.62 });

  const boughTips: [number, number, number][] = [
    [-0.55, 2.75, 0.26],
    [0.62, 2.95, 0.18],
    [-0.12, 3.2, -0.45],
    [-0.62, 3.05, -0.3],
    [0.14, 2.58, 0.05],
  ];
  const frostGeo = builder.geo(new THREE.SphereGeometry(0.032, 6, 5));
  const frostInst = new THREE.InstancedMesh(frostGeo, frostMat, boughTips.length * 10);
  builder.trackDisposable(frostInst);

  const rng = createRng(Math.round((x + 29) * 91 + (z + 41) * 37));
  const dummy = new THREE.Object3D();
  let fIdx = 0;

  for (const [bx, by, bz] of boughTips) {
    for (let s = 0; s < 2; s++) {
      const dx = (rng() - 0.5) * 0.44;
      const dy = 0.24 + rng() * 0.28;
      const dz = (rng() - 0.5) * 0.44;
      const twig = new THREE.Mesh(
        builder.geo(
          createTaperedTubeGeometry(
            [
              new THREE.Vector3(bx * 0.9, by - 0.05, bz * 0.9),
              new THREE.Vector3(bx + dx * 0.5, by + dy * 0.5, bz + dz * 0.5),
              new THREE.Vector3(bx + dx, by + dy, bz + dz),
            ],
            0.018,
            0.005,
            8,
            5,
          ),
        ),
        twigMat,
      );
      crown.add(twig);

      for (let k = 0; k < 5; k++) {
        const t = 0.25 + (k / 4) * 0.72;
        dummy.position.set(
          THREE.MathUtils.lerp(bx, bx + dx, t) + (rng() - 0.5) * 0.05,
          THREE.MathUtils.lerp(by, by + dy, t) + 0.015,
          THREE.MathUtils.lerp(bz, bz + dz, t) + (rng() - 0.5) * 0.05,
        );
        dummy.scale.set(1.2, 0.45, 0.9);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        dummy.updateMatrix();
        frostInst.setMatrixAt(fIdx++, dummy.matrix);
      }
    }
  }
  frostInst.instanceMatrix.needsUpdate = true;
  crown.add(frostInst);
}

function addFrostRimedFootbridge(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  rotY: number,
  snowMat: THREE.Material,
): void {
  // Shallow frozen snowmelt creek hollow directly beneath the footbridge
  const creek = builder.addWaterPool(x, floorY, z, 0.68, 1.38, '#7fa1bf', '#cfe1ef', {
    animated: false,
    rimStoneHex: '#7d8a96',
    rimCount: 8,
    seed: 141,
  });
  creek.rotation.y = rotY;

  const bridge = new THREE.Group();
  bridge.position.set(x, floorY, z);
  bridge.rotation.y = rotY;

  const woodTex = createTimberPlankTexture(builder, '#6f7378', '#464a50', 5, 118);
  const woodMat = builder.stdMat({ map: woodTex, roughness: 0.88 });
  const darkWoodMat = builder.stdMat({ color: '#45494e', roughness: 0.9 });

  const halfSpan = 1.08;
  const archPeak = 0.36;
  const halfWidth = 0.44;
  const archY = (tx: number) => archPeak * (1 - Math.pow(tx / halfSpan, 2));

  // Grounded timber abutment sleeper sills anchoring both ends of the footbridge
  for (const ax of [-halfSpan, halfSpan]) {
    const sleeper = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(0.16, 0.07, halfWidth * 2 + 0.18)),
      darkWoodMat,
    );
    sleeper.position.set(ax, 0.025, 0);
    sleeper.castShadow = true;
    sleeper.receiveShadow = true;
    bridge.add(sleeper);
  }

  // Curved arched side stringers
  for (const sz of [-halfWidth, halfWidth]) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 10; i++) {
      const tx = THREE.MathUtils.lerp(-halfSpan, halfSpan, i / 10);
      pts.push(new THREE.Vector3(tx, archY(tx) + 0.04, sz));
    }
    const stringer = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(pts, 0.052, 0.052, 16, 6)),
      darkWoodMat,
    );
    stringer.castShadow = true;
    stringer.receiveShadow = true;
    bridge.add(stringer);
  }

  // Individual weathered deck planks + frost snow trim
  const plankGeo = builder.geo(new THREE.BoxGeometry(0.15, 0.036, halfWidth * 2 + 0.14));
  const frostTrimGeo = builder.geo(new THREE.BoxGeometry(0.11, 0.018, 0.11));
  const numPlanks = 12;
  for (let i = 0; i < numPlanks; i++) {
    const t = i / (numPlanks - 1);
    const tx = THREE.MathUtils.lerp(-halfSpan + 0.08, halfSpan - 0.08, t);
    const slope = (-2 * archPeak * tx) / (halfSpan * halfSpan);
    const plank = new THREE.Mesh(plankGeo, woodMat);
    plank.position.set(tx, archY(tx) + 0.075, 0);
    plank.rotation.z = Math.atan(slope);
    plank.castShadow = true;
    plank.receiveShadow = true;
    bridge.add(plank);

    for (const sz of [-halfWidth + 0.03, halfWidth - 0.03]) {
      const f = new THREE.Mesh(frostTrimGeo, snowMat);
      f.position.set(tx, archY(tx) + 0.098, sz);
      f.rotation.z = Math.atan(slope);
      bridge.add(f);
    }
  }

  // Turned handrail posts & arched frost-rimmed top handrails
  const postProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.042, 0),
    new THREE.Vector2(0.032, 0.12),
    new THREE.Vector2(0.026, 0.34),
    new THREE.Vector2(0.04, 0.42),
    new THREE.Vector2(0.028, 0.48),
    new THREE.Vector2(0, 0.51),
  ];
  const postGeo = builder.geo(new THREE.LatheGeometry(postProfile, 10));
  const postXs = [-halfSpan + 0.08, -0.36, 0.36, halfSpan - 0.08];

  for (const sz of [-halfWidth - 0.02, halfWidth + 0.02]) {
    const railPts: THREE.Vector3[] = [];
    const snowRailPts: THREE.Vector3[] = [];
    for (const px of postXs) {
      const py = archY(px) + 0.06;
      const post = new THREE.Mesh(postGeo, darkWoodMat);
      post.position.set(px, py, sz);
      post.castShadow = true;
      bridge.add(post);

      const postSnow = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.036, 7, 5)), snowMat);
      postSnow.position.set(px, py + 0.515, sz);
      postSnow.scale.set(1.0, 0.42, 1.0);
      bridge.add(postSnow);
      railPts.push(new THREE.Vector3(px, py + 0.43, sz));
      snowRailPts.push(new THREE.Vector3(px, py + 0.456, sz));
    }
    const handrail = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(railPts, 0.026, 0.026, 14, 7)),
      darkWoodMat,
    );
    handrail.castShadow = true;
    const frostRibbon = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(snowRailPts, 0.02, 0.02, 14, 6)),
      snowMat,
    );
    frostRibbon.scale.set(1, 0.45, 1);
    bridge.add(handrail, frostRibbon);
  }

  builder.group.add(bridge);
}

function addFrozenPondDetails(builder: DioramaBuilder, floorY: number): void {
  const pondX = 3.05;
  const pondZ = -2.45;
  const pondRx = 1.45;
  const pondRz = 1.1;

  builder.addWaterPool(pondX, floorY, pondZ, pondRx, pondRz, '#84abc9', '#dbeaf7', {
    animated: false,
    rimStoneHex: '#7d8a96',
    rimCount: 14,
    seed: 109,
    shimmerHex: '#ffffff',
  });

  // Translucent ice fracture hairlines across the frozen mirror surface
  const crackMat = builder.mat(
    new THREE.MeshBasicMaterial({
      color: '#f2f7fc',
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    }),
  );
  const crackLines: [number, number, number, number][] = [
    [-0.65, -0.2, 0.35, 0.15],
    [-0.1, 0.02, 0.55, -0.35],
    [-0.15, 0.0, -0.45, 0.48],
    [0.2, 0.1, 0.78, 0.38],
  ];
  for (const [x1, z1, x2, z2] of crackLines) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const angle = Math.atan2(z2 - z1, x2 - x1);
    const crack = new THREE.Mesh(builder.geo(new THREE.PlaneGeometry(len, 0.014)), crackMat);
    crack.name = 'january-pond-ice-cracks';
    crack.rotation.x = -Math.PI / 2;
    crack.rotation.z = -angle;
    crack.position.set(pondX + (x1 + x2) * 0.5, floorY + 0.016, pondZ + (z1 + z2) * 0.5);
    // Keep fracture hairlines above frozen pond water (-4) and ground (-6), below snow particles (0) & glass (3..5).
    crack.renderOrder = -3;
    builder.group.add(crack);
  }

  // Winter reed clumps & cattails along the south-west & east pond banks
  addWinterReedClump(builder, floorY, 2.25, -1.55, 1.0);
  addWinterReedClump(builder, floorY, 4.15, -1.9, 0.92);
}

function addWinterReedClump(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  scale: number,
): void {
  const clump = new THREE.Group();
  clump.position.set(x, floorY, z);
  clump.scale.setScalar(scale);

  const stalkMat = builder.stdMat({ color: '#9c8c72', roughness: 0.86 });
  const spikeMat = builder.stdMat({ color: '#4c3424', roughness: 0.92 });
  const frostMat = builder.stdMat({ color: '#eef4fa', roughness: 0.68 });
  const rng = createRng(Math.round((x + 17) * 53 + (z + 23) * 19));

  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rng() * 0.4;
    const r = 0.04 + rng() * 0.11;
    const h = 0.44 + rng() * 0.34;
    const bend = 0.08 + rng() * 0.12;
    const stalk = new THREE.Mesh(
      builder.geo(
        createTaperedTubeGeometry(
          [
            new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r),
            new THREE.Vector3(Math.cos(a) * (r + bend * 0.5), h * 0.55, Math.sin(a) * (r + bend * 0.5)),
            new THREE.Vector3(Math.cos(a) * (r + bend), h, Math.sin(a) * (r + bend)),
          ],
          0.011,
          0.004,
          8,
          5,
        ),
      ),
      stalkMat,
    );
    stalk.castShadow = true;
    clump.add(stalk);

    if (i < 3) {
      const spike = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 8)), spikeMat);
      spike.position.set(Math.cos(a) * (r + bend * 0.86), h * 0.86, Math.sin(a) * (r + bend * 0.86));
      spike.rotation.z = -Math.cos(a) * 0.16;
      spike.rotation.x = Math.sin(a) * 0.16;
      clump.add(spike);

      const cap = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.018, 6, 5)), frostMat);
      cap.position.set(spike.position.x, spike.position.y + 0.06, spike.position.z);
      cap.scale.set(1, 0.5, 1);
      clump.add(cap);
    }
  }
  builder.group.add(clump);
}

function addSlateFieldDeskVignette(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  rotY: number,
  snowMat: THREE.Material,
): void {
  const desk = new THREE.Group();
  desk.position.set(x, floorY, z);
  desk.rotation.y = rotY;

  const ashMat = builder.stdMat({ map: createTimberPlankTexture(builder, '#43464b', '#282a2e', 5, 101), roughness: 0.82 });
  const slateTex = createCanvasTex(builder, 256, 192, (ctx, w, h) => {
    const rng = createRng(1042);
    ctx.fillStyle = '#4e5964';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 45; i++) {
      ctx.strokeStyle = rng() > 0.4 ? 'rgba(196, 212, 228, 0.22)' : 'rgba(38, 46, 54, 0.3)';
      ctx.lineWidth = 1 + rng() * 1.5;
      const sx = rng() * w;
      const sy = rng() * h;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 20 + rng() * 44, sy + (rng() - 0.5) * 18);
      ctx.stroke();
    }
  });
  const slateMat = builder.stdMat({ map: slateTex, roughness: 0.68, metalness: 0.08 });

  // Mortised dark-ash X-trestle legs + lower stretcher rail
  const deskH = 0.62;
  const legSpreadZ = 0.24;
  const legX = 0.44;
  const legGeo = builder.geo(new THREE.BoxGeometry(0.055, 0.66, 0.055));

  for (const sx of [-legX, legX]) {
    const legA = new THREE.Mesh(legGeo, ashMat);
    legA.position.set(sx, deskH * 0.5, 0);
    legA.rotation.x = 0.42;
    legA.castShadow = true;

    const legB = new THREE.Mesh(legGeo, ashMat);
    legB.position.set(sx, deskH * 0.5, 0);
    legB.rotation.x = -0.42;
    legB.castShadow = true;

    const footBar = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.065, 0.045, legSpreadZ * 2.25)), ashMat);
    footBar.position.set(sx, 0.022, 0);
    footBar.castShadow = true;
    desk.add(legA, legB, footBar);
  }
  const stretcher = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(legX * 2 + 0.14, 0.048, 0.05)), ashMat);
  stretcher.position.set(0, 0.28, 0);
  stretcher.castShadow = true;
  desk.add(stretcher);

  // Beveled slate slab top
  const slab = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(1.16, 0.058, 0.68)), slateMat);
  slab.position.y = deskH + 0.024;
  slab.castShadow = true;
  slab.receiveShadow = true;
  desk.add(slab);

  // Subtle snow rim along back corner of slate slab
  const frostCorner = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.11, 8, 6)), snowMat);
  frostCorner.position.set(-0.46, deskH + 0.052, -0.26);
  frostCorner.scale.set(1.8, 0.25, 0.85);
  desk.add(frostCorner);

  const topY = deskH + 0.053;

  // Open Frost Ledger in slate-blue binding
  const ledger = builder.addOpenBook(0, 0, 0, 0, 0.68, {
    coverHex: '#2f4760',
    pageHex: '#f1f5f9',
    inkHex: '#2c3d4f',
    ribbonHex: '#8ba4ba',
    illustrated: true,
  });
  ledger.position.set(-0.14, topY, 0.03);
  ledger.rotation.y = 0.08;
  desk.add(ledger);

  // Faceted glass inkwell & white feather quill
  const ink = builder.addInkwellAndQuill(0, 0, 0, 0, 0.82, 'quill');
  ink.position.set(0.28, topY, -0.09);
  ink.rotation.y = -0.45;
  desk.add(ink);

  // Glazed stoneware mug with curved handle + rising curled steam wisps
  const mug = new THREE.Group();
  mug.position.set(0.36, topY, 0.14);

  const mugMat = builder.stdMat({ color: '#c4cdd6', roughness: 0.34 });
  const teaMat = builder.stdMat({ color: '#4f301b', roughness: 0.15 });
  const mugProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.052, 0),
    new THREE.Vector2(0.058, 0.08),
    new THREE.Vector2(0.056, 0.115),
    new THREE.Vector2(0.048, 0.115),
    new THREE.Vector2(0.046, 0.085),
    new THREE.Vector2(0, 0.085),
  ];
  const mugBody = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(mugProfile, 16)), mugMat);
  mugBody.castShadow = true;
  const mugHandle = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(0.052, 0.094, 0),
          new THREE.Vector3(0.095, 0.082, 0),
          new THREE.Vector3(0.092, 0.038, 0),
          new THREE.Vector3(0.05, 0.028, 0),
        ],
        0.009,
        0.008,
        10,
        6,
      ),
    ),
    mugMat,
  );
  const teaDisc = new THREE.Mesh(builder.geo(new THREE.CircleGeometry(0.046, 14)), teaMat);
  teaDisc.rotation.x = -Math.PI / 2;
  teaDisc.position.y = 0.098;
  mug.add(mugBody, mugHandle, teaDisc);

  const steamTex = createSmokeWispTexture(builder, '246, 250, 255');
  const steamSpecs = [
    { dx: 0.0, dy: 0.16, dz: 0, s: 0.09, op: 0.38, amp: 0.018 },
    { dx: 0.018, dy: 0.25, dz: -0.01, s: 0.12, op: 0.3, amp: 0.024 },
    { dx: -0.012, dy: 0.35, dz: 0.01, s: 0.15, op: 0.22, amp: 0.03 },
    { dx: 0.015, dy: 0.45, dz: 0.0, s: 0.18, op: 0.14, amp: 0.035 },
  ];
  steamSpecs.forEach((sp, i) => {
    const smMat = builder.mat(
      new THREE.SpriteMaterial({
        map: steamTex,
        color: '#ffffff',
        transparent: true,
        opacity: sp.op,
        depthWrite: false,
      }),
    );
    const puff = new THREE.Sprite(smMat);
    puff.position.set(sp.dx, sp.dy, sp.dz);
    puff.scale.set(sp.s, sp.s * 1.1, 1);
    puff.renderOrder = 3;
    mug.add(puff);
    builder.floatingObjects.push({
      mesh: puff,
      phase: i * 1.35 + 0.5,
      ampY: sp.amp,
      speed: 1.45,
      baseY: sp.dy,
    });
  });

  desk.add(mug);

  // Frosted evergreen sprig resting on back-left corner
  addEvergreenBoughSprig(builder, desk, -0.46, topY - 0.01, -0.21, 0.35, 0.7, '#223e4a', '#eef5fb');

  builder.group.add(desk);
}

function addMilestoneAndLanternVignette(
  builder: DioramaBuilder,
  floorY: number,
  snowMat: THREE.Material,
): void {
  // Carved Slate Milestone Obelisk (x = 2.92, z = 0.65)
  const obelisk = new THREE.Group();
  obelisk.position.set(2.92, floorY, 0.65);
  obelisk.rotation.y = -0.38;

  const slateTex = createCanvasTex(builder, 160, 320, (ctx, w, h) => {
    const rng = createRng(1088);
    ctx.fillStyle = '#53606d';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = rng() > 0.5 ? '#6d7b89' : '#3e4852';
      ctx.globalAlpha = 0.22 + rng() * 0.25;
      ctx.fillRect(rng() * w, rng() * h, 4 + rng() * 14, 2 + rng() * 10);
    }
    // Engraved Roman numeral "I" + frost ledger rule marks
    ctx.globalAlpha = 0.75;
    ctx.strokeStyle = '#252d36';
    ctx.lineWidth = 4;
    ctx.strokeRect(w * 0.34, h * 0.24, w * 0.32, h * 0.26);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.3);
    ctx.lineTo(w * 0.5, h * 0.44);
    ctx.moveTo(w * 0.43, h * 0.3);
    ctx.lineTo(w * 0.57, h * 0.3);
    ctx.moveTo(w * 0.43, h * 0.44);
    ctx.lineTo(w * 0.57, h * 0.44);
    ctx.stroke();
    ctx.globalAlpha = 1;
  });
  const slateMat = builder.stdMat({ map: slateTex, roughness: 0.84 });

  const plinth = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.56, 0.16, 0.56)), slateMat);
  plinth.position.y = 0.07;
  plinth.castShadow = true;
  plinth.receiveShadow = true;

  const shaft = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.16, 0.24, 1.08, 4)), slateMat);
  shaft.rotation.y = Math.PI / 4;
  shaft.position.y = 0.68;
  shaft.castShadow = true;
  shaft.receiveShadow = true;

  const capPyramid = new THREE.Mesh(builder.geo(new THREE.ConeGeometry(0.22, 0.2, 4)), slateMat);
  capPyramid.rotation.y = Math.PI / 4;
  capPyramid.position.y = 1.32;
  capPyramid.castShadow = true;

  const capSnow = new THREE.Mesh(builder.geo(new THREE.ConeGeometry(0.19, 0.12, 4)), snowMat);
  capSnow.rotation.y = Math.PI / 4;
  capSnow.position.y = 1.38;
  obelisk.add(plinth, shaft, capPyramid, capSnow);
  builder.group.add(obelisk);

  // Hanging Storm Lantern beside milestone with translucent icicle pendants
  const lanternRoot = builder.addWeatherLantern(2.38, floorY, 1.05, 0.9, {
    metalHex: '#2c3540',
    flameHex: '#ffd078',
    lightIntensity: 0.72,
    postHeight: 1.88,
    rotY: -0.78,
  });

  const icicleMat = builder.stdMat({
    color: '#dceefa',
    roughness: 0.1,
    metalness: 0.08,
    transparent: true,
    opacity: 0.84,
  });
  const icicleGeo = builder.geo(new THREE.ConeGeometry(0.015, 0.11, 5));
  const lanternHead = lanternRoot.children.find((c): c is THREE.Group => c instanceof THREE.Group);
  if (lanternHead) {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const ic = new THREE.Mesh(icicleGeo, icicleMat);
      ic.position.set(Math.cos(a) * 0.16, 0.27, Math.sin(a) * 0.16);
      ic.rotation.x = Math.PI;
      ic.scale.y = 0.75 + (k % 3) * 0.28;
      lanternHead.add(ic);
    }
  }

  // Frost-capped granite boulders flanking the milestone & pond bank
  const graniteMat = builder.stdMat({ color: '#77828e', roughness: 0.9 });
  const rockGeo = builder.geo(new THREE.DodecahedronGeometry(1, 1));
  const capGeo = builder.geo(new THREE.SphereGeometry(1, 10, 6));
  const boulderSpecs: [number, number, number, number, number][] = [
    [3.42, 0.18, 0.34, 0.24, 0.28],
    [3.22, -0.22, 0.24, 0.18, 0.21],
    [2.52, 0.22, 0.2, 0.15, 0.18],
  ];
  for (const [bx, bz, rx, ry, rz] of boulderSpecs) {
    const boulder = new THREE.Group();
    boulder.position.set(bx, floorY, bz);

    const rock = new THREE.Mesh(rockGeo, graniteMat);
    rock.position.y = ry * 0.42;
    rock.scale.set(rx, ry, rz);
    rock.rotation.set(0.2, bx * 1.4, -0.15);
    rock.castShadow = true;
    rock.receiveShadow = true;

    const snowCap = new THREE.Mesh(capGeo, snowMat);
    snowCap.position.y = ry * 0.85;
    snowCap.scale.set(rx * 0.76, ry * 0.32, rz * 0.76);

    boulder.add(rock, snowCap);
    builder.group.add(boulder);
  }
}

/* -------------------------------------------------------------------------- */
/*  MONTH 02: February · Late Thaw                                            */
/* -------------------------------------------------------------------------- */

function addPussyWillowTree(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  scale: number,
): void {
  const tree = builder.addDeciduousTree(x, floorY, z, scale, {
    species: 'bare',
    barkColor: '#5c5456',
    barkRidgeColor: '#363033',
    leafPalette: [],
    swayAmp: 0.018,
  });

  const crown = tree.children[tree.children.length - 1];
  const shootMat = builder.stdMat({ color: '#6b5e54', roughness: 0.82 });
  const catkinMat = builder.stdMat({ color: '#ffffff', roughness: 0.78 });
  const bractMat = builder.stdMat({ color: '#463325', roughness: 0.88 });
  const rng = createRng(Math.round((x + 37) * 79 + (z + 23) * 43));

  const anchors: [number, number, number][] = [
    [0.98, 2.28, 0.16],
    [-1.02, 2.44, -0.08],
    [0.48, 2.86, -0.58],
    [-0.54, 2.68, 0.62],
    [0.28, 3.08, 0.34],
  ];

  // Silvery-cream fuzzy pussy-willow catkin ovoids + brown bud bracts
  const catkinGeo = builder.geo(new THREE.SphereGeometry(0.032, 9, 7));
  catkinGeo.scale(0.75, 1.38, 0.75);
  const bractGeo = builder.geo(new THREE.ConeGeometry(0.022, 0.034, 6));

  const shootCurves: THREE.CatmullRomCurve3[] = [];
  for (const [ax, ay, az] of anchors) {
    for (let s = 0; s < 3; s++) {
      const p0 = new THREE.Vector3(ax, ay, az);
      const p1 = new THREE.Vector3(
        ax + (rng() - 0.5) * 0.45,
        ay + 0.34 + rng() * 0.28,
        az + (rng() - 0.5) * 0.45,
      );
      const p2 = new THREE.Vector3(
        p1.x + (rng() - 0.5) * 0.42,
        p1.y + 0.32 + rng() * 0.26,
        p1.z + (rng() - 0.5) * 0.42,
      );
      const curve = new THREE.CatmullRomCurve3([p0, p1, p2]);
      shootCurves.push(curve);
      const shoot = new THREE.Mesh(
        builder.geo(createTaperedTubeGeometry([p0, p1, p2], 0.017, 0.005, 10, 5)),
        shootMat,
      );
      shoot.castShadow = true;
      crown.add(shoot);
    }
  }

  const catkinsPerShoot = 6;
  const totalCatkins = shootCurves.length * catkinsPerShoot;
  const catkinInst = new THREE.InstancedMesh(catkinGeo, catkinMat, totalCatkins);
  const bractInst = new THREE.InstancedMesh(bractGeo, bractMat, totalCatkins);
  catkinInst.castShadow = true;
  builder.trackDisposable(catkinInst);
  builder.trackDisposable(bractInst);

  const catkinColors = [
    new THREE.Color('#f4f1ea'),
    new THREE.Color('#e6e0d8'),
    new THREE.Color('#ece7df'),
  ];
  const dummy = new THREE.Object3D();
  let cIdx = 0;

  for (const curve of shootCurves) {
    for (let k = 0; k < catkinsPerShoot; k++) {
      const t = 0.22 + (k / (catkinsPerShoot - 1)) * 0.76;
      const pt = curve.getPointAt(t);
      const side = k % 2 === 0 ? 1 : -1;
      const angle = k * 1.45 + rng() * 0.5;
      const ox = Math.cos(angle) * 0.024 * side;
      const oz = Math.sin(angle) * 0.024 * side;

      dummy.position.set(pt.x + ox, pt.y + 0.018, pt.z + oz);
      dummy.rotation.set(0.32 * side, angle, -0.35 * side);
      dummy.scale.setScalar(0.85 + rng() * 0.35);
      dummy.updateMatrix();
      catkinInst.setMatrixAt(cIdx, dummy.matrix);
      catkinInst.setColorAt(cIdx, catkinColors[cIdx % catkinColors.length]);

      dummy.position.set(pt.x + ox * 0.55, pt.y - 0.002, pt.z + oz * 0.55);
      dummy.updateMatrix();
      bractInst.setMatrixAt(cIdx, dummy.matrix);
      cIdx++;
    }
  }
  catkinInst.instanceMatrix.needsUpdate = true;
  if (catkinInst.instanceColor) catkinInst.instanceColor.needsUpdate = true;
  bractInst.instanceMatrix.needsUpdate = true;
  crown.add(bractInst, catkinInst);
}

function addMossyStoneWallAndGate(builder: DioramaBuilder, floorY: number): void {
  const wallGroup = new THREE.Group();
  const radius = 4.45;
  const gateAngle = -Math.PI * 0.695; // ~ -125° => x ~ -2.58, z ~ -3.62 (|x| >= 2.1)
  const gateHalfGap = 0.145; // angular half-gap for rustic timber garden gate

  const stoneTex = createFieldstoneTexture(
    builder,
    '#6d6a78',
    ['#8d8a99', '#7d7a88', '#9c99a6', '#726f7d'],
    2205,
    [4, 1],
  );
  const stoneMat = builder.stdMat({ map: stoneTex, roughness: 0.92 });
  const copingMat = builder.stdMat({ color: '#858291', roughness: 0.88 });
  const mossMat = builder.stdMat({ color: '#5c7552', roughness: 0.94 });
  const icicleMat = builder.stdMat({
    color: '#dce8f5',
    roughness: 0.12,
    metalness: 0.08,
    transparent: true,
    opacity: 0.8,
  });

  const rng = createRng(2028);
  const stoneParts: THREE.BufferGeometry[] = [];
  const copingParts: THREE.BufferGeometry[] = [];
  const mossParts: THREE.BufferGeometry[] = [];
  const icicleGeo = builder.geo(new THREE.ConeGeometry(0.016, 0.09, 5));

  const startA = -Math.PI * 0.88;
  const endA = -Math.PI * 0.12;
  const segCount = 26;

  for (let i = 0; i < segCount; i++) {
    const a = THREE.MathUtils.lerp(startA, endA, (i + 0.5) / segCount);
    if (Math.abs(a - gateAngle) < gateHalfGap) continue;

    const px = Math.cos(a) * radius;
    const pz = Math.sin(a) * radius;
    const tangentRot = -a + Math.PI / 2;

    const block = new THREE.BoxGeometry(0.42, 0.48, 0.34);
    block.rotateY(tangentRot);
    block.translate(px, floorY + 0.22, pz);
    stoneParts.push(block);

    const cope = new THREE.BoxGeometry(0.44, 0.08, 0.4);
    cope.rotateY(tangentRot);
    cope.translate(px, floorY + 0.5, pz);
    copingParts.push(cope);

    if (i % 2 === 0) {
      const moss = new THREE.SphereGeometry(0.11, 7, 5);
      moss.scale(1.5, 0.34, 1.0);
      moss.rotateY(tangentRot + (rng() - 0.5) * 0.5);
      moss.translate(px, floorY + 0.54, pz);
      mossParts.push(moss);
    }

    if (i % 3 === 1) {
      const ic = new THREE.Mesh(icicleGeo, icicleMat);
      ic.position.set(
        px - Math.cos(a) * 0.18,
        floorY + 0.42,
        pz - Math.sin(a) * 0.18,
      );
      ic.rotation.x = Math.PI;
      ic.scale.y = 0.7 + rng() * 0.5;
      wallGroup.add(ic);
    }
  }

  const wallMesh = new THREE.Mesh(mergeAndTrack(builder, stoneParts), stoneMat);
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  const copeMesh = new THREE.Mesh(mergeAndTrack(builder, copingParts), copingMat);
  copeMesh.castShadow = true;
  copeMesh.receiveShadow = true;
  const mossMesh = new THREE.Mesh(mergeAndTrack(builder, mossParts), mossMat);
  mossMesh.receiveShadow = true;
  wallGroup.add(wallMesh, copeMesh, mossMesh);

  // Rustic Timber Garden Gate seated cleanly in the wall opening at gateAngle
  const gate = new THREE.Group();
  gate.position.set(Math.cos(gateAngle) * radius, floorY, Math.sin(gateAngle) * radius);
  gate.rotation.y = -gateAngle + Math.PI / 2;

  const oakMat = builder.stdMat({
    map: createTimberPlankTexture(builder, '#5a493c', '#362a21', 5, 2245),
    roughness: 0.88,
  });
  const ironMat = builder.stdMat({ color: '#2b2d32', roughness: 0.48, metalness: 0.68 });

  const postOffset = 0.62;
  for (const sx of [-postOffset, postOffset]) {
    const post = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.18, 1.38, 0.18)), oakMat);
    post.position.set(sx, 0.66, 0);
    post.castShadow = true;
    post.receiveShadow = true;

    const stoneCap = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.06, 0.14, 0.1, 4)), copingMat);
    stoneCap.rotation.y = Math.PI / 4;
    stoneCap.position.set(sx, 1.4, 0);
    gate.add(post, stoneCap);
  }

  // Two ajar slatted timber gate leaves with diagonal braces & iron strap hinges
  const addGateLeaf = (hingeX: number, dir: 1 | -1, openAngle: number) => {
    const leafPivot = new THREE.Group();
    leafPivot.position.set(hingeX, 0.12, 0);
    leafPivot.rotation.y = openAngle;

    const leafW = 0.52;
    const leafH = 0.96;
    for (let p = 0; p < 4; p++) {
      const px = dir * (0.08 + p * 0.125);
      const picket = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.08, leafH, 0.032)), oakMat);
      picket.position.set(px, leafH * 0.5, 0);
      picket.castShadow = true;
      leafPivot.add(picket);
    }
    for (const ry of [0.2, 0.78]) {
      const rail = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(leafW, 0.065, 0.045)), oakMat);
      rail.position.set(dir * leafW * 0.5, ry, 0.01);
      rail.castShadow = true;
      const hinge = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.22, 0.032, 0.012)), ironMat);
      hinge.position.set(dir * 0.11, ry, 0.035);
      leafPivot.add(rail, hinge);
    }
    const diag = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.68, 0.055, 0.036)), oakMat);
    diag.position.set(dir * leafW * 0.5, 0.49, -0.012);
    diag.rotation.z = dir * 0.76;
    leafPivot.add(diag);

    gate.add(leafPivot);
  };

  addGateLeaf(-postOffset + 0.09, 1, 0.34);
  addGateLeaf(postOffset - 0.09, -1, -0.18);

  const threshold = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(1.26, 0.08, 0.42)), copingMat);
  threshold.position.set(0, 0.02, 0);
  threshold.receiveShadow = true;
  gate.add(threshold);

  wallGroup.add(gate);
  builder.group.add(wallGroup);
}

function addSnowdropClumpsVignette(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
): void {
  const vignette = new THREE.Group();
  vignette.position.set(x, floorY, z);

  // Velvety mossy fieldstone beside the melting snow patch edge
  const stoneMat = builder.stdMat({ color: '#787683', roughness: 0.9 });
  const mossMat = builder.stdMat({ color: '#597450', roughness: 0.94 });
  const boulder = new THREE.Mesh(builder.geo(new THREE.DodecahedronGeometry(0.24, 1)), stoneMat);
  boulder.position.set(0.32, 0.08, -0.14);
  boulder.scale.set(1.2, 0.65, 0.95);
  boulder.castShadow = true;
  boulder.receiveShadow = true;
  const mossCap = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.16, 8, 6)), mossMat);
  mossCap.position.set(0.3, 0.17, -0.13);
  mossCap.scale.set(1.25, 0.35, 0.95);
  vignette.add(boulder, mossCap);

  const leafMat = builder.stdMat({ color: '#53775d', roughness: 0.74, side: THREE.DoubleSide });
  const stemMat = builder.stdMat({ color: '#5b8162', roughness: 0.76 });
  const petalMat = builder.stdMat({
    color: '#fafbff',
    emissive: '#dce2f0',
    emissiveIntensity: 0.08,
    roughness: 0.42,
    side: THREE.DoubleSide,
  });
  const coronaMat = builder.stdMat({
    map: createCanvasTex(builder, 64, 64, (ctx, w, h) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#4e9658';
      ctx.fillRect(0, h * 0.62, w, h * 0.38);
    }),
    roughness: 0.48,
    side: THREE.DoubleSide,
  });

  // Sculpted cupped Galanthus outer petal blade
  const petalShape = new THREE.Shape();
  petalShape.moveTo(0, 0);
  petalShape.bezierCurveTo(0.028, 0.02, 0.032, 0.062, 0.0, 0.088);
  petalShape.bezierCurveTo(-0.032, 0.062, -0.028, 0.02, 0, 0);
  const outerPetalGeo = builder.geo(new THREE.ShapeGeometry(petalShape, 5));

  const coronaGeo = builder.geo(new THREE.CylinderGeometry(0.019, 0.013, 0.04, 8, 1, true));
  const ovaryGeo = builder.geo(new THREE.SphereGeometry(0.014, 7, 6));
  const bladeGeo = builder.geo(createBotanicalLeafGeometry(0.03, 0.29, false));

  const clumpCenters: [number, number, number][] = [
    [-0.14, 0.08, 1.24],
    [0.08, 0.24, 1.15],
    [0.16, -0.04, 1.1],
  ];
  const rng = createRng(2291);

  for (const [cx, cz, cScale] of clumpCenters) {
    const clump = new THREE.Group();
    clump.position.set(cx, 0, cz);
    clump.scale.setScalar(cScale);

    // Arched strap-like glaucous-green basal blades
    for (let l = 0; l < 9; l++) {
      const a = (l / 9) * Math.PI * 2 + rng() * 0.4;
      const blade = new THREE.Mesh(bladeGeo, leafMat);
      blade.position.set(Math.cos(a) * 0.03, 0.01, Math.sin(a) * 0.03);
      blade.rotation.set(-1.15 - rng() * 0.25, a, 0);
      blade.castShadow = true;
      clump.add(blade);
    }

    // 5 nodding snowdrop flower scapes per clump
    for (let f = 0; f < 5; f++) {
      const fa = (f / 5) * Math.PI * 2 + rng() * 0.5;
      const h = 0.24 + rng() * 0.1;
      const reach = 0.085 + rng() * 0.04;
      const dirX = Math.cos(fa);
      const dirZ = Math.sin(fa);

      const scape = new THREE.Mesh(
        builder.geo(
          createTaperedTubeGeometry(
            [
              new THREE.Vector3(dirX * 0.015, 0, dirZ * 0.015),
              new THREE.Vector3(dirX * reach * 0.45, h * 0.72, dirZ * reach * 0.45),
              new THREE.Vector3(dirX * reach * 0.85, h, dirZ * reach * 0.85),
              new THREE.Vector3(dirX * reach, h - 0.042, dirZ * reach),
            ],
            0.006,
            0.0035,
            10,
            5,
          ),
        ),
        stemMat,
      );
      scape.castShadow = true;
      clump.add(scape);

      // Drooping 3-petal snowdrop blossom hanging from pedicel tip
      const blossom = new THREE.Group();
      blossom.position.set(dirX * reach, h - 0.042, dirZ * reach);
      blossom.rotation.set(dirZ * 0.34, fa, -dirX * 0.34);

      const ovary = new THREE.Mesh(ovaryGeo, stemMat);
      blossom.add(ovary);

      const corona = new THREE.Mesh(coronaGeo, coronaMat);
      corona.position.y = -0.022;
      blossom.add(corona);

      for (let p = 0; p < 3; p++) {
        const pa = (p / 3) * Math.PI * 2;
        const pPivot = new THREE.Group();
        pPivot.rotation.y = pa;
        const petal = new THREE.Mesh(outerPetalGeo, petalMat);
        petal.rotation.x = Math.PI + 0.46; // drops downward & flares gently outward
        petal.position.set(0, -0.004, 0.005);
        pPivot.add(petal);
        blossom.add(pPivot);
      }
      clump.add(blossom);
    }

    vignette.add(clump);
  }

  builder.group.add(vignette);
}

function addPewterInkTableVignette(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  rotY: number,
): void {
  const vignette = new THREE.Group();
  vignette.position.set(x, floorY, z);
  vignette.rotation.y = rotY;

  const ashMat = builder.stdMat({
    map: createTimberPlankTexture(builder, '#47434b', '#2b282e', 5, 2271),
    roughness: 0.72,
  });
  const slateMat = builder.stdMat({ color: '#333640', roughness: 0.62 });
  const inkPoolMat = builder.stdMat({ color: '#101218', roughness: 0.08, metalness: 0.15 });
  const pewterMat = builder.stdMat({ color: '#aeb3bd', roughness: 0.32, metalness: 0.78 });

  // Low ash study table seated flush at floorY
  const tableH = 0.36;
  const topW = 1.12;
  const topD = 0.68;

  const legGeo = builder.geo(new THREE.BoxGeometry(0.055, tableH, 0.055));
  for (const sx of [-topW * 0.42, topW * 0.42]) {
    for (const sz of [-topD * 0.38, topD * 0.38]) {
      const leg = new THREE.Mesh(legGeo, ashMat);
      leg.position.set(sx, tableH * 0.5, sz);
      leg.castShadow = true;
      vignette.add(leg);
    }
  }
  const topBoard = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(topW, 0.044, topD)), ashMat);
  topBoard.position.y = tableH + 0.015;
  topBoard.castShadow = true;
  topBoard.receiveShadow = true;
  vignette.add(topBoard);

  const topY = tableH + 0.037;

  // Carved dark-slate inkstone (Suzuri) with ink pool & resting sumi inkstick
  const inkstone = new THREE.Group();
  inkstone.position.set(-0.28, topY, 0.08);
  inkstone.rotation.y = 0.15;

  const stoneBody = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.18, 0.028, 0.25)), slateMat);
  stoneBody.position.y = 0.014;
  stoneBody.castShadow = true;
  const inkPool = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.12, 0.008, 0.095)), inkPoolMat);
  inkPool.position.set(0, 0.025, 0.045);
  const inkStick = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.03, 0.016, 0.12)),
    builder.stdMat({ color: '#1b1d22', roughness: 0.48 }),
  );
  inkStick.position.set(0.04, 0.034, -0.04);
  inkStick.rotation.y = 0.32;
  inkstone.add(stoneBody, inkPool, inkStick);
  vignette.add(inkstone);

  // Turned Pewter Water Pitcher (LatheGeometry + spout + curved handle)
  const pitcher = new THREE.Group();
  pitcher.position.set(0.32, topY, -0.14);

  const pitcherPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.072, 0),
    new THREE.Vector2(0.062, 0.025),
    new THREE.Vector2(0.105, 0.105),
    new THREE.Vector2(0.092, 0.185),
    new THREE.Vector2(0.052, 0.235),
    new THREE.Vector2(0.068, 0.28),
    new THREE.Vector2(0.048, 0.28),
    new THREE.Vector2(0.044, 0.22),
  ];
  const pitcherBody = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(pitcherPts, 22)), pewterMat);
  pitcherBody.castShadow = true;
  const handle = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(0.056, 0.255, 0),
          new THREE.Vector3(0.135, 0.245, 0),
          new THREE.Vector3(0.142, 0.155, 0),
          new THREE.Vector3(0.095, 0.11, 0),
        ],
        0.011,
        0.009,
        12,
        6,
      ),
    ),
    pewterMat,
  );
  const spout = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(-0.048, 0.265, 0),
          new THREE.Vector3(-0.092, 0.288, 0),
        ],
        0.016,
        0.008,
        6,
        6,
      ),
    ),
    pewterMat,
  );
  pitcher.add(pitcherBody, handle, spout);
  vignette.add(pitcher);

  // Brass-nib inkwell & dip pen
  const ink = builder.addInkwellAndQuill(0, 0, 0, 0, 0.85, 'brass-nib');
  ink.position.set(-0.34, topY, -0.15);
  ink.rotation.y = 0.25;
  vignette.add(ink);

  // Unrolled calligraphy scroll across center of table
  const scroll = new THREE.Group();
  scroll.position.set(0.08, topY, 0.06);
  scroll.rotation.y = -0.12;

  const scrollTex = createCanvasTex(builder, 256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#f3efe6';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#2d2d38';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w * 0.2, h * 0.78);
    ctx.quadraticCurveTo(w * 0.36, h * 0.44, w * 0.65, h * 0.28);
    ctx.moveTo(w * 0.45, h * 0.46);
    ctx.quadraticCurveTo(w * 0.52, h * 0.62, w * 0.66, h * 0.66);
    ctx.stroke();

    // Small quiet red vermilion seal chop
    ctx.fillStyle = '#a3443c';
    ctx.fillRect(w * 0.76, h * 0.62, 16, 16);
  });
  const sheet = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.46, 0.008, 0.28)),
    builder.stdMat({ map: scrollTex, roughness: 0.76 }),
  );
  sheet.position.y = 0.006;
  sheet.receiveShadow = true;
  scroll.add(sheet);

  for (const rx of [-0.235, 0.235]) {
    const roller = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(0.018, 0.018, 0.32, 12)),
      builder.stdMat({ color: '#2b2428', roughness: 0.58 }),
    );
    roller.rotation.x = Math.PI / 2;
    roller.position.set(rx, 0.018, 0);
    roller.castShadow = true;
    scroll.add(roller);
  }
  vignette.add(scroll);

  // Delicate hanging brass rain-bell / wind-chime on wooden stand (x = 0.78, z = -0.18)
  const chimeStand = new THREE.Group();
  chimeStand.position.set(0.78, 0, -0.18);

  const standBase = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.11, 0.14, 0.07, 14)), ashMat);
  standBase.position.y = 0.035;
  standBase.castShadow = true;

  const arm = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(0, 0.06, 0),
          new THREE.Vector3(0, 0.68, 0),
          new THREE.Vector3(-0.08, 0.88, 0),
          new THREE.Vector3(-0.22, 0.9, 0),
          new THREE.Vector3(-0.26, 0.83, 0),
        ],
        0.024,
        0.011,
        16,
        7,
      ),
    ),
    ashMat,
  );
  arm.castShadow = true;
  chimeStand.add(standBase, arm);

  const bellPivot = new THREE.Group();
  bellPivot.position.set(-0.26, 0.83, 0);

  const brassMat = builder.stdMat({ color: '#caa256', roughness: 0.28, metalness: 0.82 });
  const cord = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.004, 0.004, 0.11, 5)), brassMat);
  cord.position.y = -0.055;

  const bellPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.038, -0.015),
    new THREE.Vector2(0.058, -0.058),
    new THREE.Vector2(0.068, -0.105),
    new THREE.Vector2(0.058, -0.105),
    new THREE.Vector2(0.048, -0.065),
  ];
  const bell = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(bellPts, 18)), brassMat);
  bell.position.y = -0.11;
  bell.castShadow = true;

  const clapper = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.015, 8, 8)), pewterMat);
  clapper.position.y = -0.22;

  const lowerCord = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.0025, 0.0025, 0.14, 5)), brassMat);
  lowerCord.position.y = -0.26;

  const vaneStrip = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.048, 0.18, 0.004)),
    builder.stdMat({ color: '#e9e4ef', roughness: 0.65 }),
  );
  vaneStrip.position.y = -0.35;

  bellPivot.add(cord, bell, clapper, lowerCord, vaneStrip);
  chimeStand.add(bellPivot);
  builder.swayingObjects.push({ mesh: bellPivot, phase: 1.4, amp: 0.075, axis: 'z' });

  vignette.add(chimeStand);
  builder.group.add(vignette);
}

/* -------------------------------------------------------------------------- */
/*  Public Monthly Winter Diorama Dispatcher                                  */
/* -------------------------------------------------------------------------- */

/**
 * Builds bespoke 3D winter monthly dioramas (`month-12`, `month-01`, `month-02`).
 * Returns `false` for all other atmosphere identifiers.
 */
export function buildWinterMonthsDiorama(
  builder: DioramaBuilder,
  atmosphereId: string,
  floorY: number,
): boolean {
  if (atmosphereId === 'month-12') {
    // 1. Sky & Horizon: Low warm pale winter sun, soft cloud wisps & dual smoky taupe-slate ridges
    builder.addSun({
      x: -5.2,
      y: 4.5,
      z: -15.5,
      radius: 0.78,
      coreColor: '#fff6e0',
      haloColor: '#e4b87c',
      haloOpacity: 0.54,
    });
    builder.addCloudWisps([
      { x: -6.8, y: 6.2, z: -16.5, scale: 4.2, opacity: 0.52, tint: '#f7f2e8', driftAmp: 0.06 },
      { x: -1.8, y: 6.9, z: -17.8, scale: 4.8, opacity: 0.45, tint: '#f5efe4', driftAmp: 0.08 },
      { x: 4.6, y: 5.8, z: -15.8, scale: 4.4, opacity: 0.54, tint: '#f7f2e8', driftAmp: 0.07 },
      { x: 8.2, y: 4.9, z: -17.2, scale: 3.6, opacity: 0.44, tint: '#f0e9dc', driftAmp: 0.05 },
    ]);
    builder.addHorizonRidge(floorY, '#7e766e', 15.2, 0.85, 2.35, 16);
    builder.addHorizonRidge(floorY, '#a39a90', 19.5, 1.5, 3.25, 11);

    // 2. Ground Stage, Sculpted Snowdrifts, Curved Snowy Stepping Stones & Pine Scatter
    builder.addGroundStage(floorY, 'snow', '#ddd7cc', '#eee9e0', '#c4baab', 12.2);
    const snowMat = builder.stdMat({ color: '#eee9e0', roughness: 0.68 });

    builder.addSnowDrift(-3.8, floorY, 2.05, 1.25, 0.32, 0.92, 0.4, 1201, '#f2ede4');
    builder.addSnowDrift(3.65, floorY, 1.85, 1.25, 0.3, 1.0, -0.35, 1202, '#f0ebe2');
    builder.addSnowDrift(-4.9, floorY, -1.3, 1.55, 0.44, 1.2, 0.8, 1203, '#ede8de');
    builder.addSnowDrift(4.8, floorY, -2.1, 1.65, 0.46, 1.3, -0.6, 1204, '#efeae1');
    builder.addSnowDrift(0.35, floorY, -4.6, 2.2, 0.4, 1.15, 0.12, 1205, '#f2ede4');

    builder.addSteppingStones(
      floorY,
      [
        { x: -2.2, z: 2.35, rx: 0.25, rz: 0.2, rot: 0.25 },
        { x: -2.75, z: 1.7, rx: 0.26, rz: 0.21, rot: -0.18 },
        { x: -3.15, z: 0.95, rx: 0.24, rz: 0.19, rot: 0.4 },
        { x: -3.3, z: 0.15, rx: 0.26, rz: 0.2, rot: -0.12 },
        { x: -3.15, z: -0.7, rx: 0.25, rz: 0.2, rot: 0.32 },
        { x: -2.9, z: -1.55, rx: 0.27, rz: 0.21, rot: -0.25 },
        { x: 2.35, z: 2.15, rx: 0.24, rz: 0.19, rot: -0.35 },
        { x: 2.85, z: 1.45, rx: 0.26, rz: 0.2, rot: 0.18 },
      ].filter((s) => isClearOfJarCorridor(s.x, s.z)),
      '#9a9389',
      '#6e675e',
      '#6b745d',
      1208,
    );

    const needleGeo = createPineNeedleGeo(builder);
    builder.addGroundScatter(
      floorY,
      90,
      needleGeo,
      ['#4e5a3e', '#6d5e42', '#3c4a32', '#7e6d50'],
      { minRadius: 2.22, maxRadius: 6.8, scaleRange: [0.9, 1.5], yOffset: 0.012, seed: 1215, allowInFrontCorridor: false },
    );
    const smallConeGeo = createPineConeGeometry(builder, 0.52);
    builder.addGroundScatter(
      floorY,
      24,
      smallConeGeo,
      ['#5c3e27', '#4a311e', '#6e4b30'],
      { minRadius: 2.35, maxRadius: 6.6, scaleRange: [0.85, 1.25], yOffset: 0.025, seed: 1219, allowInFrontCorridor: false, tiltAmp: 0.35 },
    );

    // 3. Midground Framing: Undecorated Frost Spruces + Winter Study Shelter + Split-Rail Fence
    builder.addPineTree(-5.25, floorY, -1.65, 1.18, { snowy: true, decorated: false, foliageColor: '#254234' });
    builder.addPineTree(-4.85, floorY, -4.45, 1.3, { snowy: true, decorated: false, foliageColor: '#1f3b2e' });
    builder.addPineTree(4.25, floorY, -3.4, 1.26, { snowy: true, decorated: false, foliageColor: '#254234' });
    builder.addPineTree(5.35, floorY, -1.25, 1.04, { snowy: true, decorated: false, foliageColor: '#284738' });
    builder.addPineTree(2.95, floorY, -4.75, 1.12, { snowy: true, decorated: false, foliageColor: '#1f3b2e' });

    addWinterStudyShelter(builder, floorY, -3.45, -3.15, 0.32, snowMat);
    addSplitRailSnowFence(builder, floorY, snowMat);

    // Frost-dusted low juniper sprigs tucked by the shelter & fence
    addEvergreenBoughSprig(builder, builder.group, -2.25, floorY, -2.4, 0.6, 1.45);
    addEvergreenBoughSprig(builder, builder.group, 3.85, floorY, -2.45, -0.8, 1.35);

    // 4. Foreground Hero Vignettes: Carved Almanac Lectern (left) & Ember Brazier + Split Birch Firewood (right)
    addAlmanacLecternVignette(builder, floorY, -2.65, 0.85, 0.52);
    addEmberBrazierHearthVignette(builder, floorY, 2.65, 0.65, snowMat);

    return true;
  }

  if (atmosphereId === 'month-01') {
    // 1. Sky & Horizon: Crisp cold morning sun, pale daytime crescent moon & jagged frost-blue alpine ridges
    builder.addSun({
      x: -5.4,
      y: 4.9,
      z: -15.8,
      radius: 0.72,
      coreColor: '#ffffff',
      haloColor: '#cde0f5',
      haloOpacity: 0.46,
    });
    builder.addMoon({
      x: 5.5,
      y: 6.2,
      z: -16.2,
      radius: 0.74,
      phase: 'crescent',
      crescentSide: -1,
      tint: '#f6faff',
      haloColor: '#dde8f5',
      haloOpacity: 0.22,
      skyTint: '#d8e1eb',
    });
    builder.addCloudWisps([
      { x: -7.2, y: 6.6, z: -17.0, scale: 4.0, opacity: 0.44, tint: '#f3f7fc', driftAmp: 0.05 },
      { x: 1.4, y: 7.2, z: -18.0, scale: 4.6, opacity: 0.38, tint: '#edf3fa', driftAmp: 0.06 },
      { x: 7.4, y: 5.4, z: -16.6, scale: 3.8, opacity: 0.42, tint: '#f3f7fc', driftAmp: 0.05 },
    ]);
    builder.addHorizonRidge(floorY, '#7990aa', 15.5, 1.0, 2.85, 19);
    builder.addHorizonRidge(floorY, '#a2b7ce', 19.5, 1.6, 3.7, 13);

    // 2. Ground Stage, Sweeping Snowdrifts, Frozen Mirror Pond, Stepping Stones & Scatter
    builder.addGroundStage(floorY, 'snow', '#d7e2ed', '#eef4fa', '#b3c6da', 12.2);
    const snowMat = builder.stdMat({ color: '#eef4fa', roughness: 0.65 });

    builder.addSnowDrift(-3.55, floorY, 2.05, 1.25, 0.3, 0.9, 0.38, 101, '#eef4fa');
    builder.addSnowDrift(3.65, floorY, 1.9, 1.2, 0.28, 0.92, -0.32, 102, '#eef4fa');
    builder.addSnowDrift(-5.1, floorY, -0.5, 1.45, 0.42, 1.15, 0.72, 103, '#e7eff8');
    builder.addSnowDrift(4.9, floorY, -1.8, 1.55, 0.44, 1.22, -0.55, 104, '#eaf1f9');
    builder.addSnowDrift(0.0, floorY, -4.6, 2.15, 0.38, 1.1, 0.08, 105, '#eef4fa');

    addFrozenPondDetails(builder, floorY);

    builder.addSteppingStones(
      floorY,
      [
        { x: -2.25, z: 2.35, rx: 0.24, rz: 0.19, rot: 0.2 },
        { x: -2.85, z: 1.72, rx: 0.26, rz: 0.2, rot: -0.25 },
        { x: -3.25, z: 0.95, rx: 0.25, rz: 0.19, rot: 0.35 },
        { x: -3.4, z: 0.15, rx: 0.24, rz: 0.19, rot: -0.15 },
        { x: -3.35, z: -0.68, rx: 0.26, rz: 0.2, rot: 0.28 },
        { x: 2.3, z: 2.15, rx: 0.25, rz: 0.2, rot: -0.3 },
        { x: 2.78, z: 1.45, rx: 0.26, rz: 0.21, rot: 0.22 },
      ].filter((s) => isClearOfJarCorridor(s.x, s.z)),
      '#7f8c99',
      '#c8d6e3',
      '#8ca0b0',
      115,
    );

    const frostShardGeo = builder.geo(new THREE.OctahedronGeometry(0.032, 0));
    builder.addGroundScatter(
      floorY,
      68,
      frostShardGeo,
      ['#e8f2fc', '#d1e3f5', '#ffffff', '#b8cde2'],
      { minRadius: 2.25, maxRadius: 6.9, scaleRange: [0.65, 1.25], yOffset: 0.014, seed: 117, allowInFrontCorridor: false },
    );

    // 3. Midground Framing: Silver Birch Trees + Deep Slate-Blue Spruces + Frost-Rimed Footbridge
    addFrostBirchTree(builder, floorY, -4.85, -1.3, 1.15);
    addFrostBirchTree(builder, floorY, -4.15, -4.2, 1.22);
    addFrostBirchTree(builder, floorY, 4.85, -0.8, 1.05);
    addFrostBirchTree(builder, floorY, 3.05, -4.65, 1.18);

    builder.addPineTree(-5.45, floorY, -3.1, 1.12, { snowy: true, decorated: false, foliageColor: '#233b4a' });
    builder.addPineTree(4.95, floorY, -3.4, 1.28, { snowy: true, decorated: false, foliageColor: '#233b4a' });

    addFrostRimedFootbridge(builder, floorY, -3.45, -1.95, 0.56, snowMat);

    // 4. Foreground Hero Vignettes: Weathered Slate Field-Desk (left) & Milestone + Lantern (right)
    addSlateFieldDeskVignette(builder, floorY, -2.6, 0.9, 0.44, snowMat);
    addMilestoneAndLanternVignette(builder, floorY, snowMat);

    return true;
  }

  if (atmosphereId === 'month-02') {
    // 1. Sky & Horizon: Soft pewter-lavender dawn sun haze, layered overcast cloud banks & pewter-violet ridges
    builder.addSun({
      x: 5.2,
      y: 4.1,
      z: -16.0,
      radius: 0.84,
      coreColor: '#fcf9ff',
      haloColor: '#d0c4e3',
      haloOpacity: 0.42,
    });
    builder.addCloudWisps([
      { x: -6.4, y: 6.1, z: -16.8, scale: 5.2, opacity: 0.62, tint: '#e5e2ef', driftAmp: 0.06 },
      { x: -1.2, y: 6.8, z: -17.8, scale: 5.8, opacity: 0.68, tint: '#dfdce9', driftAmp: 0.07 },
      { x: 4.4, y: 5.9, z: -16.5, scale: 5.0, opacity: 0.6, tint: '#e8e5f2', driftAmp: 0.06 },
      { x: -3.8, y: 4.9, z: -15.4, scale: 4.2, opacity: 0.52, tint: '#ddd9e8', driftAmp: 0.05 },
      { x: 7.6, y: 4.8, z: -17.2, scale: 4.4, opacity: 0.56, tint: '#e3e0ed', driftAmp: 0.05 },
    ]);
    builder.addHorizonRidge(floorY, '#7e7894', 15.5, 0.8, 2.2, 13);
    builder.addHorizonRidge(floorY, '#a6a0ba', 19.5, 1.4, 3.1, 10);

    // 2. Ground Stage: Wet slate stage + receding snowdrifts + 2 animated snowmelt puddles + mossy stones
    builder.addGroundStage(floorY, 'slate', '#d7d5e2', '#c1bed0', '#9994ad', 12.2);

    builder.addSnowDrift(-2.75, floorY, 1.15, 0.9, 0.19, 0.65, 0.35, 201, '#eceaf2');
    builder.addSnowDrift(3.8, floorY, -1.55, 1.1, 0.24, 0.82, -0.4, 202, '#e8e6ef');
    builder.addSnowDrift(-4.4, floorY, -2.55, 1.25, 0.26, 0.88, 0.65, 203, '#eae8f0');
    builder.addSnowDrift(1.3, floorY, -4.05, 1.3, 0.22, 0.75, -0.2, 204, '#eceaf2');

    builder.addWaterPool(-2.85, floorY, -1.35, 0.85, 0.72, '#6f748c', '#b7b9cb', {
      animated: true,
      rimStoneHex: '#7d7a8a',
      rimCount: 9,
      seed: 221,
      shimmerHex: '#f5f4fa',
    });
    builder.addWaterPool(3.15, floorY, -1.65, 1.05, 0.82, '#6d728a', '#b9bbcd', {
      animated: true,
      rimStoneHex: '#787585',
      rimCount: 11,
      seed: 222,
      shimmerHex: '#f5f4fa',
    });

    builder.addSteppingStones(
      floorY,
      [
        { x: -2.25, z: 2.25, rx: 0.24, rz: 0.19, rot: 0.3 },
        { x: -2.95, z: 1.75, rx: 0.26, rz: 0.2, rot: -0.2 },
        { x: -3.45, z: 0.95, rx: 0.24, rz: 0.19, rot: 0.42 },
        { x: -3.55, z: 0.1, rx: 0.26, rz: 0.2, rot: -0.15 },
        { x: -3.5, z: -0.75, rx: 0.25, rz: 0.2, rot: 0.25 },
        { x: -3.35, z: -2.4, rx: 0.26, rz: 0.2, rot: -0.32 },
        { x: 2.32, z: 2.1, rx: 0.25, rz: 0.2, rot: -0.28 },
        { x: 2.85, z: 1.48, rx: 0.24, rz: 0.19, rot: 0.2 },
      ].filter((s) => isClearOfJarCorridor(s.x, s.z)),
      '#7d7a8c',
      '#595668',
      '#637a58',
      228,
    );

    const pebbleGeo = builder.geo(new THREE.DodecahedronGeometry(0.036, 1));
    pebbleGeo.scale(1.2, 0.45, 0.95);
    builder.addGroundScatter(
      floorY,
      64,
      pebbleGeo,
      ['#726f80', '#8d899c', '#5f7356', '#9d99ab'],
      { minRadius: 2.22, maxRadius: 6.7, scaleRange: [0.7, 1.35], yOffset: 0.015, seed: 231, allowInFrontCorridor: false },
    );

    // 3. Midground Framing: Pussy-Willow / Early Alder Trees + Curved Mossy Fieldstone Low Wall & Garden Gate
    addPussyWillowTree(builder, floorY, -4.45, -1.35, 1.12);
    addPussyWillowTree(builder, floorY, 4.45, -1.85, 1.16);
    addPussyWillowTree(builder, floorY, -3.95, -4.25, 1.08);
    addPussyWillowTree(builder, floorY, 3.65, -4.45, 1.02);

    addMossyStoneWallAndGate(builder, floorY);

    // 4. Foreground Hero Vignettes: Blooming White Snowdrop Clumps (left) & Pewter Ink Study Table (right)
    addSnowdropClumpsVignette(builder, floorY, -2.55, 0.95);
    addPewterInkTableVignette(builder, floorY, 2.6, 0.75, -0.45);

    return true;
  }

  return false;
}
