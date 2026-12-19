import * as THREE from 'three';
import {
  createRng,
  createTaperedTubeGeometry,
  type DioramaBuilder,
} from './dioramaKit';

function createCanvasTex(
  builder: DioramaBuilder,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  options: { repeatX?: number; repeatY?: number; srgb?: boolean } = {},
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    draw(ctx, width, height);
  }
  const tex = builder.tex(new THREE.CanvasTexture(canvas));
  if (options.srgb !== false) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  if (options.repeatX || options.repeatY) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  }
  return tex;
}

/**
 * Normalizes ExtrudeGeometry UVs into [0, 1] across X and Y so procedural
 * CanvasTextures map cleanly onto custom architectural & prop silhouettes.
 */
function normalizePlanarUVs(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  geo.computeBoundingBox();
  const box = geo.boundingBox;
  if (!box) return geo;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute | undefined;
  if (!uv) return geo;
  const dx = Math.max(1e-4, box.max.x - box.min.x);
  const dy = Math.max(1e-4, box.max.y - box.min.y);
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) - box.min.x) / dx;
    const v = (pos.getY(i) - box.min.y) / dy;
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Builds an authentic closed 3D crescent Shape (free of self-intersections)
 * suitable for brass finials atop fanoos lanterns, mosque domes, and minarets.
 */
function createCrescentGeometry(
  builder: DioramaBuilder,
  outerR: number,
  thickness = 0.02,
  openLeft = true,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const dir = openLeft ? 1 : -1;
  const startAngle = -Math.PI * 0.72;
  const endAngle = Math.PI * 0.72;
  const steps = 20;

  for (let i = 0; i <= steps; i++) {
    const a = THREE.MathUtils.lerp(startAngle, endAngle, i / steps);
    const px = Math.cos(a) * outerR * dir;
    const py = Math.sin(a) * outerR;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }

  // Inner concave arc sweeping cleanly back from top horn to bottom horn
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    const a = THREE.MathUtils.lerp(startAngle, endAngle, t);
    const bulge = Math.sin(t * Math.PI);
    const px = (Math.cos(a) * outerR - bulge * outerR * 0.62) * dir;
    const py = Math.sin(a) * outerR * 0.94;
    shape.lineTo(px, py);
  }
  shape.closePath();

  const geo = builder.geo(
    new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: thickness * 0.25,
      bevelThickness: thickness * 0.25,
    }),
  );
  geo.center();
  return geo;
}

// ============================================================================
// EVENT 1: MID-AUTUMN HARVEST MOON (event-mid-autumn)
// ============================================================================

function buildMidAutumnDiorama(builder: DioramaBuilder, floorY: number): void {
  // 1. Sky & Horizon: Luminous Harvest Full Moon, misty ridge & drifting sky lanterns
  builder.addMoon({
    x: 3.95,
    y: 5.45,
    z: -13.5,
    radius: 2.05,
    phase: 'full',
    tint: '#ffe3a3',
    haloColor: '#ffb85c',
    haloOpacity: 0.52,
    skyTint: '#1a1d30',
  });

  builder.addHorizonRidge(floorY, '#141729', 17.5, 0.7, 2.2, 12);

  addQuietNightStars(builder, 150, 17.5, 3.8, 10.5, '#ffe7bd', '#cad7f5', 9104);

  // 4 gentle rising Kongming sky lanterns in the mid-distance sky
  const lanternCoords = [
    { x: -4.85, y: 3.75, z: -8.6, scale: 0.96, speed: 0.62, amp: 0.2, spin: 0.11 },
    { x: -2.15, y: 4.85, z: -10.5, scale: 0.82, speed: 0.54, amp: 0.18, spin: -0.09 },
    { x: 0.35, y: 5.35, z: -9.8, scale: 0.86, speed: 0.7, amp: 0.22, spin: 0.08 },
    { x: 5.75, y: 3.55, z: -7.9, scale: 1.0, speed: 0.58, amp: 0.19, spin: -0.1 },
  ];
  for (let i = 0; i < lanternCoords.length; i++) {
    const lc = lanternCoords[i];
    addKongmingSkyLantern(builder, lc.x, lc.y, lc.z, lc.scale, i, lc.speed, lc.amp, lc.spin);
  }

  // 2. Ground Stage: Dark reflective tranquil moon-viewing pond + animated shimmer
  builder.addGroundStage(floorY, 'water', '#14192b', '#4d5d82', '#e8b663', 12.5);
  addPondMoonShimmer(builder, 2.15, floorY + 0.012, -4.65);

  // 3. Midground Architectural Pavilion Veranda Corner & Upturned Flying Eave (back-left)
  addPavilionVerandaCorner(builder, floorY);

  // 4. Hanging & Standing Ornate Silk Lanterns
  // Hanging silk lantern cleanly suspended from the pavilion eave bracket
  builder.addSilkLantern(-2.42, floorY + 2.48, -2.72, {
    standHeight: 0,
    bodyColor: '#cf3628',
    glowColor: '#ff9a42',
    radius: 0.25,
  });

  // Standing curved-crane silk lanterns framing left & right
  const leftStand = builder.addSilkLantern(-3.9, floorY, 0.95, {
    standHeight: 2.75,
    bodyColor: '#d97a28',
    glowColor: '#ffb559',
    radius: 0.24,
  });
  leftStand.rotation.y = -0.35;

  const rightStand = builder.addSilkLantern(3.95, floorY, 0.92, {
    standHeight: 2.65,
    bodyColor: '#c93426',
    glowColor: '#ff9040',
    radius: 0.23,
  });
  rightStand.rotation.y = Math.PI + 0.35;

  // Traditional carved stone garden lantern on the right pond bank
  builder.addJapaneseStoneLantern(3.85, floorY, -3.55, 0.92);

  // 5. Arching Sweet Osmanthus Tree with golden blossoms on mossy right bank
  addOsmanthusTree(builder, 4.55, floorY, -1.85);

  // 6. Floating Sculpted Lotus Blossoms & Lily Pads (some holding glowing candles!)
  const lotusSpecs = [
    { x: -2.55, z: 2.35, scale: 1.05, rot: 0.4, withCandle: true, padAngle: 0.2 },
    { x: 2.55, z: 1.95, scale: 1.0, rot: -0.5, withCandle: true, padAngle: 2.1 },
    { x: 3.1, z: -1.45, scale: 0.95, rot: 1.2, withCandle: true, padAngle: 3.7 },
    { x: -3.05, z: -1.65, scale: 0.98, rot: -1.1, withCandle: true, padAngle: 5.0 },
    { x: -0.95, z: -3.25, scale: 0.92, rot: 0.8, withCandle: false, padAngle: 1.4 },
    { x: 1.45, z: -3.05, scale: 0.88, rot: -0.3, withCandle: false, padAngle: 4.3 },
    { x: 2.65, z: -0.2, scale: 0.85, rot: 2.0, withCandle: false, padAngle: 2.8 },
    { x: 1.95, z: -4.15, scale: 0.8, rot: -1.7, withCandle: false, padAngle: 0.7 },
  ];
  for (let i = 0; i < lotusSpecs.length; i++) {
    const ls = lotusSpecs[i];
    addPondLotusAndPad(builder, ls.x, floorY, ls.z, ls.scale, ls.rot, ls.padAngle, ls.withCandle, i);
  }

  // Pond reed clusters & smooth mossy stones at outer banks
  addPondReedBank(builder, -4.65, floorY, 2.35, 1.0, 11);
  addPondReedBank(builder, 4.85, floorY, 1.95, 0.95, 22);
  addPondReedBank(builder, 4.15, floorY, -3.1, 0.85, 33);

  // 7. Foreground Left: Low Dark-Lacquer Round Tea Table, Porcelain Teapot & Stamped Mooncakes
  addMoonTeaSetting(builder, -2.65, floorY, 1.18);
}

function addQuietNightStars(
  builder: DioramaBuilder,
  count: number,
  radius: number,
  minY: number,
  maxY: number,
  colorA: string,
  colorB: string,
  seed: number,
): void {
  const rng = createRng(seed);
  const starTex = createCanvasTex(builder, 64, 64, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2 - 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.28, 'rgba(255,255,255,0.7)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });

  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const colA = new THREE.Color(colorA);
  const colB = new THREE.Color(colorB);

  for (let i = 0; i < count; i++) {
    // Arc behind and around upper backdrop
    const theta = THREE.MathUtils.lerp(-Math.PI * 0.95, -Math.PI * 0.05, rng());
    const r = radius + rng() * 5.0;
    const x = Math.cos(theta) * r;
    const z = Math.sin(theta) * r;
    const y = THREE.MathUtils.lerp(minY, maxY, Math.pow(rng(), 0.8));
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;

    const c = rng() > 0.45 ? colA : colB;
    const bright = 0.55 + rng() * 0.45;
    colors[i * 3] = c.r * bright;
    colors[i * 3 + 1] = c.g * bright;
    colors[i * 3 + 2] = c.b * bright;
  }

  const geo = builder.geo(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = builder.mat(
    new THREE.PointsMaterial({
      size: 0.24,
      map: starTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );

  const stars = new THREE.Points(geo, mat);
  builder.group.add(stars);
}

function addKongmingSkyLantern(
  builder: DioramaBuilder,
  x: number,
  y: number,
  z: number,
  scale: number,
  index: number,
  speed: number,
  ampY: number,
  spinY: number,
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);

  // Procedural rice-paper gradient + vertical fold ribs
  const paperTex = createCanvasTex(builder, 128, 128, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0, '#ffe69e');
    grad.addColorStop(0.32, '#ffb652');
    grad.addColorStop(0.76, '#e8762c');
    grad.addColorStop(1, '#c94f1e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(130, 40, 12, 0.28)';
    ctx.lineWidth = 2;
    for (let s = 0; s < 6; s++) {
      const sx = (s / 6) * w;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, h);
      ctx.stroke();
    }
  });

  const emissiveTex = createCanvasTex(builder, 128, 128, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.45, '#ffbb5c');
    grad.addColorStop(1, '#a84814');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });

  // Faceted 6-sided flared paper shell
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.14, 0.0),
    new THREE.Vector2(0.19, 0.12),
    new THREE.Vector2(0.245, 0.28),
    new THREE.Vector2(0.255, 0.39),
    new THREE.Vector2(0.195, 0.49),
    new THREE.Vector2(0.08, 0.545),
    new THREE.Vector2(0.0, 0.555),
  ];
  const shellGeo = builder.geo(new THREE.LatheGeometry(profile, 6));
  const shellMat = builder.mat(
    new THREE.MeshStandardMaterial({
      map: paperTex,
      emissive: '#ff9636',
      emissiveMap: emissiveTex,
      emissiveIntensity: 1.05,
      roughness: 0.7,
      side: THREE.DoubleSide,
      fog: false,
    }),
  );
  const shell = new THREE.Mesh(shellGeo, shellMat);
  g.add(shell);

  // Bamboo rim hoop & crossed support wires at the bottom opening
  const bambooMat = builder.mat(
    new THREE.MeshStandardMaterial({ color: '#4d2b16', roughness: 0.8, fog: false }),
  );
  const hoop = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.14, 0.008, 6, 18)),
    bambooMat,
  );
  hoop.rotation.x = Math.PI / 2;
  g.add(hoop);

  const wireGeo = builder.geo(new THREE.CylinderGeometry(0.004, 0.004, 0.28, 6));
  for (let i = 0; i < 2; i++) {
    const w = new THREE.Mesh(wireGeo, bambooMat);
    w.rotation.z = Math.PI / 2;
    w.rotation.y = (i * Math.PI) / 2;
    w.position.y = 0.005;
    g.add(w);
  }

  // Fuel pad + glowing burner flame core
  const fuel = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.032, 0.032, 0.02, 8)),
    bambooMat,
  );
  fuel.position.y = 0.015;
  const burnerCore = new THREE.Mesh(
    builder.geo(new THREE.SphereGeometry(0.036, 10, 10)),
    builder.mat(new THREE.MeshBasicMaterial({ color: '#fff3c4', fog: false })),
  );
  burnerCore.scale.set(0.9, 1.35, 0.9);
  burnerCore.position.y = 0.05;

  const glowTex = createCanvasTex(builder, 128, 128, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    grad.addColorStop(0, 'rgba(255, 224, 140, 0.9)');
    grad.addColorStop(0.45, 'rgba(255, 145, 50, 0.32)');
    grad.addColorStop(1, 'rgba(255, 120, 30, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
  const glowSprite = new THREE.Sprite(
    builder.mat(
      new THREE.SpriteMaterial({
        map: glowTex,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    ),
  );
  glowSprite.scale.set(0.85, 0.95, 1);
  glowSprite.position.y = 0.2;

  g.add(fuel, burnerCore, glowSprite);
  builder.group.add(g);
  builder.floatingObjects.push({
    mesh: g,
    phase: index * 1.6 + 0.4,
    ampY,
    speed,
    baseY: y,
    spinY,
  });
}

function addPondMoonShimmer(
  builder: DioramaBuilder,
  x: number,
  y: number,
  z: number,
): void {
  const geo = builder.geo(new THREE.PlaneGeometry(3.4, 5.2, 1, 1));
  geo.rotateX(-Math.PI / 2);

  const shaderMat = builder.mat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color('#ffd98c') },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          vec2 c = vUv - vec2(0.5, 0.5);
          // Tapered reflection column widening softly toward viewer
          float width = mix(0.24, 0.42, vUv.y);
          float dx = c.x / width;
          float dy = c.y / 0.48;
          float oval = exp(-(dx * dx * 2.4 + dy * dy * 1.9));
          float wave = 0.5 + 0.5 * sin(vUv.y * 54.0 - uTime * 1.5 + sin(vUv.x * 16.0 + uTime * 0.7) * 1.6);
          float wave2 = 0.5 + 0.5 * cos(vUv.y * 28.0 + uTime * 1.1 - vUv.x * 8.0);
          float shimmer = pow(wave * 0.65 + wave2 * 0.35, 1.8);
          float alpha = oval * shimmer * 0.38;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    }),
  );

  builder.shaderMaterials.push(shaderMat);
  const mesh = new THREE.Mesh(geo, shaderMat);
  mesh.name = 'mid-autumn-moon-shimmer';
  mesh.position.set(x, y, z);
  mesh.rotation.y = -0.22;
  // Render shimmer above the water ground stage (-6) and below lotus flames/particles (0) & glass (3..5).
  mesh.renderOrder = -3;
  builder.group.add(mesh);
}

