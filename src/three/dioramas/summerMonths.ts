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

// ============================================================================
// SHARED PROCEDURAL HELPERS & TEXTURES
// ============================================================================

function makeInstanced(
  builder: DioramaBuilder,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  count: number,
): THREE.InstancedMesh {
  const inst = new THREE.InstancedMesh(geo, mat, Math.max(1, count));
  builder.trackDisposable(inst);
  return inst;
}

/**
 * Normalizes instance rotations returned by `builder.addGroundScatter` using
 * YXZ Euler order so upright tufts stand cleanly along +Y (or flat XZ items
 * lie flush along the ground) with full 360-degree yaw and natural tilt.
 */
function orientScatterYXZ(
  inst: THREE.InstancedMesh,
  seed: number,
  tiltAmp = 0.14,
): void {
  const rng = createRng(seed);
  const m = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');

  for (let i = 0; i < inst.count; i++) {
    inst.getMatrixAt(i, m);
    m.decompose(pos, quat, scale);
    euler.set(
      (rng() - 0.5) * tiltAmp,
      rng() * Math.PI * 2,
      (rng() - 0.5) * tiltAmp,
      'YXZ',
    );
    quat.setFromEuler(euler);
    m.compose(pos, quat, scale);
    inst.setMatrixAt(i, m);
  }
  inst.instanceMatrix.needsUpdate = true;
}

function createWoodGrainTexture(
  builder: DioramaBuilder,
  baseHex: string,
  grainHex: string,
  highlightHex: string,
  seed: number,
  repeat: [number, number] = [1, 1],
  withPlanks = false,
): THREE.CanvasTexture {
  return createCanvasTex(
    builder,
    256,
    256,
    (ctx, w, h) => {
      const rng = createRng(seed);
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 68; i++) {
        const y = rng() * h;
        ctx.strokeStyle = i % 3 === 0 ? grainHex : highlightHex;
        ctx.globalAlpha = i % 3 === 0 ? 0.3 : 0.16;
        ctx.lineWidth = 1 + rng() * 2.8;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(
          w * 0.33,
          y + (rng() - 0.5) * 10,
          w * 0.66,
          y + (rng() - 0.5) * 10,
          w,
          y + (rng() - 0.5) * 6,
        );
        ctx.stroke();
      }

      if (withPlanks) {
        const rows = 4;
        ctx.strokeStyle = grainHex;
        ctx.globalAlpha = 0.48;
        ctx.lineWidth = 2;
        for (let r = 1; r < rows; r++) {
          const py = (r / rows) * h;
          ctx.beginPath();
          ctx.moveTo(0, py);
          ctx.lineTo(w, py);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    },
    repeat,
  );
}

function createLimestoneTexture(
  builder: DioramaBuilder,
  baseHex: string,
  veinHex: string,
  pitHex: string,
  seed: number,
  repeat: [number, number] = [1, 1],
  ashlar = false,
): THREE.CanvasTexture {
  return createCanvasTex(
    builder,
    256,
    256,
    (ctx, w, h) => {
      const rng = createRng(seed);
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, w, h);

      if (ashlar) {
        const rows = 6;
        const cols = 3;
        const rh = h / rows;
        const cw = w / cols;
        for (let r = 0; r < rows; r++) {
          const off = r % 2 === 0 ? 0 : cw * 0.5;
          for (let c = -1; c <= cols; c++) {
            const bx = c * cw + off;
            const by = r * rh;
            ctx.fillStyle = rng() > 0.5 ? veinHex : pitHex;
            ctx.globalAlpha = 0.1 + rng() * 0.12;
            ctx.fillRect(bx + 2, by + 2, cw - 4, rh - 4);
            ctx.strokeStyle = pitHex;
            ctx.globalAlpha = 0.25;
            ctx.lineWidth = 1.6;
            ctx.strokeRect(bx + 1, by + 1, cw - 2, rh - 2);
          }
        }
      }

      for (let i = 0; i < 42; i++) {
        const y = rng() * h;
        ctx.strokeStyle = veinHex;
        ctx.globalAlpha = 0.14 + rng() * 0.14;
        ctx.lineWidth = 1 + rng() * 2.2;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(
          w * 0.3,
          y + (rng() - 0.5) * 14,
          w * 0.7,
          y + (rng() - 0.5) * 14,
          w,
          y + (rng() - 0.5) * 10,
        );
        ctx.stroke();
      }

      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = rng() > 0.45 ? pitHex : '#fffaf0';
        ctx.globalAlpha = 0.12 + rng() * 0.14;
        ctx.beginPath();
        ctx.arc(rng() * w, rng() * h, 1 + rng() * 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
    repeat,
  );
}

function createWovenReedTexture(
  builder: DioramaBuilder,
  strawHex: string,
  shadowHex: string,
  highlightHex: string,
  seed: number,
  repeat: [number, number] = [2, 2],
): THREE.CanvasTexture {
  return createCanvasTex(
    builder,
    256,
    256,
    (ctx, w, h) => {
      const rng = createRng(seed);
      ctx.fillStyle = strawHex;
      ctx.fillRect(0, 0, w, h);

      const cols = 16;
      const rows = 16;
      const cw = w / cols;
      const ch = h / rows;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const even = (r + c) % 2 === 0;
          ctx.fillStyle = even ? highlightHex : shadowHex;
          ctx.globalAlpha = 0.25 + rng() * 0.22;
          if (even) {
            ctx.fillRect(c * cw + 1, r * ch + 2, cw - 2, ch - 4);
          } else {
            ctx.fillRect(c * cw + 2, r * ch + 1, cw - 4, ch - 2);
          }
        }
      }

      for (let i = 0; i < 120; i++) {
        ctx.strokeStyle = rng() > 0.5 ? highlightHex : shadowHex;
        ctx.globalAlpha = 0.22;
        ctx.lineWidth = 1;
        const y = rng() * h;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y + (rng() - 0.5) * 8);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    },
    repeat,
  );
}

