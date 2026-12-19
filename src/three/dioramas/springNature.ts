import * as THREE from 'three';
import {
  DioramaBuilder,
  createRng,
  createTaperedTubeGeometry,
} from './dioramaKit';

/**
 * Guards scatter placement so the central jar plinth (r < 2.15) and the
 * front camera viewing corridor (|x| < 1.85 for z > 0.5) remain unobstructed.
 */
function isClearOfCorridor(x: number, z: number, minRadius = 2.15): boolean {
  if (Math.hypot(x, z) < minRadius) return false;
  if (z > 0.5 && Math.abs(x) < 1.85) return false;
  return true;
}

/**
 * Helper to create, configure, and register a procedural CanvasTexture.
 */
function createCanvasTex(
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
 * Builds an irregular organic stepping stone with procedural stone speckle
 * and velvety moss cushions anchored flush on floorY.
 */
function addSteppingStones(
  builder: DioramaBuilder,
  floorY: number,
  stones: { x: number; z: number; rx: number; rz: number; rot: number }[],
  baseHex: string,
  speckHex: string,
  mossHex: string,
  seed: number,
): void {
  const rng = createRng(seed);
  const stoneTex = createCanvasTex(builder, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = speckHex;
      ctx.globalAlpha = 0.14 + rng() * 0.24;
      ctx.beginPath();
      ctx.arc(rng() * w, rng() * h, 1 + rng() * 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  });

  const stoneMat = builder.stdMat({ map: stoneTex, roughness: 0.88 });
  const mossMat = builder.stdMat({ color: mossHex, roughness: 0.94 });
  const mossGeo = builder.geo(new THREE.SphereGeometry(0.065, 8, 6));

  for (let idx = 0; idx < stones.length; idx++) {
    const s = stones[idx];
    const geo = builder.geo(new THREE.CylinderGeometry(0.92, 1.0, 0.065, 14, 2));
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
    builder.group.add(slab);

    // Moss patches hugging the stone edge at ground level
    for (let m = 0; m < 2; m++) {
      const ma = s.rot + m * 2.5 + rng() * 0.9;
      const tuft = new THREE.Mesh(mossGeo, mossMat);
      tuft.position.set(
        s.x + Math.cos(ma) * s.rx * 0.92,
        floorY + 0.015,
        s.z + Math.sin(ma) * s.rz * 0.92,
      );
      tuft.scale.set(1.4 + rng() * 0.6, 0.36, 1.1 + rng() * 0.5);
      tuft.rotation.y = ma;
      builder.group.add(tuft);
    }
  }
}

/**
 * Builds Mount Fuji on the pale washi horizon with an authentic concave volcanic
 * silhouette, wide flaring apron rooted below floorY, and crisp snow-cap ridge.
 */
function addMountFuji(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
): void {
  const baseRadius = 8.2;
  const craterRadius = 0.62;
  const height = 5.25;

  const profile: THREE.Vector2[] = [];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = craterRadius + (baseRadius - craterRadius) * Math.pow(1 - t, 1.68);
    const y = t * height;
    profile.push(new THREE.Vector2(r, y));
  }
  // Truncated summit crater rim & shallow inner bowl
  profile.push(new THREE.Vector2(craterRadius * 0.72, height - 0.07));
  profile.push(new THREE.Vector2(craterRadius * 0.35, height - 0.14));
  profile.push(new THREE.Vector2(0, height - 0.16));

  const fujiGeo = builder.geo(new THREE.LatheGeometry(profile, 56));
  const pos = fujiGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const r = Math.hypot(vx, vz);
    const normY = THREE.MathUtils.clamp(vy / height, 0, 1);
    if (r > 0.2) {
      const a = Math.atan2(vz, vx);
      const gully =
        1 +
        (0.032 * Math.sin(a * 11 + normY * 1.8) +
          0.018 * Math.cos(a * 19 - normY * 2.2)) *
          Math.sin(normY * Math.PI);
      pos.setXYZ(i, vx * gully, vy, vz * gully);
    }
  }
  fujiGeo.computeVertexNormals();

  const fujiMat = builder.mat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: true,
      fog: false,
      uniforms: {
        uHeight: { value: height },
        uSnowColor: { value: new THREE.Color('#fff9fa') },
        uSnowShadow: { value: new THREE.Color('#d7dfed') },
        uRockColor: { value: new THREE.Color('#6f6982') },
        uRockShadow: { value: new THREE.Color('#534e66') },
        uBaseApronColor: { value: new THREE.Color('#b6a7b4') },
      },
      vertexShader: `
        varying vec3 vLocalPos;
        varying vec3 vNormalW;
        void main() {
          vLocalPos = position;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uHeight;
        uniform vec3 uSnowColor;
        uniform vec3 uSnowShadow;
        uniform vec3 uRockColor;
        uniform vec3 uRockShadow;
        uniform vec3 uBaseApronColor;
        varying vec3 vLocalPos;
        varying vec3 vNormalW;

        void main() {
          float normY = clamp(vLocalPos.y / uHeight, 0.0, 1.0);
          float theta = atan(vLocalPos.z, vLocalPos.x);

          // Organic jagged snow tongues extending along volcanic gullies
          float snowRidge = 0.62
            + 0.068 * sin(theta * 7.0 + 0.35)
            + 0.042 * cos(theta * 13.0 - 0.9)
            + 0.022 * sin(theta * 21.0 + 1.2);
          float snowMask = smoothstep(snowRidge - 0.018, snowRidge + 0.018, normY);

          vec3 sunDir = normalize(vec3(-0.65, 0.55, 0.52));
          float ndotl = clamp(dot(normalize(vNormalW), sunDir), 0.0, 1.0);

          vec3 rock = mix(uRockShadow, uRockColor, 0.35 + 0.65 * ndotl);
          vec3 snow = mix(uSnowShadow, uSnowColor, 0.25 + 0.75 * ndotl);
          vec3 surface = mix(rock, snow, snowMask);

          // Dissolve lower foothills seamlessly by alpha into the spring horizon mist
          float apronBlend = 1.0 - smoothstep(0.22, 0.52, normY);
          vec3 col = mix(surface, uBaseApronColor, apronBlend * 0.55);
          float alpha = smoothstep(0.14, 0.42, normY);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    }),
  );

  const fuji = new THREE.Mesh(fujiGeo, fujiMat);
  // Anchor base below floorY so the wide volcanic skirt emerges cleanly from the earth
  fuji.position.set(x, floorY - 0.15, z);
  builder.group.add(fuji);

  // Subtle low mist wisp hugging only the distant foot without obscuring the apron
  const mistTex = createCanvasTex(builder, 256, 64, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 4, w * 0.5, h * 0.5, w * 0.48);
    grad.addColorStop(0, 'rgba(246, 232, 237, 0.34)');
    grad.addColorStop(0.55, 'rgba(242, 224, 230, 0.12)');
    grad.addColorStop(1, 'rgba(242, 224, 230, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });

  const mistMat = builder.mat(
    new THREE.SpriteMaterial({
      map: mistTex,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      fog: false,
    }),
  );

  const mistOffsets = [
    { dx: -1.4, dy: 0.32, dz: 1.6, sx: 6.2, sy: 0.75 },
    { dx: 1.6, dy: 0.42, dz: 1.7, sx: 5.4, sy: 0.68 },
  ];
  for (const m of mistOffsets) {
    const sprite = new THREE.Sprite(mistMat);
    sprite.position.set(x + m.dx, floorY + m.dy, z + m.dz);
    sprite.scale.set(m.sx, m.sy, 1);
    builder.group.add(sprite);
  }
}

/**
 * Adds lush extra instanced 5-petal cherry blossom clusters across an existing
 * sakura tree group so the canopy looks full and celebratory.
 */
function enrichSakuraCanopy(
  builder: DioramaBuilder,
  treeGroup: THREE.Group,
  seed: number,
): void {
  const petalShape = new THREE.Shape();
  for (let p = 0; p < 5; p++) {
    const a0 = (p / 5) * Math.PI * 2;
    const aMid = a0 + (Math.PI * 2) / 10;
    const rIn = 0.02;
    const rOut = 0.078;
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

  const blossomGeo = builder.geo(new THREE.ShapeGeometry(petalShape, 3));
  const blossomMat = builder.stdMat({
    color: '#ffffff',
    roughness: 0.7,
    side: THREE.DoubleSide,
  });

  const centers = [
    new THREE.Vector3(0.18, 1.88, 0.08),
    new THREE.Vector3(0.08, 2.34, 0.04),
    new THREE.Vector3(-0.42, 1.6, 0.18),
    new THREE.Vector3(-0.9, 1.88, 0.25),
    new THREE.Vector3(0.56, 1.84, 0.22),
    new THREE.Vector3(0.96, 2.02, 0.12),
    new THREE.Vector3(0.12, 2.12, -0.34),
    new THREE.Vector3(-0.18, 2.38, -0.62),
    new THREE.Vector3(-0.48, 1.94, -0.24),
    new THREE.Vector3(-0.62, 2.26, -0.38),
  ];

  const blossomsPerCenter = 24;
  const inst = new THREE.InstancedMesh(blossomGeo, blossomMat, centers.length * blossomsPerCenter);
  inst.castShadow = true;

  const palette = [
    new THREE.Color('#f8c2d0'),
    new THREE.Color('#fde2e9'),
    new THREE.Color('#ee9ab0'),
    new THREE.Color('#ffd6e1'),
    new THREE.Color('#fff0f4'),
  ];
  const rng = createRng(seed);
  const dummy = new THREE.Object3D();
  let idx = 0;

  for (const c of centers) {
    for (let k = 0; k < blossomsPerCenter; k++) {
      const theta = rng() * Math.PI * 2;
      const phi = Math.acos(2 * rng() - 1);
      const rad = 0.08 + Math.pow(rng(), 0.52) * 0.54;
      dummy.position.set(
        c.x + Math.sin(phi) * Math.cos(theta) * rad * 1.22,
        c.y + Math.cos(phi) * rad * 0.78,
        c.z + Math.sin(phi) * Math.sin(theta) * rad * 1.22,
      );
      dummy.rotation.set(
        (rng() - 0.5) * 2.4,
        rng() * Math.PI * 2,
        (rng() - 0.5) * 2.4,
      );
      dummy.scale.setScalar(1.05 + rng() * 0.78);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
      inst.setColorAt(idx, palette[idx % palette.length]);
      idx++;
    }
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  builder.trackDisposable(inst);
  treeGroup.add(inst);
}

/**
 * Builds a traditional red-lacquer arched wooden bridge (Taiko-bashi)
 * with brass giboshi finials spanning a stone-rimmed garden koi stream.
 */
function addHanamiBridgeAndPond(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  rotY: number,
): void {
  const g = new THREE.Group();
  g.position.set(x, floorY, z);
  g.rotation.y = rotY;

  // 1. Tranquil dark-jade reflection stream beneath the bridge
  const pondShape = new THREE.Shape();
  pondShape.moveTo(-1.05, -0.65);
  pondShape.bezierCurveTo(-0.4, -0.95, 0.4, -0.95, 1.05, -0.65);
  pondShape.bezierCurveTo(1.25, -0.2, 1.25, 0.25, 1.0, 0.68);
  pondShape.bezierCurveTo(0.35, 0.92, -0.45, 0.92, -1.02, 0.65);
  pondShape.bezierCurveTo(-1.26, 0.2, -1.25, -0.25, -1.05, -0.65);

  const pondTex = createCanvasTex(builder, 256, 256, (ctx, w, h) => {
    const rng = createRng(4109);
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 16, w * 0.5, h * 0.5, w * 0.5);
    grad.addColorStop(0, '#4f767c');
    grad.addColorStop(0.7, '#648b8e');
    grad.addColorStop(1, '#587066');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(235, 246, 245, 0.22)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      ctx.arc(
        w * (0.25 + rng() * 0.5),
        h * (0.25 + rng() * 0.5),
        10 + rng() * 24,
        0.2,
        Math.PI * 1.15,
      );
      ctx.stroke();
    }
    // Floating sakura petals on the water surface
    ctx.fillStyle = 'rgba(249, 210, 222, 0.78)';
    for (let i = 0; i < 22; i++) {
      ctx.beginPath();
      ctx.ellipse(rng() * w, rng() * h, 2.5, 1.6, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const pondGeo = builder.geo(new THREE.ShapeGeometry(pondShape, 24));
  pondGeo.rotateX(-Math.PI / 2);
  pondGeo.computeBoundingBox();
  if (pondGeo.boundingBox) {
    const bb = pondGeo.boundingBox;
    const pPos = pondGeo.attributes.position as THREE.BufferAttribute;
    const pUv = pondGeo.attributes.uv as THREE.BufferAttribute;
    const spanX = Math.max(0.001, bb.max.x - bb.min.x);
    const spanZ = Math.max(0.001, bb.max.z - bb.min.z);
    for (let i = 0; i < pPos.count; i++) {
      pUv.setXY(
        i,
        (pPos.getX(i) - bb.min.x) / spanX,
        (pPos.getZ(i) - bb.min.z) / spanZ,
      );
    }
    pUv.needsUpdate = true;
  }
  const pondMat = builder.stdMat({
    map: pondTex,
    roughness: 0.1,
    metalness: 0.32,
  });
  const pond = new THREE.Mesh(pondGeo, pondMat);
  pond.name = 'hanami-reflection-pond';
  pond.position.y = 0.012;
  pond.scale.set(0.95, 1, 1.35);
  pond.receiveShadow = true;
  g.add(pond);

  // Mossy river stones bordering the water edge
  const rockMat = builder.stdMat({ color: '#787773', roughness: 0.9 });
  const mossMat = builder.stdMat({ color: '#5c7f4d', roughness: 0.92 });
  const rockGeo = builder.geo(new THREE.DodecahedronGeometry(0.14, 1));
  const mossGeo = builder.geo(new THREE.SphereGeometry(0.09, 8, 6));
  const rng = createRng(9931);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    // Skip right where the bridge abutments sit along X axis
    if (Math.abs(Math.cos(a)) > 0.85) continue;
    const rx = Math.cos(a) * 1.06;
    const rz = Math.sin(a) * 1.12;
    const rock = new THREE.Mesh(rockGeo, rockMat);
    rock.position.set(rx, 0.035, rz);
    rock.scale.set(1.1 + rng() * 0.5, 0.52 + rng() * 0.25, 0.9 + rng() * 0.4);
    rock.rotation.set(rng() * 0.4, rng() * Math.PI, rng() * 0.4);
    rock.castShadow = true;
    rock.receiveShadow = true;
    g.add(rock);

    if (i % 2 === 0) {
      const m = new THREE.Mesh(mossGeo, mossMat);
      m.position.set(rx * 0.96, 0.075, rz * 0.96);
      m.scale.set(1.0, 0.35, 0.9);
      g.add(m);
    }
  }

  // 2. Arched Taiko-bashi Bridge
  const span = 2.46;
  const halfSpan = span * 0.5;
  const archHeight = 0.52;
  const deckHalfW = 0.37;
  const archY = (u: number): number => 0.08 + archHeight * (1 - u * u);

  const lacquerMat = builder.stdMat({
    color: '#b52b22',
    roughness: 0.28,
    metalness: 0.08,
  });
  const cedarTex = createCanvasTex(builder, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#6b4b38';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(42, 26, 18, 0.36)';
    ctx.lineWidth = 2;
    for (let y = 6; y < h; y += 10) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * 0.33, y + 2, w * 0.66, y - 2, w, y);
      ctx.stroke();
    }
  });
  const deckMat = builder.stdMat({ map: cedarTex, roughness: 0.82 });
  const brassMat = builder.stdMat({
    color: '#e0bf6a',
    roughness: 0.24,
    metalness: 0.78,
  });

  // Stone bridge abutments firmly grounded at both banks
  const abutGeo = builder.geo(new THREE.BoxGeometry(0.28, 0.16, deckHalfW * 2 + 0.18));
  for (const side of [-1, 1]) {
    const abut = new THREE.Mesh(abutGeo, rockMat);
    abut.position.set(side * (halfSpan - 0.04), 0.06, 0);
    abut.castShadow = true;
    abut.receiveShadow = true;
    g.add(abut);
  }

  // Twin curved vermilion arch beams via ExtrudeGeometry
  const beamShape = new THREE.Shape();
  const segs = 22;
  for (let i = 0; i <= segs; i++) {
    const u = -1 + (2 * i) / segs;
    const bx = u * halfSpan;
    const by = archY(u) + 0.035;
    if (i === 0) beamShape.moveTo(bx, by);
    else beamShape.lineTo(bx, by);
  }
  for (let i = segs; i >= 0; i--) {
    const u = -1 + (2 * i) / segs;
    const bx = u * halfSpan;
    const by = archY(u) - 0.065;
    beamShape.lineTo(bx, by);
  }
  beamShape.closePath();

  const beamGeo = builder.geo(
    new THREE.ExtrudeGeometry(beamShape, {
      depth: 0.065,
      bevelEnabled: true,
      bevelSize: 0.01,
      bevelThickness: 0.01,
      bevelSegments: 2,
    }),
  );
  beamGeo.translate(0, 0, -0.0325);

  for (const side of [-1, 1]) {
    const beam = new THREE.Mesh(beamGeo, lacquerMat);
    beam.position.z = side * (deckHalfW + 0.02);
    beam.castShadow = true;
    beam.receiveShadow = true;
    g.add(beam);
  }

  // Individual weathered cedar deck planks following the arch tangent
  const plankCount = 17;
  const plankGeo = builder.geo(new THREE.BoxGeometry(0.115, 0.038, deckHalfW * 2));
  for (let i = 0; i < plankCount; i++) {
    const u = -0.92 + (1.84 * i) / (plankCount - 1);
    const px = u * halfSpan;
    const py = archY(u) + 0.015;
    const slope = (-2 * archHeight * u) / halfSpan;
    const plank = new THREE.Mesh(plankGeo, deckMat);
    plank.position.set(px, py, 0);
    plank.rotation.z = Math.atan(slope);
    plank.castShadow = true;
    plank.receiveShadow = true;
    g.add(plank);
  }

  // Sculpted brass giboshi onion finial geometry (LatheGeometry)
  const giboshiPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.044, 0.0),
    new THREE.Vector2(0.036, 0.022),
    new THREE.Vector2(0.048, 0.045),
    new THREE.Vector2(0.034, 0.075),
    new THREE.Vector2(0.012, 0.102),
    new THREE.Vector2(0.0, 0.118),
  ];
  const giboshiGeo = builder.geo(new THREE.LatheGeometry(giboshiPts, 14));
  const postGeo = builder.geo(new THREE.BoxGeometry(0.068, 0.42, 0.068));

  const postUs = [-0.88, -0.3, 0.3, 0.88];
  for (const side of [-1, 1]) {
    const pz = side * (deckHalfW + 0.022);
    const topPts: THREE.Vector3[] = [];
    const midPts: THREE.Vector3[] = [];

    for (const u of postUs) {
      const px = u * halfSpan;
      const baseY = archY(u);
      const post = new THREE.Mesh(postGeo, lacquerMat);
      post.position.set(px, baseY + 0.2, pz);
      post.castShadow = true;
      g.add(post);

      const finial = new THREE.Mesh(giboshiGeo, brassMat);
      finial.position.set(px, baseY + 0.41, pz);
      g.add(finial);

      topPts.push(new THREE.Vector3(px, baseY + 0.38, pz));
      midPts.push(new THREE.Vector3(px, baseY + 0.21, pz));
    }

    // Extend ends slightly past outer posts
    topPts.unshift(new THREE.Vector3(-halfSpan * 0.98, archY(-0.98) + 0.36, pz));
    topPts.push(new THREE.Vector3(halfSpan * 0.98, archY(0.98) + 0.36, pz));
    midPts.unshift(new THREE.Vector3(-halfSpan * 0.94, archY(-0.94) + 0.19, pz));
    midPts.push(new THREE.Vector3(halfSpan * 0.94, archY(0.94) + 0.19, pz));

    const topRail = new THREE.Mesh(
      builder.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(topPts), 24, 0.028, 8, false)),
      lacquerMat,
    );
    topRail.castShadow = true;

    const midRail = new THREE.Mesh(
      builder.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(midPts), 24, 0.018, 6, false)),
      lacquerMat,
    );
    g.add(topRail, midRail);
  }

  builder.group.add(g);
}

/**
 * Builds a traditional Hanami picnic cloth mat with a turned ceramic matcha
 * bowl (filled with whisked green matcha), bamboo chasen whisk, dark-wood tray,
 * and black/vermilion lacquer jubako box with pink sakura mochi sweets.
 */
function addHanamiPicnicSet(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  rotY: number,
): void {
  const g = new THREE.Group();
  g.position.set(x, floorY, z);
  g.rotation.y = rotY;

  // 1. Woven indigo & rose-sakura cotton picnic mat
  const matTex = createCanvasTex(builder, 256, 256, (ctx, w, h) => {
    // Soft woven cream-indigo kasuri cloth
    ctx.fillStyle = '#e8dfd2';
    ctx.fillRect(0, 0, w, h);

    // Subtle warp/weft weave stripes
    ctx.fillStyle = 'rgba(61, 82, 114, 0.22)';
    for (let i = 0; i < w; i += 8) {
      ctx.fillRect(i, 0, 2, h);
    }
    ctx.fillStyle = 'rgba(61, 82, 114, 0.16)';
    for (let j = 0; j < h; j += 8) {
      ctx.fillRect(0, j, w, 2);
    }

    // Traditional indigo panel border + dusty rose sakura trim
    ctx.strokeStyle = '#384c6b';
    ctx.lineWidth = 24;
    ctx.strokeRect(12, 12, w - 24, h - 24);

    ctx.strokeStyle = '#cf6c7c';
    ctx.lineWidth = 6;
    ctx.strokeRect(27, 27, w - 54, h - 54);

    // Tiny woven sakura florets along corners
    ctx.fillStyle = '#f6c8d3';
    const corners = [
      [42, 42],
      [w - 42, 42],
      [42, h - 42],
      [w - 42, h - 42],
    ];
    for (const [cx, cy] of corners) {
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * 5, cy + Math.sin(a) * 5, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });

  const clothGeo = builder.geo(new THREE.BoxGeometry(1.16, 0.022, 0.9, 16, 1, 12));
  const cPos = clothGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < cPos.count; i++) {
    const vx = cPos.getX(i);
    const vy = cPos.getY(i);
    const vz = cPos.getZ(i);
    const ripple = 0.004 * Math.sin(vx * 7.2) * Math.cos(vz * 6.4);
    cPos.setY(i, vy + (vy > 0 ? ripple : 0));
  }
  clothGeo.computeVertexNormals();

  const clothMat = builder.stdMat({ map: matTex, roughness: 0.9 });
  const cloth = new THREE.Mesh(clothGeo, clothMat);
  cloth.position.y = 0.012;
  cloth.receiveShadow = true;
  cloth.castShadow = true;
  g.add(cloth);

  const matTopY = 0.024;

  // 2. Turned Ceramic Matcha Bowl (Chawan) with green tea surface inside
  const chawanTex = createCanvasTex(builder, 128, 128, (ctx, w, h) => {
    const rng = createRng(5521);
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#5a6e58');
    grad.addColorStop(0.5, '#465445');
    grad.addColorStop(1, '#586a54');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(235, 228, 210, 0.18)' : 'rgba(24, 30, 24, 0.22)';
      ctx.fillRect(rng() * w, rng() * h, 2, 2);
    }
    // Subtle organic glaze drips near rim
    ctx.fillStyle = 'rgba(130, 152, 120, 0.25)';
    for (let d = 0; d < 12; d++) {
      const dx = (d / 12) * w + rng() * 6;
      ctx.fillRect(dx, 0, 3 + rng() * 3, 18 + rng() * 26);
    }
  });
  const chawanMat = builder.stdMat({ map: chawanTex, roughness: 0.42 });

  const bowlPts = [
    new THREE.Vector2(0.0, 0.008),
    new THREE.Vector2(0.056, 0.008),
    new THREE.Vector2(0.058, 0.0),
    new THREE.Vector2(0.068, 0.0),
    new THREE.Vector2(0.072, 0.022),
    new THREE.Vector2(0.118, 0.062),
    new THREE.Vector2(0.124, 0.118),
    new THREE.Vector2(0.114, 0.126),
    new THREE.Vector2(0.104, 0.116),
    new THREE.Vector2(0.095, 0.042),
    new THREE.Vector2(0.0, 0.028),
  ];
  const bowl = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(bowlPts, 24)), chawanMat);
  bowl.position.set(-0.24, matTopY, 0.16);
  bowl.castShadow = true;
  bowl.receiveShadow = true;
  g.add(bowl);

  // Frothy whisked green matcha surface inside bowl
  const matchaTex = createCanvasTex(builder, 128, 128, (ctx, w, h) => {
    const rng = createRng(7712);
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 4, w * 0.5, h * 0.5, w * 0.5);
    grad.addColorStop(0, '#78b04c');
    grad.addColorStop(0.65, '#598d3a');
    grad.addColorStop(1, '#44702e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(182, 224, 134, 0.45)';
    for (let i = 0; i < 85; i++) {
      ctx.beginPath();
      ctx.arc(w * (0.2 + rng() * 0.6), h * (0.2 + rng() * 0.6), 1 + rng() * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  const teaDisc = new THREE.Mesh(
    builder.geo(new THREE.CircleGeometry(0.098, 20)),
    builder.stdMat({ map: matchaTex, roughness: 0.25 }),
  );
  teaDisc.rotation.x = -Math.PI / 2;
  teaDisc.position.set(-0.24, matTopY + 0.092, 0.16);
  g.add(teaDisc);

  // 3. Bamboo Tea Whisk (Chasen) resting beside the matcha bowl
  const whisk = new THREE.Group();
  whisk.position.set(-0.04, matTopY + 0.026, 0.25);
  whisk.rotation.set(Math.PI / 2 - 0.12, 0.35, -0.2);

  const bambooMat = builder.stdMat({ color: '#c9af76', roughness: 0.62 });
  const handlePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.02, 0.0),
    new THREE.Vector2(0.021, 0.028),
    new THREE.Vector2(0.024, 0.032),
    new THREE.Vector2(0.021, 0.038),
    new THREE.Vector2(0.022, 0.068),
    new THREE.Vector2(0.0, 0.068),
  ];
  const handle = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(handlePts, 14)), bambooMat);
  handle.castShadow = true;
  whisk.add(handle);

  const tineMat = builder.stdMat({ color: '#d9c38e', roughness: 0.58 });
  const tineCount = 14;
  for (let i = 0; i < tineCount; i++) {
    const a = (i / tineCount) * Math.PI * 2;
    const tinePts = [
      new THREE.Vector3(Math.cos(a) * 0.02, 0.066, Math.sin(a) * 0.02),
      new THREE.Vector3(Math.cos(a) * 0.034, 0.098, Math.sin(a) * 0.034),
      new THREE.Vector3(Math.cos(a) * 0.022, 0.128, Math.sin(a) * 0.022),
    ];
    const tine = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(tinePts, 0.0032, 0.0014, 8, 4)),
      tineMat,
    );
    whisk.add(tine);
  }
  g.add(whisk);

  // 4. Low Carved Dark-Wood Tray (Bon) with Lacquer Bento/Wagashi Box & Sakura Mochi
  const trayGroup = new THREE.Group();
  trayGroup.position.set(0.22, matTopY, -0.06);
  trayGroup.rotation.y = -0.18;

  const woodMat = builder.stdMat({ color: '#3b241a', roughness: 0.55 });
  const trayBase = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.52, 0.018, 0.36)), woodMat);
  trayBase.position.y = 0.009;
  trayBase.castShadow = true;
  trayBase.receiveShadow = true;
  trayGroup.add(trayBase);

  const railFB = builder.geo(new THREE.BoxGeometry(0.54, 0.032, 0.02));
  const railLR = builder.geo(new THREE.BoxGeometry(0.02, 0.032, 0.36));
  for (const s of [-1, 1]) {
    const rf = new THREE.Mesh(railFB, woodMat);
    rf.position.set(0, 0.016, s * 0.18);
    const rl = new THREE.Mesh(railLR, woodMat);
    rl.position.set(s * 0.26, 0.016, 0);
    trayGroup.add(rf, rl);
  }

  // Lacquer Jubako Bento / Wagashi Box (lower body + angled gold-sakura lid)
  const blackLacquer = builder.stdMat({ color: '#1b1416', roughness: 0.18, metalness: 0.08 });
  const redLacquer = builder.stdMat({ color: '#ad2e24', roughness: 0.22 });

  const boxOuter = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.26, 0.085, 0.22)), blackLacquer);
  boxOuter.position.set(-0.07, 0.06, 0.01);
  boxOuter.castShadow = true;
  trayGroup.add(boxOuter);

  const boxInner = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.23, 0.02, 0.19)), redLacquer);
  boxInner.position.set(-0.07, 0.098, 0.01);
  trayGroup.add(boxInner);

  const lidTex = createCanvasTex(builder, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#1b1416';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#d8b058';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    // Gold maki-e sakura blossoms
    ctx.fillStyle = '#e7c56e';
    const blooms = [
      [42, 46, 8],
      [78, 72, 10],
      [92, 40, 6],
    ];
    for (const [bx, by, br] of blooms) {
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(bx + Math.cos(a) * br, by + Math.sin(a) * br, br * 0.52, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
  const lidMat = builder.stdMat({ map: lidTex, roughness: 0.18, metalness: 0.12 });
  const lid = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.27, 0.022, 0.23)), lidMat);
  lid.position.set(0.135, 0.068, 0.01);
  lid.rotation.set(0, 0.12, -0.36);
  lid.castShadow = true;
  trayGroup.add(lid);

  // Pink Sakura Mochi sweets nestled inside the open lacquer box
  const mochiMat = builder.stdMat({ color: '#f3adc0', roughness: 0.45 });
  const leafBandMat = builder.stdMat({ color: '#4d7341', roughness: 0.65 });
  const mochiGeo = builder.geo(new THREE.SphereGeometry(0.032, 12, 10));
  const leafBandGeo = builder.geo(new THREE.CylinderGeometry(0.034, 0.034, 0.024, 12, 1, true));

  const mochiSpots = [
    [-0.12, -0.02],
    [-0.03, -0.02],
    [-0.075, 0.048],
  ];
  for (const [mx, mz] of mochiSpots) {
    const sweet = new THREE.Mesh(mochiGeo, mochiMat);
    sweet.scale.set(1.15, 0.72, 0.92);
    sweet.position.set(mx, 0.122, mz);
    const wrap = new THREE.Mesh(leafBandGeo, leafBandMat);
    wrap.position.set(mx, 0.118, mz);
    trayGroup.add(sweet, wrap);
  }

  // Small ceramic Yunomi teacup on a carved wooden coaster (chataku) beside the bowl
  const coaster = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.056, 0.048, 0.01, 16)),
    woodMat,
  );
  coaster.position.set(-0.24, matTopY + 0.005, -0.15);
  coaster.castShadow = true;
  g.add(coaster);

  const cupPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.032, 0),
    new THREE.Vector2(0.04, 0.048),
    new THREE.Vector2(0.036, 0.076),
    new THREE.Vector2(0.031, 0.076),
    new THREE.Vector2(0.028, 0.02),
    new THREE.Vector2(0, 0.02),
  ];
  const cup = new THREE.Mesh(
    builder.geo(new THREE.LatheGeometry(cupPts, 14)),
    builder.stdMat({ color: '#e6dfd4', roughness: 0.4 }),
  );
  cup.position.set(-0.24, matTopY + 0.01, -0.15);
  cup.castShadow = true;
  g.add(cup);

  const sencha = new THREE.Mesh(
    builder.geo(new THREE.CircleGeometry(0.031, 14)),
    builder.stdMat({ color: '#9ab86a', roughness: 0.18 }),
  );
  sencha.rotation.x = -Math.PI / 2;
  sencha.position.set(-0.24, matTopY + 0.068, -0.15);
  g.add(sencha);

  g.add(trayGroup);
  builder.group.add(g);
}

/**
 * Adds a compact swaying clump of segmented green bamboo stalks & lance leaves
 * beside the stone lantern in the Hanami garden.
 */
function addBambooAccent(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
): void {
  const cluster = new THREE.Group();
  cluster.position.set(x, floorY, z);

  const culmMat = builder.stdMat({ color: '#6b8c4e', roughness: 0.45 });
  const nodeMat = builder.stdMat({ color: '#455c31', roughness: 0.65 });
  const leafMat = builder.stdMat({
    color: '#6d994e',
    roughness: 0.65,
    side: THREE.DoubleSide,
  });

  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.026, 0.09, 0, 0.22);
  leafShape.quadraticCurveTo(-0.026, 0.09, 0, 0);
  const leafGeo = builder.geo(new THREE.ShapeGeometry(leafShape, 4));
  const nodeGeo = builder.geo(new THREE.TorusGeometry(0.034, 0.008, 6, 12));

  const stalks = [
    { dx: 0, dz: 0, h: 1.55, leanX: -0.05, leanZ: 0.04, r: 0.032 },
    { dx: 0.14, dz: -0.1, h: 1.85, leanX: 0.07, leanZ: -0.05, r: 0.036 },
    { dx: -0.11, dz: -0.08, h: 1.25, leanX: -0.08, leanZ: -0.03, r: 0.026 },
  ];

  const rng = createRng(6311);
  for (const st of stalks) {
    const stalkGroup = new THREE.Group();
    stalkGroup.position.set(st.dx, 0, st.dz);

    const pts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(st.leanX * 0.4, st.h * 0.5, st.leanZ * 0.4),
      new THREE.Vector3(st.leanX, st.h, st.leanZ),
    ];
    const culm = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(pts, st.r, st.r * 0.68, 12, 8)),
      culmMat,
    );
    culm.castShadow = true;
    stalkGroup.add(culm);

    for (let n = 1; n <= 4; n++) {
      const t = n * 0.22;
      const node = new THREE.Mesh(nodeGeo, nodeMat);
      node.position.set(st.leanX * t, st.h * t, st.leanZ * t);
      node.rotation.x = Math.PI / 2;
      node.scale.setScalar(st.r / 0.034);
      stalkGroup.add(node);

      if (n >= 2) {
        for (let k = 0; k < 3; k++) {
          const a = rng() * Math.PI * 2;
          const leaf = new THREE.Mesh(leafGeo, leafMat);
          leaf.position.set(st.leanX * t, st.h * t, st.leanZ * t);
          leaf.rotation.order = 'YXZ';
          leaf.rotation.set(0.85 + rng() * 0.5, a, (rng() - 0.5) * 0.35);
          stalkGroup.add(leaf);
        }
      }
    }

    builder.swayingObjects.push({
      mesh: stalkGroup,
      phase: st.dx * 5 + x,
      amp: 0.028,
    });
    cluster.add(stalkGroup);
  }

  builder.group.add(cluster);
}

/**
 * Builds instanced 5-petal sakura blossoms resting across the garden ground.
 */
function addFallenSakuraPetals(
  builder: DioramaBuilder,
  floorY: number,
): void {
  const petalShape = new THREE.Shape();
  for (let p = 0; p < 5; p++) {
    const a0 = (p / 5) * Math.PI * 2;
    const aMid = a0 + (Math.PI * 2) / 10;
    const rIn = 0.012;
    const rOut = 0.048;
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

  const geo = builder.geo(new THREE.ShapeGeometry(petalShape, 3));
  geo.rotateX(-Math.PI / 2);
  const mat = builder.stdMat({
    color: '#ffffff',
    roughness: 0.72,
    side: THREE.DoubleSide,
  });

  const rng = createRng(202504);
  const placements: { x: number; z: number; scale: number; ry: number; rx: number; rz: number }[] = [];

  for (let attempt = 0; attempt < 900 && placements.length < 280; attempt++) {
    const angle = rng() * Math.PI * 2;
    const rad = 2.25 + Math.pow(rng(), 0.75) * 5.2;
    const x = Math.cos(angle) * rad;
    const z = Math.sin(angle) * rad;
    if (!isClearOfCorridor(x, z, 2.2)) continue;
    // Avoid overlapping the pond area under the bridge
    if (Math.hypot(x + 3.25, z + 3.85) < 1.25) continue;

    placements.push({
      x,
      z,
      scale: 0.7 + rng() * 0.75,
      ry: rng() * Math.PI * 2,
      rx: (rng() - 0.5) * 0.22,
      rz: (rng() - 0.5) * 0.22,
    });
  }

  const inst = new THREE.InstancedMesh(geo, mat, placements.length);
  inst.receiveShadow = true;
  const palette = [
    new THREE.Color('#f7c6d2'),
    new THREE.Color('#fde6ec'),
    new THREE.Color('#f0a6b9'),
    new THREE.Color('#ffeef2'),
  ];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < placements.length; i++) {
    const p = placements[i];
    dummy.position.set(p.x, floorY + 0.016, p.z);
    dummy.rotation.set(p.rx, p.ry, p.rz);
    dummy.scale.setScalar(p.scale);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    inst.setColorAt(i, palette[i % palette.length]);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  builder.trackDisposable(inst);
  builder.group.add(inst);
}

/**
 * Builds a single folded 3D ovate leaf blade geometry with a raised midrib
 * crease and tapered tip so tree canopies read as rich layered foliage.
 */
function createLeafBladeGeometry(builder: DioramaBuilder, length = 0.16, width = 0.085): THREE.BufferGeometry {
  const positions = new Float32Array([
    0, 0, 0,                     // 0: stem petiole base
    -width * 0.5, 0.018, length * 0.38,  // 1: left mid
    0, 0.008, length * 0.45,     // 2: midrib center
    width * 0.5, 0.018, length * 0.38,   // 3: right mid
    0, -0.016, length,           // 4: drooping leaf tip
  ]);
  const indices = [
    0, 1, 2,
    0, 2, 3,
    1, 4, 2,
    2, 4, 3,
  ];
  const geo = builder.geo(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sculpted forest sapling / young Birch or Oak tree using curved
 * tapered bark trunks/boughs and hundreds of instanced leaf blades.
 */
function addLeafyCanopyTree(
  builder: DioramaBuilder,
  x: number,
  floorY: number,
  z: number,
  scale: number,
  kind: 'birch' | 'oak',
  seed: number,
): void {
  const tree = new THREE.Group();
  tree.position.set(x, floorY, z);
  tree.scale.setScalar(scale);

  const rng = createRng(seed);
  const barkTex = createCanvasTex(
    builder,
    128,
    256,
    (ctx, w, h) => {
      if (kind === 'birch') {
        ctx.fillStyle = '#e7e2d7';
        ctx.fillRect(0, 0, w, h);
        // Characteristic horizontal dark lenticels & bark scars
        for (let i = 0; i < 65; i++) {
          ctx.fillStyle = i % 5 === 0 ? '#4d4640' : '#736c64';
          ctx.globalAlpha = i % 5 === 0 ? 0.65 : 0.35;
          ctx.fillRect(rng() * w, rng() * h, 10 + rng() * 34, 1.5 + rng() * 3);
        }
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = '#4e3c2f';
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 85; i++) {
          ctx.fillStyle = i % 3 === 0 ? '#312319' : '#65503f';
          ctx.globalAlpha = 0.32;
          ctx.fillRect(rng() * w, rng() * h, 2 + rng() * 3.5, 18 + rng() * 42);
        }
        ctx.globalAlpha = 1;
      }
    },
    [1, 2],
  );
  const barkMat = builder.stdMat({ map: barkTex, roughness: 0.9 });

  // Grounded root flares
  for (let r = 0; r < 4; r++) {
    const a = (r / 4) * Math.PI * 2 + rng() * 0.5;
    const rootPts = [
      new THREE.Vector3(Math.cos(a) * 0.06, 0.22, Math.sin(a) * 0.06),
      new THREE.Vector3(Math.cos(a) * 0.3, 0.02, Math.sin(a) * 0.3),
    ];
    const root = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(rootPts, 0.075, 0.022, 7, 6)),
      barkMat,
    );
    root.castShadow = true;
    tree.add(root);
  }

  const trunkPts =
    kind === 'birch'
      ? [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0.06, 0.78, -0.04),
          new THREE.Vector3(-0.04, 1.62, 0.05),
          new THREE.Vector3(0.05, 2.38, -0.02),
        ]
      : [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(-0.08, 0.66, 0.05),
          new THREE.Vector3(0.09, 1.38, -0.06),
          new THREE.Vector3(0.02, 2.02, 0.04),
        ];

  const trunk = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        trunkPts,
        kind === 'birch' ? 0.145 : 0.185,
        kind === 'birch' ? 0.055 : 0.072,
        14,
        10,
      ),
    ),
    barkMat,
  );
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  const boughs = [
    [
      new THREE.Vector3(0.02, 1.28, 0.02),
      new THREE.Vector3(0.45, 1.68, 0.24),
      new THREE.Vector3(0.84, 2.02, 0.36),
    ],
    [
      new THREE.Vector3(-0.02, 1.44, 0.0),
      new THREE.Vector3(-0.46, 1.85, -0.18),
      new THREE.Vector3(-0.88, 2.18, -0.12),
    ],
    [
      new THREE.Vector3(0.03, 1.72, -0.01),
      new THREE.Vector3(0.32, 2.18, -0.34),
      new THREE.Vector3(0.58, 2.54, -0.52),
    ],
    [
      new THREE.Vector3(-0.02, 1.88, 0.03),
      new THREE.Vector3(-0.26, 2.34, 0.36),
      new THREE.Vector3(-0.48, 2.68, 0.56),
    ],
    [
      new THREE.Vector3(0.03, 2.08, 0.0),
      new THREE.Vector3(0.14, 2.58, 0.12),
      new THREE.Vector3(-0.08, 2.94, -0.14),
    ],
  ];

  const canopyCenters: THREE.Vector3[] = [];
  for (const pts of boughs) {
    const bough = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(pts, 0.068, 0.018, 10, 7)),
      barkMat,
    );
    bough.castShadow = true;
    tree.add(bough);
    canopyCenters.push(pts[1].clone(), pts[2].clone());
  }
  canopyCenters.push(
    new THREE.Vector3(0.05, 2.52, 0.02),
    new THREE.Vector3(-0.18, 2.75, 0.08),
  );

  const leafGeo = createLeafBladeGeometry(
    builder,
    kind === 'birch' ? 0.15 : 0.18,
    kind === 'birch' ? 0.085 : 0.105,
  );
  const leafMat = builder.stdMat({
    color: '#ffffff',
    roughness: 0.68,
    side: THREE.DoubleSide,
  });

  const leavesPerCenter = 28;
  const totalLeaves = canopyCenters.length * leavesPerCenter;
  const inst = new THREE.InstancedMesh(leafGeo, leafMat, totalLeaves);
  inst.castShadow = true;
  inst.receiveShadow = true;

  const palette =
    kind === 'birch'
      ? [
          new THREE.Color('#8ac25e'),
          new THREE.Color('#6ca84d'),
          new THREE.Color('#a4d472'),
          new THREE.Color('#528a3f'),
        ]
      : [
          new THREE.Color('#4f8c44'),
          new THREE.Color('#3b7338'),
          new THREE.Color('#6aa854'),
          new THREE.Color('#83b862'),
        ];

  const dummy = new THREE.Object3D();
  let idx = 0;
  for (const c of canopyCenters) {
    for (let k = 0; k < leavesPerCenter; k++) {
      const theta = rng() * Math.PI * 2;
      const phi = Math.acos(2 * rng() - 1);
      const rad = 0.08 + Math.pow(rng(), 0.55) * 0.48;
      dummy.position.set(
        c.x + Math.sin(phi) * Math.cos(theta) * rad * 1.15,
        c.y + Math.cos(phi) * rad * 0.78,
        c.z + Math.sin(phi) * Math.sin(theta) * rad * 1.15,
      );
      dummy.rotation.set(
        (rng() - 0.5) * 1.6,
        theta + (rng() - 0.5) * 1.2,
        (rng() - 0.5) * 1.2,
      );
      dummy.scale.setScalar(0.85 + rng() * 0.72);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
      inst.setColorAt(idx, palette[idx % palette.length]);
      idx++;
    }
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  builder.trackDisposable(inst);
  tree.add(inst);

  builder.swayingObjects.push({
    mesh: tree,
    phase: x * 0.9 + z * 0.7,
    amp: 0.013,
  });
  builder.group.add(tree);
}

/**
 * Builds an arched curved grass blade geometry with a subtle V-fold spine
 * and a pinnate multi-leaflet fern frond geometry, instanced densely across
 * the sunlit Earth Day meadow clearing.
 */
function addDenseGrassAndFerns(
  builder: DioramaBuilder,
  floorY: number,
): void {
  // 1. Curved tapered meadow grass blade (4 segments along Y with graceful forward arch)
  const gPos: number[] = [];
  const gIdx: number[] = [];
  const segs = 4;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const w = 0.022 * (1 - t * 0.88);
    const y = t * 0.34;
    const z = t * t * 0.13;
    const fold = (1 - t) * 0.005;
    gPos.push(-w, y, z);
    gPos.push(0, y, z + fold);
    gPos.push(w, y, z);
  }
  for (let i = 0; i < segs; i++) {
    const r0 = i * 3;
    const r1 = (i + 1) * 3;
    gIdx.push(r0, r1, r0 + 1, r0 + 1, r1, r1 + 1);
    gIdx.push(r0 + 1, r1 + 1, r0 + 2, r0 + 2, r1 + 1, r1 + 2);
  }
  const grassGeo = builder.geo(new THREE.BufferGeometry());
  grassGeo.setAttribute('position', new THREE.Float32BufferAttribute(gPos, 3));
  grassGeo.setIndex(gIdx);
  grassGeo.computeVertexNormals();

  const grassMat = builder.stdMat({
    color: '#ffffff',
    roughness: 0.72,
    side: THREE.DoubleSide,
  });

  const rng = createRng(4222025);
  const tuftCenters: { x: number; z: number; scale: number }[] = [];

  // Tight natural ring of meadow tufts hugging the outer plinth border (outside front corridor)
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const r = 2.18 + rng() * 0.32;
    const tx = Math.cos(a) * r;
    const tz = Math.sin(a) * r;
    if (isClearOfCorridor(tx, tz, 2.15)) {
      tuftCenters.push({ x: tx, z: tz, scale: 0.85 + rng() * 0.4 });
    }
  }
  // Midground meadow scatter
  for (let attempt = 0; attempt < 260 && tuftCenters.length < 72; attempt++) {
    const a = rng() * Math.PI * 2;
    const r = 2.4 + Math.pow(rng(), 0.72) * 5.2;
    const tx = Math.cos(a) * r;
    const tz = Math.sin(a) * r;
    if (!isClearOfCorridor(tx, tz, 2.15)) continue;
    tuftCenters.push({ x: tx, z: tz, scale: 0.8 + rng() * 0.6 });
  }

  const bladesPerTuft = 6;
  const totalBlades = tuftCenters.length * bladesPerTuft;
  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, totalBlades);
  grassInst.castShadow = true;
  grassInst.receiveShadow = true;

  const grassPalette = [
    new THREE.Color('#6aa14f'),
    new THREE.Color('#86b860'),
    new THREE.Color('#4c8241'),
    new THREE.Color('#9ec970'),
  ];
  const dummy = new THREE.Object3D();
  dummy.rotation.order = 'YXZ';
  let gCount = 0;
  for (const tc of tuftCenters) {
    for (let b = 0; b < bladesPerTuft; b++) {
      const a = (b / bladesPerTuft) * Math.PI * 2 + (rng() - 0.5) * 0.6;
      const spread = 0.02 + rng() * 0.055;
      dummy.position.set(
        tc.x + Math.cos(a) * spread,
        floorY - 0.01,
        tc.z + Math.sin(a) * spread,
      );
      dummy.rotation.set(0.15 + rng() * 0.35, a, (rng() - 0.5) * 0.25);
      dummy.scale.set(
        tc.scale * (0.85 + rng() * 0.3),
        tc.scale * (0.75 + rng() * 0.55),
        tc.scale,
      );
      dummy.updateMatrix();
      grassInst.setMatrixAt(gCount, dummy.matrix);
      grassInst.setColorAt(gCount, grassPalette[gCount % grassPalette.length]);
      gCount++;
    }
  }
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  builder.trackDisposable(grassInst);
  builder.group.add(grassInst);

  // 2. Sculpted Pinnate Arching Fern Fronds
  const fPos: number[] = [];
  const fIdx: number[] = [];
  const pinnaPairs = 10;
  let vBase = 0;

  for (let p = 0; p < pinnaPairs; p++) {
    const t0 = p / pinnaPairs;
    const t1 = (p + 0.85) / pinnaPairs;
    const tm = (t0 + t1) * 0.5;
    const y0 = t0 * 0.32 - t0 * t0 * 0.08;
    const z0 = t0 * 0.56;
    const y1 = t1 * 0.32 - t1 * t1 * 0.08;
    const z1 = t1 * 0.56;
    const ym = tm * 0.32 - tm * tm * 0.08;
    const zm = tm * 0.56;
    const span = 0.135 * Math.sin(Math.pow(tm, 0.7) * Math.PI * 0.94 + 0.15);

    // Central spine + left pinna + right pinna
    fPos.push(
      0, y0, z0,
      -span, ym - 0.015, zm + 0.018,
      0, y1, z1,
      span, ym - 0.015, zm + 0.018,
    );
    fIdx.push(vBase, vBase + 1, vBase + 2);
    fIdx.push(vBase, vBase + 2, vBase + 3);
    vBase += 4;
  }

  const fernGeo = builder.geo(new THREE.BufferGeometry());
  fernGeo.setAttribute('position', new THREE.Float32BufferAttribute(fPos, 3));
  fernGeo.setIndex(fIdx);
  fernGeo.computeVertexNormals();

  const fernMat = builder.stdMat({
    color: '#ffffff',
    roughness: 0.68,
    side: THREE.DoubleSide,
  });

  const fernCrowns = [
    { x: -2.3, z: -0.65, s: 1.0 },
    { x: -2.45, z: 0.15, s: 0.92 },
    { x: -3.25, z: 1.25, s: 1.08 },
    { x: -3.65, z: -1.15, s: 1.15 },
    { x: -4.2, z: -2.15, s: 1.18 },
    { x: -2.25, z: -2.25, s: 1.05 },
    { x: 2.35, z: -1.25, s: 1.02 },
    { x: 3.35, z: -0.95, s: 0.95 },
    { x: 3.75, z: -2.05, s: 1.15 },
    { x: 4.35, z: -1.45, s: 1.12 },
    { x: 2.55, z: 1.4, s: 0.9 },
    { x: 3.5, z: 0.85, s: 1.04 },
    { x: -1.35, z: -2.65, s: 0.96 },
    { x: 1.15, z: -2.75, s: 0.98 },
    { x: -3.9, z: 0.15, s: 1.06 },
    { x: 4.85, z: 0.2, s: 1.02 },
    { x: -4.65, z: -3.9, s: 1.2 },
    { x: 3.75, z: -4.2, s: 1.18 },
    { x: -2.6, z: 2.35, s: 0.92 },
    { x: 2.95, z: 2.2, s: 0.94 },
  ];

  const frondsPerCrown = 8;
  const fernInst = new THREE.InstancedMesh(fernGeo, fernMat, fernCrowns.length * frondsPerCrown);
  fernInst.castShadow = true;
  fernInst.receiveShadow = true;

  const fernPalette = [
    new THREE.Color('#4a8742'),
    new THREE.Color('#5f9c4f'),
    new THREE.Color('#3b7338'),
    new THREE.Color('#74b05c'),
  ];

  let fCount = 0;
  for (const crown of fernCrowns) {
    for (let f = 0; f < frondsPerCrown; f++) {
      const a = (f / frondsPerCrown) * Math.PI * 2 + rng() * 0.35;
      const innerRing = f % 2 === 0;
      dummy.position.set(crown.x, floorY + 0.01, crown.z);
      dummy.rotation.set(
        innerRing ? -0.32 - rng() * 0.18 : 0.05 + rng() * 0.2,
        a,
        (rng() - 0.5) * 0.14,
      );
      const fs = crown.s * (innerRing ? 0.78 : 1.02) * (0.85 + rng() * 0.3);
      dummy.scale.setScalar(fs);
      dummy.updateMatrix();
      fernInst.setMatrixAt(fCount, dummy.matrix);
      fernInst.setColorAt(fCount, fernPalette[fCount % fernPalette.length]);
      fCount++;
    }
  }
  fernInst.instanceMatrix.needsUpdate = true;
  if (fernInst.instanceColor) fernInst.instanceColor.needsUpdate = true;
  builder.trackDisposable(fernInst);
  builder.group.add(fernInst);
}

/**
 * Builds sculpted wildflower patches featuring slender-stemmed white & gold
 * oxeye daisies and lavender clover blooms with basal leaves.
 */
function addWildflowerPatches(
  builder: DioramaBuilder,
  floorY: number,
): void {
  const stemMat = builder.stdMat({ color: '#4d8242', roughness: 0.76 });
  const whitePetalMat = builder.stdMat({
    color: '#fdfbf4',
    roughness: 0.45,
    side: THREE.DoubleSide,
  });
  const goldCenterMat = builder.stdMat({ color: '#eab032', roughness: 0.62 });
  const cloverHeadMat = builder.stdMat({ color: '#9780cf', roughness: 0.68 });
  const cloverLeafMat = builder.stdMat({
    color: '#467a3e',
    roughness: 0.72,
    side: THREE.DoubleSide,
  });

  // 12-petal sculpted daisy corolla geometry
  const daisyShape = new THREE.Shape();
  const petals = 12;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    const aNext = ((i + 0.7) / petals) * Math.PI * 2;
    const rIn = 0.022;
    const rOut = 0.072;
    const x0 = Math.cos(a) * rIn;
    const y0 = Math.sin(a) * rIn;
    const cx = Math.cos((a + aNext) * 0.5) * rOut;
    const cy = Math.sin((a + aNext) * 0.5) * rOut;
    const x1 = Math.cos(aNext) * rIn;
    const y1 = Math.sin(aNext) * rIn;
    if (i === 0) daisyShape.moveTo(x0, y0);
    else daisyShape.lineTo(x0, y0);
    daisyShape.quadraticCurveTo(cx, cy, x1, y1);
  }
  daisyShape.closePath();

  const daisyCorollaGeo = builder.geo(new THREE.ShapeGeometry(daisyShape, 2));
  daisyCorollaGeo.rotateX(-Math.PI / 2);
  const goldDiscGeo = builder.geo(new THREE.SphereGeometry(0.024, 10, 8));
  const leafGeo = createLeafBladeGeometry(builder, 0.085, 0.042);
  const floretGeo = builder.geo(new THREE.SphereGeometry(0.017, 7, 6));

  const patches = [
    { cx: -2.28, cz: 1.88, count: 6 },
    { cx: 2.32, cz: 1.72, count: 6 },
    { cx: 3.18, cz: 0.38, count: 5 },
    { cx: -3.48, cz: -0.35, count: 5 },
    { cx: 2.05, cz: -1.65, count: 4 },
  ];

  const rng = createRng(8088);
  for (const patch of patches) {
    const patchGroup = new THREE.Group();
    patchGroup.position.set(patch.cx, floorY, patch.cz);

    for (let i = 0; i < patch.count; i++) {
      const a = rng() * Math.PI * 2;
      const rad = rng() * 0.34;
      const fx = Math.cos(a) * rad;
      const fz = Math.sin(a) * rad;
      const h = 0.22 + rng() * 0.16;
      const leanX = (rng() - 0.5) * 0.09;
      const leanZ = (rng() - 0.5) * 0.09;

      const flower = new THREE.Group();
      flower.position.set(fx, 0, fz);

      const stemPts = [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(leanX * 0.4, h * 0.52, leanZ * 0.4),
        new THREE.Vector3(leanX, h, leanZ),
      ];
      const stem = new THREE.Mesh(
        builder.geo(createTaperedTubeGeometry(stemPts, 0.008, 0.0045, 7, 5)),
        stemMat,
      );
      flower.add(stem);

      // Basal leaves
      for (let l = 0; l < 2; l++) {
        const lf = new THREE.Mesh(leafGeo, cloverLeafMat);
        lf.position.y = 0.025;
        lf.rotation.set(-0.35, a + l * 2.2, 0);
        flower.add(lf);
      }

      if (i % 2 === 0) {
        // Oxeye Daisy
        const head = new THREE.Group();
        head.position.set(leanX, h, leanZ);
        head.rotation.set(leanZ * 1.6, rng() * Math.PI, -leanX * 1.6);

        const petalsMesh = new THREE.Mesh(daisyCorollaGeo, whitePetalMat);
        const disc = new THREE.Mesh(goldDiscGeo, goldCenterMat);
        disc.scale.set(1, 0.55, 1);
        disc.position.y = 0.005;
        head.add(petalsMesh, disc);
        flower.add(head);
      } else {
        // Lavender Clover cluster head
        const head = new THREE.Group();
        head.position.set(leanX, h, leanZ);
        for (let f = 0; f < 7; f++) {
          const fa = (f / 6) * Math.PI * 2;
          const fr = f === 6 ? 0 : 0.02;
          const fy = f === 6 ? 0.022 : (f % 2) * 0.012;
          const fl = new THREE.Mesh(floretGeo, cloverHeadMat);
          fl.position.set(Math.cos(fa) * fr, fy, Math.sin(fa) * fr);
          fl.scale.set(0.9, 1.25, 0.9);
          head.add(fl);
        }
        flower.add(head);
      }

      patchGroup.add(flower);
    }

    builder.swayingObjects.push({
      mesh: patchGroup,
      phase: patch.cx * 1.4 + patch.cz,
      amp: 0.032,
    });
    builder.group.add(patchGroup);
  }
}

/**
 * Builds a mossy weathered fallen log with concentric heartwood end rings,
 * tiered shelf/bracket mushrooms, tiny ground toadstools, and curling fern shoots.
 */
function addFallenLogWithMushrooms(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  rotY: number,
): void {
  const g = new THREE.Group();
  g.position.set(x, floorY, z);
  g.rotation.y = rotY;

  const barkTex = createCanvasTex(
    builder,
    128,
    256,
    (ctx, w, h) => {
      const rng = createRng(3344);
      ctx.fillStyle = '#523d2f';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 110; i++) {
        ctx.fillStyle = i % 3 === 0 ? '#33241b' : '#6e5745';
        ctx.globalAlpha = 0.34;
        ctx.fillRect(rng() * w, rng() * h, 2 + rng() * 3, 20 + rng() * 48);
      }
      ctx.globalAlpha = 1;
    },
    [2, 2],
  );
  const heartwoodTex = createCanvasTex(builder, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#bd9a6c';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#8b6842';
    ctx.lineWidth = 2;
    for (let r = 8; r < 58; r += 7) {
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  });

  const barkMat = builder.stdMat({ map: barkTex, roughness: 0.94 });
  const heartMat = builder.stdMat({ map: heartwoodTex, roughness: 0.85 });
  const mossMat = builder.stdMat({ color: '#5b8a49', roughness: 0.94 });

  // Main curved log resting solidly on the mossy floor
  const logPts = [
    new THREE.Vector3(-0.78, 0.16, 0.04),
    new THREE.Vector3(-0.22, 0.145, -0.03),
    new THREE.Vector3(0.32, 0.135, 0.02),
    new THREE.Vector3(0.78, 0.115, 0.06),
  ];
  const mainLog = new THREE.Mesh(
    builder.geo(createTaperedTubeGeometry(logPts, 0.175, 0.128, 18, 12)),
    barkMat,
  );
  mainLog.castShadow = true;
  mainLog.receiveShadow = true;
  g.add(mainLog);

  // Cut tree-ring end caps closing both ends cleanly
  const leftCap = new THREE.Mesh(builder.geo(new THREE.CircleGeometry(0.17, 14)), heartMat);
  leftCap.position.set(-0.78, 0.16, 0.04);
  leftCap.rotation.y = -Math.PI / 2 - 0.12;
  const rightCap = new THREE.Mesh(builder.geo(new THREE.CircleGeometry(0.124, 14)), heartMat);
  rightCap.position.set(0.78, 0.115, 0.06);
  rightCap.rotation.y = Math.PI / 2 + 0.08;
  g.add(leftCap, rightCap);

  // Snapped side limb stub
  const stubPts = [
    new THREE.Vector3(-0.18, 0.18, -0.03),
    new THREE.Vector3(-0.28, 0.34, -0.14),
    new THREE.Vector3(-0.34, 0.44, -0.2),
  ];
  const stub = new THREE.Mesh(
    builder.geo(createTaperedTubeGeometry(stubPts, 0.078, 0.052, 8, 8)),
    barkMat,
  );
  stub.castShadow = true;
  g.add(stub);

  // Velvety moss cushions draped over the log & base seam
  const mossGeo = builder.geo(new THREE.SphereGeometry(0.12, 10, 8));
  const mossSpots = [
    { px: -0.45, py: 0.29, pz: 0.01, sx: 1.5, sy: 0.35, sz: 0.85 },
    { px: -0.05, py: 0.27, pz: -0.01, sx: 1.7, sy: 0.32, sz: 0.9 },
    { px: 0.38, py: 0.24, pz: 0.04, sx: 1.35, sy: 0.3, sz: 0.78 },
    { px: -0.52, py: 0.025, pz: 0.16, sx: 1.4, sy: 0.3, sz: 0.9 },
    { px: 0.15, py: 0.025, pz: 0.14, sx: 1.6, sy: 0.3, sz: 0.95 },
  ];
  for (const ms of mossSpots) {
    const m = new THREE.Mesh(mossGeo, mossMat);
    m.position.set(ms.px, ms.py, ms.pz);
    m.scale.set(ms.sx, ms.sy, ms.sz);
    m.receiveShadow = true;
    g.add(m);
  }

  // Tiered scalloped shelf / bracket mushrooms sprouting from the front log bark
  const shelfShape = new THREE.Shape();
  shelfShape.moveTo(-0.06, 0);
  shelfShape.bezierCurveTo(-0.09, 0.06, -0.04, 0.11, 0, 0.115);
  shelfShape.bezierCurveTo(0.04, 0.11, 0.09, 0.06, 0.06, 0);
  shelfShape.closePath();

  const shelfGeo = builder.geo(
    new THREE.ExtrudeGeometry(shelfShape, {
      depth: 0.014,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.004,
      bevelSegments: 2,
    }),
  );
  shelfGeo.rotateX(Math.PI / 2);
  shelfGeo.computeBoundingBox();
  if (shelfGeo.boundingBox) {
    const bb = shelfGeo.boundingBox;
    const sPos = shelfGeo.attributes.position as THREE.BufferAttribute;
    const sUv = shelfGeo.attributes.uv as THREE.BufferAttribute;
    const spanX = Math.max(0.001, bb.max.x - bb.min.x);
    const spanZ = Math.max(0.001, bb.max.z - bb.min.z);
    for (let i = 0; i < sPos.count; i++) {
      sUv.setXY(
        i,
        (sPos.getX(i) - bb.min.x) / spanX,
        (sPos.getZ(i) - bb.min.z) / spanZ,
      );
    }
    sUv.needsUpdate = true;
  }

  const shelfTex = createCanvasTex(builder, 64, 64, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w * 0.5, h, 3, w * 0.5, h, h * 0.98);
    grad.addColorStop(0, '#8d4c2a');
    grad.addColorStop(0.55, '#c98849');
    grad.addColorStop(0.85, '#ecd9b5');
    grad.addColorStop(1, '#f7ecd8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
  const shelfMat = builder.stdMat({ map: shelfTex, roughness: 0.62 });

  const brackets = [
    { px: -0.25, py: 0.21, pz: 0.12, s: 1.05, ry: 0.1 },
    { px: -0.18, py: 0.17, pz: 0.135, s: 0.82, ry: -0.15 },
    { px: -0.29, py: 0.15, pz: 0.135, s: 0.72, ry: 0.25 },
    { px: 0.18, py: 0.19, pz: 0.13, s: 0.95, ry: -0.1 },
    { px: 0.26, py: 0.15, pz: 0.14, s: 0.76, ry: -0.24 },
    { px: 0.13, py: 0.14, pz: 0.14, s: 0.65, ry: 0.18 },
  ];
  for (const br of brackets) {
    const sh = new THREE.Mesh(shelfGeo, shelfMat);
    sh.position.set(br.px, br.py, br.pz);
    sh.scale.setScalar(br.s);
    sh.rotation.y = br.ry;
    sh.castShadow = true;
    g.add(sh);
  }

  // Tiny stemmed toadstools & coiled fern fiddlehead shoots beside the log
  const capMat = builder.stdMat({ color: '#d89b5e', roughness: 0.55 });
  const stalkMat = builder.stdMat({ color: '#efe5d1', roughness: 0.72 });
  const capGeo = builder.geo(new THREE.SphereGeometry(0.035, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55));
  const stalkGeo = builder.geo(new THREE.CylinderGeometry(0.008, 0.011, 0.065, 8));

  const toadstools = [
    { px: 0.44, pz: 0.22, s: 1.0 },
    { px: 0.5, pz: 0.19, s: 0.74 },
    { px: -0.58, pz: 0.22, s: 0.85 },
  ];
  for (const ts of toadstools) {
    const stem = new THREE.Mesh(stalkGeo, stalkMat);
    stem.position.set(ts.px, 0.032 * ts.s, ts.pz);
    stem.scale.setScalar(ts.s);
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.set(ts.px, 0.062 * ts.s, ts.pz);
    cap.scale.set(ts.s, ts.s * 0.85, ts.s);
    cap.castShadow = true;
    g.add(stem, cap);
  }

  // Coiled sprout fiddleheads rising from the moss on top of the log
  const shootMat = builder.stdMat({ color: '#78b354', roughness: 0.6 });
  for (let i = 0; i < 3; i++) {
    const sx = -0.36 + i * 0.42;
    const pts: THREE.Vector3[] = [
      new THREE.Vector3(sx, 0.25, 0.01),
      new THREE.Vector3(sx + 0.01, 0.37, 0.02),
      new THREE.Vector3(sx + 0.04, 0.43, 0.02),
      new THREE.Vector3(sx + 0.055, 0.4, 0.02),
      new THREE.Vector3(sx + 0.035, 0.38, 0.02),
    ];
    const shoot = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(pts, 0.012, 0.005, 12, 6)),
      shootMat,
    );
    g.add(shoot);
  }

  builder.group.add(g);
}

/**
 * Builds a sculpted cedar-wood garden birdhouse mounted on a carved post with
 * stone base collar, shingled roof, perch dowel, and a tiny perched songbird.
 */
function addBirdhouseWithSongbird(
  builder: DioramaBuilder,
  floorY: number,
  x: number,
  z: number,
  rotY: number,
): void {
  const g = new THREE.Group();
  g.position.set(x, floorY, z);
  g.rotation.y = rotY;

  // 1. Stone collar & turned carved cedar post
  const stoneMat = builder.stdMat({ color: '#83837b', roughness: 0.9 });
  const postMat = builder.stdMat({ color: '#6b4c35', roughness: 0.82 });

  const collar = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.11, 0.145, 0.1, 12)),
    stoneMat,
  );
  collar.position.y = 0.05;
  collar.castShadow = true;
  collar.receiveShadow = true;
  g.add(collar);

  const postPts = [
    new THREE.Vector2(0.0, 0.05),
    new THREE.Vector2(0.068, 0.05),
    new THREE.Vector2(0.062, 0.16),
    new THREE.Vector2(0.054, 0.22),
    new THREE.Vector2(0.052, 1.12),
    new THREE.Vector2(0.066, 1.18),
    new THREE.Vector2(0.052, 1.24),
    new THREE.Vector2(0.058, 1.38),
    new THREE.Vector2(0.0, 1.38),
  ];
  const post = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(postPts, 14)), postMat);
  post.castShadow = true;
  g.add(post);

  // Diagonal wooden support brackets under the birdhouse base plate
  const braceGeo = builder.geo(new THREE.BoxGeometry(0.036, 0.24, 0.036));
  for (const s of [-1, 1]) {
    const brace = new THREE.Mesh(braceGeo, postMat);
    brace.position.set(s * 0.09, 1.29, 0);
    brace.rotation.z = s * -0.68;
    g.add(brace);
  }

  // 2. Gabled Birdhouse Cabin
  const house = new THREE.Group();
  house.position.y = 1.38;

  const cedarTex = createCanvasTex(
    builder,
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#c4925e';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(92, 54, 28, 0.35)';
      ctx.lineWidth = 2;
      for (let y = 16; y < h; y += 16) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    },
    [2, 2],
  );
  const shingleTex = createCanvasTex(
    builder,
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#5e6b58';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(34, 42, 32, 0.42)';
      ctx.lineWidth = 2;
      for (let r = 0; r < 6; r++) {
        const y = (r / 6) * h;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
        for (let c = 0; c < 4; c++) {
          const x = ((c + (r % 2) * 0.5) * w) / 4;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + h / 6);
          ctx.stroke();
        }
      }
    },
    [2, 2],
  );

  const cedarMat = builder.stdMat({ map: cedarTex, roughness: 0.78 });
  const roofMat = builder.stdMat({ map: shingleTex, roughness: 0.84 });
  const trimMat = builder.stdMat({ color: '#e6dcc8', roughness: 0.72 });

  // Base floor ledge
  const floorPlate = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.44, 0.032, 0.46)), postMat);
  floorPlate.position.y = 0.016;
  floorPlate.castShadow = true;
  house.add(floorPlate);

  // Pentagonal house body extruded along Z
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-0.17, 0);
  cabinShape.lineTo(0.17, 0);
  cabinShape.lineTo(0.17, 0.25);
  cabinShape.lineTo(0, 0.42);
  cabinShape.lineTo(-0.17, 0.25);
  cabinShape.closePath();

  const cabinGeo = builder.geo(
    new THREE.ExtrudeGeometry(cabinShape, {
      depth: 0.36,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    }),
  );
  cabinGeo.translate(0, 0.03, -0.18);
  const cabin = new THREE.Mesh(cabinGeo, cedarMat);
  cabin.castShadow = true;
  cabin.receiveShadow = true;
  house.add(cabin);

  // Overhanging pitched shingle roof panels + ridge cap
  const panelGeo = builder.geo(new THREE.BoxGeometry(0.28, 0.026, 0.48));
  for (const s of [-1, 1]) {
    const panel = new THREE.Mesh(panelGeo, roofMat);
    panel.position.set(s * 0.115, 0.355, 0.01);
    panel.rotation.z = s * -0.78;
    panel.castShadow = true;
    house.add(panel);
  }
  const ridge = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.024, 0.024, 0.49, 8)), postMat);
  ridge.rotation.x = Math.PI / 2;
  ridge.position.set(0, 0.46, 0.01);
  house.add(ridge);

  // Circular entrance hole with cream birch collar & wooden perch dowel
  const holeRim = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.056, 0.012, 8, 18)), trimMat);
  holeRim.position.set(0, 0.24, 0.19);
  const holeVoid = new THREE.Mesh(
    builder.geo(new THREE.CircleGeometry(0.05, 16)),
    builder.stdMat({ color: '#1b1411', roughness: 0.95 }),
  );
  holeVoid.position.set(0, 0.24, 0.191);

  const perch = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.012, 0.012, 0.13, 8)), trimMat);
  perch.rotation.x = Math.PI / 2;
  perch.position.set(0, 0.145, 0.245);
  house.add(holeRim, holeVoid, perch);

  // 3. Tiny Perched Songbird (Bluebird / Robin) gripping the perch dowel
  const bird = new THREE.Group();
  bird.position.set(0.025, 0.168, 0.275);
  bird.rotation.y = -0.55;

  const blueFeatherMat = builder.stdMat({ color: '#456f96', roughness: 0.58 });
  const breastMat = builder.stdMat({ color: '#d97a4a', roughness: 0.65 });
  const beakMat = builder.stdMat({ color: '#e6b85a', roughness: 0.4 });
  const eyeMat = builder.stdMat({ color: '#141416', roughness: 0.15 });
  const legMat = builder.stdMat({ color: '#3b2e26', roughness: 0.8 });

  const body = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.044, 14, 12)), blueFeatherMat);
  body.scale.set(0.88, 0.95, 1.25);
  body.position.set(0, 0.042, 0);
  body.castShadow = true;

  const breast = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.036, 12, 10)), breastMat);
  breast.scale.set(0.86, 0.92, 0.95);
  breast.position.set(0, 0.036, 0.02);

  const head = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.029, 12, 10)), blueFeatherMat);
  head.position.set(0, 0.082, 0.034);

  const beak = new THREE.Mesh(builder.geo(new THREE.ConeGeometry(0.009, 0.026, 8)), beakMat);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.08, 0.068);

  const eyeGeo = builder.geo(new THREE.SphereGeometry(0.0055, 8, 8));
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(s * 0.018, 0.088, 0.052);
    bird.add(eye);
  }

  // Swept folded wings
  const wingGeo = builder.geo(new THREE.SphereGeometry(0.03, 10, 8));
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(wingGeo, blueFeatherMat);
    wing.scale.set(0.32, 0.65, 1.35);
    wing.position.set(s * 0.032, 0.046, -0.01);
    wing.rotation.set(-0.22, s * 0.12, 0);
    bird.add(wing);
  }

  // Fanned tail feathers
  const tail = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.036, 0.008, 0.075)), blueFeatherMat);
  tail.position.set(0, 0.025, -0.068);
  tail.rotation.x = -0.35;

  // Slender legs touching perch dowel cleanly
  const legGeo = builder.geo(new THREE.CylinderGeometry(0.003, 0.003, 0.025, 6));
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(s * 0.014, 0.0, -0.005);
    bird.add(leg);
  }

  bird.add(body, breast, head, beak, tail);
  builder.swayingObjects.push({
    mesh: bird,
    phase: 1.7,
    amp: 0.045,
    axis: 'x',
    baseRot: 0,
  });
  house.add(bird);

  g.add(house);
  builder.group.add(g);
}

/**
 * Decorates spring natural world events:
 * - `event-hanami`: Vernal Equinox & Hanami (Mount Fuji, sakura orchard, stone lantern, red lacquer bridge & matcha picnic)
 * - `event-earth-day`: Earth Day Canopy (birch & oak saplings, dense grass & ferns, wildflowers, mossy log & birdhouse)
 */
export function buildSpringNatureDiorama(
  builder: DioramaBuilder,
  atmosphereId: string,
  floorY: number,
): boolean {
  if (atmosphereId === 'event-hanami') {
    // Horizon: Mount Fuji + rolling pale washi spring mist hills + gentle dawn sun
    addMountFuji(builder, floorY, 4.8, -23.5);
    builder.addHorizonRidge(floorY, '#d9c8ce', 18.5, 0.4, 1.5, 9);
    builder.addSun({
      x: -6.8,
      y: 6.4,
      z: -18.0,
      radius: 0.72,
      coreColor: '#fff9f5',
      haloColor: '#f5ccd6',
      haloOpacity: 0.45,
    });

    // Ground stage + stepping stones + scattered 5-petal fallen sakura blossoms
    builder.addGroundStage(floorY, 'meadow', '#dfd7d4', '#c5d1ba', '#f0b8c5', 12.5);
    addSteppingStones(
      builder,
      floorY,
      [
        { x: 2.18, z: 2.45, rx: 0.24, rz: 0.19, rot: 0.3 },
        { x: 2.48, z: 1.72, rx: 0.26, rz: 0.2, rot: -0.2 },
        { x: 2.75, z: 1.05, rx: 0.23, rz: 0.18, rot: 0.45 },
        { x: 2.98, z: 0.22, rx: 0.25, rz: 0.2, rot: -0.15 },
        { x: 2.86, z: -0.62, rx: 0.24, rz: 0.19, rot: 0.22 },
        { x: 2.48, z: -1.42, rx: 0.27, rz: 0.21, rot: -0.4 },
      ],
      '#9c9892',
      '#6d6965',
      '#5f7c4f',
      701,
    );
    addFallenSakuraPetals(builder, floorY);

    // Three sculpted Sakura cherry blossom trees with extra-lush blossom clusters
    const sakuraLeft = builder.addSakuraTree(-3.45, floorY, -0.45, 1.18);
    const sakuraRight = builder.addSakuraTree(5.1, floorY, -3.1, 1.15);
    const sakuraBackLeft = builder.addSakuraTree(-5.25, floorY, -4.35, 1.28);
    enrichSakuraCanopy(builder, sakuraLeft, 9101);
    enrichSakuraCanopy(builder, sakuraRight, 9202);
    enrichSakuraCanopy(builder, sakuraBackLeft, 9303);
    builder.swayingObjects.push(
      { mesh: sakuraLeft, phase: 0.3, amp: 0.011 },
      { mesh: sakuraRight, phase: 1.8, amp: 0.011 },
      { mesh: sakuraBackLeft, phase: 3.1, amp: 0.01 },
    );

    // Japanese Stone Tōrō Lantern + compact bamboo garden accent
    builder.addJapaneseStoneLantern(2.55, floorY, 0.55, 1.05);
    addBambooAccent(builder, floorY, 3.45, 0.12);

    // Traditional red-lacquer arched garden bridge over reflection stream (back-left)
    addHanamiBridgeAndPond(builder, floorY, -3.25, -3.85, 0.34);

    // Hanami picnic mat with matcha bowl, lacquer bento/sakura mochi & bamboo whisk
    addHanamiPicnicSet(builder, floorY, -2.55, 0.95, 0.42);

    return true;
  }

  if (atmosphereId === 'event-earth-day') {
    // Ground, layered forest horizon ridges & warm morning sun
    builder.addGroundStage(floorY, 'meadow', '#cfdec8', '#9ec092', '#649460', 13);
    builder.addHorizonRidge(floorY, '#b5cbb0', 18, 0.7, 2.2, 11);
    builder.addHorizonRidge(floorY, '#cadbc5', 21, 1.0, 2.8, 15);
    builder.addSun({
      x: -5.5,
      y: 6.4,
      z: -15,
      radius: 1.1,
      coreColor: '#fffde8',
      haloColor: '#d9ebb8',
      haloOpacity: 0.42,
    });

    // Sculpted leafy silver birch & young oak canopy trees around the flanks
    addLeafyCanopyTree(builder, -4.05, floorY, -1.55, 1.15, 'birch', 101);
    addLeafyCanopyTree(builder, 4.15, floorY, -1.95, 1.2, 'oak', 202);
    addLeafyCanopyTree(builder, -4.85, floorY, -4.65, 1.28, 'birch', 303);
    addLeafyCanopyTree(builder, 3.85, floorY, -4.85, 1.24, 'oak', 404);
    addLeafyCanopyTree(builder, 5.35, floorY, 0.55, 0.92, 'birch', 505);

    // Dense instanced meadow grass tufts, arching multi-frond ferns & wildflower patches
    addDenseGrassAndFerns(builder, floorY);
    addWildflowerPatches(builder, floorY);

    // Moss-edged stepping stones along the right meadow curve
    addSteppingStones(
      builder,
      floorY,
      [
        { x: 2.15, z: 2.48, rx: 0.25, rz: 0.2, rot: 0.28 },
        { x: 2.52, z: 1.75, rx: 0.27, rz: 0.21, rot: -0.25 },
        { x: 2.75, z: 0.96, rx: 0.24, rz: 0.19, rot: 0.4 },
        { x: 2.82, z: 0.16, rx: 0.25, rz: 0.2, rot: -0.15 },
        { x: 2.55, z: -0.68, rx: 0.26, rz: 0.2, rot: 0.35 },
        { x: 2.18, z: -1.48, rx: 0.24, rz: 0.19, rot: -0.3 },
      ],
      '#a8a69a',
      '#767569',
      '#588747',
      812,
    );

    // Mossy fallen log with shelf mushrooms & sprouts (front-left flank)
    addFallenLogWithMushrooms(builder, floorY, -2.75, 0.75, 0.48);

    // Sculpted wooden birdhouse on carved post with tiny perched songbird (right flank)
    addBirdhouseWithSongbird(builder, floorY, 2.95, -0.6, -0.45);

    return true;
  }

  return false;
}