function addPavilionVerandaCorner(builder: DioramaBuilder, floorY: number): void {
  const pavilion = new THREE.Group();
  builder.group.add(pavilion);

  const woodTex = createCanvasTex(
    builder,
    256,
    256,
    (ctx, w, h) => {
      const rng = createRng(4041);
      ctx.fillStyle = '#331b15';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) {
        const y = (i / 8) * h;
        ctx.fillStyle = i % 2 === 0 ? '#3b2019' : '#2e1812';
        ctx.fillRect(0, y + 1, w, h / 8 - 2);
        ctx.fillStyle = '#1b0d09';
        ctx.fillRect(0, y, w, 2);
      }
      for (let s = 0; s < 120; s++) {
        ctx.fillStyle = `rgba(92, 50, 34, ${0.12 + rng() * 0.18})`;
        ctx.fillRect(rng() * w, rng() * h, 18 + rng() * 44, 1.5);
      }
    },
    { repeatX: 2, repeatY: 2 },
  );

  const darkWoodMat = builder.stdMat({ map: woodTex, roughness: 0.72 });
  const lacquerColumnMat = builder.stdMat({ color: '#6b221a', roughness: 0.36, metalness: 0.08 });
  const stoneMat = builder.stdMat({ color: '#6b707d', roughness: 0.88 });
  const brassMat = builder.stdMat({ color: '#dfb15b', roughness: 0.3, metalness: 0.75 });

  // Main corner deck (-5.7..-2.35, -5.5..-2.55) + lakeside walkway wing (-4.2..-3.35, -2.55..0.15)
  const deckH = 0.24;
  const mainDeck = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(3.35, 0.09, 2.95)),
    darkWoodMat,
  );
  mainDeck.position.set(-4.025, floorY + deckH - 0.045, -4.025);
  mainDeck.receiveShadow = true;
  mainDeck.castShadow = true;
  pavilion.add(mainDeck);

  const wingDeck = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.95, 0.09, 2.7)),
    darkWoodMat,
  );
  wingDeck.position.set(-3.825, floorY + deckH - 0.045, -1.2);
  wingDeck.receiveShadow = true;
  wingDeck.castShadow = true;
  pavilion.add(wingDeck);

  // Stone/timber support pilings grounded firmly into the pond
  const pilingGeo = builder.geo(new THREE.CylinderGeometry(0.085, 0.105, deckH + 0.04, 12));
  const pilingSpots = [
    [-2.45, -2.65],
    [-2.45, -5.35],
    [-5.55, -2.65],
    [-5.55, -5.35],
    [-3.45, -2.65],
    [-3.45, -1.3],
    [-3.45, 0.05],
    [-4.2, 0.05],
    [-4.2, -1.3],
  ];
  for (const [px, pz] of pilingSpots) {
    const p = new THREE.Mesh(pilingGeo, stoneMat);
    p.position.set(px, floorY + (deckH - 0.04) / 2, pz);
    pavilion.add(p);
  }

  // Carved Chinese balustrade railing segments
  const addRailSegment = (x1: number, z1: number, x2: number, z2: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const midX = (x1 + x2) / 2;
    const midZ = (z1 + z2) / 2;

    const seg = new THREE.Group();
    seg.position.set(midX, floorY + deckH, midZ);
    seg.rotation.y = angle;

    const topRail = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(0.085, 0.06, len)),
      darkWoodMat,
    );
    topRail.position.y = 0.62;
    topRail.castShadow = true;

    const botRail = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(0.075, 0.05, len)),
      darkWoodMat,
    );
    botRail.position.y = 0.1;

    const midRail = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(0.055, 0.04, len)),
      darkWoodMat,
    );
    midRail.position.y = 0.45;
    seg.add(topRail, botRail, midRail);

    // Lattice balusters along the bay
    const bars = Math.max(2, Math.floor(len / 0.28));
    const barGeo = builder.geo(new THREE.BoxGeometry(0.036, 0.5, 0.036));
    for (let i = 1; i < bars; i++) {
      const bz = -len / 2 + (i / bars) * len;
      const b = new THREE.Mesh(barGeo, darkWoodMat);
      b.position.set(0, 0.35, bz);
      seg.add(b);
    }
    pavilion.add(seg);
  };

  const addNewelPost = (px: number, pz: number) => {
    const post = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(0.11, 0.74, 0.11)),
      darkWoodMat,
    );
    post.position.set(px, floorY + deckH + 0.37, pz);
    post.castShadow = true;
    const collar = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(0.065, 0.07, 0.04, 8)),
      brassMat,
    );
    collar.position.set(px, floorY + deckH + 0.75, pz);
    const finial = new THREE.Mesh(
      builder.geo(new THREE.SphereGeometry(0.058, 12, 10)),
      darkWoodMat,
    );
    finial.scale.set(1, 1.35, 1);
    finial.position.set(px, floorY + deckH + 0.82, pz);
    pavilion.add(post, collar, finial);
  };

  addNewelPost(-5.58, -2.62);
  addNewelPost(-3.42, -2.62);
  addNewelPost(-2.42, -2.62);
  addNewelPost(-2.42, -5.35);
  addNewelPost(-3.42, -1.3);
  addNewelPost(-3.42, 0.08);
  addNewelPost(-4.22, 0.08);

  addRailSegment(-5.58, -2.62, -3.42, -2.62);
  addRailSegment(-3.42, -2.62, -2.42, -2.62);
  addRailSegment(-2.42, -2.62, -2.42, -5.35);
  addRailSegment(-3.42, -2.62, -3.42, 0.08);
  addRailSegment(-3.42, 0.08, -4.22, 0.08);

  // Lacquered pavilion pillars on carved stone drum Zhuchu bases
  const zhuchuGeo = builder.geo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.17, 0.0),
        new THREE.Vector2(0.16, 0.08),
        new THREE.Vector2(0.125, 0.14),
        new THREE.Vector2(0.0, 0.14),
      ],
      16,
    ),
  );
  const colGeo = builder.geo(new THREE.CylinderGeometry(0.095, 0.108, 2.75, 16));
  const pillarCoords = [
    [-2.58, -2.78],
    [-5.35, -2.78],
    [-2.58, -5.2],
    [-5.35, -5.2],
  ];
  const baseTopY = floorY + deckH;
  for (const [cx, cz] of pillarCoords) {
    const drum = new THREE.Mesh(zhuchuGeo, stoneMat);
    drum.position.set(cx, baseTopY, cz);
    const col = new THREE.Mesh(colGeo, lacquerColumnMat);
    col.position.set(cx, baseTopY + 0.14 + 2.75 / 2, cz);
    col.castShadow = true;
    pavilion.add(drum, col);
  }

  // Timber eaves tie beams & Dou-gong brackets
  const beamY = baseTopY + 2.86;
  const frontBeam = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(3.15, 0.14, 0.14)),
    lacquerColumnMat,
  );
  frontBeam.position.set(-3.96, beamY, -2.78);
  const sideBeam = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.14, 0.14, 2.75)),
    lacquerColumnMat,
  );
  sideBeam.position.set(-2.58, beamY, -3.99);
  pavilion.add(frontBeam, sideBeam);

  // Warm backlit decorative shoji lattice screen along back bay
  const screenMat = builder.stdMat({
    color: '#ffe3a8',
    emissive: '#e69b42',
    emissiveIntensity: 0.72,
    roughness: 0.55,
  });
  const screen = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(2.55, 2.25, 0.06)),
    screenMat,
  );
  screen.position.set(-3.96, baseTopY + 1.35, -5.18);
  pavilion.add(screen);

  // Lattice muntins across the glowing screen
  for (let i = -2; i <= 2; i++) {
    const vbar = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(0.04, 2.25, 0.09)),
      darkWoodMat,
    );
    vbar.position.set(-3.96 + i * 0.52, baseTopY + 1.35, -5.18);
    pavilion.add(vbar);
  }
  for (let j = 0; j < 4; j++) {
    const hbar = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(2.55, 0.04, 0.09)),
      darkWoodMat,
    );
    hbar.position.set(-3.96, baseTopY + 0.55 + j * 0.52, -5.18);
    pavilion.add(hbar);
  }

  // Swept Concave Hipped Roof with upturned Flying Eaves (Feiyan)
  const tileTex = createCanvasTex(
    builder,
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#202638';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 16; i++) {
        const rx = (i / 16) * w;
        const grad = ctx.createLinearGradient(rx, 0, rx + w / 16, 0);
        grad.addColorStop(0, '#141826');
        grad.addColorStop(0.45, '#333c57');
        grad.addColorStop(1, '#141826');
        ctx.fillStyle = grad;
        ctx.fillRect(rx, 0, w / 16, h);
      }
      ctx.strokeStyle = 'rgba(18, 20, 32, 0.55)';
      ctx.lineWidth = 2;
      for (let y = 16; y < h; y += 22) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    },
    { repeatX: 2, repeatY: 2 },
  );
  const roofMat = builder.stdMat({
    map: tileTex,
    roughness: 0.62,
    side: THREE.DoubleSide,
  });

  // Roof spans from ridge apex (-5.35, -5.2) out to corner (-2.25, -2.38)
  const roofGeo = builder.geo(new THREE.PlaneGeometry(3.6, 3.3, 24, 24));
  roofGeo.rotateX(-Math.PI / 2);
  const rPos = roofGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < rPos.count; i++) {
    const vx = rPos.getX(i); // -1.8 .. +1.8
    const vz = rPos.getZ(i); // -1.65 .. +1.65
    const u = (vx + 1.8) / 3.6; // 0 = back-left, 1 = front-right edge
    const v = (vz + 1.65) / 3.3; // 0 = back, 1 = front edge
    const slopeDist = Math.max(u, v);
    // Concave sagging sweep with upturned corner flare
    const sag = 1.18 * Math.pow(1 - slopeDist, 1.45);
    const cornerTurnUp = 0.24 * Math.pow(u * v, 1.6);
    const edgeLip = 0.08 * Math.pow(slopeDist, 4);
    rPos.setY(i, sag + cornerTurnUp + edgeLip);
  }
  roofGeo.computeVertexNormals();

  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.set(-3.98, beamY + 0.08, -3.95);
  roof.castShadow = true;
  roof.receiveShadow = true;
  pavilion.add(roof);

  // Sculpted diagonal hip ridge curving to the upturned eave tip
  const hipRidge = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(-5.55, beamY + 1.28, -5.45),
          new THREE.Vector3(-3.98, beamY + 0.66, -3.95),
          new THREE.Vector3(-2.65, beamY + 0.25, -2.72),
          new THREE.Vector3(-2.14, beamY + 0.42, -2.26),
        ],
        0.085,
        0.045,
        18,
        8,
      ),
    ),
    builder.stdMat({ color: '#2b3248', roughness: 0.55 }),
  );
  hipRidge.castShadow = true;
  pavilion.add(hipRidge);

  // Brass eave ceiling escutcheon, bracket rod & loop anchoring the suspended silk lantern seamlessly
  const hook = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.015, 0.015, 0.44, 8)),
    brassMat,
  );
  hook.position.set(-2.42, beamY + 0.14, -2.72);
  const escutcheon = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.06, 0.04, 0.04, 10)),
    brassMat,
  );
  escutcheon.position.set(-2.42, beamY + 0.34, -2.72);
  const hookLoop = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.025, 0.007, 6, 12)),
    brassMat,
  );
  hookLoop.position.set(-2.42, floorY + 3.04, -2.72);
  pavilion.add(hook, escutcheon, hookLoop);
}