function createGrassBladeGeometry(
  builder: DioramaBuilder,
  width: number,
  height: number,
  arch: number,
): THREE.BufferGeometry {
  const segsY = 7;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let j = 0; j <= segsY; j++) {
    const v = j / segsY;
    const w = width * (1 - Math.pow(v, 1.35)) * 0.5;
    const py = v * height - arch * 0.28 * v * v;
    const pz = arch * v * v;

    positions.push(-w, py, pz + w * 0.18);
    positions.push(0, py, pz);
    positions.push(w, py, pz + w * 0.18);

    uvs.push(0, v, 0.5, v, 1, v);
  }

  for (let j = 0; j < segsY; j++) {
    const row = j * 3;
    const next = (j + 1) * 3;
    indices.push(row, row + 1, next + 1, row, next + 1, next);
    indices.push(row + 1, row + 2, next + 2, row + 1, next + 2, next + 1);
  }

  const geo = builder.geo(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ============================================================================
// MONTH 06: JUNE · NOON PARCHMENT ("Sunlit limestone & dry saffron")
// ============================================================================

function createParchmentScrollTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  return createCanvasTex(builder, 512, 256, (ctx, w, h) => {
    const rng = createRng(6062026);
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#d8c092');
    grad.addColorStop(0.12, '#f5ebd2');
    grad.addColorStop(0.5, '#f9f1de');
    grad.addColorStop(0.88, '#f4e8cb');
    grad.addColorStop(1, '#d3b888');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(155, 118, 68, 0.09)' : 'rgba(255, 252, 244, 0.25)';
      ctx.fillRect(rng() * w, rng() * h, 2 + rng() * 5, 1.2);
    }

    ctx.strokeStyle = 'rgba(186, 114, 34, 0.52)';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(24, 20, w - 48, h - 40);
    ctx.strokeStyle = 'rgba(128, 84, 38, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(30, 26, w - 60, h - 52);

    ctx.strokeStyle = 'rgba(165, 128, 84, 0.24)';
    ctx.lineWidth = 1;
    for (let y = 56; y <= h - 48; y += 22) {
      ctx.beginPath();
      ctx.moveTo(46, y);
      ctx.lineTo(w * 0.66, y);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(66, 46, 28, 0.78)';
    ctx.lineWidth = 1.75;
    ctx.lineCap = 'round';
    for (let line = 0; line < 7; line++) {
      const yBase = 52 + line * 22;
      let cx = line === 0 ? 58 : 48;
      const endX = line === 6 ? w * 0.5 : w * 0.64 - rng() * 18;
      ctx.beginPath();
      ctx.moveTo(cx, yBase);
      while (cx < endX) {
        const step = 6 + rng() * 6;
        const nx = Math.min(endX, cx + step);
        const loop = (rng() > 0.72 ? -8 : 5) * (0.6 + rng() * 0.5);
        ctx.quadraticCurveTo((cx + nx) * 0.5, yBase + loop, nx, yBase + (rng() - 0.5) * 2.4);
        cx = nx;
        if (rng() > 0.8 && cx + 10 < endX) {
          cx += 6;
          ctx.moveTo(cx, yBase);
        }
      }
      ctx.stroke();
    }

    // Illuminated saffron botanical sprig medallion on right panel
    const mx = w * 0.8;
    const my = h * 0.5;
    ctx.strokeStyle = 'rgba(182, 102, 26, 0.68)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mx, my, 46, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(82, 104, 58, 0.78)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(mx - 12, my + 34);
    ctx.quadraticCurveTo(mx - 4, my, mx + 12, my - 30);
    ctx.stroke();

    ctx.fillStyle = 'rgba(212, 128, 34, 0.72)';
    for (let k = 0; k < 5; k++) {
      const ly = my + 16 - k * 11;
      const lx = mx - 6 + k * 4;
      ctx.beginPath();
      ctx.ellipse(lx + (k % 2 === 0 ? 10 : -10), ly, 8, 3.6, k % 2 === 0 ? -0.45 : 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function buildJuneBackdrop(builder: DioramaBuilder, floorY: number): void {
  builder.addSun({
    x: -4.6,
    y: 5.4,
    z: -15.5,
    radius: 1.48,
    coreColor: '#fff9e6',
    haloColor: '#e8b658',
    haloOpacity: 0.72,
  });

  builder.addCloudWisps([
    { x: -7.5, y: 6.2, z: -14.8, scale: 3.9, opacity: 0.68, tint: '#fffdf5', driftAmp: 0.06, speed: 0.35 },
    { x: 1.8, y: 5.8, z: -15.6, scale: 4.5, opacity: 0.64, tint: '#fcf5e3', driftAmp: 0.07, speed: 0.3 },
    { x: 7.4, y: 5.3, z: -14.2, scale: 4.1, opacity: 0.62, tint: '#fffaf0', driftAmp: 0.06, speed: 0.38 },
    { x: -1.4, y: 6.7, z: -16.4, scale: 3.4, opacity: 0.52, tint: '#fffdf7', driftAmp: 0.05, speed: 0.28 },
  ]);

  // Multi-depth Mediterranean ochre-limestone ridges (rich tones against pastel skyBottom)
  builder.addHorizonRidge(floorY, '#b98548', 15.2, 0.75, 2.25, 11);
  builder.addHorizonRidge(floorY, '#cfb082', 19.5, 1.15, 2.95, 9);

  // Sunlit travertine terrace ground stage
  builder.addGroundStage(floorY, 'terrace', '#ece3cc', '#decba3', '#c89444', 12.2);

  // Flush saffron-limestone inlaid patio curb ring (r ~ 2.45) leaving front corridor unobstructed.
  // RingGeometry(2.3, 2.6) maps r in [2.3, 2.6] to normalized UV radius [0.442, 0.50] around (0.5, 0.5).
  const inlayTex = createCanvasTex(builder, 256, 256, (ctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    ctx.fillStyle = '#e2cfa6';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#c4832c';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.456, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#a46b24';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.486, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(164, 107, 36, 0.52)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * w * 0.456, cy + Math.sin(a) * w * 0.456);
      ctx.lineTo(cx + Math.cos(a) * w * 0.486, cy + Math.sin(a) * w * 0.486);
      ctx.stroke();
    }
  });

  const inlayRingGeo = builder.geo(new THREE.RingGeometry(2.3, 2.6, 64));
  inlayRingGeo.rotateX(-Math.PI / 2);
  const inlayMat = builder.stdMat({
    map: inlayTex,
    roughness: 0.82,
    metalness: 0.04,
  });
  const inlayRing = new THREE.Mesh(inlayRingGeo, inlayMat);
  inlayRing.position.y = floorY + 0.008;
  inlayRing.receiveShadow = true;
  builder.group.add(inlayRing);

  // Raised chamfered saffron-limestone border stones around sides & back (omitting front viewing corridor)
  const curbStoneTex = createLimestoneTexture(builder, '#e2cfab', '#c99446', '#a88c5d', 602, [1, 1]);
  const curbMat = builder.stdMat({ map: curbStoneTex, roughness: 0.86 });
  const curbGeo = builder.geo(new THREE.BoxGeometry(0.38, 0.022, 0.2));
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const cx = Math.cos(a) * 2.45;
    const cz = Math.sin(a) * 2.45;
    if (!isClearOfJarCorridor(cx, cz, 2.15)) continue;
    const stone = new THREE.Mesh(curbGeo, curbMat);
    stone.position.set(cx, floorY + 0.011, cz);
    stone.rotation.y = -a + Math.PI / 2;
    stone.receiveShadow = true;
    stone.castShadow = true;
    builder.group.add(stone);
  }

  // Scattered dried olive leaves & cream jasmine petals lying flush on the sunlit patio
  const oliveLeafGeo = builder.geo(createBotanicalLeafGeometry(0.036, 0.1, false));
  const oliveInst = builder.addGroundScatter(
    floorY,
    72,
    oliveLeafGeo,
    ['#7b8a58', '#9aa66f', '#c7a454', '#d8ca9c'],
    {
      minRadius: 2.24,
      maxRadius: 6.4,
      scaleRange: [0.7, 1.2],
      yOffset: 0.013,
      seed: 601,
      allowInFrontCorridor: true,
      tiltAmp: 0.12,
    },
  );
  orientScatterYXZ(oliveInst, 6011, 0.14);

  const petalGeo = builder.geo(createBotanicalLeafGeometry(0.034, 0.056, true));
  const petalInst = builder.addGroundScatter(
    floorY,
    54,
    petalGeo,
    ['#fbf4e2', '#f2ddab', '#e5b864'],
    {
      minRadius: 2.35,
      maxRadius: 5.8,
      scaleRange: [0.65, 1.1],
      yOffset: 0.015,
      seed: 615,
      allowInFrontCorridor: true,
      tiltAmp: 0.14,
    },
  );
  orientScatterYXZ(petalInst, 6151, 0.14);
}

function createFlutedPillarShaftGeometry(
  builder: DioramaBuilder,
  rBottom: number,
  rTop: number,
  height: number,
): THREE.BufferGeometry {
  const geo = builder.geo(new THREE.CylinderGeometry(rTop, rBottom, height, 48, 8));
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const rad = Math.hypot(vx, vz);
    if (rad > 0.01) {
      const t = THREE.MathUtils.clamp((vy + height * 0.5) / height, 0, 1);
      const endFade = Math.sin(t * Math.PI);
      const a = Math.atan2(vz, vx);
      const flute = 1 - 0.048 * endFade * Math.pow(Math.max(0, Math.cos(a * 16)), 1.5);
      pos.setXYZ(i, vx * flute, vy, vz * flute);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function buildJuneColonnadeAndFlora(builder: DioramaBuilder, floorY: number): void {
  const stoneTex = createLimestoneTexture(builder, '#ece0c4', '#cbb07f', '#b49463', 606, [1, 2], false);
  const stoneMat = builder.stdMat({ map: stoneTex, roughness: 0.8 });
  const saffronStoneMat = builder.stdMat({ color: '#d4a65a', roughness: 0.78 });
  const cedarTex = createWoodGrainTexture(builder, '#8b5e39', '#5a3a21', '#a97950', 609, [2, 1]);
  const cedarMat = builder.stdMat({ map: cedarTex, roughness: 0.76 });

  const plinthGeo = builder.geo(new THREE.BoxGeometry(0.54, 0.14, 0.54));
  const baseMoldingGeo = builder.geo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.24, 0.0),
        new THREE.Vector2(0.25, 0.045),
        new THREE.Vector2(0.195, 0.085),
        new THREE.Vector2(0.22, 0.12),
        new THREE.Vector2(0.185, 0.155),
        new THREE.Vector2(0.0, 0.155),
      ],
      24,
    ),
  );
  const shaftGeo = createFlutedPillarShaftGeometry(builder, 0.185, 0.155, 2.34);
  const capitalBellGeo = builder.geo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.16, 0.0),
        new THREE.Vector2(0.19, 0.05),
        new THREE.Vector2(0.175, 0.085),
        new THREE.Vector2(0.25, 0.17),
        new THREE.Vector2(0.26, 0.21),
        new THREE.Vector2(0.0, 0.21),
      ],
      24,
    ),
  );
  const abacusGeo = builder.geo(new THREE.BoxGeometry(0.52, 0.11, 0.52));
  const architravePadGeo = builder.geo(new THREE.BoxGeometry(0.42, 0.16, 0.42));

  // Carved S-curve corbel bracket extending +X from x=0 and descending y=0..-0.16
  const corbelShape = new THREE.Shape();
  corbelShape.moveTo(0, 0);
  corbelShape.lineTo(0.24, 0);
  corbelShape.bezierCurveTo(0.24, -0.07, 0.08, -0.09, 0.06, -0.16);
  corbelShape.lineTo(0, -0.16);
  corbelShape.closePath();
  const corbelGeo = builder.geo(
    new THREE.ExtrudeGeometry(corbelShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelSize: 0.008,
      bevelThickness: 0.008,
      bevelSegments: 2,
    }),
  );
  corbelGeo.translate(0, 0, -0.07);

  const linenTex = createCanvasTex(builder, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f8f0dc';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#d99e42';
    ctx.fillRect(0, 12, w, 14);
    ctx.fillRect(0, h - 26, w, 14);
    ctx.strokeStyle = 'rgba(180, 142, 84, 0.14)';
    ctx.lineWidth = 1;
    for (let i = 0; i < w; i += 8) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, h);
      ctx.stroke();
    }
  });
  const linenMat = builder.stdMat({
    map: linenTex,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });

  // Build symmetric left & right colonnade wings leaving central jar sightline wide open
  const wings: { pillars: [number, number][]; rotY: number; side: number }[] = [
    {
      pillars: [
        [-4.15, -1.25],
        [-2.95, -3.25],
      ],
      rotY: 0.54,
      side: -1,
    },
    {
      pillars: [
        [2.95, -3.25],
        [4.15, -1.25],
      ],
      rotY: -0.54,
      side: 1,
    },
  ];

  const hempMat = builder.stdMat({ color: '#b89a66', roughness: 0.9 });

  for (const wing of wings) {
    const [p1, p2] = wing.pillars;
    for (const [px, pz] of wing.pillars) {
      const col = new THREE.Group();
      col.position.set(px, floorY, pz);
      col.rotation.y = wing.rotY;

      const plinth = new THREE.Mesh(plinthGeo, stoneMat);
      plinth.position.y = 0.07;
      plinth.castShadow = true;
      plinth.receiveShadow = true;

      const baseMolding = new THREE.Mesh(baseMoldingGeo, stoneMat);
      baseMolding.position.y = 0.14;
      baseMolding.castShadow = true;

      const shaft = new THREE.Mesh(shaftGeo, stoneMat);
      shaft.position.y = 0.295 + 1.17;
      shaft.castShadow = true;
      shaft.receiveShadow = true;

      const capBell = new THREE.Mesh(capitalBellGeo, saffronStoneMat);
      capBell.position.y = 2.635;
      capBell.castShadow = true;

      const abacus = new THREE.Mesh(abacusGeo, stoneMat);
      abacus.position.y = 2.9;
      abacus.castShadow = true;
      abacus.receiveShadow = true;

      col.add(plinth, baseMolding, shaft, capBell, abacus);
      builder.group.add(col);
    }

    const mx = (p1[0] + p2[0]) * 0.5;
    const mz = (p1[1] + p2[1]) * 0.5;
    const dx = p2[0] - p1[0];
    const dz = p2[1] - p1[1];
    const span = Math.hypot(dx, dz);
    const beamAngle = Math.atan2(dx, dz);

    const pergola = new THREE.Group();
    pergola.position.set(mx, floorY + 2.955, mz);
    pergola.rotation.y = beamAngle;

    // Architrave blocks & symmetrical arched corbels atop both pillar capitals
    for (const bz of [-span * 0.5, span * 0.5]) {
      const pad = new THREE.Mesh(architravePadGeo, stoneMat);
      pad.position.set(0, 0.08, bz);
      pad.castShadow = true;

      const cFwd = new THREE.Mesh(corbelGeo, saffronStoneMat);
      cFwd.position.set(0, 0.16, bz + 0.19);
      cFwd.rotation.y = -Math.PI / 2;

      const cBack = new THREE.Mesh(corbelGeo, saffronStoneMat);
      cBack.position.set(0, 0.16, bz - 0.19);
      cBack.rotation.y = Math.PI / 2;

      pergola.add(pad, cFwd, cBack);
    }

    // Two longitudinal cedar pergola beams seated cleanly atop architrave pads & corbels
    const beamLen = span + 0.92;
    const mainBeamGeo = builder.geo(new THREE.BoxGeometry(0.11, 0.14, beamLen));
    for (const bx of [-0.15, 0.15]) {
      const beam = new THREE.Mesh(mainBeamGeo, cedarMat);
      beam.position.set(bx, 0.23, 0);
      beam.castShadow = true;
      beam.receiveShadow = true;
      pergola.add(beam);
    }

    // 7 transverse cedar rafters crossing above the main beams
    const rafterGeo = builder.geo(new THREE.BoxGeometry(1.16, 0.085, 0.095));
    for (let r = 0; r < 7; r++) {
      const rz = THREE.MathUtils.lerp(-beamLen * 0.44, beamLen * 0.44, r / 6);
      const rafter = new THREE.Mesh(rafterGeo, cedarMat);
      rafter.position.set(0, 0.34, rz);
      rafter.castShadow = true;
      pergola.add(rafter);
    }

    // Gently billowing cream linen sun-sail canopy tied beneath rafters
    const sailW = 0.98;
    const sailL = span + 0.42;
    const segU = 10;
    const segV = 18;
    const sailGeo = builder.geo(new THREE.BufferGeometry());
    const sPos: number[] = [];
    const sUvs: number[] = [];
    const sIdx: number[] = [];

    for (let j = 0; j <= segV; j++) {
      const v = j / segV;
      const pz = (v - 0.5) * sailL;
      for (let i = 0; i <= segU; i++) {
        const u = i / segU;
        const px = (u - 0.5) * sailW;
        const sag = -0.14 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI * 2.5);
        const edgeDip = -0.045 * Math.sin(v * Math.PI);
        sPos.push(px, sag + edgeDip, pz);
        sUvs.push(u, v);
      }
    }
    for (let j = 0; j < segV; j++) {
      for (let i = 0; i < segU; i++) {
        const a = j * (segU + 1) + i;
        const b = a + 1;
        const c = a + (segU + 1);
        const d = c + 1;
        sIdx.push(a, c, d, a, d, b);
      }
    }
    sailGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
    sailGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sUvs, 2));
    sailGeo.setIndex(sIdx);
    sailGeo.computeVertexNormals();

    const sailPivot = new THREE.Group();
    sailPivot.position.set(0, 0.27, 0);
    const sailMesh = new THREE.Mesh(sailGeo, linenMat);
    sailMesh.castShadow = true;
    sailMesh.receiveShadow = true;
    sailPivot.add(sailMesh);

    const tieGeo = builder.geo(new THREE.CylinderGeometry(0.01, 0.01, 0.14, 6));
    for (const tx of [-sailW * 0.46, sailW * 0.46]) {
      for (const tz of [-sailL * 0.46, sailL * 0.46]) {
        const tie = new THREE.Mesh(tieGeo, hempMat);
        tie.position.set(tx, 0.31, tz);
        pergola.add(tie);
      }
    }

    pergola.add(sailPivot);
    builder.swayingObjects.push({
      mesh: sailPivot,
      phase: wing.side * 1.4,
      amp: 0.02,
      axis: 'z',
    });

    builder.group.add(pergola);
  }

  // Low carved limestone garden bench tucked far behind jar (height 0.47 <= 1.45)
  const benchGroup = new THREE.Group();
  benchGroup.position.set(0, floorY, -4.65);
  const benchLegGeo = builder.geo(new THREE.BoxGeometry(0.26, 0.38, 0.38));
  for (const lx of [-0.82, 0.82]) {
    const leg = new THREE.Mesh(benchLegGeo, stoneMat);
    leg.position.set(lx, 0.19, 0);
    leg.castShadow = true;
    leg.receiveShadow = true;
    benchGroup.add(leg);
  }
  const benchSeat = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(2.15, 0.09, 0.46)), stoneMat);
  benchSeat.position.set(0, 0.425, 0);
  benchSeat.castShadow = true;
  benchSeat.receiveShadow = true;
  benchGroup.add(benchSeat);
  builder.group.add(benchGroup);

  // Potted climbing jasmine vines wrapping the two front inner colonnade pillars
  const jasmineStemMat = builder.stdMat({ color: '#4c6b36', roughness: 0.85 });
  const jasmineLeafGeo = builder.geo(createBotanicalLeafGeometry(0.055, 0.11, false));
  const jasmineLeafMat = builder.stdMat({ color: '#4d7339', roughness: 0.54, side: THREE.DoubleSide });
  const jasminePetalShape = new THREE.Shape();
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2;
    const x1 = Math.cos(a - 0.2) * 0.01;
    const y1 = Math.sin(a - 0.2) * 0.01;
    const tx = Math.cos(a) * 0.044;
    const ty = Math.sin(a) * 0.044;
    const x2 = Math.cos(a + 0.2) * 0.01;
    const y2 = Math.sin(a + 0.2) * 0.01;
    if (p === 0) jasminePetalShape.moveTo(x1, y1);
    jasminePetalShape.lineTo(tx, ty);
    jasminePetalShape.lineTo(x2, y2);
  }
  jasminePetalShape.closePath();
  const jasmineFlowerGeo = builder.geo(new THREE.ShapeGeometry(jasminePetalShape, 2));
  const jasmineFlowerMat = builder.stdMat({
    color: '#fffbef',
    roughness: 0.45,
    side: THREE.DoubleSide,
  });

  const potSpots: { potX: number; potZ: number; pilX: number; pilZ: number; seed: number }[] = [
    { potX: -3.72, potZ: -1.38, pilX: -4.15, pilZ: -1.25, seed: 621 },
    { potX: 3.72, potZ: -1.38, pilX: 4.15, pilZ: -1.25, seed: 622 },
  ];

  for (const ps of potSpots) {
    builder.addTerracottaVessel(ps.potX, floorY, ps.potZ, 0.92, 'pot', '#c46c44', '#e8c47a');
    const vineRng = createRng(ps.seed);
    const vinePts: THREE.Vector3[] = [];
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      if (t < 0.2) {
        const u = t / 0.2;
        vinePts.push(
          new THREE.Vector3(
            THREE.MathUtils.lerp(ps.potX, ps.pilX + 0.21, u),
            floorY + THREE.MathUtils.lerp(0.28, 0.56, u),
            THREE.MathUtils.lerp(ps.potZ, ps.pilZ, u),
          ),
        );
      } else {
        const u = (t - 0.2) / 0.8;
        const angle = u * Math.PI * 3.4 + (ps.pilX < 0 ? 0 : Math.PI);
        const rad = THREE.MathUtils.lerp(0.205, 0.17, u);
        vinePts.push(
          new THREE.Vector3(
            ps.pilX + Math.cos(angle) * rad,
            floorY + THREE.MathUtils.lerp(0.56, 2.72, u),
            ps.pilZ + Math.sin(angle) * rad,
          ),
        );
      }
    }
    const vineCurve = new THREE.CatmullRomCurve3(vinePts);
    const vineStem = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(vinePts, 0.018, 0.008, 28, 6)),
      jasmineStemMat,
    );
    vineStem.castShadow = true;
    builder.group.add(vineStem);

    const leafCount = 34;
    const lInst = makeInstanced(builder, jasmineLeafGeo, jasmineLeafMat, leafCount);
    const fInst = makeInstanced(builder, jasmineFlowerGeo, jasmineFlowerMat, 18);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < leafCount; i++) {
      const pt = vineCurve.getPointAt(0.12 + (i / leafCount) * 0.85);
      dummy.position.set(
        pt.x + (vineRng() - 0.5) * 0.07,
        pt.y + (vineRng() - 0.5) * 0.05,
        pt.z + (vineRng() - 0.5) * 0.07,
      );
      dummy.rotation.set(0.3 + vineRng() * 0.8, vineRng() * Math.PI * 2, (vineRng() - 0.5) * 0.7);
      dummy.scale.setScalar(0.8 + vineRng() * 0.55);
      dummy.updateMatrix();
      lInst.setMatrixAt(i, dummy.matrix);
    }
    lInst.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < 18; i++) {
      const pt = vineCurve.getPointAt(0.18 + (i / 18) * 0.78);
      dummy.position.set(
        pt.x + (vineRng() - 0.5) * 0.1,
        pt.y + (vineRng() - 0.5) * 0.06,
        pt.z + (vineRng() - 0.5) * 0.1,
      );
      dummy.rotation.set((vineRng() - 0.5) * 1.4, vineRng() * Math.PI * 2, (vineRng() - 0.5) * 1.4);
      dummy.scale.setScalar(0.85 + vineRng() * 0.5);
      dummy.updateMatrix();
      fInst.setMatrixAt(i, dummy.matrix);
    }
    fInst.instanceMatrix.needsUpdate = true;
    builder.group.add(lInst, fInst);
  }

  // Slender Mediterranean Cypress Trees flanking outside the colonnade
  const cypressBarkMat = builder.stdMat({ color: '#5b4739', roughness: 0.92 });
  const cypressTex = createCanvasTex(builder, 128, 256, (ctx, w, h) => {
    const rng = createRng(631);
    const grad = ctx.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0, '#31472c');
    grad.addColorStop(0.55, '#425b3d');
    grad.addColorStop(1, '#58744e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = rng() > 0.5 ? '#2b3e26' : '#678459';
      ctx.globalAlpha = 0.25 + rng() * 0.25;
      ctx.fillRect(rng() * w, rng() * h, 2.5, 6 + rng() * 10);
    }
    ctx.globalAlpha = 1;
  });
  const cypressMat = builder.stdMat({ map: cypressTex, roughness: 0.86 });

  const cypressSpots: [number, number, number, number][] = [
    [-5.35, -3.55, 1.06, 1],
    [-5.6, -0.5, 0.88, 2],
    [5.35, -3.55, 1.08, 3],
    [5.6, -0.6, 0.9, 4],
  ];

  for (const [cx, cz, cScale, cSeed] of cypressSpots) {
    const cyp = new THREE.Group();
    cyp.position.set(cx, floorY, cz);
    cyp.scale.setScalar(cScale);

    const trunk = new THREE.Mesh(
      builder.geo(
        createTaperedTubeGeometry(
          [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.02, 0.9, 0)],
          0.11,
          0.06,
          8,
          8,
        ),
      ),
      cypressBarkMat,
    );
    trunk.castShadow = true;
    cyp.add(trunk);

    const canopyPivot = new THREE.Group();
    canopyPivot.position.y = 0.45;
    const plumePts: THREE.Vector2[] = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.26, 0.14),
      new THREE.Vector2(0.4, 0.58),
      new THREE.Vector2(0.36, 1.28),
      new THREE.Vector2(0.29, 2.05),
      new THREE.Vector2(0.2, 2.75),
      new THREE.Vector2(0.1, 3.25),
      new THREE.Vector2(0.0, 3.62),
    ];
    const plumeGeo = builder.geo(new THREE.LatheGeometry(plumePts, 28));
    const pos = plumeGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const rad = Math.hypot(vx, vz);
      if (rad > 0.01) {
        const a = Math.atan2(vz, vx);
        const tuft = 1 + 0.16 * Math.sin(a * 7 + vy * 3.8 + cSeed) + 0.09 * Math.cos(a * 11 - vy * 5.2);
        pos.setXYZ(i, vx * tuft, vy, vz * tuft);
      }
    }
    plumeGeo.computeVertexNormals();

    const mainPlume = new THREE.Mesh(plumeGeo, cypressMat);
    mainPlume.castShadow = true;
    mainPlume.receiveShadow = true;
    canopyPivot.add(mainPlume);

    const sideShoot = new THREE.Mesh(plumeGeo, cypressMat);
    sideShoot.scale.set(0.62, 0.72, 0.62);
    sideShoot.position.set(0.12, 0.16, 0.08);
    sideShoot.rotation.z = -0.05;
    sideShoot.castShadow = true;
    canopyPivot.add(sideShoot);

    cyp.add(canopyPivot);
    builder.swayingObjects.push({
      mesh: canopyPivot,
      phase: cx * 0.8 + cz * 0.9,
      amp: 0.014,
      axis: 'z',
    });
    builder.group.add(cyp);
  }
}