function addOsmanthusTree(
  builder: DioramaBuilder,
  x: number,
  floorY: number,
  z: number,
): void {
  const tree = new THREE.Group();
  tree.position.set(x, floorY, z);
  builder.group.add(tree);

  const rng = createRng(7123);

  // Mossy stone garden bank mound at the base
  const stoneMat = builder.stdMat({ color: '#454c5a', roughness: 0.92 });
  const mossMat = builder.stdMat({ color: '#395238', roughness: 0.88 });
  const rockOffsets = [
    { rx: 0, ry: 0.08, rz: 0, sx: 0.68, sy: 0.26, sz: 0.62 },
    { rx: -0.45, ry: 0.05, rz: 0.25, sx: 0.36, sy: 0.18, sz: 0.32 },
    { rx: 0.42, ry: 0.06, rz: -0.22, sx: 0.38, sy: 0.2, sz: 0.34 },
  ];
  for (const r of rockOffsets) {
    const rock = new THREE.Mesh(builder.geo(new THREE.DodecahedronGeometry(1, 1)), stoneMat);
    rock.position.set(r.rx, r.ry, r.rz);
    rock.scale.set(r.sx, r.sy, r.sz);
    rock.receiveShadow = true;
    rock.castShadow = true;
    tree.add(rock);
  }
  const mossCap = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.55, 14, 10)), mossMat);
  mossCap.scale.set(1.1, 0.28, 1.0);
  mossCap.position.y = 0.2;
  tree.add(mossCap);

  const barkTex = createCanvasTex(builder, 128, 256, (ctx, w, h) => {
    ctx.fillStyle = '#3a2a23';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(26, 17, 13, 0.38)' : 'rgba(84, 62, 48, 0.25)';
      ctx.fillRect(rng() * w, rng() * h, 2 + rng() * 3, 18 + rng() * 40);
    }
  });
  const barkMat = builder.stdMat({ map: barkTex, roughness: 0.92 });

  // Root flares into mossy bank
  for (let r = 0; r < 4; r++) {
    const a = (r / 4) * Math.PI * 2 + 0.3;
    const root = new THREE.Mesh(
      builder.geo(
        createTaperedTubeGeometry(
          [
            new THREE.Vector3(Math.cos(a) * 0.08, 0.38, Math.sin(a) * 0.08),
            new THREE.Vector3(Math.cos(a) * 0.42, 0.15, Math.sin(a) * 0.42),
          ],
          0.085,
          0.025,
          8,
          6,
        ),
      ),
      barkMat,
    );
    tree.add(root);
  }

  // Sweeping gnarled trunk arching inward gracefully over the pond bank
  const trunkPts = [
    new THREE.Vector3(0, 0.16, 0),
    new THREE.Vector3(-0.18, 0.95, 0.08),
    new THREE.Vector3(-0.42, 1.75, -0.04),
    new THREE.Vector3(-0.62, 2.35, 0.08),
  ];
  const trunk = new THREE.Mesh(
    builder.geo(createTaperedTubeGeometry(trunkPts, 0.19, 0.08, 16, 10)),
    barkMat,
  );
  trunk.castShadow = true;
  tree.add(trunk);

  const branches = [
    [
      new THREE.Vector3(-0.32, 1.5, 0.02),
      new THREE.Vector3(-0.88, 1.92, 0.36),
      new THREE.Vector3(-1.32, 2.15, 0.55),
    ],
    [
      new THREE.Vector3(-0.48, 1.98, -0.02),
      new THREE.Vector3(0.18, 2.38, 0.28),
      new THREE.Vector3(0.68, 2.65, 0.42),
    ],
    [
      new THREE.Vector3(-0.56, 2.22, 0.05),
      new THREE.Vector3(-0.98, 2.75, -0.25),
      new THREE.Vector3(-1.28, 3.02, -0.45),
    ],
    [
      new THREE.Vector3(-0.4, 1.72, -0.03),
      new THREE.Vector3(0.28, 2.12, -0.35),
      new THREE.Vector3(0.75, 2.42, -0.52),
    ],
  ];

  const canopyCenters: THREE.Vector3[] = [new THREE.Vector3(-0.62, 2.48, 0.08)];
  for (const bPts of branches) {
    const b = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(bPts, 0.075, 0.02, 12, 8)),
      barkMat,
    );
    b.castShadow = true;
    tree.add(b);
    canopyCenters.push(bPts[1].clone(), bPts[2].clone());
  }

  // Deep jade elliptical osmanthus leaf geometry
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.045, 0.055, 0, 0.145);
  leafShape.quadraticCurveTo(-0.045, 0.055, 0, 0);
  const leafGeo = builder.geo(new THREE.ShapeGeometry(leafShape, 4));
  const leafMat = builder.stdMat({
    color: '#ffffff',
    roughness: 0.62,
    side: THREE.DoubleSide,
  });

  const leavesPerCenter = 30;
  const leafInst = new THREE.InstancedMesh(
    leafGeo,
    leafMat,
    canopyCenters.length * leavesPerCenter,
  );
  leafInst.castShadow = true;

  const leafPalette = [
    new THREE.Color('#234a34'),
    new THREE.Color('#2d5c40'),
    new THREE.Color('#1d3d2b'),
    new THREE.Color('#3b6d4a'),
  ];

  const dummy = new THREE.Object3D();
  let idx = 0;
  for (const c of canopyCenters) {
    for (let k = 0; k < leavesPerCenter; k++) {
      const theta = rng() * Math.PI * 2;
      const phi = Math.acos(2 * rng() - 1);
      const rad = 0.08 + Math.pow(rng(), 0.6) * 0.44;
      dummy.position.set(
        c.x + Math.sin(phi) * Math.cos(theta) * rad * 1.15,
        c.y + Math.cos(phi) * rad * 0.65,
        c.z + Math.sin(phi) * Math.sin(theta) * rad * 1.15,
      );
      dummy.rotation.set(
        (rng() - 0.5) * 1.8,
        rng() * Math.PI * 2,
        (rng() - 0.5) * 1.8,
      );
      dummy.scale.setScalar(0.85 + rng() * 0.7);
      dummy.updateMatrix();
      leafInst.setMatrixAt(idx, dummy.matrix);
      leafInst.setColorAt(idx, leafPalette[idx % leafPalette.length]);
      idx++;
    }
  }
  leafInst.instanceMatrix.needsUpdate = true;
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
  tree.add(leafInst);

  // Tiny 4-petaled golden Osmanthus (Guihua) blossoms with soft warm glow
  const blossomShape = new THREE.Shape();
  for (let p = 0; p < 4; p++) {
    const a = (p / 4) * Math.PI * 2;
    const x0 = Math.cos(a) * 0.008;
    const y0 = Math.sin(a) * 0.008;
    const xMid = Math.cos(a + 0.25) * 0.032;
    const yMid = Math.sin(a + 0.25) * 0.032;
    const xEnd = Math.cos(a + Math.PI / 2) * 0.008;
    const yEnd = Math.sin(a + Math.PI / 2) * 0.008;
    if (p === 0) blossomShape.moveTo(x0, y0);
    blossomShape.quadraticCurveTo(xMid, yMid, xEnd, yEnd);
  }
  blossomShape.closePath();

  const blossomGeo = builder.geo(new THREE.ShapeGeometry(blossomShape, 2));
  const blossomMat = builder.stdMat({
    color: '#ffe07d',
    emissive: '#f5b038',
    emissiveIntensity: 0.72,
    roughness: 0.45,
    side: THREE.DoubleSide,
  });

  const blossomsPerCenter = 22;
  const blossomInst = new THREE.InstancedMesh(
    blossomGeo,
    blossomMat,
    canopyCenters.length * blossomsPerCenter,
  );
  const blossomPalette = [
    new THREE.Color('#ffd359'),
    new THREE.Color('#ffbe3d'),
    new THREE.Color('#ffe894'),
  ];
  let bIdx = 0;
  for (const c of canopyCenters) {
    for (let k = 0; k < blossomsPerCenter; k++) {
      const theta = rng() * Math.PI * 2;
      const phi = Math.acos(2 * rng() - 1);
      const rad = 0.14 + rng() * 0.36;
      dummy.position.set(
        c.x + Math.sin(phi) * Math.cos(theta) * rad * 1.15,
        c.y + Math.cos(phi) * rad * 0.65 + 0.03,
        c.z + Math.sin(phi) * Math.sin(theta) * rad * 1.15,
      );
      dummy.rotation.set(
        (rng() - 0.5) * 2.4,
        rng() * Math.PI * 2,
        (rng() - 0.5) * 2.4,
      );
      dummy.scale.setScalar(0.85 + rng() * 0.65);
      dummy.updateMatrix();
      blossomInst.setMatrixAt(bIdx, dummy.matrix);
      blossomInst.setColorAt(bIdx, blossomPalette[bIdx % blossomPalette.length]);
      bIdx++;
    }
  }
  blossomInst.instanceMatrix.needsUpdate = true;
  if (blossomInst.instanceColor) blossomInst.instanceColor.needsUpdate = true;
  tree.add(blossomInst);

  // Graceful swaying weeping flower garlands under the arching branches
  const sprigSpots = [
    new THREE.Vector3(-1.12, 2.04, 0.44),
    new THREE.Vector3(-0.78, 1.88, 0.32),
    new THREE.Vector3(-1.18, 2.86, -0.35),
    new THREE.Vector3(0.45, 2.48, 0.35),
  ];
  for (let s = 0; s < sprigSpots.length; s++) {
    const sp = sprigSpots[s];
    const sprig = new THREE.Group();
    sprig.position.copy(sp);
    const vine = new THREE.Mesh(
      builder.geo(
        createTaperedTubeGeometry(
          [
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(-0.04, -0.26, 0.02),
            new THREE.Vector3(-0.02, -0.56, -0.02),
          ],
          0.012,
          0.004,
          8,
          5,
        ),
      ),
      leafMat,
    );
    sprig.add(vine);
    for (let d = 1; d <= 5; d++) {
      const tiny = new THREE.Mesh(leafGeo, leafMat);
      tiny.position.set(-0.02, -d * 0.1, 0);
      tiny.scale.setScalar(0.65);
      tiny.rotation.set(0.4, d * 1.4, 0.3);
      sprig.add(tiny);
    }
    tree.add(sprig);
    builder.swayingObjects.push({ mesh: sprig, phase: s * 1.5, amp: 0.055 });
  }
}