function buildJuneForegroundVignettes(builder: DioramaBuilder, floorY: number): void {
  const stoneTex = createLimestoneTexture(builder, '#ebe0c4', '#ceb280', '#b29261', 640, [1, 1], false);
  const stoneMat = builder.stdMat({ map: stoneTex, roughness: 0.74 });
  const brassMat = builder.stdMat({ color: '#c89b44', roughness: 0.28, metalness: 0.82 });

  // ---- LEFT FOREGROUND: Carved Travertine Console Table + Unrolled Parchment Scroll & Pigments ----
  const tableGroup = new THREE.Group();
  tableGroup.position.set(-2.65, floorY, 0.9);
  tableGroup.rotation.y = 0.42;

  const legProfileShape = new THREE.Shape();
  legProfileShape.moveTo(-0.18, 0);
  legProfileShape.lineTo(0.18, 0);
  legProfileShape.lineTo(0.16, 0.06);
  legProfileShape.bezierCurveTo(0.08, 0.14, 0.07, 0.42, 0.14, 0.54);
  legProfileShape.lineTo(0.16, 0.58);
  legProfileShape.lineTo(-0.16, 0.58);
  legProfileShape.lineTo(-0.14, 0.54);
  legProfileShape.bezierCurveTo(-0.07, 0.42, -0.08, 0.14, -0.16, 0.06);
  legProfileShape.closePath();

  const legGeo = builder.geo(
    new THREE.ExtrudeGeometry(legProfileShape, {
      depth: 0.09,
      bevelEnabled: true,
      bevelSize: 0.01,
      bevelThickness: 0.01,
      bevelSegments: 2,
    }),
  );
  legGeo.translate(0, 0, -0.045);
  legGeo.rotateY(Math.PI / 2);

  for (const lx of [-0.34, 0.34]) {
    const leg = new THREE.Mesh(legGeo, stoneMat);
    leg.position.set(lx, 0, 0);
    leg.castShadow = true;
    leg.receiveShadow = true;
    tableGroup.add(leg);
  }

  const stretcher = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.028, 0.028, 0.72, 10)),
    stoneMat,
  );
  stretcher.rotation.z = Math.PI / 2;
  stretcher.position.set(0, 0.18, 0);
  tableGroup.add(stretcher);

  const tabletop = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.96, 0.065, 0.54)),
    stoneMat,
  );
  tabletop.position.set(0, 0.612, 0);
  tabletop.castShadow = true;
  tabletop.receiveShadow = true;

  const tableTrim = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.99, 0.024, 0.57)),
    builder.stdMat({ color: '#cfa35a', roughness: 0.7 }),
  );
  tableTrim.position.set(0, 0.575, 0);
  tableGroup.add(tabletop, tableTrim);

  const tableTopY = 0.645;

  // Unrolled Bowed Parchment Scroll
  const scrollGroup = new THREE.Group();
  scrollGroup.position.set(-0.08, tableTopY, 0.02);
  scrollGroup.rotation.y = -0.14;

  const scrollTex = createParchmentScrollTexture(builder);
  const scrollMat = builder.stdMat({
    map: scrollTex,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });

  const sW = 0.54;
  const sD = 0.32;
  const segX = 20;
  const segZ = 8;
  const sheetGeo = builder.geo(new THREE.BufferGeometry());
  const shPos: number[] = [];
  const shUvs: number[] = [];
  const shIdx: number[] = [];

  for (let j = 0; j <= segZ; j++) {
    const v = j / segZ;
    const pz = (v - 0.5) * sD;
    for (let i = 0; i <= segX; i++) {
      const u = i / segX;
      const px = (u - 0.5) * sW;
      const arch = Math.sin(u * Math.PI) * 0.014;
      const edgeCurl = u < 0.08 || u > 0.92 ? 0.016 : 0;
      shPos.push(px, 0.008 + arch + edgeCurl, pz);
      shUvs.push(u, 1 - v);
    }
  }
  for (let j = 0; j < segZ; j++) {
    for (let i = 0; i < segX; i++) {
      const a = j * (segX + 1) + i;
      const b = a + 1;
      const c = a + (segX + 1);
      const d = c + 1;
      shIdx.push(a, c, d, a, d, b);
    }
  }
  sheetGeo.setAttribute('position', new THREE.Float32BufferAttribute(shPos, 3));
  sheetGeo.setAttribute('uv', new THREE.Float32BufferAttribute(shUvs, 2));
  sheetGeo.setIndex(shIdx);
  sheetGeo.computeVertexNormals();

  const sheetMesh = new THREE.Mesh(sheetGeo, scrollMat);
  sheetMesh.castShadow = true;
  sheetMesh.receiveShadow = true;
  scrollGroup.add(sheetMesh);

  // Rolled scroll ends & turned walnut/brass scroll rods
  const rollPaperMat = builder.stdMat({ color: '#eadab5', roughness: 0.74 });
  const rodWoodMat = builder.stdMat({ color: '#5c3822', roughness: 0.52 });
  const rollGeo = builder.geo(new THREE.CylinderGeometry(0.028, 0.028, 0.33, 14));
  rollGeo.rotateX(Math.PI / 2);
  const rodGeo = builder.geo(new THREE.CylinderGeometry(0.011, 0.011, 0.42, 10));
  rodGeo.rotateX(Math.PI / 2);
  const knobGeo = builder.geo(new THREE.SphereGeometry(0.018, 8, 8));

  for (const sx of [-sW * 0.5, sW * 0.5]) {
    const roll = new THREE.Mesh(rollGeo, rollPaperMat);
    roll.position.set(sx, 0.028, 0);
    roll.castShadow = true;
    const rod = new THREE.Mesh(rodGeo, rodWoodMat);
    rod.position.set(sx, 0.028, 0);
    const k1 = new THREE.Mesh(knobGeo, brassMat);
    k1.position.set(sx, 0.028, 0.215);
    const k2 = new THREE.Mesh(knobGeo, brassMat);
    k2.position.set(sx, 0.028, -0.215);
    scrollGroup.add(roll, rod, k1, k2);
  }
  tableGroup.add(scrollGroup);

  // Two brass domed paperweights anchoring the open scroll corners
  const weightGeo = builder.geo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.036, 0),
        new THREE.Vector2(0.032, 0.022),
        new THREE.Vector2(0.012, 0.032),
        new THREE.Vector2(0.014, 0.044),
        new THREE.Vector2(0, 0.05),
      ],
      8,
    ),
  );
  for (const [wx, wz] of [
    [-0.25, 0.14],
    [0.09, -0.1],
  ] as [number, number][]) {
    const pw = new THREE.Mesh(weightGeo, brassMat);
    pw.position.set(wx, tableTopY + 0.008, wz);
    pw.castShadow = true;
    tableGroup.add(pw);
  }

  // Two ceramic pigment bowls filled with saffron & yellow-ochre powder cones
  const bowlProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.042, 0),
    new THREE.Vector2(0.072, 0.034),
    new THREE.Vector2(0.075, 0.056),
    new THREE.Vector2(0.064, 0.056),
    new THREE.Vector2(0.058, 0.024),
    new THREE.Vector2(0, 0.02),
  ];
  const bowlGeo = builder.geo(new THREE.LatheGeometry(bowlProfile, 18));
  const bowlMat = builder.stdMat({ color: '#ece1cb', roughness: 0.36 });
  const pigmentConeGeo = builder.geo(new THREE.ConeGeometry(0.054, 0.042, 16));

  const pigments: { x: number; z: number; hex: string }[] = [
    { x: 0.31, z: -0.12, hex: '#d8581f' },
    { x: 0.35, z: 0.06, hex: '#e2a328' },
  ];
  for (const pig of pigments) {
    const bowl = new THREE.Mesh(bowlGeo, bowlMat);
    bowl.position.set(pig.x, tableTopY, pig.z);
    bowl.castShadow = true;
    const mound = new THREE.Mesh(
      pigmentConeGeo,
      builder.stdMat({ color: pig.hex, roughness: 0.94 }),
    );
    mound.position.set(pig.x, tableTopY + 0.038, pig.z);
    tableGroup.add(bowl, mound);
  }

  // Brass ink dish + segmented bamboo reed pen (qalam) with dark ink nib
  const inkPot = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.03, 0.036, 0.042, 12)),
    brassMat,
  );
  inkPot.position.set(0.18, tableTopY + 0.021, 0.16);
  inkPot.castShadow = true;
  const inkWell = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.022, 0.022, 0.008, 12)),
    builder.stdMat({ color: '#211914', roughness: 0.12 }),
  );
  inkWell.position.set(0.18, tableTopY + 0.04, 0.16);

  const penStart = new THREE.Vector3(0.14, tableTopY + 0.011, 0.03);
  const penEnd = new THREE.Vector3(0.36, tableTopY + 0.014, 0.21);
  const penCurve = new THREE.LineCurve3(penStart, penEnd);
  const reedShaft = new THREE.Mesh(
    builder.geo(createTaperedTubeGeometry([penStart, penEnd], 0.0055, 0.0095, 10, 7)),
    builder.stdMat({ color: '#c4a468', roughness: 0.62 }),
  );
  reedShaft.castShadow = true;
  const nodeMat = builder.stdMat({ color: '#7b5b31', roughness: 0.72 });
  const nodeGeo = builder.geo(new THREE.SphereGeometry(0.01, 8, 6));
  for (const nt of [0.35, 0.68]) {
    const nr = new THREE.Mesh(nodeGeo, nodeMat);
    nr.position.copy(penCurve.getPoint(nt));
    tableGroup.add(nr);
  }
  const nibTip = new THREE.Mesh(
    builder.geo(new THREE.ConeGeometry(0.006, 0.024, 6)),
    builder.stdMat({ color: '#2e2118', roughness: 0.45 }),
  );
  nibTip.position.copy(penStart);
  nibTip.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    penStart.clone().sub(penEnd).normalize(),
  );
  tableGroup.add(inkPot, inkWell, reedShaft, nibTip);

  builder.group.add(tableGroup);

  // ---- RIGHT FOREGROUND: Stepped Limestone Plinth + Olive Amphorae & Fruiting Dwarf Lemon Tree ----
  const rightPlinth = new THREE.Group();
  rightPlinth.position.set(2.74, floorY, 1.04);
  rightPlinth.rotation.y = -0.36;

  const lowerStep = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(1.02, 0.12, 0.78)),
    stoneMat,
  );
  lowerStep.position.y = 0.06;
  lowerStep.castShadow = true;
  lowerStep.receiveShadow = true;

  const upperStep = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.72, 0.12, 0.56)),
    stoneMat,
  );
  upperStep.position.set(-0.08, 0.18, -0.04);
  upperStep.castShadow = true;
  upperStep.receiveShadow = true;
  rightPlinth.add(lowerStep, upperStep);
  builder.group.add(rightPlinth);

  // Tall Terracotta & Saffron-Glazed Olive Amphorae seated directly on plinth tiers
  builder.addTerracottaVessel(2.64, floorY + 0.24, 0.98, 0.96, 'amphora', '#b85a32', '#e5ad42');
  builder.addTerracottaVessel(3.0, floorY + 0.12, 1.26, 0.72, 'amphora', '#d48f36', '#f4e7ca');

  // Silver-green Olive Branch emerging gracefully from the smaller saffron amphora mouth
  const oliveBranchGroup = new THREE.Group();
  oliveBranchGroup.position.set(3.0, floorY + 0.12, 1.26);
  const oliveTwigMat = builder.stdMat({ color: '#6b5b44', roughness: 0.85 });
  const oliveLeafSprigGeo = builder.geo(createBotanicalLeafGeometry(0.03, 0.11, false));
  const oliveLeafSprigMat = builder.stdMat({ color: '#788b5a', roughness: 0.62, side: THREE.DoubleSide });
  const oliveFruitGeo = builder.geo(new THREE.SphereGeometry(0.016, 8, 8));
  oliveFruitGeo.scale(0.78, 1.25, 0.78);
  const oliveFruitMat = builder.stdMat({ color: '#3b4826', roughness: 0.38 });

  for (const [ox, oz] of [
    [0.14, 0.08],
    [-0.1, -0.11],
  ] as [number, number][]) {
    const oPts = [
      new THREE.Vector3(0, 0.44, 0),
      new THREE.Vector3(ox * 0.45, 0.66, oz * 0.45),
      new THREE.Vector3(ox, 0.84, oz),
    ];
    const oCurve = new THREE.CatmullRomCurve3(oPts);
    const twig = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(oPts, 0.008, 0.003, 8, 5)),
      oliveTwigMat,
    );
    oliveBranchGroup.add(twig);

    for (let k = 0; k < 5; k++) {
      const pt = oCurve.getPointAt(0.35 + k * 0.15);
      const lf = new THREE.Mesh(oliveLeafSprigGeo, oliveLeafSprigMat);
      lf.position.copy(pt);
      lf.rotation.set(0.25, k * 2.1 + ox * 6, 0.15);
      oliveBranchGroup.add(lf);
      if (k === 1 || k === 3) {
        const fruit = new THREE.Mesh(oliveFruitGeo, oliveFruitMat);
        fruit.position.set(pt.x + 0.015, pt.y - 0.018, pt.z);
        oliveBranchGroup.add(fruit);
      }
    }
  }
  builder.group.add(oliveBranchGroup);

  // Fruiting Dwarf Lemon Tree in fluted terracotta pot beside the stepped plinth
  const lemonTree = new THREE.Group();
  lemonTree.position.set(3.42, floorY, 0.56);

  builder.addTerracottaVessel(3.42, floorY, 0.56, 1.16, 'pot', '#c4653b', '#e2b668');

  const citrusBarkMat = builder.stdMat({ color: '#6b5542', roughness: 0.88 });
  const trunkPts = [
    new THREE.Vector3(0, 0.34, 0),
    new THREE.Vector3(-0.02, 0.54, 0.02),
    new THREE.Vector3(0.02, 0.74, -0.01),
  ];
  const citrusTrunk = new THREE.Mesh(
    builder.geo(createTaperedTubeGeometry(trunkPts, 0.042, 0.024, 10, 7)),
    citrusBarkMat,
  );
  citrusTrunk.castShadow = true;
  lemonTree.add(citrusTrunk);

  const branchDefs: THREE.Vector3[][] = [
    [new THREE.Vector3(0, 0.65, 0), new THREE.Vector3(-0.18, 0.84, 0.12), new THREE.Vector3(-0.3, 0.98, 0.18)],
    [new THREE.Vector3(0.01, 0.68, -0.01), new THREE.Vector3(0.18, 0.86, 0.14), new THREE.Vector3(0.28, 1.0, 0.2)],
    [new THREE.Vector3(0.01, 0.72, -0.01), new THREE.Vector3(0.14, 0.92, -0.18), new THREE.Vector3(0.22, 1.08, -0.24)],
    [new THREE.Vector3(-0.01, 0.7, 0), new THREE.Vector3(-0.16, 0.9, -0.15), new THREE.Vector3(-0.24, 1.06, -0.2)],
    [new THREE.Vector3(0.02, 0.74, -0.01), new THREE.Vector3(0.0, 0.98, 0.04), new THREE.Vector3(-0.04, 1.18, 0.05)],
  ];

  const leafAnchors: THREE.Vector3[] = [];
  const fruitAnchors: THREE.Vector3[] = [];
  for (let b = 0; b < branchDefs.length; b++) {
    const pts = branchDefs[b];
    const br = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(pts, 0.022, 0.008, 10, 6)),
      citrusBarkMat,
    );
    br.castShadow = true;
    lemonTree.add(br);
    const c = new THREE.CatmullRomCurve3(pts);
    leafAnchors.push(c.getPointAt(0.45), c.getPointAt(0.75), c.getPointAt(1));
    fruitAnchors.push(c.getPointAt(0.65), c.getPointAt(0.92));
  }

  // Glossy deep-emerald citrus leaves
  const citrusLeafGeo = builder.geo(createBotanicalLeafGeometry(0.082, 0.155, false));
  const citrusLeafMat = builder.stdMat({
    color: '#ffffff',
    roughness: 0.34,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const lRng = createRng(650);
  const leafTotal = leafAnchors.length * 4;
  const leafInst = makeInstanced(builder, citrusLeafGeo, citrusLeafMat, leafTotal);
  const citrusGreens = [new THREE.Color('#345e29'), new THREE.Color('#427332'), new THREE.Color('#2a4e21')];
  const dummy = new THREE.Object3D();
  let lIdx = 0;
  for (const a of leafAnchors) {
    for (let k = 0; k < 4; k++) {
      dummy.position.set(
        a.x + (lRng() - 0.5) * 0.12,
        a.y + (lRng() - 0.5) * 0.08,
        a.z + (lRng() - 0.5) * 0.12,
      );
      dummy.rotation.set((lRng() - 0.3) * 1.1, lRng() * Math.PI * 2, (lRng() - 0.5) * 0.8);
      dummy.scale.setScalar(0.8 + lRng() * 0.45);
      dummy.updateMatrix();
      leafInst.setMatrixAt(lIdx, dummy.matrix);
      leafInst.setColorAt(lIdx, citrusGreens[lIdx % citrusGreens.length]);
      lIdx++;
    }
  }
  leafInst.instanceMatrix.needsUpdate = true;
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
  lemonTree.add(leafInst);

  // Unmistakable sculpted bright-yellow oval lemons hanging with short stems
  const lemonGeo = builder.geo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.056),
        new THREE.Vector2(0.011, -0.048),
        new THREE.Vector2(0.036, -0.028),
        new THREE.Vector2(0.042, 0.0),
        new THREE.Vector2(0.036, 0.028),
        new THREE.Vector2(0.01, 0.048),
        new THREE.Vector2(0.0, 0.054),
      ],
      14,
    ),
  );
  const lemonMat = builder.stdMat({ color: '#f4d026', roughness: 0.36 });
  const stemGeo = builder.geo(new THREE.CylinderGeometry(0.004, 0.005, 0.036, 5));
  const stemMat = builder.stdMat({ color: '#45642d', roughness: 0.8 });

  for (let i = 0; i < 8; i++) {
    const fa = fruitAnchors[i % fruitAnchors.length];
    const lem = new THREE.Mesh(lemonGeo, lemonMat);
    const fx = fa.x + (i % 2 === 0 ? 0.026 : -0.026);
    const fz = fa.z + (i % 3 === 0 ? 0.022 : -0.018);
    lem.position.set(fx, fa.y - 0.058, fz);
    lem.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.14;
    lem.castShadow = true;

    const twig = new THREE.Mesh(stemGeo, stemMat);
    twig.position.set(fx, fa.y - 0.018, fz);
    lemonTree.add(lem, twig);
  }

  // Tiny starry white citrus blossoms among canopy foliage
  const citBlossomShape = new THREE.Shape();
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2;
    if (p === 0) citBlossomShape.moveTo(Math.cos(a - 0.24) * 0.008, Math.sin(a - 0.24) * 0.008);
    citBlossomShape.lineTo(Math.cos(a) * 0.028, Math.sin(a) * 0.028);
    citBlossomShape.lineTo(Math.cos(a + 0.24) * 0.008, Math.sin(a + 0.24) * 0.008);
  }
  citBlossomShape.closePath();
  const citBlossomGeo = builder.geo(new THREE.ShapeGeometry(citBlossomShape, 2));
  const citBlossomMat = builder.stdMat({ color: '#fffcf2', roughness: 0.45, side: THREE.DoubleSide });
  const citStamenGeo = builder.geo(new THREE.SphereGeometry(0.007, 6, 6));
  const citStamenMat = builder.stdMat({ color: '#e8b434', roughness: 0.5 });

  for (let b = 0; b < 5; b++) {
    const ba = leafAnchors[(b * 3) % leafAnchors.length];
    const bl = new THREE.Mesh(citBlossomGeo, citBlossomMat);
    bl.position.set(ba.x + 0.04, ba.y + 0.03, ba.z + 0.04);
    bl.rotation.set(-0.6, b * 1.1, 0.2);
    const st = new THREE.Mesh(citStamenGeo, citStamenMat);
    st.position.copy(bl.position);
    lemonTree.add(bl, st);
  }

  builder.group.add(lemonTree);
}