function addPondLotusAndPad(
  builder: DioramaBuilder,
  x: number,
  floorY: number,
  z: number,
  scale: number,
  rotY: number,
  padAngle: number,
  withCandle: boolean,
  index: number,
): void {
  const cluster = new THREE.Group();
  const baseY = floorY + 0.015;
  cluster.position.set(x, baseY, z);
  cluster.scale.setScalar(scale);
  builder.group.add(cluster);

  // Circular notched lily pad with radial leaf veins
  const padRadius = 0.34;
  const padShape = new THREE.Shape();
  const notch = 0.22;
  padShape.moveTo(0, 0);
  const segs = 32;
  for (let i = 0; i <= segs; i++) {
    const a = THREE.MathUtils.lerp(notch, Math.PI * 2 - notch, i / segs);
    const r = padRadius * (1 + 0.025 * Math.sin(a * 6));
    padShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  padShape.closePath();

  const padGeo = builder.geo(
    new THREE.ExtrudeGeometry(padShape, {
      depth: 0.01,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.006,
      bevelSegments: 2,
    }),
  );
  normalizePlanarUVs(padGeo);
  padGeo.rotateX(-Math.PI / 2);

  const padTex = createCanvasTex(builder, 128, 128, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, w * 0.5);
    grad.addColorStop(0, '#4d7a47');
    grad.addColorStop(0.75, '#2e5731');
    grad.addColorStop(1, '#3b4a26');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(138, 178, 110, 0.35)';
    ctx.lineWidth = 1.4;
    for (let v = 0; v < 16; v++) {
      const a = (v / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * w * 0.48, cy + Math.sin(a) * h * 0.48);
      ctx.stroke();
    }
  });
  const padMat = builder.stdMat({ map: padTex, roughness: 0.58 });
  const padMesh = new THREE.Mesh(padGeo, padMat);
  padMesh.rotation.y = padAngle;
  padMesh.receiveShadow = true;
  cluster.add(padMesh);

  // Sculpted cupped lotus petal geometry
  const petalShape = new THREE.Shape();
  petalShape.moveTo(0, 0);
  petalShape.bezierCurveTo(0.055, 0.035, 0.06, 0.13, 0, 0.185);
  petalShape.bezierCurveTo(-0.06, 0.13, -0.055, 0.035, 0, 0);
  const petalGeo = builder.geo(new THREE.ShapeGeometry(petalShape, 8));
  // Bend petal gracefully upward and cup inward around the lotus center
  const pPos = petalGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pPos.count; i++) {
    const px = pPos.getX(i);
    const py = pPos.getY(i);
    const u = py / 0.185;
    const cupZ = -Math.pow(u, 1.45) * 0.055 - Math.abs(px) * 0.28;
    pPos.setXYZ(i, px, py * 0.94, cupZ);
  }
  petalGeo.computeVertexNormals();
  normalizePlanarUVs(petalGeo);

  const petalTex = createCanvasTex(builder, 64, 128, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0, '#fff5e6');
    grad.addColorStop(0.45, '#f9cad6');
    grad.addColorStop(1, '#e87898');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(218, 95, 130, 0.28)';
    ctx.lineWidth = 1;
    for (let vx = 8; vx < w; vx += 10) {
      ctx.beginPath();
      ctx.moveTo(w / 2, h);
      ctx.quadraticCurveTo(vx, h * 0.5, vx, 0);
      ctx.stroke();
    }
  });
  const petalMat = builder.stdMat({
    map: petalTex,
    emissive: withCandle ? '#ffb378' : '#2a121a',
    emissiveIntensity: withCandle ? 0.34 : 0.08,
    roughness: 0.45,
    side: THREE.DoubleSide,
  });

  const flower = new THREE.Group();
  flower.position.set(0.02, 0.015, 0.02);
  flower.rotation.y = rotY;
  cluster.add(flower);

  const tiers = [
    { count: 8, tilt: 1.12, scale: 1.0, offset: 0 },
    { count: 6, tilt: 0.72, scale: 0.88, offset: Math.PI / 6 },
    { count: 5, tilt: 0.36, scale: 0.72, offset: Math.PI / 10 },
  ];
  for (const t of tiers) {
    for (let i = 0; i < t.count; i++) {
      const a = (i / t.count) * Math.PI * 2 + t.offset;
      const pHolder = new THREE.Group();
      pHolder.rotation.y = a;
      const p = new THREE.Mesh(petalGeo, petalMat);
      p.scale.setScalar(t.scale);
      p.rotation.x = t.tilt;
      p.position.z = 0.022;
      pHolder.add(p);
      flower.add(pHolder);
    }
  }

  if (withCandle) {
    // Small wax cup nested inside the open lotus holding an animated flame
    const waxCup = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(0.038, 0.032, 0.036, 12)),
      builder.stdMat({ color: '#fff0c4', emissive: '#ffae42', emissiveIntensity: 0.45, roughness: 0.45 }),
    );
    waxCup.position.y = 0.03;
    flower.add(waxCup);
    builder.addFlame(0, 0.048, 0, '#ffbf4c', 0.48, 0.62, flower);
  } else {
    // Golden lotus seed pod receptacle
    const podGeo = builder.geo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0),
          new THREE.Vector2(0.024, 0.025),
          new THREE.Vector2(0.046, 0.068),
          new THREE.Vector2(0, 0.07),
        ],
        12,
      ),
    );
    const pod = new THREE.Mesh(
      podGeo,
      builder.stdMat({ color: '#e6b84c', roughness: 0.6 }),
    );
    pod.position.y = 0.01;
    flower.add(pod);
  }

  builder.floatingObjects.push({
    mesh: cluster,
    phase: index * 1.15,
    ampY: 0.008,
    speed: 1.15,
    baseY,
  });
}

function addPondReedBank(
  builder: DioramaBuilder,
  x: number,
  floorY: number,
  z: number,
  scale: number,
  seed: number,
): void {
  const rng = createRng(seed);
  const bank = new THREE.Group();
  bank.position.set(x, floorY, z);
  bank.scale.setScalar(scale);
  builder.group.add(bank);

  const stoneMat = builder.stdMat({ color: '#394052', roughness: 0.9 });
  const reedMat = builder.stdMat({ color: '#2b4f34', roughness: 0.72 });
  const cattailMat = builder.stdMat({ color: '#5c3322', roughness: 0.92 });

  for (let r = 0; r < 3; r++) {
    const stone = new THREE.Mesh(builder.geo(new THREE.DodecahedronGeometry(0.24, 1)), stoneMat);
    stone.scale.set(1.2 + rng() * 0.5, 0.45, 0.9 + rng() * 0.4);
    stone.position.set((r - 1) * 0.28, 0.04, (rng() - 0.5) * 0.25);
    bank.add(stone);
  }

  for (let i = 0; i < 6; i++) {
    const ox = (rng() - 0.5) * 0.5;
    const oz = (rng() - 0.5) * 0.4;
    const h = 0.65 + rng() * 0.55;
    const leanX = (rng() - 0.5) * 0.22;
    const leanZ = (rng() - 0.5) * 0.22;
    const blade = new THREE.Mesh(
      builder.geo(
        createTaperedTubeGeometry(
          [
            new THREE.Vector3(ox, 0, oz),
            new THREE.Vector3(ox + leanX * 0.5, h * 0.55, oz + leanZ * 0.5),
            new THREE.Vector3(ox + leanX, h, oz + leanZ),
          ],
          0.02,
          0.004,
          10,
          6,
        ),
      ),
      reedMat,
    );
    bank.add(blade);
    builder.swayingObjects.push({ mesh: blade, phase: i * 1.1 + seed, amp: 0.04 });

    if (i < 2) {
      const spike = new THREE.Mesh(
        builder.geo(new THREE.CylinderGeometry(0.024, 0.024, 0.16, 10)),
        cattailMat,
      );
      spike.position.set(ox + leanX * 0.85, h * 0.82, oz + leanZ * 0.85);
      spike.rotation.set(leanZ * 0.4, 0, -leanX * 0.4);
      bank.add(spike);
    }
  }
}