function buildJuneDiorama(builder: DioramaBuilder, floorY: number): void {
  buildJuneBackdrop(builder, floorY);
  buildJuneColonnadeAndFlora(builder, floorY);
  buildJuneForegroundVignettes(builder, floorY);
}

// ============================================================================
// MONTH 07: JULY · SALT & COBALT ("Bright coastal bone & mineral blue")
// ============================================================================

function getJulyBayShoreRadius(theta: number): number {
  const norm = (theta - Math.PI) / Math.PI;
  const wave = 0.28 * Math.sin(norm * Math.PI * 3.1 + 0.4) + 0.14 * Math.cos(norm * Math.PI * 5.2);
  const belly = 0.65 * Math.sin(norm * Math.PI);
  const tipDist = Math.max(0, 0.12 - Math.min(norm, 1 - norm)) / 0.12;
  const headland = 1.8 * tipDist * tipDist;
  return 2.68 + belly + wave + headland;
}

function buildJulyBackdropAndBay(builder: DioramaBuilder, floorY: number): void {
  builder.addSun({
    x: -4.2,
    y: 5.5,
    z: -15.5,
    radius: 1.42,
    coreColor: '#ffffff',
    haloColor: '#d9ecff',
    haloOpacity: 0.68,
  });

  builder.addCloudWisps([
    { x: -7.2, y: 6.1, z: -14.6, scale: 4.1, opacity: 0.72, tint: '#ffffff', driftAmp: 0.07, speed: 0.4 },
    { x: 1.2, y: 5.9, z: -15.8, scale: 4.8, opacity: 0.68, tint: '#f2f7fc', driftAmp: 0.08, speed: 0.34 },
    { x: 6.9, y: 5.2, z: -14.4, scale: 4.2, opacity: 0.66, tint: '#ffffff', driftAmp: 0.07, speed: 0.42 },
    { x: -1.1, y: 6.8, z: -16.6, scale: 3.6, opacity: 0.56, tint: '#eef5fc', driftAmp: 0.06, speed: 0.3 },
  ]);

  // Layered distant coastal sea-stack headlands & ocean horizon
  builder.addHorizonRidge(floorY, '#6687ab', 19.5, 0.45, 1.35, 7);
  builder.addHorizonRidge(floorY, '#4c6d92', 15.2, 0.42, 2.35, 11);

  // Sculpted pale-limestone coastal sea-stack spires in distant bay (clear of central jar & sun)
  const cliffTex = createLimestoneTexture(builder, '#cfc8b8', '#9ea6aa', '#626f7a', 704, [1, 2]);
  const cliffMat = builder.stdMat({ map: cliffTex, roughness: 0.9 });
  const seaStacks: { x: number; z: number; rx: number; h: number; rz: number; seed: number }[] = [
    { x: -7.4, z: -8.8, rx: 0.95, h: 2.65, rz: 0.8, seed: 71 },
    { x: -5.4, z: -10.8, rx: 0.65, h: 2.1, rz: 0.58, seed: 72 },
    { x: 6.8, z: -9.6, rx: 1.05, h: 2.85, rz: 0.88, seed: 73 },
    { x: 9.2, z: -6.8, rx: 0.78, h: 2.15, rz: 0.66, seed: 74 },
  ];
  for (const st of seaStacks) {
    const geo = builder.geo(new THREE.CylinderGeometry(st.rx * 0.52, st.rx, st.h, 12, 6));
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const rng = createRng(st.seed);
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i) + st.h * 0.5;
      const vz = pos.getZ(i);
      const a = Math.atan2(vz, vx);
      const crag = 1 + 0.18 * Math.sin(a * 4 + vy * 2.2 + st.seed) + (rng() - 0.5) * 0.08;
      pos.setXYZ(i, vx * crag, vy, vz * crag);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, cliffMat);
    mesh.position.set(st.x, floorY - 0.04, st.z);
    mesh.scale.set(1, 1, st.rz / st.rx);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    builder.group.add(mesh);
  }

  // 3 Articulated gliding coastal Gulls banking gently across the coastal sky
  const whitePlumage = builder.stdMat({ color: '#f7f9fc', roughness: 0.62 });
  const mantlePlumage = builder.stdMat({
    color: '#6b8096',
    roughness: 0.68,
    side: THREE.DoubleSide,
  });
  const wingtipMat = builder.stdMat({
    color: '#242e38',
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  const beakMat = builder.stdMat({ color: '#e69b28', roughness: 0.45 });

  const bodyPts = [
    new THREE.Vector2(0.0, -0.24),
    new THREE.Vector2(0.032, -0.14),
    new THREE.Vector2(0.068, -0.02),
    new THREE.Vector2(0.056, 0.12),
    new THREE.Vector2(0.042, 0.2),
    new THREE.Vector2(0.026, 0.26),
    new THREE.Vector2(0.0, 0.29),
  ];
  const gullBodyGeo = builder.geo(new THREE.LatheGeometry(bodyPts, 12));
  gullBodyGeo.rotateX(Math.PI / 2);

  const gullSpecs: { x: number; y: number; z: number; rotY: number; bank: number; sc: number }[] = [
    { x: -2.7, y: 4.85, z: -10.2, rotY: 0.55, bank: -0.22, sc: 0.92 },
    { x: -1.45, y: 5.38, z: -11.6, rotY: 0.42, bank: -0.16, sc: 0.85 },
    { x: 3.1, y: 4.72, z: -10.4, rotY: -0.62, bank: 0.2, sc: 0.95 },
  ];

  // After rotateX(+PI/2), Shape +Y maps to +Z (forward toward beak) and Shape -Y maps to -Z (swept backward toward tail).
  const innerWingShape = new THREE.Shape();
  innerWingShape.moveTo(0, 0.08);
  innerWingShape.lineTo(0.26, 0.03);
  innerWingShape.lineTo(0.24, -0.1);
  innerWingShape.lineTo(0, -0.09);
  innerWingShape.closePath();
  const innerWingGeo = builder.geo(
    new THREE.ExtrudeGeometry(innerWingShape, { depth: 0.014, bevelEnabled: false }),
  );
  innerWingGeo.rotateX(Math.PI / 2);

  const outerWingShape = new THREE.Shape();
  outerWingShape.moveTo(0, 0.03);
  outerWingShape.lineTo(0.32, -0.13);
  outerWingShape.lineTo(0.25, -0.21);
  outerWingShape.lineTo(0, -0.1);
  outerWingShape.closePath();
  const outerWingGeo = builder.geo(
    new THREE.ExtrudeGeometry(outerWingShape, { depth: 0.01, bevelEnabled: false }),
  );
  outerWingGeo.rotateX(Math.PI / 2);

  for (let idx = 0; idx < gullSpecs.length; idx++) {
    const gs = gullSpecs[idx];
    const gull = new THREE.Group();
    gull.position.set(gs.x, gs.y, gs.z);
    gull.rotation.set(0.08, gs.rotY, gs.bank);
    gull.scale.setScalar(gs.sc);

    const body = new THREE.Mesh(gullBodyGeo, whitePlumage);
    const beak = new THREE.Mesh(builder.geo(new THREE.ConeGeometry(0.016, 0.075, 6)), beakMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, -0.005, 0.31);

    const tail = new THREE.Mesh(builder.geo(new THREE.ConeGeometry(0.08, 0.16, 4)), whitePlumage);
    tail.scale.set(1.2, 1, 0.22);
    tail.rotation.x = Math.PI / 2;
    tail.position.set(0, 0.01, -0.24);
    gull.add(body, beak, tail);

    for (const side of [-1, 1]) {
      const wingArm = new THREE.Group();
      wingArm.position.set(side * 0.04, 0.02, 0.04);
      wingArm.rotation.z = side * 0.22;

      const inner = new THREE.Mesh(innerWingGeo, mantlePlumage);
      if (side < 0) inner.scale.x = -1;
      const outer = new THREE.Mesh(outerWingGeo, wingtipMat);
      outer.position.set(side * 0.24, 0.0, 0);
      outer.rotation.z = -side * 0.32;
      if (side < 0) outer.scale.x = -1;

      wingArm.add(inner, outer);
      gull.add(wingArm);

      builder.swayingObjects.push({
        mesh: wingArm,
        phase: idx * 2.1,
        amp: 0.09,
        axis: 'z',
        baseRot: side * 0.22,
      });
    }

    builder.floatingObjects.push({
      mesh: gull,
      phase: idx * 1.9,
      ampY: 0.14,
      speed: 0.65,
      baseY: gs.y,
    });
    builder.group.add(gull);
  }

  // Coastal bone-sandbar ground stage
  builder.addGroundStage(floorY, 'sand', '#ebe6da', '#dcd3be', '#b8ad95', 12.2);

  // Sweeping Animated Mineral-Cobalt Cove across right/back-right & back-left
  const angSegs = 64;
  const radSegs = 14;
  const bayGeo = builder.geo(new THREE.BufferGeometry());
  const bPos: number[] = [];
  const bUvs: number[] = [];
  const bIdx: number[] = [];

  for (let j = 0; j <= radSegs; j++) {
    const v = j / radSegs;
    for (let i = 0; i <= angSegs; i++) {
      const u = i / angSegs;
      const theta = THREE.MathUtils.lerp(Math.PI * 0.96, Math.PI * 2.04, u);
      const rShore = getJulyBayShoreRadius(theta);
      const r = THREE.MathUtils.lerp(rShore, 12.0, v);
      bPos.push(Math.cos(theta) * r, floorY + 0.014, Math.sin(theta) * r);
      bUvs.push(u, v);
    }
  }
  for (let j = 0; j < radSegs; j++) {
    for (let i = 0; i < angSegs; i++) {
      const a = j * (angSegs + 1) + i;
      const b = a + 1;
      const c = a + (angSegs + 1);
      const d = c + 1;
      bIdx.push(a, b, d, a, d, c);
    }
  }
  bayGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
  bayGeo.setAttribute('uv', new THREE.Float32BufferAttribute(bUvs, 2));
  bayGeo.setIndex(bIdx);
  bayGeo.computeVertexNormals();

  const bayShader = builder.mat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uDeep: { value: new THREE.Color('#2d5e99') },
        uShallow: { value: new THREE.Color('#75a4d4') },
        uFoam: { value: new THREE.Color('#f4f9fd') },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uDeep;
        uniform vec3 uShallow;
        uniform vec3 uFoam;
        varying vec2 vUv;
        varying vec3 vWorldPos;

        void main() {
          float v = vUv.y;
          float uDist = min(vUv.x, 1.0 - vUv.x);
          float uEdge = smoothstep(0.0, 0.08, uDist);
          float coast = min(v, uDist * 6.0);
          vec3 col = mix(uShallow, uDeep, smoothstep(0.05, 0.42, coast));

          float swell = sin(coast * 64.0 + uTime * 2.2 + sin(vUv.x * 18.0) * 1.4) * 0.5 + 0.5;
          float shoreFoam = smoothstep(0.06, 0.0, coast) * (0.45 + 0.55 * swell);
          float surfLine = smoothstep(0.78, 0.98, swell) * smoothstep(0.18, 0.01, coast) * 0.55;
          col = mix(col, uFoam, clamp(shoreFoam + surfLine, 0.0, 0.92));

          float w1 = sin(vWorldPos.x * 3.1 + vWorldPos.z * 2.4 + uTime * 1.9) * 0.5 + 0.5;
          float w2 = sin(vWorldPos.x * -2.2 + vWorldPos.z * 4.2 - uTime * 1.5) * 0.5 + 0.5;
          float glint = smoothstep(0.78, 0.98, w1 * 0.55 + w2 * 0.45) * smoothstep(0.08, 0.35, coast);
          col = mix(col, uFoam, glint * 0.38);

          float alpha = smoothstep(0.0, 0.035, v) * smoothstep(1.0, 0.78, v) * uEdge * 0.92;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    }),
  );
  builder.shaderMaterials.push(bayShader);

  const bayMesh = new THREE.Mesh(bayGeo, bayShader);
  bayMesh.name = 'july-bay-water';
  // Draw ocean cove after sand ground stage (-6) and before particles (0) & glass jar (3..5).
  bayMesh.renderOrder = -4;
  builder.group.add(bayMesh);

  // Smooth shoreline pebbles lining the curved cove beach edge
  const pebbleGeo = builder.geo(new THREE.DodecahedronGeometry(0.085, 1));
  const pebbleMat = builder.stdMat({ color: '#ffffff', roughness: 0.78 });
  const pebCount = 54;
  const pebInst = makeInstanced(builder, pebbleGeo, pebbleMat, pebCount);
  const pebPalette = [
    new THREE.Color('#cfc7b5'),
    new THREE.Color('#7f8b96'),
    new THREE.Color('#b8ab92'),
    new THREE.Color('#647280'),
  ];
  const pRng = createRng(708);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < pebCount; i++) {
    const u = i / (pebCount - 1);
    const theta = THREE.MathUtils.lerp(Math.PI * 0.99, Math.PI * 2.02, u);
    const r = getJulyBayShoreRadius(theta) + (pRng() - 0.4) * 0.32;
    dummy.position.set(Math.cos(theta) * r, floorY + 0.012, Math.sin(theta) * r);
    dummy.rotation.set(0, pRng() * Math.PI * 2, 0);
    dummy.scale.set(0.65 + pRng() * 0.95, 0.32 + pRng() * 0.22, 0.65 + pRng() * 0.85);
    dummy.updateMatrix();
    pebInst.setMatrixAt(i, dummy.matrix);
    pebInst.setColorAt(i, pebPalette[i % pebPalette.length]);
  }
  pebInst.instanceMatrix.needsUpdate = true;
  if (pebInst.instanceColor) pebInst.instanceColor.needsUpdate = true;
  builder.group.add(pebInst);

  // Stone-rimmed coastal rock tidepool on dry right-foreground sandbar
  builder.addWaterPool(4.1, floorY, 1.82, 0.78, 0.54, '#2d5e99', '#75a4d4', {
    animated: true,
    rimStoneHex: '#c8c0ae',
    rimCount: 15,
    seed: 712,
    shimmerHex: '#f5fbff',
  });
}