function addMoonTeaSetting(
  builder: DioramaBuilder,
  x: number,
  floorY: number,
  z: number,
): void {
  const setting = new THREE.Group();
  setting.position.set(x, floorY, z);
  builder.group.add(setting);

  // Carved lakeside timber & stone stepping terrace pad so the table sits solidly above water
  const terraceH = 0.07;
  const terrace = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.62, 0.68, terraceH, 24)),
    builder.stdMat({ color: '#3b4252', roughness: 0.86 }),
  );
  terrace.position.y = terraceH / 2;
  terrace.receiveShadow = true;
  terrace.castShadow = true;
  setting.add(terrace);

  // Stepping stone path linking terrace gently back toward the veranda wing
  const stepMat = builder.stdMat({ color: '#4c5466', roughness: 0.88 });
  const step1 = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.24, 0.27, 0.08, 14)),
    stepMat,
  );
  step1.position.set(-0.68, 0.04, -0.58);
  const step2 = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.24, 0.27, 0.14, 14)),
    stepMat,
  );
  step2.position.set(-0.98, 0.07, -0.96);
  setting.add(step1, step2);

  // Low dark-lacquer round tea table
  const lacquerMat = builder.stdMat({ color: '#24120f', roughness: 0.24, metalness: 0.08 });
  const goldTrimMat = builder.stdMat({ color: '#dfb15b', roughness: 0.3, metalness: 0.72 });

  const tableTopY = terraceH + 0.36;
  const topDisc = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.47, 0.46, 0.044, 32)),
    lacquerMat,
  );
  topDisc.position.y = tableTopY - 0.022;
  topDisc.castShadow = true;
  topDisc.receiveShadow = true;
  setting.add(topDisc);

  const rimRing = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.468, 0.008, 8, 36)),
    goldTrimMat,
  );
  rimRing.rotation.x = Math.PI / 2;
  rimRing.position.y = tableTopY - 0.005;
  setting.add(rimRing);

  // Apron ring + lower stretcher ring + 4 cabriole curved legs
  const apron = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.41, 0.39, 0.05, 24, 1, true)),
    lacquerMat,
  );
  apron.position.y = tableTopY - 0.065;
  const stretcher = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.35, 0.015, 8, 28)),
    lacquerMat,
  );
  stretcher.rotation.x = Math.PI / 2;
  stretcher.position.y = terraceH + 0.09;
  setting.add(apron, stretcher);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const leg = new THREE.Mesh(
      builder.geo(
        createTaperedTubeGeometry(
          [
            new THREE.Vector3(c * 0.38, tableTopY - 0.04, s * 0.38),
            new THREE.Vector3(c * 0.43, terraceH + 0.2, s * 0.43),
            new THREE.Vector3(c * 0.34, terraceH + 0.09, s * 0.34),
            new THREE.Vector3(c * 0.36, terraceH, s * 0.36),
          ],
          0.028,
          0.016,
          12,
          8,
        ),
      ),
      lacquerMat,
    );
    leg.castShadow = true;
    setting.add(leg);
  }

  // Sculpted Blue-and-White Porcelain Teapot on table
  const porcelainTex = createCanvasTex(builder, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#f2f0ea';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#36588c';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 6; i++) {
      const cx = (i + 0.5) * (w / 6);
      ctx.beginPath();
      ctx.arc(cx, h * 0.52, 9, 0, Math.PI * 1.6);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + 4, h * 0.36, 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#36588c';
    ctx.fillRect(0, h * 0.14, w, 3);
    ctx.fillRect(0, h * 0.85, w, 3);
  });
  const porcelainMat = builder.stdMat({
    map: porcelainTex,
    roughness: 0.14,
    metalness: 0.06,
  });

  const teapot = new THREE.Group();
  teapot.position.set(-0.15, tableTopY, -0.05);
  teapot.rotation.y = 0.55;
  setting.add(teapot);

  const potProfile: THREE.Vector2[] = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.058, 0),
    new THREE.Vector2(0.064, 0.015),
    new THREE.Vector2(0.112, 0.065),
    new THREE.Vector2(0.105, 0.115),
    new THREE.Vector2(0.062, 0.145),
    new THREE.Vector2(0.066, 0.158),
    new THREE.Vector2(0.056, 0.16),
    new THREE.Vector2(0, 0.16),
  ];
  const potBody = new THREE.Mesh(
    builder.geo(new THREE.LatheGeometry(potProfile, 24)),
    porcelainMat,
  );
  potBody.castShadow = true;

  const lidProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.058, 0.158),
    new THREE.Vector2(0.046, 0.18),
    new THREE.Vector2(0.016, 0.188),
    new THREE.Vector2(0.022, 0.208),
    new THREE.Vector2(0, 0.214),
  ];
  const potLid = new THREE.Mesh(
    builder.geo(new THREE.LatheGeometry(lidProfile, 20)),
    porcelainMat,
  );

  const spout = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(0.092, 0.055, 0),
          new THREE.Vector3(0.148, 0.092, 0),
          new THREE.Vector3(0.168, 0.145, 0),
          new THREE.Vector3(0.185, 0.158, 0),
        ],
        0.022,
        0.01,
        12,
        8,
      ),
    ),
    porcelainMat,
  );
  spout.castShadow = true;

  const handle = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(-0.072, 0.132, 0),
          new THREE.Vector3(-0.148, 0.125, 0),
          new THREE.Vector3(-0.152, 0.072, 0),
          new THREE.Vector3(-0.095, 0.048, 0),
        ],
        0.012,
        0.01,
        14,
        8,
      ),
    ),
    porcelainMat,
  );
  handle.castShadow = true;
  teapot.add(potBody, potLid, spout, handle);

  // Two porcelain teacups filled with warm oolong tea
  const cupProfile: THREE.Vector2[] = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.022, 0),
    new THREE.Vector2(0.042, 0.036),
    new THREE.Vector2(0.044, 0.044),
    new THREE.Vector2(0.038, 0.044),
    new THREE.Vector2(0.02, 0.01),
    new THREE.Vector2(0, 0.01),
  ];
  const cupGeo = builder.geo(new THREE.LatheGeometry(cupProfile, 18));
  const teaMat = builder.stdMat({ color: '#c47b2b', roughness: 0.12 });
  const teaDiscGeo = builder.geo(new THREE.CircleGeometry(0.036, 14));
  teaDiscGeo.rotateX(-Math.PI / 2);

  for (const [cx, cz] of [
    [-0.02, 0.17],
    [0.14, 0.14],
  ]) {
    const cup = new THREE.Mesh(cupGeo, porcelainMat);
    cup.position.set(cx, tableTopY, cz);
    const tea = new THREE.Mesh(teaDiscGeo, teaMat);
    tea.position.set(cx, tableTopY + 0.037, cz);
    setting.add(cup, tea);
  }

  // Ceramic plate holding two molded golden-brown Mooncakes with stamped pattern
  const plateGeo = builder.geo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.11, 0),
        new THREE.Vector2(0.155, 0.022),
        new THREE.Vector2(0.158, 0.028),
        new THREE.Vector2(0.105, 0.012),
        new THREE.Vector2(0, 0.01),
      ],
      24,
    ),
  );
  const plate = new THREE.Mesh(
    plateGeo,
    builder.stdMat({ color: '#dce6de', roughness: 0.22 }),
  );
  plate.position.set(0.14, tableTopY, -0.07);
  plate.receiveShadow = true;
  setting.add(plate);

  const mooncakeTopTex = createCanvasTex(builder, 128, 128, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, w * 0.5);
    grad.addColorStop(0, '#d48735');
    grad.addColorStop(0.75, '#b86c22');
    grad.addColorStop(1, '#944f15');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Traditional stamped concentric motif & scalloped border
    ctx.strokeStyle = '#6b330b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 46, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * 40, cy + Math.sin(a) * 40, 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Center auspicious stylized flower/moon lattice
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(
        cx + Math.cos(a) * 14,
        cy + Math.sin(a) * 14,
        12,
        6,
        a,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Fluted 16-lobe Cantonese mooncake geometry
  const cakeGeo = builder.geo(new THREE.CylinderGeometry(0.048, 0.05, 0.032, 32, 3));
  const cPos = cakeGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < cPos.count; i++) {
    const vx = cPos.getX(i);
    const vy = cPos.getY(i);
    const vz = cPos.getZ(i);
    const r = Math.hypot(vx, vz);
    if (r > 0.015) {
      const a = Math.atan2(vz, vx);
      const lobe = 1 + 0.055 * Math.cos(a * 16);
      const crown = vy > 0 ? 1 - 0.14 * (r / 0.05) * (r / 0.05) : 1;
      cPos.setXYZ(i, vx * lobe, vy * crown, vz * lobe);
    }
  }
  cakeGeo.computeVertexNormals();

  const cakeSideMat = builder.stdMat({ color: '#b56a21', roughness: 0.42 });
  const cakeTopMat = builder.stdMat({ map: mooncakeTopTex, roughness: 0.36 });
  const cakeMats = [cakeSideMat, cakeTopMat, cakeSideMat];

  for (const [mx, mz, mrot] of [
    [0.105, -0.1, 0.3],
    [0.18, -0.03, -0.4],
  ]) {
    const cake = new THREE.Mesh(cakeGeo, cakeMats);
    cake.position.set(mx, tableTopY + 0.026, mz);
    cake.rotation.y = mrot;
    cake.castShadow = true;
    setting.add(cake);
  }
}

// ============================================================================
// EVENT 2: EID AL-FITR CRESCENT (event-eid-fitr)
// ============================================================================

function buildEidFitrDiorama(builder: DioramaBuilder, floorY: number): void {
  // 1. Sky & Horizon: Crescent Moon + 8-Pointed Islamic Star + Starfield + Mosque Skyline
  builder.addMoon({
    x: 4.75,
    y: 5.45,
    z: -13.5,
    radius: 1.55,
    phase: 'crescent',
    crescentSide: 1,
    tint: '#fff0c2',
    haloColor: '#e8c16b',
    haloOpacity: 0.45,
    skyTint: '#111d2a',
  });

  // Placed slightly closer in Z (-11.8) than the moon sphere's front pole (-11.95)
  // so the dark earthshine hemisphere never clips or occludes the star beside the crescent.
  addEightPointedIslamicStar(builder, 3.55, 5.65, -11.8);
  addQuietNightStars(builder, 240, 17.5, 2.8, 11.8, '#ffe8b5', '#b9d4f5', 1435);
  addMosqueSkyline(builder, floorY);
  builder.addHorizonRidge(floorY, '#0b1520', 18.8, 0.35, 1.15, 10);

  // 2. Ground Stage: Ornate Islamic Geometric Zellige Courtyard + Octagonal Brass Inlay Border
  builder.addGroundStage(floorY, 'zellige', '#152534', '#233b50', '#c9a458', 12.5);
  addCourtyardPlinthBorder(builder, floorY);

  // 3. Midground: Two Scalloped Moorish Pointed Arches with Hanging Pierced-Brass Fanoos Lanterns
  addMoorishArchWithFanoos(builder, -3.95, floorY, -2.15, 0.62, 0.2);
  addMoorishArchWithFanoos(builder, 4.35, floorY, -1.85, -0.68, 1.9);

  // 4. Standing Brass Pedestal Fanoos Lanterns (zero floating parts!) & Courtyard Candles
  addStandingPedestalFanoos(builder, -2.75, floorY, 0.35, 1.0, 0.4, 0.85);
  addStandingPedestalFanoos(builder, 2.85, floorY, 0.25, 0.94, 2.2, 0.85);
  addStandingPedestalFanoos(builder, -2.55, floorY, 1.95, 0.62, 3.8, 0.45);
  addStandingPedestalFanoos(builder, -2.65, floorY, -2.95, 0.68, 4.9, 0);
  addStandingPedestalFanoos(builder, 2.95, floorY, -2.85, 0.68, 5.7, 0);

  builder.addCandle(-3.25, floorY, -1.45, 0.065, 0.22, '#f5ebd1', '#ffc459', 0.42);
  builder.addCandle(3.55, floorY, -1.35, 0.065, 0.2, '#f5ebd1', '#ffc459', 0.42);

  // 5. Foreground Right: Carved Octagonal Table, Brass Hospitality Tray, Dallah Pot & Bowl of Dates
  addHospitalityTrayTable(builder, 2.75, floorY, 1.35);

  // 6. Outer Courtyard Glazed Planters with Slender Olive Foliage
  addCourtyardOlivePlanter(builder, -5.2, floorY, 0.55, 101);
  addCourtyardOlivePlanter(builder, 5.35, floorY, 0.38, 202);
}

function addEightPointedIslamicStar(
  builder: DioramaBuilder,
  x: number,
  y: number,
  z: number,
): void {
  const starGroup = new THREE.Group();
  starGroup.position.set(x, y, z);
  builder.group.add(starGroup);

  const sqShape = new THREE.Shape();
  const s = 0.28;
  sqShape.moveTo(-s, -s);
  sqShape.lineTo(s, -s);
  sqShape.lineTo(s, s);
  sqShape.lineTo(-s, s);
  sqShape.closePath();

  const sqGeo = builder.geo(
    new THREE.ExtrudeGeometry(sqShape, {
      depth: 0.045,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.018,
      bevelThickness: 0.018,
    }),
  );
  sqGeo.center();

  const starMat = builder.mat(
    new THREE.MeshStandardMaterial({
      color: '#ffebb0',
      emissive: '#f5be4f',
      emissiveIntensity: 1.45,
      roughness: 0.2,
      metalness: 0.6,
      fog: false,
    }),
  );

  const sq1 = new THREE.Mesh(sqGeo, starMat);
  const sq2 = new THREE.Mesh(sqGeo, starMat);
  sq2.rotation.z = Math.PI / 4;
  starGroup.add(sq1, sq2);

  // Gleaming inner octahedron jewel center
  const centerJewel = new THREE.Mesh(
    builder.geo(new THREE.SphereGeometry(0.11, 14, 12)),
    builder.mat(new THREE.MeshBasicMaterial({ color: '#fff8db', fog: false })),
  );
  centerJewel.scale.set(1, 1, 0.55);
  starGroup.add(centerJewel);

  const haloTex = createCanvasTex(builder, 128, 128, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    grad.addColorStop(0, 'rgba(255, 240, 185, 0.95)');
    grad.addColorStop(0.35, 'rgba(245, 198, 92, 0.42)');
    grad.addColorStop(1, 'rgba(245, 180, 60, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
  const halo = new THREE.Sprite(
    builder.mat(
      new THREE.SpriteMaterial({
        map: haloTex,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    ),
  );
  halo.scale.set(1.65, 1.65, 1);
  starGroup.add(halo);

  builder.pulsingEmissives.push({
    material: starMat,
    baseIntensity: 1.45,
    amp: 0.25,
    speed: 1.8,
    phase: 0.5,
  });
}

function addMosqueSkyline(builder: DioramaBuilder, floorY: number): void {
  const skyline = new THREE.Group();
  builder.group.add(skyline);

  const bodyMat = builder.mat(
    new THREE.MeshBasicMaterial({ color: '#0f1d2c', fog: false }),
  );
  const domeMat = builder.mat(
    new THREE.MeshBasicMaterial({ color: '#14263a', fog: false }),
  );
  const goldMat = builder.mat(
    new THREE.MeshBasicMaterial({ color: '#e8c068', fog: false }),
  );
  const litWinMat = builder.mat(
    new THREE.MeshBasicMaterial({ color: '#ffcf6b', fog: false }),
  );

  // Reusable small arched window geometry
  const archWinShape = new THREE.Shape();
  archWinShape.moveTo(-0.055, 0);
  archWinShape.lineTo(0.055, 0);
  archWinShape.lineTo(0.055, 0.14);
  archWinShape.quadraticCurveTo(0.055, 0.23, 0, 0.26);
  archWinShape.quadraticCurveTo(-0.055, 0.23, -0.055, 0.14);
  archWinShape.closePath();
  const winGeo = builder.geo(new THREE.ShapeGeometry(archWinShape, 6));

  const crescentGeo = createCrescentGeometry(builder, 0.14, 0.02, true);

  const addDome = (
    dx: number,
    dz: number,
    baseW: number,
    baseH: number,
    domeR: number,
    domeH: number,
    winRows: number,
  ) => {
    const g = new THREE.Group();
    g.position.set(dx, floorY, dz);
    skyline.add(g);

    const facade = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(baseW, baseH, baseW * 0.55)),
      bodyMat,
    );
    facade.position.y = baseH / 2;
    g.add(facade);

    // Warm lit arched windows across the mosque facade
    const winCols = Math.max(3, Math.floor(baseW / 0.55));
    for (let r = 0; r < winRows; r++) {
      for (let c = 0; c < winCols; c++) {
        const wx = -baseW * 0.36 + (c / Math.max(1, winCols - 1)) * (baseW * 0.72);
        const wy = 0.26 + r * 0.42;
        const win = new THREE.Mesh(winGeo, litWinMat);
        win.position.set(wx, wy, baseW * 0.28);
        g.add(win);
      }
    }

    // Drum supporting the ribbed ogee dome
    const drumH = domeR * 0.32;
    const drum = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(domeR * 0.94, domeR * 0.98, drumH, 16)),
      bodyMat,
    );
    drum.position.y = baseH + drumH / 2;
    g.add(drum);

    // Clerestory lit windows around the drum
    for (let c = -2; c <= 2; c++) {
      const w = new THREE.Mesh(winGeo, litWinMat);
      w.scale.set(0.65, 0.65, 1);
      w.position.set(c * domeR * 0.32, baseH + drumH * 0.2, domeR * 0.96);
      g.add(w);
    }

    // Ribbed ogee dome via LatheGeometry with subtle vertical flutes
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const r =
        t < 0.35
          ? domeR * (0.96 + 0.08 * Math.sin((t / 0.35) * Math.PI * 0.5))
          : domeR * 1.04 * Math.pow(1 - (t - 0.35) / 0.65, 0.72);
      const y = t * domeH;
      pts.push(new THREE.Vector2(Math.max(0.02, r), y));
    }
    pts.push(new THREE.Vector2(0, domeH + 0.08));
    const domeGeo = builder.geo(new THREE.LatheGeometry(pts, 24));
    const dPos = domeGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < dPos.count; i++) {
      const vx = dPos.getX(i);
      const vz = dPos.getZ(i);
      const rad = Math.hypot(vx, vz);
      if (rad > 0.05) {
        const a = Math.atan2(vz, vx);
        const rib = 1 + 0.025 * Math.cos(a * 12);
        dPos.setX(i, vx * rib);
        dPos.setZ(i, vz * rib);
      }
    }
    domeGeo.computeVertexNormals();

    const dome = new THREE.Mesh(domeGeo, domeMat);
    dome.position.y = baseH + drumH;
    g.add(dome);

    // Brass spire & crescent finial atop dome
    const spireY = baseH + drumH + domeH;
    const spire = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(0.018, 0.038, 0.48, 8)),
      goldMat,
    );
    spire.position.y = spireY + 0.24;
    const bead = new THREE.Mesh(
      builder.geo(new THREE.SphereGeometry(0.055, 8, 8)),
      goldMat,
    );
    bead.position.y = spireY + 0.14;
    const crescent = new THREE.Mesh(crescentGeo, goldMat);
    crescent.position.y = spireY + 0.56;
    g.add(spire, bead, crescent);
  };

  const addMinaret = (mx: number, mz: number, height: number, widthScale = 1) => {
    const m = new THREE.Group();
    m.position.set(mx, floorY, mz);
    skyline.add(m);

    const rBase = 0.24 * widthScale;
    const plinthH = height * 0.2;
    const shaftH = height * 0.62;
    const capH = height * 0.18;

    const plinth = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(rBase * 2.1, plinthH, rBase * 2.1)),
      bodyMat,
    );
    plinth.position.y = plinthH / 2;

    const shaft = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(rBase * 0.76, rBase * 0.94, shaftH, 12)),
      bodyMat,
    );
    shaft.position.y = plinthH + shaftH / 2;

    // Two cantilevered balconies (sherefe) with warm gallery lights
    let topBalcY = plinthH + shaftH * 0.94;
    for (const frac of [0.55, 0.94]) {
      const by = plinthH + shaftH * frac;
      topBalcY = by;
      const balc = new THREE.Mesh(
        builder.geo(new THREE.CylinderGeometry(rBase * 1.15, rBase * 0.8, 0.14, 12)),
        domeMat,
      );
      balc.position.y = by;
      const rim = new THREE.Mesh(
        builder.geo(new THREE.TorusGeometry(rBase * 1.12, 0.02, 6, 14)),
        goldMat,
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = by + 0.06;
      const glow = new THREE.Mesh(
        builder.geo(new THREE.CylinderGeometry(rBase * 0.78, rBase * 0.78, 0.14, 10)),
        litWinMat,
      );
      glow.position.y = by + 0.13;
      m.add(balc, rim, glow);
    }

    const capBaseY = topBalcY + 0.19;
    const cap = new THREE.Mesh(
      builder.geo(new THREE.ConeGeometry(rBase * 0.8, capH, 12)),
      domeMat,
    );
    cap.position.y = capBaseY + capH / 2;

    const spireY = capBaseY + capH;
    const spire = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(0.015, 0.028, 0.34, 8)),
      goldMat,
    );
    spire.position.y = spireY + 0.16;
    const crescent = new THREE.Mesh(crescentGeo, goldMat);
    crescent.scale.setScalar(0.8);
    crescent.position.y = spireY + 0.4;

    m.add(plinth, shaft, cap, spire, crescent);
  };

  // Grand mosque complex left-of-center (stays clear of crescent moon at x=4.1)
  addDome(-4.15, -14.8, 3.6, 1.65, 1.48, 1.55, 2);
  addMinaret(-6.4, -14.6, 4.35, 1.05);
  addMinaret(-1.85, -14.6, 4.35, 1.05);

  // Peaceful mid-horizon courtyard domes & right flanking minaret (kept clear below moon)
  addDome(0.65, -15.3, 2.75, 1.25, 0.95, 1.05, 1);
  addDome(-8.8, -15.3, 2.4, 1.15, 0.85, 0.95, 1);
  addDome(6.4, -15.5, 2.6, 1.2, 0.92, 1.0, 1);
  addMinaret(8.2, -14.9, 3.65, 0.95);
}

function addCourtyardPlinthBorder(builder: DioramaBuilder, floorY: number): void {
  const borderTex = createCanvasTex(
    builder,
    256,
    64,
    (ctx, w, h) => {
      ctx.fillStyle = '#183044';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#c9a458';
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 4, w - 4, h - 8);
      for (let i = 0; i < 8; i++) {
        const cx = (i + 0.5) * (w / 8);
        ctx.fillStyle = i % 2 === 0 ? '#244b66' : '#c9a458';
        ctx.beginPath();
        ctx.moveTo(cx, 10);
        ctx.lineTo(cx + 12, h / 2);
        ctx.lineTo(cx, h - 10);
        ctx.lineTo(cx - 12, h / 2);
        ctx.closePath();
        ctx.fill();
      }
    },
    { repeatX: 6, repeatY: 1 },
  );

  // Octagonal inlaid tile ring outside r = 2.15
  const ringGeo = builder.geo(new THREE.RingGeometry(2.16, 2.46, 8));
  ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(
    ringGeo,
    builder.stdMat({ map: borderTex, roughness: 0.48, metalness: 0.15 }),
  );
  ring.position.y = floorY + 0.012;
  ring.receiveShadow = true;

  const brassTrim = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(2.16, 0.014, 8, 8)),
    builder.stdMat({ color: '#d4ab5a', roughness: 0.28, metalness: 0.8 }),
  );
  brassTrim.rotation.x = Math.PI / 2;
  brassTrim.position.y = floorY + 0.015;
  builder.group.add(ring, brassTrim);
}

/**
 * Shared builder for an ornate hexagonal pierced-brass Moroccan Fanoos lantern
 * featuring 6 chamfered pillars, glowing geometric stained-glass inner prism,
 * pointed ogee cupola dome, and 3D crescent finial.
 */
function buildFanoosLanternCore(
  builder: DioramaBuilder,
  scale: number,
  phase: number,
  lightIntensity: number,
): THREE.Group {
  const fanoos = new THREE.Group();
  fanoos.scale.setScalar(scale);

  const brassMat = builder.stdMat({
    color: '#d9ad55',
    roughness: 0.25,
    metalness: 0.84,
  });

  // Procedural Islamic geometric star & arabesque stained-glass emissive texture
  const glassTex = createCanvasTex(
    builder,
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#241a10';
      ctx.fillRect(0, 0, w, h);

      const cols = 6;
      const cw = w / cols;
      for (let c = 0; c < cols; c++) {
        const px = c * cw;
        // Arched glowing window panel inside each hexagonal face
        const grad = ctx.createLinearGradient(px, 0, px, h);
        grad.addColorStop(0, '#ffd478');
        grad.addColorStop(0.5, '#ffaa3d');
        grad.addColorStop(1, '#e67d22');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(px + 6, h - 14);
        ctx.lineTo(px + cw - 6, h - 14);
        ctx.lineTo(px + cw - 6, 62);
        ctx.quadraticCurveTo(px + cw / 2, 18, px + 6, 62);
        ctx.closePath();
        ctx.fill();

        // Pierced-brass lattice filigree overlay (8-pointed stars + bars)
        ctx.strokeStyle = '#382512';
        ctx.lineWidth = 3;
        ctx.stroke();

        const cy = h * 0.54;
        const cx = px + cw / 2;
        ctx.strokeRect(cx - 8, cy - 8, 16, 16);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(Math.PI / 4);
        ctx.strokeRect(-8, -8, 16, 16);
        ctx.restore();

        // Tiny jewel turquoise glass accents at top/bottom of panel
        ctx.fillStyle = '#38a6ad';
        ctx.beginPath();
        ctx.arc(cx, 54, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    },
  );

  const glassMat = builder.stdMat({
    map: glassTex,
    emissive: '#ffb84d',
    emissiveMap: glassTex,
    emissiveIntensity: 1.55,
    roughness: 0.2,
    metalness: 0.1,
  });

  // 1. Lower flared hexagonal brass base saucer + hanging collar
  const lowerCup = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.21, 0.12, 0.08, 6)),
    brassMat,
  );
  lowerCup.position.y = 0.04;
  lowerCup.castShadow = true;

  const baseRing = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.225, 0.225, 0.025, 6)),
    brassMat,
  );
  baseRing.position.y = 0.09;
  fanoos.add(lowerCup, baseRing);

  // 2. Glowing hexagonal stained-glass inner core
  const bodyH = 0.38;
  const glassCore = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.185, 0.165, bodyH, 6)),
    glassMat,
  );
  glassCore.position.y = 0.1 + bodyH / 2;
  fanoos.add(glassCore);

  // 3. Six chamfered brass corner ribs framing the hexagonal stained glass
  const pillarGeo = builder.geo(new THREE.CylinderGeometry(0.015, 0.013, bodyH + 0.03, 6));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const p = new THREE.Mesh(pillarGeo, brassMat);
    p.position.set(Math.cos(a) * 0.195, 0.1 + bodyH / 2, Math.sin(a) * 0.195);
    p.castShadow = true;
    fanoos.add(p);
  }

  // 4. Upper cornice crown collar
  const crownY = 0.1 + bodyH;
  const cornice = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.22, 0.2, 0.045, 6)),
    brassMat,
  );
  cornice.position.y = crownY + 0.02;
  fanoos.add(cornice);

  // 5. Pointed ogee cupola dome via LatheGeometry (6-sided pierced look)
  const cupolaPts: THREE.Vector2[] = [
    new THREE.Vector2(0.195, 0),
    new THREE.Vector2(0.205, 0.05),
    new THREE.Vector2(0.155, 0.12),
    new THREE.Vector2(0.075, 0.19),
    new THREE.Vector2(0.024, 0.24),
    new THREE.Vector2(0, 0.26),
  ];
  const cupola = new THREE.Mesh(
    builder.geo(new THREE.LatheGeometry(cupolaPts, 6)),
    brassMat,
  );
  cupola.position.y = crownY + 0.042;
  cupola.castShadow = true;

  // Spire collar & sculpted 3D crescent finial cleanly seated atop cupola
  const spireBaseY = crownY + 0.3;
  const spire = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.012, 0.022, 0.07, 8)),
    brassMat,
  );
  spire.position.y = spireBaseY + 0.03;

  const finialCrescent = new THREE.Mesh(
    createCrescentGeometry(builder, 0.06, 0.012, true),
    brassMat,
  );
  finialCrescent.position.y = spireBaseY + 0.11;
  fanoos.add(cupola, spire, finialCrescent);

  if (lightIntensity > 0) {
    const light = new THREE.PointLight('#ffba59', lightIntensity, 4.6, 1.75);
    light.position.y = 0.1 + bodyH * 0.5;
    fanoos.add(light);
  }

  builder.pulsingEmissives.push({
    material: glassMat,
    baseIntensity: 1.55,
    amp: 0.16,
    speed: 2.1,
    phase,
  });

  return fanoos;
}