function buildJulyPierAndBeacon(builder: DioramaBuilder, floorY: number): void {
  // ---- BACK-LEFT: Weathered Silver-Driftwood Coastal Pier ----
  const driftTex = createWoodGrainTexture(builder, '#a49f93', '#746e63', '#c8c2b6', 715, [1, 1]);
  const driftMat = builder.stdMat({ map: driftTex, roughness: 0.9 });
  const pilingMat = builder.stdMat({ color: '#6b655a', roughness: 0.94 });
  const algaeCollarMat = builder.stdMat({ color: '#4c5f41', roughness: 0.92 });
  const hempMat = builder.stdMat({ color: '#bfa578', roughness: 0.92 });

  const pier = new THREE.Group();
  pier.position.set(-2.38, floorY, -1.28);
  pier.rotation.y = 0.76;

  const pierLen = 2.65;
  const pierW = 1.12;
  const deckY = 0.34;

  const stringerGeo = builder.geo(new THREE.BoxGeometry(0.08, 0.1, pierLen));
  for (const sx of [-0.42, 0.42]) {
    const st = new THREE.Mesh(stringerGeo, pilingMat);
    st.position.set(sx, deckY - 0.05, -pierLen * 0.5);
    st.castShadow = true;
    pier.add(st);
  }

  const plankGeo = builder.geo(new THREE.BoxGeometry(pierW, 0.045, 0.19));
  for (let i = 0; i < 11; i++) {
    const pz = -0.14 - i * 0.228;
    const plank = new THREE.Mesh(plankGeo, driftMat);
    plank.position.set((i % 2 === 0 ? 1 : -1) * 0.012, deckY + 0.022, pz);
    plank.castShadow = true;
    plank.receiveShadow = true;
    pier.add(plank);
  }

  const pilingGeo = builder.geo(new THREE.CylinderGeometry(0.085, 0.1, 0.92, 10));
  const collarGeo = builder.geo(new THREE.CylinderGeometry(0.098, 0.105, 0.14, 10));
  const barnacleGeo = builder.geo(new THREE.ConeGeometry(0.018, 0.018, 6));
  const barnacleMat = builder.stdMat({ color: '#e3ded2', roughness: 0.85 });

  const pilingCoords: [number, number, number][] = [
    [-0.5, -0.3, 0.72],
    [0.5, -0.3, 0.72],
    [-0.5, -1.35, 0.76],
    [0.5, -1.35, 0.76],
    [-0.5, -2.4, 0.84],
    [0.5, -2.4, 0.92],
  ];

  for (let idx = 0; idx < pilingCoords.length; idx++) {
    const [px, pz, ph] = pilingCoords[idx];
    const pil = new THREE.Mesh(pilingGeo, pilingMat);
    pil.scale.y = ph / 0.92;
    pil.position.set(px, ph * 0.5 - 0.04, pz);
    pil.castShadow = true;
    pier.add(pil);

    const algae = new THREE.Mesh(collarGeo, algaeCollarMat);
    algae.position.set(px, 0.05, pz);
    pier.add(algae);

    for (let b = 0; b < 5; b++) {
      const ba = b * 1.25 + idx;
      const barn = new THREE.Mesh(barnacleGeo, barnacleMat);
      barn.position.set(px + Math.cos(ba) * 0.095, 0.09 + (b % 2) * 0.04, pz + Math.sin(ba) * 0.095);
      barn.rotation.z = -Math.cos(ba) * 1.2;
      barn.rotation.x = Math.sin(ba) * 1.2;
      pier.add(barn);
    }
  }

  // Coiled hemp rope wrapped around mooring bollard + flat spiral coil on pier deck
  const bollardRingGeo = builder.geo(new THREE.TorusGeometry(0.105, 0.018, 7, 18));
  for (let turn = 0; turn < 5; turn++) {
    const ring = new THREE.Mesh(bollardRingGeo, hempMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0.5, 0.44 + turn * 0.032, -2.4);
    pier.add(ring);
  }

  const spiralPts: THREE.Vector3[] = [];
  for (let s = 0; s <= 32; s++) {
    const t = s / 32;
    const a = t * Math.PI * 6.5;
    const r = 0.04 + t * 0.14;
    spiralPts.push(new THREE.Vector3(0.18 + Math.cos(a) * r, deckY + 0.052, -2.1 + Math.sin(a) * r));
  }
  const deckCoil = new THREE.Mesh(
    builder.geo(createTaperedTubeGeometry(spiralPts, 0.015, 0.015, 32, 6)),
    hempMat,
  );
  deckCoil.castShadow = true;
  pier.add(deckCoil);

  builder.group.add(pier);

  // Swaying sea-grass tufts rooted along the sandbank flanking the pier head
  const grassBladeGeo = createGrassBladeGeometry(builder, 0.032, 0.56, 0.16);
  const seaGrassMat = builder.stdMat({ color: '#ffffff', roughness: 0.78, side: THREE.DoubleSide });
  const seaGrassColors = [new THREE.Color('#6b8562'), new THREE.Color('#869b75'), new THREE.Color('#b6b289')];
  const sgRng = createRng(722);
  const sgDummy = new THREE.Object3D();

  for (const [gx, gz] of [
    [-2.18, -1.68],
    [-2.82, -0.92],
  ] as [number, number][]) {
    const sgInst = makeInstanced(builder, grassBladeGeo, seaGrassMat, 22);
    sgInst.position.set(gx, floorY, gz);
    for (let i = 0; i < 22; i++) {
      const a = sgRng() * Math.PI * 2;
      const r = sgRng() * 0.24;
      sgDummy.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      sgDummy.rotation.set((sgRng() - 0.5) * 0.22, sgRng() * Math.PI * 2, (sgRng() - 0.5) * 0.22);
      sgDummy.scale.setScalar(0.7 + sgRng() * 0.55);
      sgDummy.updateMatrix();
      sgInst.setMatrixAt(i, sgDummy.matrix);
      sgInst.setColorAt(i, seaGrassColors[i % seaGrassColors.length]);
    }
    sgInst.instanceMatrix.needsUpdate = true;
    if (sgInst.instanceColor) sgInst.instanceColor.needsUpdate = true;
    builder.swayingObjects.push({ mesh: sgInst, phase: gx + gz, amp: 0.045, axis: 'z' });
    builder.group.add(sgInst);
  }

  // ---- BACK-RIGHT: Classic Whitewashed Coastal Stone Harbor Beacon / Sea-Wall ----
  const wallTex = createLimestoneTexture(builder, '#ddd7c8', '#b7b1a1', '#7d7a72', 730, [2, 1], true);
  const wallMat = builder.stdMat({ map: wallTex, roughness: 0.88 });
  const whitewashTex = createLimestoneTexture(builder, '#f2efe8', '#d9d5cc', '#9da4ab', 731, [2, 2], false);
  const whitewashMat = builder.stdMat({ map: whitewashTex, roughness: 0.82 });
  const cobaltMat = builder.stdMat({ color: '#2c5a99', roughness: 0.44, metalness: 0.18 });
  const brassMat = builder.stdMat({ color: '#c89b44', roughness: 0.3, metalness: 0.8 });

  const beaconGroup = new THREE.Group();
  beaconGroup.position.set(3.6, floorY, -2.8);
  beaconGroup.rotation.y = -0.55;

  const lowerWall = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(1.08, 1.24, 0.26, 16)),
    wallMat,
  );
  lowerWall.position.y = 0.11;
  lowerWall.castShadow = true;
  lowerWall.receiveShadow = true;

  const upperWall = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.9, 1.0, 0.26, 16)),
    wallMat,
  );
  upperWall.position.y = 0.36;
  upperWall.castShadow = true;
  upperWall.receiveShadow = true;

  const coping = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.95, 0.94, 0.06, 16)),
    builder.stdMat({ color: '#cbc4b4', roughness: 0.82 }),
  );
  coping.position.y = 0.51;
  coping.receiveShadow = true;
  beaconGroup.add(lowerWall, upperWall, coping);

  const ironMat = builder.stdMat({ color: '#394048', roughness: 0.55, metalness: 0.65 });
  const moorPlate = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 10)), ironMat);
  moorPlate.rotation.x = Math.PI / 2;
  moorPlate.position.set(0, 0.28, 0.98);
  const moorRing = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.065, 0.014, 8, 16)), ironMat);
  moorRing.position.set(0, 0.24, 1.0);
  beaconGroup.add(moorPlate, moorRing);

  const towerPts = [
    new THREE.Vector2(0.0, 0.52),
    new THREE.Vector2(0.54, 0.52),
    new THREE.Vector2(0.5, 0.72),
    new THREE.Vector2(0.42, 1.38),
    new THREE.Vector2(0.36, 1.92),
    new THREE.Vector2(0.41, 2.02),
    new THREE.Vector2(0.0, 2.02),
  ];
  const tower = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(towerPts, 24)), whitewashMat);
  tower.castShadow = true;
  tower.receiveShadow = true;
  beaconGroup.add(tower);

  // Recessed cobalt arched doorway & porthole window
  const doorFrame = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.24, 0.42, 0.08)), cobaltMat);
  doorFrame.position.set(0, 0.76, 0.49);
  const doorArch = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 14)),
    cobaltMat,
  );
  doorArch.rotation.x = Math.PI / 2;
  doorArch.position.set(0, 0.96, 0.48);
  const doorPanel = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.17, 0.36, 0.02)),
    builder.stdMat({ color: '#4f3b2e', roughness: 0.78 }),
  );
  doorPanel.position.set(0, 0.75, 0.528);

  const portholeFrame = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.068, 0.015, 8, 16)),
    brassMat,
  );
  portholeFrame.position.set(0, 1.48, 0.415);
  const portholeGlass = new THREE.Mesh(
    builder.geo(new THREE.CircleGeometry(0.06, 14)),
    builder.stdMat({ color: '#274363', roughness: 0.18, metalness: 0.3 }),
  );
  portholeGlass.position.set(0, 1.48, 0.42);
  beaconGroup.add(doorFrame, doorArch, doorPanel, portholeFrame, portholeGlass);

  // Cobalt-blue trimmed lantern gallery deck & stanchions
  const gallery = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.47, 0.42, 0.07, 16)), cobaltMat);
  gallery.position.y = 2.05;
  gallery.castShadow = true;
  beaconGroup.add(gallery);

  const railRing = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.44, 0.014, 6, 20)), cobaltMat);
  railRing.rotation.x = Math.PI / 2;
  railRing.position.y = 2.22;
  beaconGroup.add(railRing);

  const stanchionGeo = builder.geo(new THREE.CylinderGeometry(0.01, 0.01, 0.16, 6));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const post = new THREE.Mesh(stanchionGeo, cobaltMat);
    post.position.set(Math.cos(a) * 0.44, 2.15, Math.sin(a) * 0.44);
    beaconGroup.add(post);
  }

  // Octagonal glass lantern room with warm pulsing Fresnel lens (no extra PointLight)
  const glassRoom = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.25, 0.25, 0.34, 8)),
    builder.stdMat({
      color: '#e6f3ff',
      transparent: true,
      opacity: 0.42,
      roughness: 0.12,
    }),
  );
  glassRoom.position.y = 2.25;
  beaconGroup.add(glassRoom);

  const lensMat = builder.stdMat({
    color: '#ffe8a8',
    emissive: '#ffbe4a',
    emissiveIntensity: 1.25,
    roughness: 0.2,
  });
  const fresnelCore = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.11, 0.11, 0.2, 12)), lensMat);
  fresnelCore.position.y = 2.24;
  beaconGroup.add(fresnelCore);
  builder.pulsingEmissives.push({
    material: lensMat,
    baseIntensity: 1.15,
    amp: 0.45,
    speed: 1.8,
    phase: 0.7,
  });

  const cap = new THREE.Mesh(builder.geo(new THREE.ConeGeometry(0.32, 0.28, 12)), cobaltMat);
  cap.position.y = 2.55;
  cap.castShadow = true;
  const finialSpire = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.01, 0.018, 0.2, 8)), brassMat);
  finialSpire.position.y = 2.75;
  const finialBall = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.03, 10, 10)), brassMat);
  finialBall.position.y = 2.72;
  beaconGroup.add(cap, finialSpire, finialBall);

  builder.group.add(beaconGroup);
}