function addMoorishArchWithFanoos(
  builder: DioramaBuilder,
  x: number,
  floorY: number,
  z: number,
  rotY: number,
  phase: number,
): void {
  const archGroup = new THREE.Group();
  archGroup.position.set(x, floorY, z);
  archGroup.rotation.y = rotY;
  builder.group.add(archGroup);

  const marbleMat = builder.stdMat({ color: '#e2dac8', roughness: 0.52 });
  const brassMat = builder.stdMat({ color: '#d4aa57', roughness: 0.26, metalness: 0.82 });

  // Ornate geometric zellige & arabesque spandrel texture for the alfiz arch header
  const spandrelTex = createCanvasTex(builder, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#18374c';
    ctx.fillRect(0, 0, w, h);

    // Subtle geometric tile mosaic grid
    const step = 32;
    for (let ry = 0; ry < h; ry += step) {
      for (let rx = 0; rx < w; rx += step) {
        ctx.fillStyle = (rx + ry) % (step * 2) === 0 ? '#1f4963' : '#142f42';
        ctx.fillRect(rx + 2, ry + 2, step - 4, step - 4);
        ctx.strokeStyle = 'rgba(218, 178, 92, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(rx + step / 2, ry + 4);
        ctx.lineTo(rx + step - 4, ry + step / 2);
        ctx.lineTo(rx + step / 2, ry + step - 4);
        ctx.lineTo(rx + 4, ry + step / 2);
        ctx.closePath();
        ctx.stroke();
      }
    }

    // Gilded carved frame border around alfiz
    ctx.strokeStyle = '#d9b15b';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.strokeStyle = '#ede3cf';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, w - 36, h - 36);
  });
  const spandrelMat = builder.stdMat({ map: spandrelTex, roughness: 0.48 });

  // Twin stepped marble column bases & slender cylindrical shafts
  const colOffset = 0.92;
  const baseH = 0.2;
  const shaftH = 1.48;
  const capH = 0.2;
  const headerBaseY = baseH + shaftH + capH;

  const capGeo = builder.geo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.11, 0),
        new THREE.Vector2(0.135, 0.04),
        new THREE.Vector2(0.175, 0.14),
        new THREE.Vector2(0.19, capH),
        new THREE.Vector2(0, capH),
      ],
      12,
    ),
  );

  for (const side of [-1, 1]) {
    const cx = side * colOffset;
    const plinth = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(0.36, baseH, 0.36)),
      marbleMat,
    );
    plinth.position.set(cx, baseH / 2, 0);
    plinth.castShadow = true;
    plinth.receiveShadow = true;

    const baseCollar = new THREE.Mesh(
      builder.geo(new THREE.TorusGeometry(0.135, 0.02, 8, 16)),
      brassMat,
    );
    baseCollar.rotation.x = Math.PI / 2;
    baseCollar.position.set(cx, baseH + 0.015, 0);

    const shaft = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(0.105, 0.12, shaftH, 16)),
      marbleMat,
    );
    shaft.position.set(cx, baseH + shaftH / 2, 0);
    shaft.castShadow = true;

    const capital = new THREE.Mesh(capGeo, brassMat);
    capital.position.set(cx, baseH + shaftH, 0);

    archGroup.add(plinth, baseCollar, shaft, capital);
  }

  // Scalloped Moorish pointed horseshoe arch spandrel (ExtrudeGeometry)
  const outerW = 2.36;
  const headerH = 1.42;
  const openHalfW = 0.78;
  const lobes = 8;
  const apexY = 1.02;

  const archCurveX = (a: number) =>
    Math.cos(a) * openHalfW * (0.94 + 0.06 * Math.sin(a));
  const archCurveY = (a: number) =>
    Math.sin(a) * apexY + 0.14 * Math.pow(Math.sin(a), 3);

  const archShape = new THREE.Shape();
  archShape.moveTo(-outerW / 2, 0);
  archShape.lineTo(archCurveX(Math.PI), 0);

  // 8 symmetric scalloped multifoil lobes arching cleanly from -X to +X with pointed ogee crown
  for (let i = 0; i < lobes; i++) {
    const a0 = THREE.MathUtils.lerp(Math.PI, 0, i / lobes);
    const a1 = THREE.MathUtils.lerp(Math.PI, 0, (i + 1) / lobes);
    const aMid = (a0 + a1) * 0.5;

    const cuspScale1 = i === lobes - 1 ? 1.0 : 0.91;
    const x1 = archCurveX(a1) * cuspScale1;
    const y1 = i === lobes - 1 ? 0 : archCurveY(a1) * cuspScale1;
    const cx = archCurveX(aMid) * 1.08;
    const cy = archCurveY(aMid) * 1.08;
    archShape.quadraticCurveTo(cx, cy, x1, y1);
  }

  archShape.lineTo(outerW / 2, 0);
  archShape.lineTo(outerW / 2, headerH);
  archShape.lineTo(-outerW / 2, headerH);
  archShape.closePath();

  const archGeo = builder.geo(
    new THREE.ExtrudeGeometry(archShape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.02,
      bevelThickness: 0.02,
    }),
  );
  archGeo.translate(0, 0, -0.12);
  normalizePlanarUVs(archGeo);

  const archMesh = new THREE.Mesh(archGeo, spandrelMat);
  archMesh.position.y = headerBaseY;
  archMesh.castShadow = true;
  archMesh.receiveShadow = true;
  archGroup.add(archMesh);

  // Carved brass cornice crowning the alfiz header
  const cornice = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(outerW + 0.16, 0.1, 0.34)),
    brassMat,
  );
  cornice.position.y = headerBaseY + headerH + 0.05;
  cornice.castShadow = true;

  // Decorative brass cresting merlons along top of cornice
  const merlonGeo = builder.geo(new THREE.ConeGeometry(0.07, 0.14, 4));
  for (let m = -4; m <= 4; m++) {
    const merlon = new THREE.Mesh(merlonGeo, brassMat);
    merlon.position.set(m * 0.26, headerBaseY + headerH + 0.16, 0);
    merlon.rotation.y = Math.PI / 4;
    archGroup.add(merlon);
  }
  archGroup.add(cornice);

  // Hanging pierced-brass Fanoos suspended cleanly from the pointed apex hook
  const apexWorldLocalY = headerBaseY + archCurveY(Math.PI / 2) * 0.91;
  const hookPlate = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 8)),
    brassMat,
  );
  hookPlate.position.set(0, apexWorldLocalY + 0.015, 0);
  archGroup.add(hookPlate);

  const chainPivot = new THREE.Group();
  chainPivot.position.set(0, apexWorldLocalY - 0.01, 0);
  archGroup.add(chainPivot);

  // Interlocking brass chain links connecting hook cleanly to the fanoos finial ring
  const linkGeo = builder.geo(new THREE.TorusGeometry(0.026, 0.006, 6, 12));
  for (let l = 0; l < 4; l++) {
    const link = new THREE.Mesh(linkGeo, brassMat);
    link.position.y = -0.025 - l * 0.038;
    link.rotation.y = (l % 2) * (Math.PI / 2);
    chainPivot.add(link);
  }

  const fanoos = buildFanoosLanternCore(builder, 0.82, phase, 0.95);
  // Finial crescent center sits at local 0.89 -> top tip at ~0.95 -> scaled by 0.82 = 0.78
  fanoos.position.y = -0.155 - 0.78;
  chainPivot.add(fanoos);

  // Brass eyelet ring connecting bottom chain link to fanoos top
  const eyelet = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.022, 0.006, 6, 12)),
    brassMat,
  );
  eyelet.position.y = -0.175;
  chainPivot.add(eyelet);

  // Gentle hanging pendant drop below the hanging fanoos
  const drop = new THREE.Mesh(
    builder.geo(new THREE.ConeGeometry(0.032, 0.12, 6)),
    brassMat,
  );
  drop.rotation.x = Math.PI;
  drop.position.y = fanoos.position.y - 0.05;
  chainPivot.add(drop);

  builder.swayingObjects.push({ mesh: chainPivot, phase, amp: 0.045 });
}

function addStandingPedestalFanoos(
  builder: DioramaBuilder,
  x: number,
  floorY: number,
  z: number,
  scale: number,
  phase: number,
  lightIntensity: number,
): void {
  const root = new THREE.Group();
  root.position.set(x, floorY, z);
  root.scale.setScalar(scale);
  builder.group.add(root);

  const brassMat = builder.stdMat({
    color: '#d4a852',
    roughness: 0.27,
    metalness: 0.84,
  });

  // Turned brass pedestal stand grounded cleanly at y = 0 up to collar cup y = 0.74
  const standProfile: THREE.Vector2[] = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.24, 0),
    new THREE.Vector2(0.23, 0.04),
    new THREE.Vector2(0.17, 0.09),
    new THREE.Vector2(0.065, 0.15),
    new THREE.Vector2(0.052, 0.34),
    new THREE.Vector2(0.082, 0.39),
    new THREE.Vector2(0.045, 0.44),
    new THREE.Vector2(0.055, 0.65),
    new THREE.Vector2(0.135, 0.72),
    new THREE.Vector2(0.145, 0.75),
    new THREE.Vector2(0, 0.75),
  ];
  const stand = new THREE.Mesh(
    builder.geo(new THREE.LatheGeometry(standProfile, 12)),
    brassMat,
  );
  stand.castShadow = true;
  stand.receiveShadow = true;
  root.add(stand);

  // Fanoos body seated directly onto the top cup of the pedestal stand (zero gap!)
  const fanoos = buildFanoosLanternCore(builder, 0.96, phase, lightIntensity);
  fanoos.position.y = 0.74;
  root.add(fanoos);
}