function addStarfishMesh(
  builder: DioramaBuilder,
  x: number,
  y: number,
  z: number,
  scale: number,
  rotY: number,
  hex = '#df7356',
): void {
  const starGroup = new THREE.Group();
  starGroup.position.set(x, y, z);
  starGroup.rotation.y = rotY;
  starGroup.scale.setScalar(scale);

  const starMat = builder.stdMat({ color: hex, roughness: 0.76 });
  const disc = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.042, 12, 8)), starMat);
  disc.scale.set(1, 0.45, 1);
  disc.position.y = 0.016;
  starGroup.add(disc);

  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const armPts = [
      new THREE.Vector3(0, 0.018, 0),
      new THREE.Vector3(Math.cos(a) * 0.07, 0.015, Math.sin(a) * 0.07),
      new THREE.Vector3(Math.cos(a) * 0.145, 0.01, Math.sin(a) * 0.145),
    ];
    const arm = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(armPts, 0.028, 0.005, 8, 8)),
      starMat,
    );
    arm.castShadow = true;
    starGroup.add(arm);
  }
  builder.group.add(starGroup);
}

function buildSeashellsAndBeachTreasures(
  builder: DioramaBuilder,
  floorY: number,
  benchX: number,
  benchZ: number,
  benchRotY: number,
): void {
  const cosR = Math.cos(benchRotY);
  const sinR = Math.sin(benchRotY);
  const benchWorld = (lx: number, lz: number): [number, number] => [
    benchX + lx * cosR + lz * sinR,
    benchZ - lx * sinR + lz * cosR,
  ];

  // Ribbed fan scallop shells
  const scallopShape = new THREE.Shape();
  scallopShape.moveTo(0, 0);
  scallopShape.lineTo(-0.024, 0.014);
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const a = THREE.MathUtils.lerp(-Math.PI * 0.36, Math.PI * 0.36, t);
    const r = 0.088 + 0.005 * Math.sin(t * Math.PI * 10);
    scallopShape.lineTo(Math.sin(a) * r, Math.cos(a) * r);
  }
  scallopShape.lineTo(0.024, 0.014);
  scallopShape.closePath();

  const scallopGeo = builder.geo(
    new THREE.ExtrudeGeometry(scallopShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelSize: 0.004,
      bevelThickness: 0.005,
      bevelSegments: 2,
    }),
  );
  scallopGeo.rotateX(Math.PI / 2);

  const [sc1x, sc1z] = benchWorld(0.24, 0.09);
  const scallop1 = new THREE.Mesh(
    scallopGeo,
    builder.stdMat({ color: '#f3e7d5', roughness: 0.48 }),
  );
  scallop1.position.set(sc1x, floorY + 0.376, sc1z);
  scallop1.rotation.y = 0.65;
  scallop1.castShadow = true;

  const scallop2 = new THREE.Mesh(
    scallopGeo,
    builder.stdMat({ color: '#e6c2aa', roughness: 0.52 }),
  );
  scallop2.position.set(-2.72, floorY + 0.022, 1.48);
  scallop2.rotation.y = -0.5;
  scallop2.scale.setScalar(1.15);
  scallop2.castShadow = true;

  // Sculpted Spiral Conch Shell with ribbed helical whorls & flared aperture lip
  const conchGroup = new THREE.Group();
  conchGroup.position.set(-2.38, floorY + 0.044, 1.38);
  conchGroup.rotation.set(Math.PI * 0.46, 0.4, 0.85);

  const conchPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.014, 0.022),
    new THREE.Vector2(0.03, 0.048),
    new THREE.Vector2(0.052, 0.084),
    new THREE.Vector2(0.046, 0.125),
    new THREE.Vector2(0.024, 0.158),
    new THREE.Vector2(0.0, 0.174),
  ];
  const conchGeo = builder.geo(new THREE.LatheGeometry(conchPts, 20));
  const cPos = conchGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < cPos.count; i++) {
    const vx = cPos.getX(i);
    const vy = cPos.getY(i);
    const vz = cPos.getZ(i);
    const rad = Math.hypot(vx, vz);
    if (rad > 0.005) {
      const a = Math.atan2(vz, vx);
      const whorl = 1 + 0.16 * Math.sin(a * 3 + vy * 44);
      cPos.setXYZ(i, vx * whorl, vy, vz * whorl);
    }
  }
  conchGeo.computeVertexNormals();

  const conchBody = new THREE.Mesh(
    conchGeo,
    builder.stdMat({ color: '#efd6c4', roughness: 0.42 }),
  );
  conchBody.castShadow = true;
  const lipShape = new THREE.Shape();
  lipShape.moveTo(0, 0.04);
  lipShape.bezierCurveTo(0.048, 0.06, 0.052, 0.11, 0.008, 0.128);
  lipShape.lineTo(0, 0.11);
  lipShape.closePath();
  const lipMesh = new THREE.Mesh(
    builder.geo(new THREE.ExtrudeGeometry(lipShape, { depth: 0.01, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003 })),
    builder.stdMat({ color: '#dfa494', roughness: 0.36 }),
  );
  lipMesh.position.set(0.028, 0, -0.005);
  conchGroup.add(conchBody, lipMesh);

  builder.group.add(scallop1, scallop2, conchGroup);
}

function buildJulyForegroundVignettes(builder: DioramaBuilder, floorY: number): void {
  const driftTex = createWoodGrainTexture(builder, '#ada799', '#777164', '#cbc5b8', 740, [1, 1]);
  const driftMat = builder.stdMat({ map: driftTex, roughness: 0.88 });

  // ---- LEFT FOREGROUND: Driftwood Bench + Cobalt Pitchers, Woven Seagrass Basket & Shell Collection ----
  const benchX = -2.55;
  const benchZ = 0.95;
  const benchRotY = 0.46;
  const cosR = Math.cos(benchRotY);
  const sinR = Math.sin(benchRotY);
  const benchWorld = (lx: number, lz: number): [number, number] => [
    benchX + lx * cosR + lz * sinR,
    benchZ - lx * sinR + lz * cosR,
  ];

  const bench = new THREE.Group();
  bench.position.set(benchX, floorY, benchZ);
  bench.rotation.y = benchRotY;

  const legGeo = builder.geo(new THREE.CylinderGeometry(0.065, 0.085, 0.34, 9));
  for (const lx of [-0.34, 0.34]) {
    const leg = new THREE.Mesh(legGeo, driftMat);
    leg.position.set(lx, 0.17, 0);
    leg.castShadow = true;
    leg.receiveShadow = true;
    bench.add(leg);
  }
  const plankGeo = builder.geo(new THREE.BoxGeometry(0.96, 0.055, 0.46));
  const plankTop = new THREE.Mesh(plankGeo, driftMat);
  plankTop.position.set(0, 0.345, 0);
  plankTop.castShadow = true;
  plankTop.receiveShadow = true;
  bench.add(plankTop);
  builder.group.add(bench);

  // Pair of Cobalt-Blue Glazed Ceramic Pitchers seated squarely atop the driftwood bench
  const [p1x, p1z] = benchWorld(-0.26, -0.03);
  const [p2x, p2z] = benchWorld(-0.01, 0.04);
  builder.addTerracottaVessel(p1x, floorY + 0.372, p1z, 0.68, 'jug', '#2c5a99', '#e8eef5');
  builder.addTerracottaVessel(p2x, floorY + 0.372, p2z, 0.52, 'jug', '#396eb3', '#f4f7fb');

  // Unmistakable 5-armed coral starfish & shells on bench and adjacent sand
  const [st1x, st1z] = benchWorld(0.26, -0.06);
  addStarfishMesh(builder, st1x, floorY + 0.372, st1z, 0.86, 0.4, '#df7356');
  addStarfishMesh(builder, -2.22, floorY + 0.012, 1.46, 0.98, 1.2, '#d86649');
  buildSeashellsAndBeachTreasures(builder, floorY, benchX, benchZ, benchRotY);

  // Smooth river-washed pebbles on sand beside shells
  const cobbleGeo = builder.geo(new THREE.SphereGeometry(0.052, 10, 8));
  const cobbleColors = ['#8a96a3', '#d9d2c4', '#6b7785'];
  for (let i = 0; i < 6; i++) {
    const cob = new THREE.Mesh(
      cobbleGeo,
      builder.stdMat({ color: cobbleColors[i % cobbleColors.length], roughness: 0.52 }),
    );
    cob.position.set(-2.55 + i * 0.09, floorY + 0.02, 1.32 + (i % 2) * 0.14);
    cob.scale.set(1.2, 0.52, 0.95);
    cob.rotation.y = i * 0.9;
    builder.group.add(cob);
  }

  // Woven Seagrass Basket resting beside the driftwood bench
  const basketGroup = new THREE.Group();
  basketGroup.position.set(-3.12, floorY, 1.26);
  const reedTex = createWovenReedTexture(builder, '#d5c5a1', '#9e8c65', '#e9dec2', 745, [3, 2]);
  const reedMat = builder.stdMat({ map: reedTex, roughness: 0.88, side: THREE.DoubleSide });
  const basketProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.16, 0.0),
    new THREE.Vector2(0.24, 0.16),
    new THREE.Vector2(0.22, 0.3),
    new THREE.Vector2(0.24, 0.33),
    new THREE.Vector2(0.2, 0.33),
    new THREE.Vector2(0.18, 0.06),
    new THREE.Vector2(0.0, 0.06),
  ];
  const basketMesh = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(basketProfile, 22)), reedMat);
  basketMesh.castShadow = true;
  basketMesh.receiveShadow = true;
  basketGroup.add(basketMesh);

  for (const side of [-1, 1]) {
    const hndl = new THREE.Mesh(
      builder.geo(new THREE.TorusGeometry(0.065, 0.014, 7, 14, Math.PI)),
      reedMat,
    );
    hndl.position.set(side * 0.21, 0.32, 0);
    hndl.rotation.y = Math.PI / 2;
    basketGroup.add(hndl);
  }
  builder.group.add(basketGroup);

  // ---- RIGHT FOREGROUND: Swaying Marram Dune Grass & Sea-Lavender + Brass Ship's Lantern + Cobalt Fishing Float ----
  const duneGeo = builder.geo(new THREE.SphereGeometry(0.95, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.5));
  const duneMat = builder.stdMat({ color: '#e3dccb', roughness: 0.92 });
  const dune = new THREE.Mesh(duneGeo, duneMat);
  dune.position.set(3.12, floorY - 0.02, 0.76);
  dune.scale.set(0.92, 0.16, 0.82);
  dune.receiveShadow = true;
  builder.group.add(dune);

  // Swaying Coastal Marram Dune Grass (InstancedMesh curved blades)
  const marramGeo = createGrassBladeGeometry(builder, 0.03, 0.74, 0.28);
  const marramMat = builder.stdMat({ color: '#ffffff', roughness: 0.76, side: THREE.DoubleSide });
  const marramInst = makeInstanced(builder, marramGeo, marramMat, 80);
  marramInst.position.set(3.16, floorY + 0.04, 0.58);
  marramInst.castShadow = true;

  const marramColors = [
    new THREE.Color('#6f8967'),
    new THREE.Color('#8ea17d'),
    new THREE.Color('#c8bc8d'),
    new THREE.Color('#5a7558'),
  ];
  const mRng = createRng(750);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 80; i++) {
    const a = mRng() * Math.PI * 2;
    const r = Math.pow(mRng(), 0.6) * 0.48;
    dummy.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    dummy.rotation.set((mRng() - 0.5) * 0.24, mRng() * Math.PI * 2, (mRng() - 0.5) * 0.24);
    dummy.scale.setScalar(0.75 + mRng() * 0.58);
    dummy.updateMatrix();
    marramInst.setMatrixAt(i, dummy.matrix);
    marramInst.setColorAt(i, marramColors[i % marramColors.length]);
  }
  marramInst.instanceMatrix.needsUpdate = true;
  if (marramInst.instanceColor) marramInst.instanceColor.needsUpdate = true;
  builder.swayingObjects.push({ mesh: marramInst, phase: 2.95, amp: 0.052, axis: 'z' });
  builder.group.add(marramInst);

  // Purple Sea-Lavender (Limonium) Panicle Tufts beside the marram grass
  const lavStemGeo = builder.geo(new THREE.CylinderGeometry(0.005, 0.008, 0.36, 5));
  lavStemGeo.translate(0, 0.18, 0);
  const lavStemMat = builder.stdMat({ color: '#5b7250', roughness: 0.8 });
  const lavFloretGeo = builder.geo(new THREE.OctahedronGeometry(0.02, 0));
  const lavFloretMat = builder.stdMat({ color: '#ffffff', roughness: 0.65 });
  const lavPalette = [new THREE.Color('#7d63ad'), new THREE.Color('#9c82cb'), new THREE.Color('#664d94')];

  const lavStemInst = makeInstanced(builder, lavStemGeo, lavStemMat, 14);
  const lavFloretInst = makeInstanced(builder, lavFloretGeo, lavFloretMat, 70);
  let fIdx = 0;
  for (let s = 0; s < 14; s++) {
    const a = (s / 14) * Math.PI * 2 + mRng() * 0.3;
    const r = 0.08 + mRng() * 0.24;
    const sx = 2.86 + Math.cos(a) * r;
    const sz = 0.6 + Math.sin(a) * r;
    const rx = (mRng() - 0.5) * 0.32;
    const rz = (mRng() - 0.5) * 0.32;
    const sc = 0.85 + mRng() * 0.45;
    dummy.position.set(sx, floorY + 0.04, sz);
    dummy.rotation.set(rx, mRng() * Math.PI * 2, rz);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    lavStemInst.setMatrixAt(s, dummy.matrix);

    for (let k = 0; k < 5; k++) {
      dummy.position.set(
        sx + Math.sin(rz) * 0.26 + (mRng() - 0.5) * 0.085,
        floorY + 0.04 + 0.33 * sc + (mRng() - 0.5) * 0.07,
        sz + Math.sin(rx) * 0.26 + (mRng() - 0.5) * 0.085,
      );
      dummy.rotation.set(mRng() * 2, mRng() * 2, 0);
      dummy.scale.setScalar(0.72 + mRng() * 0.62);
      dummy.updateMatrix();
      lavFloretInst.setMatrixAt(fIdx, dummy.matrix);
      lavFloretInst.setColorAt(fIdx, lavPalette[fIdx % lavPalette.length]);
      fIdx++;
    }
  }
  lavStemInst.instanceMatrix.needsUpdate = true;
  lavFloretInst.instanceMatrix.needsUpdate = true;
  if (lavFloretInst.instanceColor) lavFloretInst.instanceColor.needsUpdate = true;
  builder.group.add(lavStemInst, lavFloretInst);

  // Weathered Brass Ship's Storm Lantern seated on a flat driftwood slab
  const lanternBase = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.42, 0.05, 0.42)),
    driftMat,
  );
  lanternBase.position.set(2.38, floorY + 0.025, 0.96);
  lanternBase.rotation.y = -0.35;
  lanternBase.castShadow = true;
  lanternBase.receiveShadow = true;
  builder.group.add(lanternBase);

  builder.addWeatherLantern(2.38, floorY + 0.05, 0.96, 0.92, {
    metalHex: '#8d7344',
    flameHex: '#ffd178',
    lightIntensity: 0.35,
    postHeight: 0,
    rotY: -0.38,
  });

  // Netted Cobalt-Tinted Glass Fishing Float resting in a hemp rope cradle
  const floatGroup = new THREE.Group();
  floatGroup.position.set(2.86, floorY + 0.02, 1.15);

  const floatGlassMat = builder.stdMat({
    color: '#346db8',
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.78,
    envMapIntensity: 1.5,
  });
  const floatR = 0.175;
  const cradleRing = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.125, 0.018, 8, 20)),
    builder.stdMat({ color: '#b89c72', roughness: 0.9 }),
  );
  cradleRing.rotation.x = Math.PI / 2;
  cradleRing.position.y = 0.012;

  const glassOrb = new THREE.Mesh(
    builder.geo(new THREE.SphereGeometry(floatR, 24, 18)),
    floatGlassMat,
  );
  glassOrb.position.y = floatR + 0.008;
  glassOrb.castShadow = true;
  floatGroup.add(cradleRing, glassOrb);

  const netMat = builder.stdMat({ color: '#b4976b', roughness: 0.9 });
  for (let m = 0; m < 6; m++) {
    const a = (m / 6) * Math.PI * 2;
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 12; s++) {
      const t = s / 12;
      const phi = t * Math.PI;
      const wave = 0.18 * Math.sin(t * Math.PI * 3);
      const r = floatR + 0.008;
      pts.push(
        new THREE.Vector3(
          Math.sin(phi) * Math.cos(a + wave) * r,
          floatR + 0.008 - Math.cos(phi) * r,
          Math.sin(phi) * Math.sin(a + wave) * r,
        ),
      );
    }
    const strand = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(pts, 0.008, 0.008, 14, 5)),
      netMat,
    );
    floatGroup.add(strand);
  }
  const topKnot = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.036, 0.01, 6, 12)), netMat);
  topKnot.position.y = floatR * 2 + 0.025;
  floatGroup.add(topKnot);

  builder.group.add(floatGroup);
}

function buildJulyDiorama(builder: DioramaBuilder, floorY: number): void {
  buildJulyBackdropAndBay(builder, floorY);
  buildJulyPierAndBeacon(builder, floorY);
  buildJulyForegroundVignettes(builder, floorY);
}

// ============================================================================
// MONTH 08: AUGUST · GOLDENROD ("Late summer straw & burnt sienna")
// ============================================================================

function buildAugustBackdrop(builder: DioramaBuilder, floorY: number): void {
  builder.addSun({
    x: 4.5,
    y: 3.9,
    z: -15.2,
    radius: 1.52,
    coreColor: '#ffe7b3',
    haloColor: '#ffd488',
    haloOpacity: 0.8,
  });

  builder.addCloudWisps([
    { x: -7.2, y: 6.1, z: -14.8, scale: 5.4, opacity: 0.62, tint: '#fff1d4', driftAmp: 0.06, speed: 0.34 },
    { x: -1.4, y: 6.6, z: -16.0, scale: 6.2, opacity: 0.56, tint: '#f7dec0', driftAmp: 0.07, speed: 0.28 },
    { x: 2.2, y: 5.4, z: -15.0, scale: 5.2, opacity: 0.64, tint: '#ffe8bd', driftAmp: 0.06, speed: 0.32 },
    { x: 7.4, y: 5.1, z: -14.2, scale: 4.8, opacity: 0.58, tint: '#fff0d2', driftAmp: 0.05, speed: 0.36 },
  ]);

  // Warm burnt-sienna & ochre foothills
  builder.addHorizonRidge(floorY, '#a65c32', 15.2, 0.72, 2.2, 10);
  builder.addHorizonRidge(floorY, '#c48349', 19.5, 1.15, 2.85, 8);

  // Golden late-summer pasture stage
  builder.addGroundStage(floorY, 'meadow', '#e6d8b8', '#d5b578', '#b56834', 12.2);

  // Curved dusty sienna footpath stones skirting gracefully around foreground crate & rear meadow
  builder.addSteppingStones(
    floorY,
    [
      { x: 2.18, z: 2.02, rx: 0.32, rz: 0.22, rot: -0.4 },
      { x: 2.84, z: 1.72, rx: 0.3, rz: 0.24, rot: 0.25 },
      { x: 3.68, z: 0.94, rx: 0.3, rz: 0.24, rot: 1.05 },
      { x: 3.55, z: -0.18, rx: 0.32, rz: 0.24, rot: 1.35 },
      { x: 2.95, z: -1.25, rx: 0.3, rz: 0.22, rot: 0.7 },
      { x: 2.05, z: -2.36, rx: 0.34, rz: 0.24, rot: -0.3 },
      { x: 0.88, z: -2.98, rx: 0.32, rz: 0.22, rot: 0.1 },
      { x: -0.38, z: -3.22, rx: 0.34, rz: 0.23, rot: -0.2 },
      { x: -1.62, z: -2.92, rx: 0.32, rz: 0.22, rot: 0.45 },
      { x: -2.58, z: -2.18, rx: 0.32, rz: 0.24, rot: 0.85 },
      { x: -3.08, z: -1.05, rx: 0.3, rz: 0.22, rot: 1.3 },
    ],
    '#c68854',
    '#9e582c',
    '#828a45',
    808,
  );

  // Rich upright instanced golden meadow grass tufts
  const singleBlade = createGrassBladeGeometry(builder, 0.028, 0.34, 0.09);
  const tuftParts: THREE.BufferGeometry[] = [];
  for (let b = 0; b < 5; b++) {
    const part = singleBlade.clone();
    part.rotateY((b / 5) * Math.PI * 2);
    part.rotateX((b % 2 === 0 ? 1 : -1) * 0.14);
    part.translate((b - 2) * 0.015, 0, ((b % 3) - 1) * 0.015);
    tuftParts.push(part);
  }
  const meadowTuftGeo = mergeAndTrack(builder, tuftParts);

  const grassInst = builder.addGroundScatter(
    floorY,
    135,
    meadowTuftGeo,
    ['#d9b85c', '#c79c43', '#9a8e47', '#e5cb79'],
    {
      minRadius: 2.24,
      maxRadius: 7.4,
      scaleRange: [0.75, 1.32],
      yOffset: 0.0,
      seed: 808,
      allowInFrontCorridor: false,
      tiltAmp: 0.14,
    },
  );
  orientScatterYXZ(grassInst, 8081, 0.16);

  // Scattered dry late-summer oak leaves & goldenrod petals lying flat across the pasture
  const dryLeafGeo = builder.geo(createBotanicalLeafGeometry(0.044, 0.095, false));
  const dryLeafInst = builder.addGroundScatter(
    floorY,
    64,
    dryLeafGeo,
    ['#b86d34', '#d49a42', '#8f7e3c', '#c77d3b'],
    {
      minRadius: 2.25,
      maxRadius: 6.8,
      scaleRange: [0.7, 1.18],
      yOffset: 0.012,
      seed: 811,
      allowInFrontCorridor: true,
      tiltAmp: 0.12,
    },
  );
  orientScatterYXZ(dryLeafInst, 8111, 0.14);
}

function buildAugustMidground(builder: DioramaBuilder, floorY: number): void {
  const cedarTex = createWoodGrainTexture(builder, '#7d624a', '#4e3a29', '#9d8064', 812, [1, 1]);
  const cedarMat = builder.stdMat({ map: cedarTex, roughness: 0.9 });

  // ---- Low Weathered Cedar Split-Rail Pasture Fence curving gracefully behind jar ----
  const postAngles = [1.25, 1.345, 1.44, 1.535, 1.63, 1.72];
  const fenceR = 4.42;
  const postPts: THREE.Vector3[] = postAngles.map(
    (a) => new THREE.Vector3(Math.cos(a * Math.PI) * fenceR, floorY, Math.sin(a * Math.PI) * fenceR),
  );
  const postGeo = builder.geo(new THREE.BoxGeometry(0.12, 0.98, 0.12));

  for (let i = 0; i < postPts.length; i++) {
    const p = postPts[i];
    const post = new THREE.Mesh(postGeo, cedarMat);
    post.position.set(p.x, floorY + 0.47, p.z);
    post.rotation.y = -postAngles[i] * Math.PI + (i % 2 === 0 ? 0.06 : -0.05);
    post.castShadow = true;
    post.receiveShadow = true;
    builder.group.add(post);

    if (i < postPts.length - 1) {
      const next = postPts[i + 1];
      for (const railY of [0.38, 0.74]) {
        const mid = new THREE.Vector3(
          (p.x + next.x) * 0.5,
          floorY + railY + (railY > 0.5 ? 0.02 : -0.01),
          (p.z + next.z) * 0.5,
        );
        const rail = new THREE.Mesh(
          builder.geo(
            createTaperedTubeGeometry(
              [
                new THREE.Vector3(p.x, floorY + railY, p.z),
                mid,
                new THREE.Vector3(next.x, floorY + railY, next.z),
              ],
              0.042,
              0.038,
              8,
              6,
            ),
          ),
          cedarMat,
        );
        rail.castShadow = true;
        builder.group.add(rail);
      }
    }
  }

  // ---- LEFT MIDGROUND: Spreading Late-Summer Honey-Oak Tree ----
  builder.addDeciduousTree(-3.85, floorY, -2.55, 1.06, {
    species: 'oak',
    leafPalette: ['#858e49', '#a9a24c', '#6e7a3c', '#c7a446'],
    leafClusters: 24,
    swayAmp: 0.016,
  });

  // ---- RIGHT MIDGROUND: Timber & Terracotta Harvest Shelter / Hay-Shed Corner ----
  const shed = new THREE.Group();
  shed.position.set(3.85, floorY, -2.65);
  shed.rotation.y = -0.52;

  const timberTex = createWoodGrainTexture(builder, '#6f4c34', '#462c1c', '#8f6749', 820, [1, 2]);
  const timberMat = builder.stdMat({ map: timberTex, roughness: 0.88 });
  const padStoneMat = builder.stdMat({ color: '#9c8b78', roughness: 0.9 });

  const sw = 1.65;
  const sd = 1.25;
  const posts: [number, number, number][] = [
    [-sw * 0.5, -sd * 0.5, 1.56],
    [sw * 0.5, -sd * 0.5, 1.56],
    [-sw * 0.5, sd * 0.5, 1.88],
    [sw * 0.5, sd * 0.5, 1.88],
  ];
  const padGeo = builder.geo(new THREE.CylinderGeometry(0.11, 0.14, 0.08, 8));
  for (const [px, pz, ph] of posts) {
    const pad = new THREE.Mesh(padGeo, padStoneMat);
    pad.position.set(px, 0.04, pz);
    const post = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.11, ph, 0.11)), timberMat);
    post.position.set(px, 0.08 + ph * 0.5, pz);
    post.castShadow = true;
    post.receiveShadow = true;
    shed.add(pad, post);
  }

  const frontEave = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(sw + 0.24, 0.1, 0.11)), timberMat);
  frontEave.position.set(0, 1.92, sd * 0.5);
  frontEave.castShadow = true;
  const backEave = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(sw + 0.24, 0.1, 0.11)), timberMat);
  backEave.position.set(0, 1.6, -sd * 0.5);
  backEave.castShadow = true;
  shed.add(frontEave, backEave);

  const braceGeo = builder.geo(new THREE.BoxGeometry(0.07, 0.42, 0.07));
  for (const side of [-1, 1]) {
    const brace = new THREE.Mesh(braceGeo, timberMat);
    brace.position.set(side * (sw * 0.5 - 0.14), 1.76, sd * 0.5);
    brace.rotation.z = side * 0.78;
    shed.add(brace);
  }

  // Sloped corrugated terracotta-cedar harvest shed roof
  const roofW = 2.08;
  const roofD = 1.64;
  const rSegX = 28;
  const rSegZ = 4;
  const roofGeo = builder.geo(new THREE.BufferGeometry());
  const rPos: number[] = [];
  const rUvs: number[] = [];
  const rIdx: number[] = [];
  for (let j = 0; j <= rSegZ; j++) {
    const v = j / rSegZ;
    const pz = (v - 0.5) * roofD;
    for (let i = 0; i <= rSegX; i++) {
      const u = i / rSegX;
      const px = (u - 0.5) * roofW;
      const corr = Math.sin(u * Math.PI * 16) * 0.022;
      rPos.push(px, corr, pz);
      rUvs.push(u * 2, v * 2);
    }
  }
  for (let j = 0; j < rSegZ; j++) {
    for (let i = 0; i < rSegX; i++) {
      const a = j * (rSegX + 1) + i;
      const b = a + 1;
      const c = a + (rSegX + 1);
      const d = c + 1;
      rIdx.push(a, c, d, a, d, b);
    }
  }
  roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
  roofGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rUvs, 2));
  roofGeo.setIndex(rIdx);
  roofGeo.computeVertexNormals();

  const roofTex = createWoodGrainTexture(builder, '#a44e29', '#733217', '#c46f42', 825, [2, 2], true);
  const roofMat = builder.stdMat({ map: roofTex, roughness: 0.72, side: THREE.DoubleSide });
  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.position.set(0, 1.84, 0);
  roofMesh.rotation.x = 0.24;
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  shed.add(roofMesh);

  // Stacked hay inside the shelter
  const strawTex = createWovenReedTexture(builder, '#ddb85a', '#b58632', '#f0d580', 830, [2, 1]);
  const strawMat = builder.stdMat({ map: strawTex, roughness: 0.92 });
  const shedBaleGeo = builder.geo(new THREE.BoxGeometry(0.68, 0.34, 0.44));
  const sb1 = new THREE.Mesh(shedBaleGeo, strawMat);
  sb1.position.set(0.22, 0.17, -0.1);
  sb1.castShadow = true;
  sb1.receiveShadow = true;
  const sb2 = new THREE.Mesh(shedBaleGeo, strawMat);
  sb2.position.set(0.18, 0.51, -0.12);
  sb2.rotation.y = 0.18;
  sb2.castShadow = true;
  shed.add(sb1, sb2);

  // Leaning wooden ladder against left front post
  const ladder = new THREE.Group();
  ladder.position.set(-sw * 0.5 - 0.12, 0, sd * 0.5 + 0.38);
  ladder.rotation.x = -0.22;
  ladder.rotation.z = -0.12;
  const railGeo = builder.geo(new THREE.CylinderGeometry(0.02, 0.024, 1.95, 7));
  for (const rx of [-0.16, 0.16]) {
    const rail = new THREE.Mesh(railGeo, timberMat);
    rail.position.set(rx, 0.96, 0);
    rail.castShadow = true;
    ladder.add(rail);
  }
  const rungGeo = builder.geo(new THREE.CylinderGeometry(0.015, 0.015, 0.32, 6));
  rungGeo.rotateZ(Math.PI / 2);
  for (let r = 0; r < 5; r++) {
    const rung = new THREE.Mesh(rungGeo, timberMat);
    rung.position.set(0, 0.28 + r * 0.34, 0);
    rung.castShadow = true;
    ladder.add(rung);
  }
  shed.add(ladder);

  // Leaning wooden hay pitchfork with curved 3-tine steel head
  const fork = new THREE.Group();
  fork.position.set(sw * 0.5 + 0.16, 0, sd * 0.5 + 0.18);
  fork.rotation.set(0.16, 0.2, 0.14);
  const handle = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.014, 0.017, 1.38, 8)),
    cedarMat,
  );
  handle.position.y = 0.69;
  handle.castShadow = true;
  const steelMat = builder.stdMat({ color: '#535961', roughness: 0.42, metalness: 0.72 });
  const crossbar = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.24, 0.018, 0.018)), steelMat);
  crossbar.position.y = 1.38;
  fork.add(handle, crossbar);
  for (const tx of [-0.1, 0, 0.1]) {
    const tine = new THREE.Mesh(
      builder.geo(
        createTaperedTubeGeometry(
          [
            new THREE.Vector3(tx, 1.38, 0),
            new THREE.Vector3(tx, 1.54, 0.025),
            new THREE.Vector3(tx, 1.68, 0.075),
          ],
          0.006,
          0.002,
          8,
          5,
        ),
      ),
      steelMat,
    );
    fork.add(tine);
  }
  shed.add(fork);

  builder.group.add(shed);
}