function addHospitalityTrayTable(
  builder: DioramaBuilder,
  x: number,
  floorY: number,
  z: number,
): void {
  const group = new THREE.Group();
  group.position.set(x, floorY, z);
  builder.group.add(group);

  // Mother-of-pearl & brass 8-pointed star inlay texture for dark walnut table
  const marquetryTex = createCanvasTex(builder, 256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    ctx.fillStyle = '#331d13';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#d4aa57';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 114, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#e8dec8';
    for (let r = 0; r < 2; r++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((r * Math.PI) / 4);
      ctx.strokeStyle = '#e8dec8';
      ctx.lineWidth = 5;
      ctx.strokeRect(-54, -54, 108, 108);
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fill();
  });

  const woodMat = builder.stdMat({ color: '#2e1a11', roughness: 0.56 });
  const topMat = builder.stdMat({ map: marquetryTex, roughness: 0.32 });
  const brassMat = builder.stdMat({ color: '#dfb45e', roughness: 0.24, metalness: 0.86 });

  const tableH = 0.39;
  // Carved octagonal tabletop
  const topDisc = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.49, 0.48, 0.044, 8)),
    [woodMat, topMat, woodMat],
  );
  topDisc.position.y = tableH - 0.022;
  topDisc.castShadow = true;
  topDisc.receiveShadow = true;
  group.add(topDisc);

  // 8 arched Moorish-cutout leg panels beneath octagonal tabletop
  const panelShape = new THREE.Shape();
  const pw = 0.34;
  const ph = tableH - 0.04;
  panelShape.moveTo(-pw / 2, 0);
  panelShape.lineTo(-pw / 2 + 0.06, 0);
  panelShape.lineTo(-pw / 2 + 0.06, ph * 0.52);
  panelShape.quadraticCurveTo(0, ph * 0.92, pw / 2 - 0.06, ph * 0.52);
  panelShape.lineTo(pw / 2 - 0.06, 0);
  panelShape.lineTo(pw / 2, 0);
  panelShape.lineTo(pw / 2, ph);
  panelShape.lineTo(-pw / 2, ph);
  panelShape.closePath();

  const panelGeo = builder.geo(
    new THREE.ExtrudeGeometry(panelShape, { depth: 0.026, bevelEnabled: false }),
  );
  panelGeo.translate(0, 0, -0.013);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const panel = new THREE.Mesh(panelGeo, woodMat);
    panel.position.set(Math.sin(a) * 0.41, 0, Math.cos(a) * 0.41);
    panel.rotation.y = a;
    panel.castShadow = true;
    group.add(panel);
  }

  // Ornate engraved brass hospitality tray (Siniya)
  const trayTex = createCanvasTex(builder, 256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    ctx.fillStyle = '#e0b862';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#996d24';
    ctx.lineWidth = 2.5;
    for (const r of [35, 65, 95, 112]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 35, cy + Math.sin(a) * 35);
      ctx.lineTo(cx + Math.cos(a) * 112, cy + Math.sin(a) * 112);
      ctx.stroke();
    }
  });
  const trayMat = builder.stdMat({
    map: trayTex,
    roughness: 0.25,
    metalness: 0.85,
  });

  const trayGeo = builder.geo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.32, 0),
        new THREE.Vector2(0.375, 0.032),
        new THREE.Vector2(0.382, 0.038),
        new THREE.Vector2(0.32, 0.015),
        new THREE.Vector2(0, 0.012),
      ],
      32,
    ),
  );
  const tray = new THREE.Mesh(trayGeo, trayMat);
  tray.position.y = tableH;
  tray.receiveShadow = true;
  tray.castShadow = true;
  group.add(tray);

  const traySurfaceY = tableH + 0.013;

  // Long-spouted Arabian Brass Dallah Coffee Pot
  const dallah = new THREE.Group();
  dallah.position.set(-0.11, traySurfaceY, -0.05);
  dallah.rotation.y = -0.45;
  group.add(dallah);

  const dallahPts: THREE.Vector2[] = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.064, 0),
    new THREE.Vector2(0.052, 0.025),
    new THREE.Vector2(0.1, 0.095),
    new THREE.Vector2(0.088, 0.16),
    new THREE.Vector2(0.042, 0.205),
    new THREE.Vector2(0.056, 0.27),
    new THREE.Vector2(0.072, 0.295),
    new THREE.Vector2(0.055, 0.295),
    new THREE.Vector2(0.048, 0.345),
    new THREE.Vector2(0.014, 0.375),
    new THREE.Vector2(0.018, 0.405),
    new THREE.Vector2(0, 0.425),
  ];
  const dallahBody = new THREE.Mesh(
    builder.geo(new THREE.LatheGeometry(dallahPts, 24)),
    brassMat,
  );
  dallahBody.castShadow = true;

  // Iconic sweeping long crescent-beak spout
  const dallahSpout = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(0.068, 0.135, 0),
          new THREE.Vector3(0.145, 0.165, 0),
          new THREE.Vector3(0.195, 0.245, 0),
          new THREE.Vector3(0.225, 0.315, 0),
        ],
        0.024,
        0.006,
        16,
        8,
      ),
    ),
    brassMat,
  );
  dallahSpout.castShadow = true;

  // Sweeping S-scroll handle
  const dallahHandle = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(-0.052, 0.268, 0),
          new THREE.Vector3(-0.145, 0.265, 0),
          new THREE.Vector3(-0.155, 0.16, 0),
          new THREE.Vector3(-0.082, 0.085, 0),
        ],
        0.011,
        0.009,
        16,
        8,
      ),
    ),
    brassMat,
  );
  dallahHandle.castShadow = true;
  dallah.add(dallahBody, dallahSpout, dallahHandle);

  // Brass footed hospitality bowl filled with glossy Medjool dates
  const bowlPos = new THREE.Vector3(0.13, traySurfaceY, 0.04);
  const bowlGeo = builder.geo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.048, 0),
        new THREE.Vector2(0.025, 0.022),
        new THREE.Vector2(0.088, 0.055),
        new THREE.Vector2(0.105, 0.082),
        new THREE.Vector2(0.095, 0.082),
        new THREE.Vector2(0.05, 0.042),
        new THREE.Vector2(0, 0.038),
      ],
      20,
    ),
  );
  const bowl = new THREE.Mesh(bowlGeo, brassMat);
  bowl.position.copy(bowlPos);
  bowl.castShadow = true;
  group.add(bowl);

  const dateGeo = builder.geo(new THREE.SphereGeometry(0.022, 10, 10));
  dateGeo.scale(1.55, 0.88, 0.92);
  const dateMat = builder.stdMat({
    color: '#4f1d0d',
    roughness: 0.16,
    metalness: 0.08,
  });
  const rng = createRng(8812);
  for (let d = 0; d < 11; d++) {
    const layer = d < 7 ? 0 : 1;
    const rad = layer === 0 ? 0.042 : 0.018;
    const a = (d / (layer === 0 ? 7 : 4)) * Math.PI * 2 + layer * 0.5;
    const date = new THREE.Mesh(dateGeo, dateMat);
    date.position.set(
      bowlPos.x + Math.cos(a) * rad,
      bowlPos.y + 0.054 + layer * 0.024,
      bowlPos.z + Math.sin(a) * rad,
    );
    date.rotation.set(
      (rng() - 0.5) * 0.6,
      rng() * Math.PI * 2,
      (rng() - 0.5) * 0.6,
    );
    date.castShadow = true;
    group.add(date);
  }

  // Two small porcelain & gold finjan coffee cups on the tray
  const finjanGeo = builder.geo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.022, 0),
        new THREE.Vector2(0.036, 0.048),
        new THREE.Vector2(0.032, 0.048),
        new THREE.Vector2(0.018, 0.01),
        new THREE.Vector2(0, 0.01),
      ],
      16,
    ),
  );
  const finjanMat = builder.stdMat({ color: '#f5efe2', roughness: 0.16 });
  const coffeeDisc = builder.geo(new THREE.CircleGeometry(0.029, 12));
  coffeeDisc.rotateX(-Math.PI / 2);
  const coffeeMat = builder.stdMat({ color: '#3b1d0c', roughness: 0.12 });

  for (const [fx, fz] of [
    [-0.01, 0.16],
    [0.14, -0.13],
  ]) {
    const cup = new THREE.Mesh(finjanGeo, finjanMat);
    cup.position.set(fx, traySurfaceY, fz);
    const cof = new THREE.Mesh(coffeeDisc, coffeeMat);
    cof.position.set(fx, traySurfaceY + 0.041, fz);
    group.add(cup, cof);
  }
}

function addCourtyardOlivePlanter(
  builder: DioramaBuilder,
  x: number,
  floorY: number,
  z: number,
  seed: number,
): void {
  const g = new THREE.Group();
  g.position.set(x, floorY, z);
  builder.group.add(g);

  const rng = createRng(seed);
  const potMat = builder.stdMat({ color: '#21455c', roughness: 0.42, metalness: 0.1 });
  const rimMat = builder.stdMat({ color: '#c9a458', roughness: 0.35, metalness: 0.65 });

  const potGeo = builder.geo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.24, 0),
        new THREE.Vector2(0.32, 0.32),
        new THREE.Vector2(0.29, 0.44),
        new THREE.Vector2(0.33, 0.48),
        new THREE.Vector2(0.28, 0.48),
        new THREE.Vector2(0, 0.42),
      ],
      8,
    ),
  );
  const pot = new THREE.Mesh(potGeo, potMat);
  pot.castShadow = true;
  pot.receiveShadow = true;
  const band = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.32, 0.32, 0.035, 8)),
    rimMat,
  );
  band.position.y = 0.32;
  const soil = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 8)),
    builder.stdMat({ color: '#2b2018', roughness: 0.92 }),
  );
  soil.position.y = 0.43;
  g.add(pot, band, soil);

  // Slender olive tree trunk & forked branches
  const barkMat = builder.stdMat({ color: '#4d4136', roughness: 0.9 });
  const trunk = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(0, 0.42, 0),
          new THREE.Vector3(-0.04, 0.95, 0.03),
          new THREE.Vector3(0.05, 1.48, -0.02),
        ],
        0.075,
        0.035,
        10,
        8,
      ),
    ),
    barkMat,
  );
  trunk.castShadow = true;
  g.add(trunk);

  const boughs = [
    [new THREE.Vector3(-0.02, 1.1, 0.02), new THREE.Vector3(-0.34, 1.48, 0.22)],
    [new THREE.Vector3(0.02, 1.25, 0), new THREE.Vector3(0.36, 1.62, -0.18)],
    [new THREE.Vector3(0.04, 1.44, -0.02), new THREE.Vector3(0.06, 1.88, 0.26)],
  ];
  const centers: THREE.Vector3[] = [new THREE.Vector3(0.05, 1.65, -0.02)];
  for (const pts of boughs) {
    g.add(
      new THREE.Mesh(
        builder.geo(createTaperedTubeGeometry(pts, 0.038, 0.015, 8, 6)),
        barkMat,
      ),
    );
    centers.push(pts[1]);
  }

  // Silvery-sage elliptical olive leaves
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.032, 0.045, 0, 0.12);
  leafShape.quadraticCurveTo(-0.032, 0.045, 0, 0);
  const leafGeo = builder.geo(new THREE.ShapeGeometry(leafShape, 3));
  const leafMat = builder.stdMat({
    color: '#ffffff',
    roughness: 0.68,
    side: THREE.DoubleSide,
  });

  const perCenter = 24;
  const inst = new THREE.InstancedMesh(leafGeo, leafMat, centers.length * perCenter);
  const palette = [
    new THREE.Color('#5a7558'),
    new THREE.Color('#708a6b'),
    new THREE.Color('#476148'),
  ];
  const dummy = new THREE.Object3D();
  let idx = 0;
  for (const c of centers) {
    for (let k = 0; k < perCenter; k++) {
      const a = rng() * Math.PI * 2;
      const r = 0.06 + rng() * 0.26;
      dummy.position.set(
        c.x + Math.cos(a) * r,
        c.y + (rng() - 0.3) * 0.28,
        c.z + Math.sin(a) * r,
      );
      dummy.rotation.set((rng() - 0.5) * 2.1, rng() * Math.PI * 2, (rng() - 0.5) * 2.1);
      dummy.scale.setScalar(0.85 + rng() * 0.55);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
      inst.setColorAt(idx, palette[idx % palette.length]);
      idx++;
    }
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  g.add(inst);
}

// ============================================================================
// PUBLIC EXPORT
// ============================================================================

export function buildMoonFestivalsDiorama(
  builder: DioramaBuilder,
  atmosphereId: string,
  floorY: number,
): boolean {
  if (atmosphereId === 'event-mid-autumn') {
    buildMidAutumnDiorama(builder, floorY);
    return true;
  }
  if (atmosphereId === 'event-eid-fitr') {
    buildEidFitrDiorama(builder, floorY);
    return true;
  }
  return false;
}