function addGoldenStrawBale(
  builder: DioramaBuilder,
  x: number,
  floorY: number,
  z: number,
  rotY: number,
  scale = 1,
): void {
  const bale = new THREE.Group();
  bale.position.set(x, floorY, z);
  bale.rotation.y = rotY;
  bale.scale.setScalar(scale);

  const strawTex = createWovenReedTexture(builder, '#ddb858', '#b0822d', '#f1d682', 840, [3, 2]);
  const strawMat = builder.stdMat({ map: strawTex, roughness: 0.92 });
  const twineMat = builder.stdMat({ color: '#6b4d2a', roughness: 0.94 });

  const r = 0.28;
  const len = 0.5;
  const geo = builder.geo(new THREE.CylinderGeometry(r, r * 1.04, len, 22, 4));
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const a = Math.atan2(vz, vx);
    const ruffle = 1 + 0.04 * Math.sin(a * 9 + vy * 8);
    pos.setXYZ(i, vx * ruffle, vy, vz * ruffle);
  }
  geo.computeVertexNormals();
  geo.rotateZ(Math.PI / 2);

  const body = new THREE.Mesh(geo, strawMat);
  body.position.y = r * 0.92;
  body.castShadow = true;
  body.receiveShadow = true;
  bale.add(body);

  // Two sisal twine binding rings
  const twineGeo = builder.geo(new THREE.TorusGeometry(r * 1.01, 0.011, 6, 22));
  twineGeo.rotateY(Math.PI / 2);
  for (const tx of [-len * 0.26, len * 0.26]) {
    const tw = new THREE.Mesh(twineGeo, twineMat);
    tw.position.set(tx, r * 0.92, 0);
    bale.add(tw);
  }

  // Stray golden straw wisps tucked cleanly out of bale ends
  const wispMat = builder.stdMat({ color: '#e6c366', roughness: 0.88 });
  for (let w = 0; w < 6; w++) {
    const side = w % 2 === 0 ? 1 : -1;
    const wy = r * 0.92 + ((w % 3) - 1) * 0.09;
    const wz = (Math.floor(w / 2) - 1) * 0.08;
    const wisp = new THREE.Mesh(
      builder.geo(
        createTaperedTubeGeometry(
          [
            new THREE.Vector3(side * len * 0.45, wy, wz),
            new THREE.Vector3(side * (len * 0.5 + 0.1), wy - 0.03, wz + 0.02),
          ],
          0.008,
          0.002,
          5,
          4,
        ),
      ),
      wispMat,
    );
    bale.add(wisp);
  }

  builder.group.add(bale);
}

function buildGoldenrodPlumeCluster(
  builder: DioramaBuilder,
  cx: number,
  floorY: number,
  cz: number,
  seed: number,
): void {
  const cluster = new THREE.Group();
  cluster.position.set(cx, floorY, cz);

  const rng = createRng(seed);
  const stemMat = builder.stdMat({ color: '#556e35', roughness: 0.8 });
  const leafGeo = builder.geo(createBotanicalLeafGeometry(0.032, 0.145, false));
  const leafMat = builder.stdMat({ color: '#5c7838', roughness: 0.7, side: THREE.DoubleSide });
  const floretGeo = builder.geo(new THREE.OctahedronGeometry(0.02, 1));
  const floretMat = builder.stdMat({ color: '#ffffff', roughness: 0.56 });
  const goldColors = [
    new THREE.Color('#f4c424'),
    new THREE.Color('#e8a81a'),
    new THREE.Color('#fbe066'),
  ];

  const stalks = 9;
  const floretsPerStalk = 34;
  const floretInst = makeInstanced(builder, floretGeo, floretMat, stalks * floretsPerStalk);
  floretInst.castShadow = true;
  const dummy = new THREE.Object3D();
  let fIdx = 0;

  for (let s = 0; s < stalks; s++) {
    const a = (s / stalks) * Math.PI * 2 + rng() * 0.35;
    const rad = 0.04 + rng() * 0.26;
    const sx = Math.cos(a) * rad;
    const sz = Math.sin(a) * rad;
    const h = 0.86 + rng() * 0.42;
    const archX = Math.cos(a) * (0.14 + rng() * 0.12);
    const archZ = Math.sin(a) * (0.14 + rng() * 0.12);

    const stemPts = [
      new THREE.Vector3(sx, 0, sz),
      new THREE.Vector3(sx + archX * 0.35, h * 0.48, sz + archZ * 0.35),
      new THREE.Vector3(sx + archX, h, sz + archZ),
      new THREE.Vector3(sx + archX * 1.55, h + 0.14, sz + archZ * 1.55),
    ];
    const curve = new THREE.CatmullRomCurve3(stemPts);
    const stem = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(stemPts, 0.012, 0.005, 12, 6)),
      stemMat,
    );
    stem.castShadow = true;
    cluster.add(stem);

    for (let l = 0; l < 4; l++) {
      const pt = curve.getPointAt(0.24 + l * 0.16);
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.position.copy(pt);
      leaf.rotation.set(0.25, a + l * 1.8, 0.15);
      cluster.add(leaf);
    }

    const plumeBase = curve.getPointAt(0.76);
    const plumeTip = curve.getPointAt(1.0);
    const dir = plumeTip.clone().sub(plumeBase).normalize();

    for (let k = 0; k < floretsPerStalk; k++) {
      const t = k / floretsPerStalk;
      const spine = plumeBase.clone().lerp(plumeTip, t);
      const spread = (1 - t * 0.72) * 0.115;
      const branchA = k * 2.1 + s;
      dummy.position.set(
        spine.x + Math.cos(branchA) * spread + dir.x * (rng() - 0.5) * 0.04,
        spine.y + (rng() - 0.45) * 0.055,
        spine.z + Math.sin(branchA) * spread + dir.z * (rng() - 0.5) * 0.04,
      );
      dummy.rotation.set(rng() * 2, rng() * 2, 0);
      dummy.scale.setScalar(0.75 + rng() * 0.72);
      dummy.updateMatrix();
      floretInst.setMatrixAt(fIdx, dummy.matrix);
      floretInst.setColorAt(fIdx, goldColors[fIdx % goldColors.length]);
      fIdx++;
    }
  }
  floretInst.instanceMatrix.needsUpdate = true;
  if (floretInst.instanceColor) floretInst.instanceColor.needsUpdate = true;
  cluster.add(floretInst);

  builder.swayingObjects.push({
    mesh: cluster,
    phase: cx * 0.9 + cz * 1.2,
    amp: 0.036,
    axis: 'z',
  });
  builder.group.add(cluster);
}

function buildAugustForegroundVignettes(builder: DioramaBuilder, floorY: number): void {
  // ---- LEFT FOREGROUND: Coiled Golden Straw Bales & Lush Plumed Goldenrod Clusters ----
  addGoldenStrawBale(builder, -3.38, floorY, 0.54, 0.42, 1.05);
  addGoldenStrawBale(builder, -3.26, floorY, 1.24, -0.35, 0.92);
  buildGoldenrodPlumeCluster(builder, -2.68, floorY, 0.86, 861);
  buildGoldenrodPlumeCluster(builder, -2.88, floorY, 1.32, 862);

  // ---- RIGHT FOREGROUND: Cedar Harvest Crate, Woven Hamper, Cider Jug & Hurricane Lantern ----
  const crate = new THREE.Group();
  crate.position.set(2.74, floorY, 0.78);
  crate.rotation.y = -0.38;

  const crateTex = createWoodGrainTexture(builder, '#8a5735', '#57331b', '#ab744b', 870, [1, 1]);
  const crateMat = builder.stdMat({ map: crateTex, roughness: 0.84 });

  const cw = 0.64;
  const ch = 0.3;
  const cd = 0.44;
  const postGeo = builder.geo(new THREE.BoxGeometry(0.045, ch, 0.045));
  for (const px of [-cw * 0.46, cw * 0.46]) {
    for (const pz of [-cd * 0.44, cd * 0.44]) {
      const p = new THREE.Mesh(postGeo, crateMat);
      p.position.set(px, ch * 0.5, pz);
      p.castShadow = true;
      crate.add(p);
    }
  }
  const crateFloor = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(cw, 0.025, cd)), crateMat);
  crateFloor.position.y = 0.02;
  crateFloor.receiveShadow = true;
  crate.add(crateFloor);

  const longSlatGeo = builder.geo(new THREE.BoxGeometry(cw + 0.01, 0.068, 0.022));
  const sideSlatGeo = builder.geo(new THREE.BoxGeometry(0.022, 0.068, cd + 0.01));
  for (const sy of [0.06, 0.155, 0.25]) {
    for (const sz of [-cd * 0.48, cd * 0.48]) {
      const s = new THREE.Mesh(longSlatGeo, crateMat);
      s.position.set(0, sy, sz);
      s.castShadow = true;
      crate.add(s);
    }
    for (const sx of [-cw * 0.48, cw * 0.48]) {
      const s = new THREE.Mesh(sideSlatGeo, crateMat);
      s.position.set(sx, sy, 0);
      s.castShadow = true;
      crate.add(s);
    }
  }

  // Sculpted Golden Ear-Corn inside left half of harvest crate
  const cornTex = createCanvasTex(builder, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#e5b228';
    ctx.fillRect(0, 0, w, h);
    const cols = 12;
    const rows = 14;
    const kw = w / cols;
    const kh = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#f6cf46' : '#d6971c';
        ctx.beginPath();
        ctx.arc(c * kw + kw * 0.5, r * kh + kh * 0.5, kw * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
  const cornMat = builder.stdMat({ map: cornTex, roughness: 0.46 });
  const huskMat = builder.stdMat({ color: '#c4ba78', roughness: 0.85, side: THREE.DoubleSide });
  const cobGeo = builder.geo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.042, 0.03),
        new THREE.Vector2(0.046, 0.14),
        new THREE.Vector2(0.032, 0.24),
        new THREE.Vector2(0.0, 0.28),
      ],
      14,
    ),
  );
  const huskLeafGeo = builder.geo(createBotanicalLeafGeometry(0.055, 0.18, false));

  const cobSpecs: [number, number, number, number, number][] = [
    [-0.14, 0.18, 0.04, 0.45, 0.3],
    [-0.04, 0.2, -0.05, 0.28, -0.25],
    [-0.18, 0.21, -0.07, -0.32, 0.4],
  ];
  for (const [cx, cy, cz, rx, rz] of cobSpecs) {
    const cobGroup = new THREE.Group();
    cobGroup.position.set(cx, cy, cz);
    cobGroup.rotation.set(rx, 0.4, rz);
    const cob = new THREE.Mesh(cobGeo, cornMat);
    cob.castShadow = true;
    cobGroup.add(cob);
    for (let h = 0; h < 3; h++) {
      const husk = new THREE.Mesh(huskLeafGeo, huskMat);
      husk.rotation.y = (h / 3) * Math.PI * 2;
      husk.rotation.x = 0.72;
      cobGroup.add(husk);
    }
    crate.add(cobGroup);
  }

  // Bundled Dried Lavender peeking out of right side of harvest crate
  const lavStalkMat = builder.stdMat({ color: '#788468', roughness: 0.85 });
  const lavSpikeMat = builder.stdMat({ color: '#755698', roughness: 0.78 });
  const lavBundle = new THREE.Group();
  lavBundle.position.set(0.16, 0.14, 0.02);
  lavBundle.rotation.set(0.35, 0.2, -0.62);
  for (let i = 0; i < 9; i++) {
    const ox = ((i % 3) - 1) * 0.024;
    const oz = (Math.floor(i / 3) - 1) * 0.024;
    const stalk = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(0.004, 0.005, 0.34, 5)),
      lavStalkMat,
    );
    stalk.position.set(ox, 0.17, oz);
    const spike = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(0.006, 0.012, 0.11, 6)),
      lavSpikeMat,
    );
    spike.position.set(ox, 0.32, oz);
    lavBundle.add(stalk, spike);
  }
  const bundleTie = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.045, 0.009, 6, 12)),
    builder.stdMat({ color: '#8f693e', roughness: 0.9 }),
  );
  bundleTie.rotation.x = Math.PI / 2;
  bundleTie.position.y = 0.14;
  lavBundle.add(bundleTie);
  crate.add(lavBundle);

  builder.group.add(crate);

  // Woven Harvest Hamper beside the crate filled with dried straw & lavender
  const hamper = new THREE.Group();
  hamper.position.set(3.2, floorY, 1.08);
  const hamperTex = createWovenReedTexture(builder, '#cfb27a', '#967846', '#e6cf9f', 880, [3, 2]);
  const hamperMat = builder.stdMat({ map: hamperTex, roughness: 0.88, side: THREE.DoubleSide });
  const hamperPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.18, 0.0),
    new THREE.Vector2(0.25, 0.18),
    new THREE.Vector2(0.23, 0.34),
    new THREE.Vector2(0.25, 0.37),
    new THREE.Vector2(0.21, 0.37),
    new THREE.Vector2(0.18, 0.06),
    new THREE.Vector2(0.0, 0.06),
  ];
  const hamperBody = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(hamperPts, 22)), hamperMat);
  hamperBody.castShadow = true;
  hamperBody.receiveShadow = true;
  hamper.add(hamperBody);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const spike = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(0.007, 0.015, 0.2, 6)),
      lavSpikeMat,
    );
    spike.position.set(Math.cos(a) * 0.08, 0.39, Math.sin(a) * 0.08);
    spike.rotation.set(Math.sin(a) * 0.32, 0, -Math.cos(a) * 0.32);
    hamper.add(spike);
  }
  builder.group.add(hamper);

  // Burnt-Sienna Glazed Stoneware Cider Jug + Cork Stopper
  builder.addTerracottaVessel(2.38, floorY, 1.15, 0.82, 'jug', '#a8512b', '#e6c596');
  const cork = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.058, 0.048, 0.06, 12)),
    builder.stdMat({ color: '#c49664', roughness: 0.86 }),
  );
  cork.position.set(2.38, floorY + 0.53, 1.15);
  builder.group.add(cork);

  // Tin Hurricane Lantern seated beside the crate
  builder.addWeatherLantern(2.26, floorY, 0.66, 0.82, {
    metalHex: '#594b42',
    flameHex: '#ffba4a',
    lightIntensity: 0.38,
    postHeight: 0,
    rotY: -0.45,
  });
}

function buildAugustDiorama(builder: DioramaBuilder, floorY: number): void {
  buildAugustBackdrop(builder, floorY);
  buildAugustMidground(builder, floorY);
  buildAugustForegroundVignettes(builder, floorY);
}

// ============================================================================
// ENTRYPOINT
// ============================================================================

export function buildSummerMonthsDiorama(
  builder: DioramaBuilder,
  atmosphereId: string,
  floorY: number,
): boolean {
  if (atmosphereId === 'month-06') {
    buildJuneDiorama(builder, floorY);
    return true;
  }
  if (atmosphereId === 'month-07') {
    buildJulyDiorama(builder, floorY);
    return true;
  }
  if (atmosphereId === 'month-08') {
    buildAugustDiorama(builder, floorY);
    return true;
  }
  return false;
}
