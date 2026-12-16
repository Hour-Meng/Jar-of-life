import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng, createTaperedTubeGeometry, type DioramaBuilder } from './dioramaKit';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function makeCanvasTexture(
  builder: DioramaBuilder,
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = builder.tex(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  return tex;
}

function orientAlongTangent(obj: THREE.Object3D, tangent: THREE.Vector3): void {
  const up = new THREE.Vector3(0, 1, 0);
  const dir = tangent.clone().normalize();
  obj.quaternion.setFromUnitVectors(up, dir);
}

/**
 * Merges indexed or non-indexed BufferGeometries safely after normalizing attributes,
 * disposing temporary source geometries so zero GPU memory leaks remain.
 */
function mergeAndTrack(
  builder: DioramaBuilder,
  parts: THREE.BufferGeometry[],
): THREE.BufferGeometry {
  const normalized = parts.map((g) => {
    const nonIdx = g.index ? g.toNonIndexed() : g.clone();
    if (!nonIdx.getAttribute('normal')) nonIdx.computeVertexNormals();
    if (!nonIdx.getAttribute('uv')) {
      const count = nonIdx.getAttribute('position').count;
      nonIdx.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
    }
    g.dispose();
    return nonIdx;
  });
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) g.dispose();
  if (!merged) {
    return builder.geo(new THREE.BufferGeometry());
  }
  return builder.geo(merged);
}

/**
 * Builds a single cupped, reflexed-lip rose petal geometry oriented upward along +Y
 * from its base claw at (0, 0, 0).
 */
function createCuppedRosePetalGeometry(
  width: number,
  length: number,
  cupDepth: number,
  tipReflex: number,
): THREE.BufferGeometry {
  const uSegs = 6;
  const vSegs = 6;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let j = 0; j <= vSegs; j++) {
    const v = j / vSegs; // 0 = base claw, 1 = upper rim
    // Obovate-heart width envelope
    const widthProfile = Math.sin(Math.pow(v, 0.62) * Math.PI * 0.92);
    const cleft = v > 0.85 ? 1 - 0.08 * Math.pow((v - 0.85) / 0.15, 2) : 1;

    for (let i = 0; i <= uSegs; i++) {
      const u = i / uSegs;
      const su = u * 2 - 1; // -1..1 across petal width

      const px = su * (width * 0.5) * (0.22 + 0.78 * widthProfile);
      const py = v * length * (cleft - 0.05 * su * su * v);

      // Cupped outward belly (+Z) wrapping gently around flower center, with reflexed upper rim
      const cupZ = cupDepth * Math.sin(v * Math.PI * 0.85) * (1 - 0.75 * su * su);
      const reflexZ = v > 0.74 ? tipReflex * Math.pow((v - 0.74) / 0.26, 1.8) : 0;
      const pz = cupZ + reflexZ;

      positions.push(px, py, pz);
      uvs.push(u, v);
    }
  }

  for (let j = 0; j < vSegs; j++) {
    for (let i = 0; i < uSegs; i++) {
      const a = j * (uSegs + 1) + i;
      const b = a + 1;
      const c = a + (uSegs + 1);
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an arched botanical leaf geometry with a central midrib crease and natural droop.
 */
function createBotanicalLeafGeometry(
  width: number,
  length: number,
  cordate: boolean,
): THREE.BufferGeometry {
  const uSegs = 6;
  const vSegs = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let j = 0; j <= vSegs; j++) {
    const v = j / vSegs;
    let wEnv: number;
    if (cordate) {
      // Broad heart-shaped sunflower leaf
      wEnv = Math.sin(Math.pow(v, 0.45) * Math.PI) * (1.15 - 0.35 * v);
    } else {
      // Ovate pointed rose leaflet with subtle serrated edge wave
      const serration = v > 0.15 && v < 0.92 ? 1 + 0.08 * Math.sin(v * Math.PI * 12) : 1;
      wEnv = Math.sin(Math.pow(v, 0.68) * Math.PI) * serration;
    }

    const droopY = -length * 0.22 * v * v + length * 0.06 * Math.sin(v * Math.PI);
    const zLen = v * length;

    for (let i = 0; i <= uSegs; i++) {
      const u = i / uSegs;
      const su = u * 2 - 1;
      const px = su * width * 0.5 * wEnv;
      // Central midrib V-fold
      const foldY = Math.abs(su) * width * 0.11 * wEnv;
      // Heart-base lobes pull slightly backward near v=0
      const baseLobeZ = cordate && v < 0.22 ? -width * 0.14 * (1 - v / 0.22) * Math.abs(su) : 0;
      positions.push(px, droopY + foldY, zLen + baseLobeZ);
      uvs.push(u, v);
    }
  }

  for (let j = 0; j < vSegs; j++) {
    for (let i = 0; i < uSegs; i++) {
      const a = j * (uSegs + 1) + i;
      const b = a + 1;
      const c = a + (uSegs + 1);
      const d = c + 1;
      indices.push(a, c, d);
      indices.push(a, d, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a pointed lance-shaped sunflower ray petal radiating along +Y.
 */
function createSunflowerPetalGeometry(width: number, length: number): THREE.BufferGeometry {
  const uSegs = 4;
  const vSegs = 7;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let j = 0; j <= vSegs; j++) {
    const v = j / vSegs;
    const wEnv = Math.sin(Math.pow(v, 0.58) * Math.PI) * (1 - 0.12 * v);
    const archZ = Math.sin(v * Math.PI * 0.85) * length * 0.09 - v * v * length * 0.12;
    for (let i = 0; i <= uSegs; i++) {
      const u = i / uSegs;
      const su = u * 2 - 1;
      const px = su * width * 0.5 * wEnv;
      const ridgeZ = (1 - Math.abs(su)) * width * 0.09 * wEnv;
      positions.push(px, v * length, archZ + ridgeZ);
      uvs.push(u, v);
    }
  }

  for (let j = 0; j < vSegs; j++) {
    for (let i = 0; i < uSegs; i++) {
      const a = j * (uSegs + 1) + i;
      const b = a + 1;
      const c = a + (uSegs + 1);
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createBotanicalLeafTexture(
  builder: DioramaBuilder,
  baseHex: string,
  darkHex: string,
  veinHex: string,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const grad = ctx.createLinearGradient(0, 0, 128, 128);
  grad.addColorStop(0, darkHex);
  grad.addColorStop(0.5, baseHex);
  grad.addColorStop(1, darkHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = veinHex;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(64, 4);
  ctx.lineTo(64, 124);
  ctx.stroke();

  ctx.lineWidth = 1.4;
  for (let y = 20; y <= 104; y += 16) {
    const span = 46 * Math.sin((y / 128) * Math.PI);
    ctx.beginPath();
    ctx.moveTo(64, y);
    ctx.quadraticCurveTo(64 - span * 0.5, y - 4, 64 - span, y - 11);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(64, y);
    ctx.quadraticCurveTo(64 + span * 0.5, y - 4, 64 + span, y - 11);
    ctx.stroke();
  }
  return makeCanvasTexture(builder, canvas);
}

// ============================================================================
// EVENT 1: Mid-Winter Hearth (`event-valentine`)
// ============================================================================

function createWalnutWoodTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const rng = createRng(14022026);
  ctx.fillStyle = '#47291e';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 65; i++) {
    const y = rng() * 256;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(30, 14, 10, 0.36)' : 'rgba(104, 64, 46, 0.25)';
    ctx.lineWidth = 1 + rng() * 3.2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + (rng() - 0.5) * 14, 170, y + (rng() - 0.5) * 14, 256, y);
    ctx.stroke();
  }
  return makeCanvasTexture(builder, canvas);
}

function createParchmentLetterTexture(
  builder: DioramaBuilder,
  withScript: boolean,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const rng = createRng(withScript ? 21491 : 21492);

  // Creamy aged cotton rag parchment
  const grad = ctx.createRadialGradient(128, 128, 25, 128, 128, 178);
  grad.addColorStop(0, '#faf2e4');
  grad.addColorStop(0.75, '#f2e3cc');
  grad.addColorStop(1, '#dfc7a8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle paper fibers
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(160, 126, 92, 0.08)' : 'rgba(255, 252, 245, 0.22)';
    ctx.fillRect(rng() * 256, rng() * 256, 2 + rng() * 4, 1);
  }

  // Thin double border frame
  ctx.strokeStyle = 'rgba(155, 112, 86, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(14, 14, 228, 228);

  if (withScript) {
    // Elegant sepia-ink cursive calligraphy script lines
    ctx.strokeStyle = 'rgba(72, 43, 35, 0.78)';
    ctx.lineWidth = 1.65;
    ctx.lineCap = 'round';

    // Salutation line
    ctx.beginPath();
    let cx = 36;
    let cy = 48;
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 10; s++) {
      cx += 8 + rng() * 4;
      const peak = (rng() - 0.5) * 9;
      ctx.quadraticCurveTo(cx - 4, cy + peak, cx, cy + (rng() - 0.5) * 3);
    }
    ctx.stroke();

    // Body cursive paragraphs
    for (let line = 0; line < 7; line++) {
      const yBase = 74 + line * 21;
      const lineLen = line === 6 ? 112 : 178 - rng() * 24;
      ctx.beginPath();
      let x = 34;
      ctx.moveTo(x, yBase);
      while (x < 34 + lineLen) {
        const step = 7 + rng() * 5;
        const nextX = Math.min(34 + lineLen, x + step);
        const loop = (rng() > 0.72 ? -9 : 5) * (0.6 + rng() * 0.6);
        ctx.quadraticCurveTo((x + nextX) * 0.5, yBase + loop, nextX, yBase + (rng() - 0.5) * 2.5);
        x = nextX;
        // Occasional small word gap
        if (rng() > 0.82 && x + 10 < 34 + lineLen) {
          x += 6;
          ctx.moveTo(x, yBase);
        }
      }
      ctx.stroke();
    }

    // Small crimson wax-ink heart flourish at sign-off
    ctx.fillStyle = 'rgba(158, 28, 36, 0.72)';
    ctx.beginPath();
    ctx.moveTo(192, 212);
    ctx.bezierCurveTo(186, 203, 174, 208, 192, 224);
    ctx.bezierCurveTo(210, 208, 198, 203, 192, 212);
    ctx.fill();
  }

  return makeCanvasTexture(builder, canvas);
}

function createFeatherVaneTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 256);
  ctx.clearRect(0, 0, 128, 256);

  // Soft ivory-cream plume base fading to dusty rose-gold tip
  const grad = ctx.createLinearGradient(0, 256, 0, 0);
  grad.addColorStop(0, '#f7f1e6');
  grad.addColorStop(0.6, '#fdf9f2');
  grad.addColorStop(0.86, '#ead0c9');
  grad.addColorStop(1, '#c97b74');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(64, 248);
  ctx.bezierCurveTo(18, 204, 16, 86, 64, 10);
  ctx.bezierCurveTo(112, 86, 110, 204, 64, 248);
  ctx.closePath();
  ctx.fill();

  // Diagonal feather barb striations
  ctx.strokeStyle = 'rgba(166, 128, 118, 0.28)';
  ctx.lineWidth = 1.2;
  for (let y = 24; y < 236; y += 6) {
    const w = 44 * Math.sin(((y - 10) / 240) * Math.PI);
    ctx.beginPath();
    ctx.moveTo(64, y);
    ctx.lineTo(64 - w, y - 14);
    ctx.moveTo(64, y);
    ctx.lineTo(64 + w, y - 14);
    ctx.stroke();
  }

  return makeCanvasTexture(builder, canvas);
}

function createLimestoneAshlarTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const rng = createRng(9931);
  ctx.fillStyle = '#dec4bc';
  ctx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const cols = 4;
  const rh = 256 / rows;
  const cw = 256 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : cw * 0.5;
    for (let c = -1; c <= cols; c++) {
      const bx = c * cw + offset;
      const by = r * rh;
      const shade = 210 + Math.floor((rng() - 0.5) * 18);
      ctx.fillStyle = `rgb(${shade + 14}, ${shade - 10}, ${shade - 16})`;
      ctx.fillRect(bx + 1.5, by + 1.5, cw - 3, rh - 3);
    }
  }

  // Soft travertine pitting & warm rose-ochre patina
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(176, 132, 122, 0.14)' : 'rgba(255, 244, 238, 0.16)';
    ctx.beginPath();
    ctx.arc(rng() * 256, rng() * 256, 1 + rng() * 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  return makeCanvasTexture(builder, canvas, 2, 2);
}

function createWovenLinenRugTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#ead9d1';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle woven linen threads
  ctx.fillStyle = 'rgba(182, 136, 126, 0.16)';
  for (let i = 0; i < 256; i += 4) {
    ctx.fillRect(i, 0, 1, 256);
    ctx.fillRect(0, i, 256, 1);
  }

  // Rose-terracotta geometric border bands
  ctx.strokeStyle = '#b95c52';
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, 228, 228);

  ctx.strokeStyle = '#d39287';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, 200, 200);

  // Subtle central diamond woven motif
  ctx.strokeStyle = 'rgba(185, 92, 82, 0.38)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(128, 52);
  ctx.lineTo(204, 128);
  ctx.lineTo(128, 204);
  ctx.lineTo(52, 128);
  ctx.closePath();
  ctx.stroke();

  return makeCanvasTexture(builder, canvas);
}

function createGlazedCeramicTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#f5eae6');
  grad.addColorStop(0.2, '#ebd4cd');
  grad.addColorStop(0.75, '#dfc0b7');
  grad.addColorStop(1, '#c89e95');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Vertical fluting shading
  for (let i = 0; i < 24; i++) {
    const x = (i / 24) * 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 250, 246, 0.28)' : 'rgba(148, 102, 92, 0.14)';
    ctx.fillRect(x, 0, 256 / 24, 256);
  }

  // Delicate rose-gold band near shoulder
  ctx.fillStyle = 'rgba(206, 160, 92, 0.65)';
  ctx.fillRect(0, 44, 256, 6);
  ctx.fillRect(0, 56, 256, 2);

  return makeCanvasTexture(builder, canvas);
}

interface RosePaletteMaterials {
  calyxMat: THREE.MeshStandardMaterial;
  stemMat: THREE.MeshStandardMaterial;
  leafMat: THREE.MeshStandardMaterial;
  petalGeoOuter: THREE.BufferGeometry;
  petalGeoInner: THREE.BufferGeometry;
  sepalGeo: THREE.BufferGeometry;
  leafGeo: THREE.BufferGeometry;
  thornGeo: THREE.BufferGeometry;
}

function createRoseSharedAssets(builder: DioramaBuilder): RosePaletteMaterials {
  const leafTex = createBotanicalLeafTexture(builder, '#3d5d38', '#253b21', '#5a7e50');
  const calyxMat = builder.stdMat({
    color: '#45663b',
    roughness: 0.68,
    side: THREE.DoubleSide,
  });
  const stemMat = builder.stdMat({ color: '#395531', roughness: 0.72 });
  const leafMat = builder.stdMat({
    map: leafTex,
    roughness: 0.44,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const petalGeoOuter = builder.geo(createCuppedRosePetalGeometry(0.115, 0.125, 0.036, 0.028));
  const petalGeoInner = builder.geo(createCuppedRosePetalGeometry(0.085, 0.102, 0.032, 0.012));
  const sepalGeo = builder.geo(createSunflowerPetalGeometry(0.032, 0.092));
  const leafGeo = builder.geo(createBotanicalLeafGeometry(0.088, 0.135, false));
  const thornGeo = builder.geo(new THREE.ConeGeometry(0.0085, 0.028, 5));

  return {
    calyxMat,
    stemMat,
    leafMat,
    petalGeoOuter,
    petalGeoInner,
    sepalGeo,
    leafGeo,
    thornGeo,
  };
}

/**
 * Builds a multi-petal velvet rose (inner bud spiral + middle cupped whorl + outer reflexed whorl
 * + green calyx receptacle + 5 arching sepals) anchored cleanly at (0, 0, 0) pointing +Y.
 */
function buildRoseBloom(
  builder: DioramaBuilder,
  assets: RosePaletteMaterials,
  petalMat: THREE.MeshStandardMaterial,
  innerMat: THREE.MeshStandardMaterial,
  scale = 1,
  isBud = false,
): THREE.Group {
  const rose = new THREE.Group();
  rose.scale.setScalar(scale);

  // Green receptacle cup joining stem cleanly to base of petals
  const recepPts = [
    new THREE.Vector2(0.008, -0.025),
    new THREE.Vector2(0.014, 0.0),
    new THREE.Vector2(0.034, 0.024),
    new THREE.Vector2(0.028, 0.04),
    new THREE.Vector2(0.0, 0.042),
  ];
  const recep = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(recepPts, 10)), assets.calyxMat);
  rose.add(recep);

  // 5 pointed green calyx sepals flaring underneath outer petals
  for (let s = 0; s < 5; s++) {
    const a = (s / 5) * Math.PI * 2;
    const holder = new THREE.Group();
    holder.position.set(Math.cos(a) * 0.026, 0.036, Math.sin(a) * 0.026);
    holder.rotation.y = -a + Math.PI / 2;
    const sepal = new THREE.Mesh(assets.sepalGeo, assets.calyxMat);
    sepal.rotation.x = isBud ? 0.34 : 1.12;
    holder.add(sepal);
    rose.add(holder);
  }

  // Tightly spiraled inner heart cone
  const heart = new THREE.Mesh(
    builder.geo(new THREE.ConeGeometry(0.028, 0.072, 9)),
    innerMat,
  );
  heart.position.y = 0.068;
  rose.add(heart);

  // Inner spiraled petals (4)
  for (let i = 0; i < 4; i++) {
    const a = i * 2.39996;
    const pivot = new THREE.Group();
    pivot.position.set(Math.cos(a) * 0.014, 0.038, Math.sin(a) * 0.014);
    pivot.rotation.y = -a + Math.PI / 2;
    const petal = new THREE.Mesh(assets.petalGeoInner, innerMat);
    petal.rotation.x = isBud ? 0.14 : 0.32;
    petal.castShadow = true;
    pivot.add(petal);
    rose.add(pivot);
  }

  if (!isBud) {
    // Middle cupped whorl (5 petals)
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.45;
      const pivot = new THREE.Group();
      pivot.position.set(Math.cos(a) * 0.024, 0.036, Math.sin(a) * 0.024);
      pivot.rotation.y = -a + Math.PI / 2;
      const petal = new THREE.Mesh(assets.petalGeoInner, petalMat);
      petal.rotation.x = 0.62;
      petal.scale.set(1.12, 1.08, 1);
      petal.castShadow = true;
      pivot.add(petal);
      rose.add(pivot);
    }

    // Outer reflexed velvet whorl (6 petals)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.18;
      const pivot = new THREE.Group();
      pivot.position.set(Math.cos(a) * 0.03, 0.032, Math.sin(a) * 0.03);
      pivot.rotation.y = -a + Math.PI / 2;
      const petal = new THREE.Mesh(assets.petalGeoOuter, petalMat);
      petal.rotation.x = 0.96 + (i % 2) * 0.12;
      petal.castShadow = true;
      pivot.add(petal);
      rose.add(pivot);
    }
  }

  return rose;
}

/**
 * Adds a compound 3-leaflet rose leaf sprig onto a stem node.
 */
function buildRoseLeafSprig(
  assets: RosePaletteMaterials,
  scale = 1,
): THREE.Group {
  const sprig = new THREE.Group();
  sprig.scale.setScalar(scale);

  // Short petiole
  const petiole = new THREE.Mesh(assets.thornGeo, assets.stemMat);
  petiole.scale.set(0.55, 2.0, 0.55);
  petiole.rotation.x = Math.PI / 2;
  petiole.position.z = 0.026;
  sprig.add(petiole);

  // Terminal leaflet + 2 lateral leaflets
  const mainLeaf = new THREE.Mesh(assets.leafGeo, assets.leafMat);
  mainLeaf.position.set(0, 0, 0.048);
  mainLeaf.castShadow = true;
  sprig.add(mainLeaf);

  for (const side of [-1, 1]) {
    const lat = new THREE.Mesh(assets.leafGeo, assets.leafMat);
    lat.scale.setScalar(0.76);
    lat.position.set(side * 0.012, 0.002, 0.032);
    lat.rotation.y = side * 0.92;
    lat.rotation.x = 0.12;
    lat.castShadow = true;
    sprig.add(lat);
  }

  return sprig;
}

function createTreeBarkTexture(
  builder: DioramaBuilder,
  darkHex: string,
  ridgeHex: string,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 256);
  const rng = createRng(55129);
  ctx.fillStyle = darkHex;
  ctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 85; i++) {
    ctx.fillStyle = ridgeHex;
    ctx.globalAlpha = 0.22 + rng() * 0.28;
    ctx.fillRect(rng() * 128, rng() * 256, 1.5 + rng() * 3.5, 16 + rng() * 44);
  }
  ctx.globalAlpha = 1;
  return makeCanvasTexture(builder, canvas, 1, 2);
}

function buildMediterraneanCypress(
  builder: DioramaBuilder,
  stoneMat: THREE.MeshStandardMaterial,
  barkMat: THREE.MeshStandardMaterial,
  sprigGeo: THREE.BufferGeometry,
  foliageMat: THREE.MeshStandardMaterial,
  x: number,
  floorY: number,
  z: number,
  scale: number,
  seed: number,
): void {
  const rng = createRng(seed);
  const cyp = new THREE.Group();
  cyp.position.set(x, floorY, z);
  cyp.scale.setScalar(scale);

  // Grounded octagonal limestone planter curb + soil bed
  const curb = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.42, 0.48, 0.16, 8)),
    stoneMat,
  );
  curb.position.y = 0.08;
  curb.castShadow = true;
  curb.receiveShadow = true;

  const soil = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.36, 0.36, 0.03, 10)),
    barkMat,
  );
  soil.position.y = 0.155;
  cyp.add(curb, soil);

  // Tapered bark trunk rising into the dense foliage spire
  const trunkPts = [
    new THREE.Vector3(0, 0.12, 0),
    new THREE.Vector3(0.02, 0.9, 0.01),
    new THREE.Vector3(-0.02, 1.85, -0.01),
    new THREE.Vector3(0.01, 2.75, 0),
  ];
  const trunk = new THREE.Mesh(
    builder.geo(createTaperedTubeGeometry(trunkPts, 0.12, 0.024, 14, 8)),
    barkMat,
  );
  trunk.castShadow = true;
  cyp.add(trunk);

  // Multi-tiered organic dark-sage foliage sprigs spiraling densely up the column
  const sprigCount = 112;
  const inst = new THREE.InstancedMesh(sprigGeo, foliageMat, sprigCount);
  inst.castShadow = true;
  inst.receiveShadow = true;

  const sagePalette = [
    new THREE.Color('#475c43'),
    new THREE.Color('#566c50'),
    new THREE.Color('#384a35'),
    new THREE.Color('#617759'),
  ];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < sprigCount; i++) {
    const t = i / (sprigCount - 1);
    const y = THREE.MathUtils.lerp(0.58, 3.28, t);
    const profileR = Math.sin(Math.pow(t, 0.65) * Math.PI * 0.94) * 0.36 + 0.04 * (1 - t);
    const a = i * 2.39996 + (rng() - 0.5) * 0.25;
    const rad = profileR * (0.55 + rng() * 0.52);

    dummy.position.set(Math.cos(a) * rad, y, Math.sin(a) * rad);
    dummy.rotation.set(-0.85 - t * 0.35 + (rng() - 0.5) * 0.25, -a + Math.PI / 2, (rng() - 0.5) * 0.3);
    dummy.scale.setScalar((1.15 - 0.55 * t) * (0.85 + rng() * 0.4));
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    inst.setColorAt(i, sagePalette[i % sagePalette.length]);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  cyp.add(inst);

  builder.group.add(cyp);
}

function buildMeadowOakTree(
  builder: DioramaBuilder,
  barkMat: THREE.MeshStandardMaterial,
  mossMat: THREE.MeshStandardMaterial,
  leafGeo: THREE.BufferGeometry,
  leafMat: THREE.MeshStandardMaterial,
  x: number,
  floorY: number,
  z: number,
  scale: number,
  seed: number,
): void {
  const rng = createRng(seed);
  const tree = new THREE.Group();
  tree.position.set(x, floorY, z);
  tree.scale.setScalar(scale);

  // Mossy turf mound & 4 flared root buttresses grounding the trunk cleanly
  const mound = new THREE.Mesh(
    builder.geo(new THREE.SphereGeometry(0.56, 12, 8)),
    mossMat,
  );
  mound.position.y = 0.04;
  mound.scale.set(1.25, 0.22, 1.25);
  mound.receiveShadow = true;
  tree.add(mound);

  for (let r = 0; r < 4; r++) {
    const a = (r / 4) * Math.PI * 2 + 0.35;
    const root = new THREE.Mesh(
      builder.geo(
        createTaperedTubeGeometry(
          [
            new THREE.Vector3(Math.cos(a) * 0.1, 0.38, Math.sin(a) * 0.1),
            new THREE.Vector3(Math.cos(a) * 0.42, 0.04, Math.sin(a) * 0.42),
          ],
          0.11,
          0.032,
          8,
          6,
        ),
      ),
      barkMat,
    );
    root.castShadow = true;
    tree.add(root);
  }

  // Sweeping organic oak trunk
  const trunkPts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.08, 0.72, 0.05),
    new THREE.Vector3(0.06, 1.48, -0.04),
    new THREE.Vector3(0.02, 2.08, 0.03),
  ];
  const trunk = new THREE.Mesh(
    builder.geo(createTaperedTubeGeometry(trunkPts, 0.24, 0.1, 14, 9)),
    barkMat,
  );
  trunk.castShadow = true;
  tree.add(trunk);

  // 5 organic spreading boughs reaching into broad sunlit crown sub-clusters
  const boughs = [
    [
      new THREE.Vector3(0.04, 1.42, -0.02),
      new THREE.Vector3(0.58, 1.92, 0.28),
      new THREE.Vector3(1.12, 2.28, 0.42),
    ],
    [
      new THREE.Vector3(0.0, 1.56, 0.02),
      new THREE.Vector3(-0.62, 1.98, 0.18),
      new THREE.Vector3(-1.14, 2.34, 0.26),
    ],
    [
      new THREE.Vector3(0.03, 1.72, -0.02),
      new THREE.Vector3(0.32, 2.24, -0.58),
      new THREE.Vector3(0.64, 2.58, -0.96),
    ],
    [
      new THREE.Vector3(-0.02, 1.78, 0.02),
      new THREE.Vector3(-0.46, 2.32, -0.48),
      new THREE.Vector3(-0.82, 2.66, -0.82),
    ],
    [
      new THREE.Vector3(0.02, 2.02, 0.03),
      new THREE.Vector3(0.08, 2.54, 0.16),
      new THREE.Vector3(-0.04, 2.95, 0.04),
    ],
  ];

  const crownCenters: THREE.Vector3[] = [];
  for (const pts of boughs) {
    const bMesh = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(pts, 0.092, 0.026, 12, 7)),
      barkMat,
    );
    bMesh.castShadow = true;
    tree.add(bMesh);
    crownCenters.push(pts[1].clone(), pts[2].clone());
  }

  // Lush InstancedMesh botanical leaf canopy clustered around branch crowns
  const leavesPerCenter = 22;
  const totalLeaves = crownCenters.length * leavesPerCenter;
  const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, totalLeaves);
  leafInst.castShadow = true;
  leafInst.receiveShadow = true;

  const oakPalette = [
    new THREE.Color('#6b8b3d'),
    new THREE.Color('#80a149'),
    new THREE.Color('#97b556'),
    new THREE.Color('#53722f'),
  ];
  const dummy = new THREE.Object3D();
  let idx = 0;
  for (const cc of crownCenters) {
    for (let k = 0; k < leavesPerCenter; k++) {
      const theta = rng() * Math.PI * 2;
      const phi = Math.acos(2 * rng() - 1);
      const rad = 0.12 + Math.pow(rng(), 0.55) * 0.56;
      dummy.position.set(
        cc.x + Math.sin(phi) * Math.cos(theta) * rad * 1.25,
        cc.y + Math.cos(phi) * rad * 0.72,
        cc.z + Math.sin(phi) * Math.sin(theta) * rad * 1.25,
      );
      dummy.rotation.set(
        (rng() - 0.5) * 2.1,
        rng() * Math.PI * 2,
        (rng() - 0.5) * 2.1,
      );
      dummy.scale.setScalar(0.82 + rng() * 0.72);
      dummy.updateMatrix();
      leafInst.setMatrixAt(idx, dummy.matrix);
      leafInst.setColorAt(idx, oakPalette[idx % oakPalette.length]);
      idx++;
    }
  }
  leafInst.instanceMatrix.needsUpdate = true;
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
  tree.add(leafInst);

  builder.group.add(tree);
}

function buildValentineBackdrop(builder: DioramaBuilder, floorY: number): void {
  // Ground stage & dusk horizon hills
  builder.addGroundStage(floorY, 'terrace', '#e7d5cf', '#d9bfb7', '#c96f66', 12.5);
  builder.addHorizonRidge(floorY, '#d9b5ae', 18, 0.6, 1.8, 10);

  const stoneTex = createLimestoneAshlarTexture(builder);
  const limestoneMat = builder.stdMat({
    map: stoneTex,
    roughness: 0.84,
    metalness: 0.03,
  });
  const corniceMat = builder.stdMat({
    color: '#e5cfc8',
    roughness: 0.78,
  });
  const ironMat = builder.stdMat({
    color: '#2c2325',
    roughness: 0.42,
    metalness: 0.72,
  });
  const brassMat = builder.stdMat({
    color: '#d4a656',
    roughness: 0.28,
    metalness: 0.82,
  });

  // Woven linen hearth mat under the left writing tray & edge
  const rugTex = createWovenLinenRugTexture(builder);
  const rugMat = builder.stdMat({
    map: rugTex,
    roughness: 0.92,
  });
  const rug = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(1.65, 0.014, 1.25)), rugMat);
  rug.position.set(-2.62, floorY + 0.008, 0.88);
  rug.rotation.y = 0.22;
  rug.receiveShadow = true;
  builder.group.add(rug);

  // Subtle fringed ends along the woven linen mat
  const fringeMat = builder.stdMat({ color: '#e5d4cc', roughness: 0.95 });
  const fringeGeo = builder.geo(new THREE.BoxGeometry(0.018, 0.008, 0.09));
  for (let i = -8; i <= 8; i++) {
    for (const side of [-1, 1]) {
      const f = new THREE.Mesh(fringeGeo, fringeMat);
      const lx = i * 0.092;
      const lz = side * 0.67;
      const cosR = Math.cos(0.22);
      const sinR = Math.sin(0.22);
      f.position.set(
        -2.62 + lx * cosR + lz * sinR,
        floorY + 0.006,
        0.88 - lx * sinR + lz * cosR,
      );
      f.rotation.y = 0.22;
      builder.group.add(f);
    }
  }

  // Outer rose-terracotta stone kerb arc behind the plinth (r = 4.65)
  const kerbMat = builder.stdMat({ color: '#cfaea5', roughness: 0.86 });
  const kerbGeo = builder.geo(new THREE.BoxGeometry(0.56, 0.06, 0.34));
  for (let i = 0; i < 16; i++) {
    const a = THREE.MathUtils.lerp(Math.PI * 1.06, Math.PI * 1.94, i / 15);
    const kerb = new THREE.Mesh(kerbGeo, kerbMat);
    kerb.position.set(Math.cos(a) * 4.55, floorY + 0.03, Math.sin(a) * 4.55);
    kerb.rotation.y = -a + Math.PI / 2;
    kerb.receiveShadow = true;
    builder.group.add(kerb);
  }

  // Curved Rose-Tinted Limestone Courtyard Colonnade (6 columns, 5 arched bays, r = 5.45)
  const colRadius = 5.45;
  const colCount = 6;
  const startAngle = Math.PI * 1.12; // ~201 deg (back-left wing)
  const endAngle = Math.PI * 1.88; // ~338 deg (back-right wing)
  const colPositions: THREE.Vector3[] = [];

  // Shared Attic column lathe profile (base + shaft with entasis + capital bell)
  const colBasePts = [
    new THREE.Vector2(0.24, 0.0),
    new THREE.Vector2(0.24, 0.06),
    new THREE.Vector2(0.2, 0.11),
    new THREE.Vector2(0.22, 0.15),
    new THREE.Vector2(0.17, 0.21),
    new THREE.Vector2(0.165, 0.85),
    new THREE.Vector2(0.158, 1.55),
    new THREE.Vector2(0.145, 2.2),
    new THREE.Vector2(0.17, 2.26),
    new THREE.Vector2(0.155, 2.3),
    new THREE.Vector2(0.22, 2.44),
    new THREE.Vector2(0.24, 2.48),
  ];
  const colLatheGeo = builder.geo(new THREE.LatheGeometry(colBasePts, 16));
  const plinthBoxGeo = builder.geo(new THREE.BoxGeometry(0.54, 0.14, 0.54));
  const abacusGeo = builder.geo(new THREE.BoxGeometry(0.52, 0.11, 0.52));

  for (let i = 0; i < colCount; i++) {
    const a = THREE.MathUtils.lerp(startAngle, endAngle, i / (colCount - 1));
    const cx = Math.cos(a) * colRadius;
    const cz = Math.sin(a) * colRadius;
    colPositions.push(new THREE.Vector3(cx, floorY, cz));

    const colGroup = new THREE.Group();
    colGroup.position.set(cx, floorY, cz);
    colGroup.rotation.y = -a + Math.PI / 2;

    const plinth = new THREE.Mesh(plinthBoxGeo, limestoneMat);
    plinth.position.y = 0.07;
    plinth.castShadow = true;
    plinth.receiveShadow = true;

    const shaft = new THREE.Mesh(colLatheGeo, limestoneMat);
    shaft.position.y = 0.14;
    shaft.castShadow = true;
    shaft.receiveShadow = true;

    const abacus = new THREE.Mesh(abacusGeo, corniceMat);
    abacus.position.y = 2.66;
    abacus.castShadow = true;

    colGroup.add(plinth, shaft, abacus);
    builder.group.add(colGroup);
  }

  // Semicircular Arches, Keystones, Parapet Balustrade & Upper Entablature between columns
  const chordSample = colPositions[0].distanceTo(colPositions[1]);
  const rIn = chordSample * 0.42;
  const rOut = chordSample * 0.52;

  const archShape = new THREE.Shape();
  archShape.absarc(0, 0, rOut, 0, Math.PI, false);
  archShape.lineTo(-rIn, 0);
  archShape.absarc(0, 0, rIn, Math.PI, 0, true);
  archShape.closePath();

  const archGeo = builder.geo(
    new THREE.ExtrudeGeometry(archShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelSize: 0.015,
      bevelThickness: 0.015,
      bevelSegments: 2,
      curveSegments: 20,
    }),
  );
  archGeo.translate(0, 0, -0.17);

  // Spandrel wall fill above the arch up to cornice
  const spandrelShape = new THREE.Shape();
  spandrelShape.moveTo(-chordSample * 0.52, 0);
  spandrelShape.lineTo(-rOut + 0.02, 0);
  spandrelShape.absarc(0, 0, rOut - 0.02, Math.PI, 0, true);
  spandrelShape.lineTo(chordSample * 0.52, 0);
  spandrelShape.lineTo(chordSample * 0.52, rOut + 0.28);
  spandrelShape.lineTo(-chordSample * 0.52, rOut + 0.28);
  spandrelShape.closePath();

  const spandrelGeo = builder.geo(
    new THREE.ExtrudeGeometry(spandrelShape, {
      depth: 0.28,
      bevelEnabled: false,
      curveSegments: 18,
    }),
  );
  spandrelGeo.translate(0, 0, -0.14);

  const keystoneGeo = builder.geo(new THREE.BoxGeometry(0.16, 0.24, 0.42));
  const corniceBarGeo = builder.geo(new THREE.BoxGeometry(chordSample + 0.16, 0.14, 0.48));
  const parapetCapGeo = builder.geo(new THREE.BoxGeometry(chordSample - 0.36, 0.09, 0.3));
  const balusterGeo = builder.geo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.055, 0),
        new THREE.Vector2(0.04, 0.08),
        new THREE.Vector2(0.068, 0.22),
        new THREE.Vector2(0.036, 0.38),
        new THREE.Vector2(0.052, 0.44),
      ],
      10,
    ),
  );

  for (let b = 0; b < colCount - 1; b++) {
    const p1 = colPositions[b];
    const p2 = colPositions[b + 1];
    const mid = p1.clone().add(p2).multiplyScalar(0.5);
    const dx = p2.x - p1.x;
    const dz = p2.z - p1.z;
    const yaw = -Math.atan2(dz, dx);

    const bay = new THREE.Group();
    bay.position.set(mid.x, floorY, mid.z);
    bay.rotation.y = yaw;

    const archMesh = new THREE.Mesh(archGeo, corniceMat);
    archMesh.position.y = 2.71;
    archMesh.castShadow = true;
    archMesh.receiveShadow = true;

    const spandrelMesh = new THREE.Mesh(spandrelGeo, limestoneMat);
    spandrelMesh.position.y = 2.71;
    spandrelMesh.castShadow = true;

    const keystone = new THREE.Mesh(keystoneGeo, corniceMat);
    keystone.position.set(0, 2.71 + (rIn + rOut) * 0.5, 0);
    keystone.castShadow = true;

    const cornice = new THREE.Mesh(corniceBarGeo, corniceMat);
    cornice.position.y = 2.71 + rOut + 0.32;
    cornice.castShadow = true;

    bay.add(archMesh, spandrelMesh, keystone, cornice);

    // Low stone balustrade parapet in the side bays (keeping center bay airy behind trellis)
    if (b !== 2) {
      const lowWall = new THREE.Mesh(parapetCapGeo, limestoneMat);
      lowWall.position.y = 0.045;
      const topRail = new THREE.Mesh(parapetCapGeo, corniceMat);
      topRail.position.y = 0.56;
      topRail.castShadow = true;
      bay.add(lowWall, topRail);

      for (let k = -2; k <= 2; k++) {
        const bal = new THREE.Mesh(balusterGeo, limestoneMat);
        bal.position.set(k * 0.31, 0.09, 0);
        bal.castShadow = true;
        bay.add(bal);
      }
    }

    // Hanging brass conservatory lanterns in bays 1 & 3 (left-back & right-back)
    if (b === 1 || b === 3) {
      const bracketPts = [
        new THREE.Vector3(0, 2.71 + rOut - 0.05, 0.08),
        new THREE.Vector3(0, 2.71 + rOut - 0.12, 0.24),
        new THREE.Vector3(0, 2.71 + rOut - 0.24, 0.16),
      ];
      const bracket = new THREE.Mesh(
        builder.geo(createTaperedTubeGeometry(bracketPts, 0.02, 0.012, 10, 6)),
        ironMat,
      );
      bay.add(bracket);

      const lanternPivot = new THREE.Group();
      lanternPivot.position.set(0, 2.71 + rOut - 0.14, 0.22);

      const chain = new THREE.Mesh(
        builder.geo(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 6)),
        brassMat,
      );
      chain.position.y = -0.17;

      const cap = new THREE.Mesh(
        builder.geo(new THREE.ConeGeometry(0.14, 0.12, 6)),
        brassMat,
      );
      cap.position.y = -0.38;

      const glassMat = builder.stdMat({
        color: '#ffe3b3',
        emissive: '#ffaa4a',
        emissiveIntensity: 1.45,
        roughness: 0.28,
      });
      const lanternBody = new THREE.Mesh(
        builder.geo(new THREE.CylinderGeometry(0.11, 0.085, 0.22, 6)),
        glassMat,
      );
      lanternBody.position.y = -0.54;

      const baseCap = new THREE.Mesh(
        builder.geo(new THREE.CylinderGeometry(0.09, 0.04, 0.07, 6)),
        brassMat,
      );
      baseCap.position.y = -0.68;

      const lLight = new THREE.PointLight('#ffb05c', 0.55, 4.2, 1.8);
      lLight.position.y = -0.54;

      lanternPivot.add(chain, cap, lanternBody, baseCap, lLight);
      builder.swayingObjects.push({
        mesh: lanternPivot,
        phase: b * 1.7,
        amp: 0.045,
      });
      bay.add(lanternPivot);
    }

    builder.group.add(bay);
  }

  // Grounded Mediterranean Cypresses in stone planter curbs & carved limestone courtyard urns
  const cypBarkTex = createTreeBarkTexture(builder, '#42332a', '#291e18');
  const cypBarkMat = builder.stdMat({ map: cypBarkTex, roughness: 0.9 });
  const cypLeafTex = createBotanicalLeafTexture(builder, '#4d6146', '#31402d', '#6b8262');
  const cypFoliageMat = builder.stdMat({
    map: cypLeafTex,
    roughness: 0.74,
    side: THREE.DoubleSide,
  });
  const cypSprigGeo = builder.geo(createBotanicalLeafGeometry(0.16, 0.34, false));

  const cypressCoords: [number, number, number, number][] = [
    [-6.4, -5.8, 1.02, 701],
    [-4.1, -7.5, 1.1, 702],
    [4.3, -7.4, 1.08, 703],
    [6.5, -5.6, 1.0, 704],
  ];
  for (const [cx, cz, sc, seed] of cypressCoords) {
    buildMediterraneanCypress(
      builder,
      corniceMat,
      cypBarkMat,
      cypSprigGeo,
      cypFoliageMat,
      cx,
      floorY,
      cz,
      sc,
      seed,
    );
  }

  // Twin carved stone courtyard urns overflowing with trailing sage greenery flanking colonnade wings
  const urnGeo = builder.geo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.24, 0.0),
        new THREE.Vector2(0.24, 0.06),
        new THREE.Vector2(0.11, 0.14),
        new THREE.Vector2(0.1, 0.24),
        new THREE.Vector2(0.26, 0.42),
        new THREE.Vector2(0.29, 0.56),
        new THREE.Vector2(0.34, 0.62),
        new THREE.Vector2(0.28, 0.62),
        new THREE.Vector2(0.24, 0.48),
        new THREE.Vector2(0.0, 0.46),
      ],
      18,
    ),
  );
  const urnSprigGeo = builder.geo(createBotanicalLeafGeometry(0.11, 0.24, false));
  const urnSpots: [number, number][] = [
    [-5.15, -0.95],
    [5.15, -0.95],
  ];
  for (let u = 0; u < urnSpots.length; u++) {
    const [ux, uz] = urnSpots[u];
    const urnGroup = new THREE.Group();
    urnGroup.position.set(ux, floorY, uz);
    const urnMesh = new THREE.Mesh(urnGeo, corniceMat);
    urnMesh.castShadow = true;
    urnMesh.receiveShadow = true;
    urnGroup.add(urnMesh);

    const ivyInst = new THREE.InstancedMesh(urnSprigGeo, cypFoliageMat, 22);
    const ivyDummy = new THREE.Object3D();
    const ivyRng = createRng(820 + u);
    for (let k = 0; k < 22; k++) {
      const a = (k / 22) * Math.PI * 2 + ivyRng() * 0.2;
      const rad = k < 10 ? ivyRng() * 0.18 : 0.22 + ivyRng() * 0.09;
      ivyDummy.position.set(Math.cos(a) * rad, 0.58 + (k < 10 ? 0.06 : -0.02), Math.sin(a) * rad);
      ivyDummy.rotation.set(k < 10 ? -0.85 : 0.32, -a + Math.PI / 2, (ivyRng() - 0.5) * 0.3);
      ivyDummy.scale.setScalar(0.8 + ivyRng() * 0.45);
      ivyDummy.updateMatrix();
      ivyInst.setMatrixAt(k, ivyDummy.matrix);
    }
    ivyInst.instanceMatrix.needsUpdate = true;
    urnGroup.add(ivyInst);
    builder.group.add(urnGroup);
  }
}

function buildRoseTrellisArch(
  builder: DioramaBuilder,
  floorY: number,
  roseAssets: RosePaletteMaterials,
): void {
  const archGroup = new THREE.Group();
  archGroup.position.set(0, floorY, -3.82);

  const ironMat = builder.stdMat({
    color: '#251e20',
    roughness: 0.38,
    metalness: 0.76,
  });
  const stoneBootMat = builder.stdMat({ color: '#cbb1a9', roughness: 0.85 });

  const spanHalf = 2.05;
  const shoulderY = 2.55;
  const apexY = 4.18;

  // Grounded stone footing blocks for left and right iron posts
  const bootGeo = builder.geo(new THREE.CylinderGeometry(0.14, 0.18, 0.16, 10));
  for (const side of [-1, 1]) {
    const boot = new THREE.Mesh(bootGeo, stoneBootMat);
    boot.position.set(side * spanHalf, 0.08, 0);
    boot.castShadow = true;
    archGroup.add(boot);
  }

  // Twin concentric wrought-iron arch rails (outer & inner)
  const buildArchPoints = (rScale: number, yOffset: number): THREE.Vector3[] => {
    const pts: THREE.Vector3[] = [];
    const hx = spanHalf * rScale;
    pts.push(new THREE.Vector3(-hx, 0.1, 0));
    pts.push(new THREE.Vector3(-hx, shoulderY, 0));
    for (let i = 0; i <= 16; i++) {
      const a = Math.PI - (i / 16) * Math.PI;
      pts.push(
        new THREE.Vector3(
          Math.cos(a) * hx,
          shoulderY + Math.sin(a) * (apexY - shoulderY - yOffset),
          0,
        ),
      );
    }
    pts.push(new THREE.Vector3(hx, shoulderY, 0));
    pts.push(new THREE.Vector3(hx, 0.1, 0));
    return pts;
  };

  for (const zOff of [-0.14, 0.14]) {
    const outerCurve = new THREE.CatmullRomCurve3(buildArchPoints(1.0, 0));
    const outerRail = new THREE.Mesh(
      builder.geo(new THREE.TubeGeometry(outerCurve, 48, 0.024, 8, false)),
      ironMat,
    );
    outerRail.position.z = zOff;
    outerRail.castShadow = true;

    const innerCurve = new THREE.CatmullRomCurve3(buildArchPoints(0.89, 0.22));
    const innerRail = new THREE.Mesh(
      builder.geo(new THREE.TubeGeometry(innerCurve, 44, 0.017, 7, false)),
      ironMat,
    );
    innerRail.position.z = zOff;
    archGroup.add(outerRail, innerRail);
  }

  // Cross-ties and decorative wrought-iron scrolls connecting front & back arch planes
  const rungGeo = builder.geo(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 6));
  rungGeo.rotateX(Math.PI / 2);
  for (let y = 0.45; y <= 2.45; y += 0.42) {
    for (const side of [-1, 1]) {
      const rung = new THREE.Mesh(rungGeo, ironMat);
      rung.position.set(side * spanHalf * 0.945, y, 0);
      archGroup.add(rung);
    }
  }
  const scrollGeo = builder.geo(new THREE.TorusGeometry(0.08, 0.011, 6, 14));
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI - (i / 10) * Math.PI;
    const rx = Math.cos(a) * spanHalf * 0.945;
    const ry = shoulderY + Math.sin(a) * (apexY - shoulderY - 0.11);
    const scroll = new THREE.Mesh(scrollGeo, ironMat);
    scroll.position.set(rx, ry, 0);
    scroll.rotation.y = Math.PI / 2;
    scroll.rotation.x = a;
    archGroup.add(scroll);
  }

  // Climbing thorny rose canes weaving gracefully up both sides and over the arch crown
  const crimsonMat = builder.stdMat({ color: '#9f1a29', roughness: 0.52, side: THREE.DoubleSide });
  const crimsonInnerMat = builder.stdMat({ color: '#78101c', roughness: 0.56, side: THREE.DoubleSide });
  const blushMat = builder.stdMat({ color: '#e28891', roughness: 0.5, side: THREE.DoubleSide });
  const blushInnerMat = builder.stdMat({ color: '#c45b68', roughness: 0.54, side: THREE.DoubleSide });
  const scarletMat = builder.stdMat({ color: '#c62839', roughness: 0.5, side: THREE.DoubleSide });
  const scarletInnerMat = builder.stdMat({ color: '#911624', roughness: 0.54, side: THREE.DoubleSide });

  const climbPaths = [
    [
      new THREE.Vector3(-spanHalf + 0.08, 0.04, 0.12),
      new THREE.Vector3(-spanHalf - 0.06, 0.85, -0.05),
      new THREE.Vector3(-spanHalf + 0.06, 1.78, 0.16),
      new THREE.Vector3(-spanHalf * 0.85, 2.75, -0.04),
      new THREE.Vector3(-spanHalf * 0.42, 3.68, 0.14),
      new THREE.Vector3(0.18, 4.14, 0.04),
    ],
    [
      new THREE.Vector3(spanHalf - 0.08, 0.04, -0.1),
      new THREE.Vector3(spanHalf + 0.06, 0.92, 0.12),
      new THREE.Vector3(spanHalf - 0.05, 1.92, -0.12),
      new THREE.Vector3(spanHalf * 0.82, 2.86, 0.14),
      new THREE.Vector3(spanHalf * 0.38, 3.74, -0.06),
      new THREE.Vector3(-0.22, 4.1, 0.12),
    ],
  ];

  const rng = createRng(142026);
  for (let cIdx = 0; cIdx < climbPaths.length; cIdx++) {
    const curve = new THREE.CatmullRomCurve3(climbPaths[cIdx]);
    const caneGeo = builder.geo(createTaperedTubeGeometry(climbPaths[cIdx], 0.036, 0.015, 28, 7));
    const cane = new THREE.Mesh(caneGeo, roseAssets.stemMat);
    cane.castShadow = true;
    archGroup.add(cane);

    // Foliage & blooming roses along each climbing cane
    const count = 9;
    for (let k = 1; k <= count; k++) {
      const t = 0.14 + (k / (count + 0.6)) * 0.84;
      const pt = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t);

      // Compound rose leaves fanning outward
      for (const side of [-1, 1]) {
        const sprig = buildRoseLeafSprig(roseAssets, 0.95 + rng() * 0.3);
        sprig.position.copy(pt);
        sprig.rotation.set(
          (rng() - 0.5) * 0.45,
          side * 1.15 + (cIdx === 0 ? 0.3 : -0.3) + (rng() - 0.5) * 0.4,
          (rng() - 0.5) * 0.35,
        );
        archGroup.add(sprig);
      }

      // Blooming rose or bud attached cleanly via short pedicel
      if (k >= 2) {
        const isBud = k % 3 === 0;
        const useBlush = (k + cIdx) % 3 === 1;
        const pMat = useBlush ? blushMat : k % 2 === 0 ? scarletMat : crimsonMat;
        const iMat = useBlush ? blushInnerMat : k % 2 === 0 ? scarletInnerMat : crimsonInnerMat;
        const bloom = buildRoseBloom(
          builder,
          roseAssets,
          pMat,
          iMat,
          isBud ? 0.85 : 0.98 + rng() * 0.25,
          isBud,
        );
        const forwardTilt = tangent.clone().add(new THREE.Vector3((rng() - 0.5) * 0.6, 0.35, 0.85));
        bloom.position.copy(pt).addScaledVector(forwardTilt.clone().normalize(), 0.04);
        orientAlongTangent(bloom, forwardTilt);
        archGroup.add(bloom);
      }
    }
  }

  builder.group.add(archGroup);
}

function buildWritingTrayAndLetters(builder: DioramaBuilder, floorY: number): void {
  const vignette = new THREE.Group();
  vignette.position.set(-2.55, floorY, 0.95);
  vignette.rotation.y = 0.32;

  const walnutTex = createWalnutWoodTexture(builder);
  const walnutMat = builder.stdMat({
    map: walnutTex,
    roughness: 0.48,
    metalness: 0.06,
  });
  const brassMat = builder.stdMat({
    color: '#d4a652',
    roughness: 0.26,
    metalness: 0.84,
  });

  // Low carved walnut writing tray-table (top surface at y = 0.34)
  const tableY = 0.34;
  const trayW = 0.96;
  const trayD = 0.72;

  const deck = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(trayW, 0.045, trayD)),
    walnutMat,
  );
  deck.position.y = tableY - 0.0225;
  deck.castShadow = true;
  deck.receiveShadow = true;
  vignette.add(deck);

  // Raised gallery rail on back, left, and right edges
  const railBack = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(trayW + 0.02, 0.048, 0.032)),
    walnutMat,
  );
  railBack.position.set(0, tableY + 0.02, -trayD * 0.5 + 0.016);
  railBack.castShadow = true;
  const railSideGeo = builder.geo(new THREE.BoxGeometry(0.032, 0.048, trayD));
  const railLeft = new THREE.Mesh(railSideGeo, walnutMat);
  railLeft.position.set(-trayW * 0.5 + 0.016, tableY + 0.02, 0);
  const railRight = new THREE.Mesh(railSideGeo, walnutMat);
  railRight.position.set(trayW * 0.5 - 0.016, tableY + 0.02, 0);
  vignette.add(railBack, railLeft, railRight);

  // 4 Turned Walnut Legs with Brass Foot Ferrules grounded at y = 0
  const legPts = [
    new THREE.Vector2(0.024, 0.0),
    new THREE.Vector2(0.028, 0.05),
    new THREE.Vector2(0.018, 0.11),
    new THREE.Vector2(0.034, 0.21),
    new THREE.Vector2(0.026, 0.28),
    new THREE.Vector2(0.038, 0.32),
  ];
  const legGeo = builder.geo(new THREE.LatheGeometry(legPts, 12));
  const ferruleGeo = builder.geo(new THREE.CylinderGeometry(0.029, 0.024, 0.05, 12));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const lx = sx * (trayW * 0.41);
      const lz = sz * (trayD * 0.38);
      const leg = new THREE.Mesh(legGeo, walnutMat);
      leg.position.set(lx, 0, lz);
      leg.castShadow = true;
      const ferrule = new THREE.Mesh(ferruleGeo, brassMat);
      ferrule.position.set(lx, 0.025, lz);
      vignette.add(leg, ferrule);
    }
  }

  // ---- 1. Tied Bundle of Parchment Love Letters (back-left on tray) ----
  const plainParchTex = createParchmentLetterTexture(builder, false);
  const scriptParchTex = createParchmentLetterTexture(builder, true);
  const plainParchMat = builder.stdMat({ map: plainParchTex, roughness: 0.84 });
  const scriptParchMat = builder.stdMat({ map: scriptParchTex, roughness: 0.82 });
  const ribbonMat = builder.stdMat({
    color: '#9e1925',
    roughness: 0.38,
    metalness: 0.1,
  });

  const bundle = new THREE.Group();
  bundle.position.set(-0.2, tableY, -0.11);
  bundle.rotation.y = 0.24;

  const envW = 0.34;
  const envH = 0.018;
  const envD = 0.23;
  const envGeo = builder.geo(new THREE.BoxGeometry(envW, envH, envD));

  for (let i = 0; i < 4; i++) {
    const letter = new THREE.Mesh(envGeo, i === 3 ? scriptParchMat : plainParchMat);
    letter.position.set((i % 2 === 0 ? -1 : 1) * 0.008, envH * 0.5 + i * envH, (i - 1.5) * 0.004);
    letter.rotation.y = (i - 1.5) * 0.055;
    letter.castShadow = true;
    letter.receiveShadow = true;
    bundle.add(letter);
  }

  const stackH = envH * 4;
  const strap1 = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(envW + 0.024, stackH + 0.01, 0.026)),
    ribbonMat,
  );
  strap1.position.y = stackH * 0.5;
  const strap2 = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.026, stackH + 0.01, envD + 0.024)),
    ribbonMat,
  );
  strap2.position.y = stackH * 0.5;

  // 4-loop Crimson Satin Bow on top of the bundle
  const bowKnot = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.018, 8, 8)), ribbonMat);
  bowKnot.position.y = stackH + 0.012;
  const loopGeo = builder.geo(new THREE.TorusGeometry(0.028, 0.007, 6, 12));
  for (let b = 0; b < 4; b++) {
    const a = (b / 4) * Math.PI * 2 + Math.PI / 4;
    const loop = new THREE.Mesh(loopGeo, ribbonMat);
    loop.position.set(Math.cos(a) * 0.022, stackH + 0.02, Math.sin(a) * 0.022);
    loop.rotation.y = -a;
    loop.rotation.x = Math.PI * 0.28;
    bundle.add(loop);
  }
  bundle.add(strap1, strap2, bowKnot);
  vignette.add(bundle);

  // ---- 2. Crisp Open Wax-Sealed Envelope with Cursive Script & Raised Wax Medallion ----
  const openEnv = new THREE.Group();
  openEnv.position.set(0.11, tableY, 0.14);
  openEnv.rotation.y = -0.26;

  // Envelope pocket base
  const pocket = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.36, 0.012, 0.23)),
    plainParchMat,
  );
  pocket.position.y = 0.006;
  pocket.castShadow = true;
  pocket.receiveShadow = true;
  openEnv.add(pocket);

  // Partially slipped-out cursive love letter sheet showing handwritten script clearly
  const letterSheet = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.31, 0.006, 0.25)),
    scriptParchMat,
  );
  letterSheet.position.set(0.01, 0.014, -0.095);
  letterSheet.rotation.y = 0.06;
  letterSheet.castShadow = true;
  openEnv.add(letterSheet);

  // Crisp folded triangular envelope flap resting cleanly over the pocket & inner sheet
  const flapShape = new THREE.Shape();
  flapShape.moveTo(-0.18, 0);
  flapShape.lineTo(0.18, 0);
  flapShape.lineTo(0, 0.135);
  flapShape.closePath();
  const flapGeo = builder.geo(
    new THREE.ExtrudeGeometry(flapShape, {
      depth: 0.004,
      bevelEnabled: true,
      bevelSize: 0.002,
      bevelThickness: 0.002,
      bevelSegments: 1,
    }),
  );
  flapGeo.rotateX(Math.PI / 2 + 0.025);
  const flap = new THREE.Mesh(flapGeo, scriptParchMat);
  flap.position.set(0, 0.022, -0.11);
  flap.castShadow = true;
  openEnv.add(flap);

  // Raised Crimson Sealing-Wax Medallion seated flush atop the folded flap tip
  const waxMat = builder.stdMat({
    color: '#9b1320',
    emissive: '#330408',
    emissiveIntensity: 0.22,
    roughness: 0.22,
    metalness: 0.08,
  });
  const sealGroup = new THREE.Group();
  sealGroup.position.set(0, 0.019, 0.022);

  const waxPuddle = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.036, 0.042, 0.01, 18)),
    waxMat,
  );
  waxPuddle.position.y = 0.005;

  const waxRim = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.028, 0.0055, 8, 20)),
    waxMat,
  );
  waxRim.rotation.x = Math.PI / 2;
  waxRim.position.y = 0.011;

  const waxCrest = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.016, 0.018, 0.006, 12)),
    waxMat,
  );
  waxCrest.position.y = 0.012;

  sealGroup.add(waxPuddle, waxRim, waxCrest);
  openEnv.add(sealGroup);
  vignette.add(openEnv);

  // ---- 3. Faceted Glass Inkwell & Curved Brass Feather Quill ----
  const inkwell = new THREE.Group();
  inkwell.position.set(0.31, tableY, -0.14);

  const glassBodyMat = builder.stdMat({
    color: '#222b3e',
    roughness: 0.14,
    metalness: 0.22,
  });
  const glassBottle = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.044, 0.056, 0.085, 8)),
    glassBodyMat,
  );
  glassBottle.position.y = 0.0425;
  glassBottle.castShadow = true;

  const inkCollar = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.032, 0.036, 0.024, 12)),
    brassMat,
  );
  inkCollar.position.y = 0.095;

  const inkRim = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.028, 0.005, 8, 14)),
    brassMat,
  );
  inkRim.rotation.x = Math.PI / 2;
  inkRim.position.y = 0.108;

  const inkPool = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.022, 0.022, 0.006, 12)),
    builder.stdMat({ color: '#0f121d', roughness: 0.08 }),
  );
  inkPool.position.y = 0.105;
  inkwell.add(glassBottle, inkCollar, inkRim, inkPool);
  vignette.add(inkwell);

  // Feather Quill resting cleanly beside inkwell & across the tray corner
  const quill = new THREE.Group();
  quill.position.set(0.31, tableY + 0.015, -0.14);
  quill.rotation.y = -0.35;

  const rachisPts = [
    new THREE.Vector3(-0.01, 0.085, 0.01),
    new THREE.Vector3(0.025, 0.15, -0.02),
    new THREE.Vector3(0.085, 0.27, -0.04),
    new THREE.Vector3(0.14, 0.41, -0.02),
  ];
  const rachis = new THREE.Mesh(
    builder.geo(createTaperedTubeGeometry(rachisPts, 0.0065, 0.0022, 16, 6)),
    builder.stdMat({ color: '#f3eadb', roughness: 0.45 }),
  );
  rachis.castShadow = true;

  // Brass quill nib at the base dipping cleanly into the inkwell mouth
  const nib = new THREE.Mesh(
    builder.geo(new THREE.ConeGeometry(0.007, 0.042, 6)),
    brassMat,
  );
  nib.position.set(-0.015, 0.072, 0.012);
  nib.rotation.z = 2.86;
  nib.rotation.x = -0.16;

  // Sculpted curved feather vane generated directly along the curved rachis spine
  const rachisCurve = new THREE.CatmullRomCurve3(rachisPts);
  const vaneTex = createFeatherVaneTexture(builder);
  const vaneMat = builder.stdMat({
    map: vaneTex,
    transparent: true,
    alphaTest: 0.12,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  const vaneSegsV = 12;
  const vaneSegsU = 4;
  const vanePos: number[] = [];
  const vaneUvs: number[] = [];
  const vaneIdx: number[] = [];
  for (let j = 0; j <= vaneSegsV; j++) {
    const vf = j / vaneSegsV;
    const t = THREE.MathUtils.lerp(0.28, 1.0, vf);
    const spine = rachisCurve.getPointAt(t);
    const widthEnv = Math.sin(Math.pow(vf, 0.72) * Math.PI) * 0.056;
    for (let i = 0; i <= vaneSegsU; i++) {
      const uf = i / vaneSegsU;
      const su = uf * 2 - 1;
      const vx = spine.x + su * widthEnv * 0.65;
      const vy = spine.y;
      const vz = spine.z + su * widthEnv * 0.75 + (1 - Math.abs(su)) * 0.008;
      vanePos.push(vx, vy, vz);
      vaneUvs.push(uf, 1 - vf);
    }
  }
  for (let j = 0; j < vaneSegsV; j++) {
    for (let i = 0; i < vaneSegsU; i++) {
      const a = j * (vaneSegsU + 1) + i;
      const b = a + 1;
      const c = a + (vaneSegsU + 1);
      const d = c + 1;
      vaneIdx.push(a, b, d, a, d, c);
    }
  }
  const vaneGeo = builder.geo(new THREE.BufferGeometry());
  vaneGeo.setAttribute('position', new THREE.Float32BufferAttribute(vanePos, 3));
  vaneGeo.setAttribute('uv', new THREE.Float32BufferAttribute(vaneUvs, 2));
  vaneGeo.setIndex(vaneIdx);
  vaneGeo.computeVertexNormals();
  const vane = new THREE.Mesh(vaneGeo, vaneMat);
  quill.add(rachis, nib, vane);
  vignette.add(quill);

  builder.group.add(vignette);
}

function buildRoseVaseAndCandles(
  builder: DioramaBuilder,
  floorY: number,
  roseAssets: RosePaletteMaterials,
): void {
  const brassMat = builder.stdMat({
    color: '#d4a652',
    roughness: 0.26,
    metalness: 0.84,
  });
  const marbleMat = builder.stdMat({
    color: '#dfd0cb',
    roughness: 0.42,
    metalness: 0.06,
  });
  const ceramicTex = createGlazedCeramicTexture(builder);
  const ceramicMat = builder.stdMat({
    map: ceramicTex,
    roughness: 0.22,
    metalness: 0.08,
  });

  // ---- 1. Right Foreground Fluted Ceramic & Brass Vase of Velvet Roses (x = 2.55, z = 0.75) ----
  const vaseGroup = new THREE.Group();
  vaseGroup.position.set(2.55, floorY, 0.75);

  // Low carved marble & brass pedestal stand grounded at floorY
  const pedBase = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.32, 0.36, 0.14, 18)),
    marbleMat,
  );
  pedBase.position.y = 0.07;
  pedBase.castShadow = true;
  pedBase.receiveShadow = true;

  const pedCollar = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.31, 0.018, 8, 24)),
    brassMat,
  );
  pedCollar.rotation.x = Math.PI / 2;
  pedCollar.position.y = 0.145;
  vaseGroup.add(pedBase, pedCollar);

  // Sculpted Fluted Amphora Vase via LatheGeometry (bottom at y = 0.14, rim at y = 0.68)
  const vasePts = [
    new THREE.Vector2(0.0, 0.14),
    new THREE.Vector2(0.14, 0.14),
    new THREE.Vector2(0.15, 0.175),
    new THREE.Vector2(0.095, 0.21),
    new THREE.Vector2(0.21, 0.34),
    new THREE.Vector2(0.225, 0.44),
    new THREE.Vector2(0.135, 0.56),
    new THREE.Vector2(0.115, 0.61),
    new THREE.Vector2(0.155, 0.67),
    new THREE.Vector2(0.132, 0.675),
    new THREE.Vector2(0.1, 0.58),
    new THREE.Vector2(0.0, 0.55),
  ];
  const vaseGeo = builder.geo(new THREE.LatheGeometry(vasePts, 24));
  const vaseBody = new THREE.Mesh(vaseGeo, ceramicMat);
  vaseBody.castShadow = true;
  vaseBody.receiveShadow = true;
  vaseGroup.add(vaseBody);

  // Brass rim collar & twin curved scroll handles
  const vaseRim = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.145, 0.014, 8, 22)),
    brassMat,
  );
  vaseRim.rotation.x = Math.PI / 2;
  vaseRim.position.y = 0.67;
  vaseGroup.add(vaseRim);

  for (const side of [-1, 1]) {
    const handlePts = [
      new THREE.Vector3(side * 0.125, 0.6, 0),
      new THREE.Vector3(side * 0.25, 0.62, 0),
      new THREE.Vector3(side * 0.27, 0.49, 0),
      new THREE.Vector3(side * 0.21, 0.42, 0),
    ];
    const handle = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(handlePts, 0.015, 0.011, 14, 8)),
      brassMat,
    );
    handle.castShadow = true;
    vaseGroup.add(handle);
  }

  // Velvet Rose Bouquet bursting gracefully from inside the vase neck
  const crimsonMat = builder.stdMat({ color: '#9f1827', roughness: 0.52, side: THREE.DoubleSide });
  const crimsonInnerMat = builder.stdMat({ color: '#750e19', roughness: 0.56, side: THREE.DoubleSide });
  const scarletMat = builder.stdMat({ color: '#cb2839', roughness: 0.5, side: THREE.DoubleSide });
  const scarletInnerMat = builder.stdMat({ color: '#921523', roughness: 0.54, side: THREE.DoubleSide });
  const blushMat = builder.stdMat({ color: '#e6949b', roughness: 0.48, side: THREE.DoubleSide });
  const blushInnerMat = builder.stdMat({ color: '#c4616d', roughness: 0.52, side: THREE.DoubleSide });

  const bouquetStems: {
    end: THREE.Vector3;
    mid: THREE.Vector3;
    start: THREE.Vector3;
    kind: 'crimson' | 'scarlet' | 'blush';
    bud: boolean;
    scale: number;
  }[] = [
    { start: new THREE.Vector3(0, 0.5, 0), mid: new THREE.Vector3(-0.02, 0.8, 0.02), end: new THREE.Vector3(-0.04, 1.06, 0.04), kind: 'crimson', bud: false, scale: 1.15 },
    { start: new THREE.Vector3(0.03, 0.5, -0.02), mid: new THREE.Vector3(0.11, 0.78, -0.04), end: new THREE.Vector3(0.21, 0.99, -0.05), kind: 'scarlet', bud: false, scale: 1.05 },
    { start: new THREE.Vector3(-0.03, 0.5, 0.02), mid: new THREE.Vector3(-0.14, 0.75, 0.07), end: new THREE.Vector3(-0.24, 0.93, 0.14), kind: 'blush', bud: false, scale: 1.02 },
    { start: new THREE.Vector3(0.01, 0.5, 0.03), mid: new THREE.Vector3(0.08, 0.72, 0.14), end: new THREE.Vector3(0.15, 0.87, 0.24), kind: 'crimson', bud: false, scale: 1.0 },
    { start: new THREE.Vector3(-0.02, 0.5, -0.03), mid: new THREE.Vector3(-0.09, 0.76, -0.12), end: new THREE.Vector3(-0.17, 0.94, -0.22), kind: 'scarlet', bud: false, scale: 0.98 },
    { start: new THREE.Vector3(0.02, 0.5, 0.01), mid: new THREE.Vector3(0.16, 0.74, 0.06), end: new THREE.Vector3(0.27, 0.85, 0.11), kind: 'blush', bud: true, scale: 0.92 },
    { start: new THREE.Vector3(-0.01, 0.5, 0.03), mid: new THREE.Vector3(-0.05, 0.74, 0.18), end: new THREE.Vector3(-0.09, 0.86, 0.28), kind: 'crimson', bud: true, scale: 0.9 },
    { start: new THREE.Vector3(0.02, 0.5, -0.02), mid: new THREE.Vector3(0.06, 0.84, -0.14), end: new THREE.Vector3(0.1, 1.09, -0.18), kind: 'blush', bud: true, scale: 0.88 },
  ];

  for (let i = 0; i < bouquetStems.length; i++) {
    const s = bouquetStems[i];
    const curve = new THREE.CatmullRomCurve3([s.start, s.mid, s.end]);
    const stem = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry([s.start, s.mid, s.end], 0.018, 0.011, 14, 7)),
      roseAssets.stemMat,
    );
    stem.castShadow = true;
    vaseGroup.add(stem);

    // Small thorns & compound rose leaves emerging cleanly just above vase collar
    const leafPt = curve.getPointAt(0.56);
    const sprig = buildRoseLeafSprig(roseAssets, 0.92);
    sprig.position.copy(leafPt);
    sprig.rotation.set(0.25, i * 1.15, 0.12);
    vaseGroup.add(sprig);

    const thornPt = curve.getPointAt(0.68);
    const thorn = new THREE.Mesh(roseAssets.thornGeo, roseAssets.stemMat);
    thorn.position.copy(thornPt);
    thorn.rotation.set(1.2, i * 1.8, 0);
    vaseGroup.add(thorn);

    const pMat = s.kind === 'crimson' ? crimsonMat : s.kind === 'scarlet' ? scarletMat : blushMat;
    const iMat = s.kind === 'crimson' ? crimsonInnerMat : s.kind === 'scarlet' ? scarletInnerMat : blushInnerMat;
    const bloom = buildRoseBloom(builder, roseAssets, pMat, iMat, s.scale, s.bud);
    bloom.position.copy(s.end);
    orientAlongTangent(bloom, curve.getTangentAt(1));
    vaseGroup.add(bloom);
  }

  // Delicate airy cream baby's-breath florets tucked around the bouquet edge
  const gypMat = builder.stdMat({ color: '#fbf5ee', roughness: 0.55 });
  const gypGeo = builder.geo(new THREE.OctahedronGeometry(0.016, 1));
  const gypInst = new THREE.InstancedMesh(gypGeo, gypMat, 28);
  const gypRng = createRng(4419);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2 + gypRng() * 0.25;
    const r = 0.12 + gypRng() * 0.18;
    const gy = 0.72 + gypRng() * 0.26;
    dummy.position.set(Math.cos(a) * r, gy, Math.sin(a) * r);
    dummy.scale.setScalar(0.75 + gypRng() * 0.65);
    dummy.updateMatrix();
    gypInst.setMatrixAt(i, dummy.matrix);
  }
  gypInst.instanceMatrix.needsUpdate = true;
  vaseGroup.add(gypInst);

  builder.group.add(vaseGroup);

  // ---- 2. Ribboned Valentine Keepsake Gift Box (right foreground flank) ----
  builder.addGiftBox(3.25, floorY, 1.42, 0.42, 0.26, 0.34, '#8d232d', '#e4bf74', -0.42);

  // ---- 3. Ornate Brass Double Candlesticks with Beeswax Tapers ----
  const candelaBasePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.18, 0.0),
    new THREE.Vector2(0.17, 0.03),
    new THREE.Vector2(0.11, 0.065),
    new THREE.Vector2(0.048, 0.12),
    new THREE.Vector2(0.034, 0.26),
    new THREE.Vector2(0.056, 0.34),
    new THREE.Vector2(0.03, 0.44),
    new THREE.Vector2(0.042, 0.52),
    new THREE.Vector2(0.018, 0.58),
    new THREE.Vector2(0.0, 0.64),
  ];
  const candelaStemGeo = builder.geo(new THREE.LatheGeometry(candelaBasePts, 16));
  const bobechePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.025, 0.0),
    new THREE.Vector2(0.068, 0.028),
    new THREE.Vector2(0.072, 0.036),
    new THREE.Vector2(0.048, 0.036),
    new THREE.Vector2(0.044, 0.014),
    new THREE.Vector2(0.0, 0.014),
  ];
  const bobecheGeo = builder.geo(new THREE.LatheGeometry(bobechePts, 14));

  const candelaSpots: { x: number; z: number; rotY: number }[] = [
    { x: -2.92, z: -0.35, rotY: 0.42 },
    { x: 2.95, z: -0.45, rotY: -0.45 },
  ];

  for (const spot of candelaSpots) {
    const cGroup = new THREE.Group();
    cGroup.position.set(spot.x, floorY, spot.z);
    cGroup.rotation.y = spot.rotY;

    const stem = new THREE.Mesh(candelaStemGeo, brassMat);
    stem.castShadow = true;
    cGroup.add(stem);

    for (const side of [-1, 1]) {
      const armPts = [
        new THREE.Vector3(0, 0.42, 0),
        new THREE.Vector3(side * 0.1, 0.37, 0),
        new THREE.Vector3(side * 0.18, 0.46, 0),
        new THREE.Vector3(side * 0.2, 0.55, 0),
      ];
      const arm = new THREE.Mesh(
        builder.geo(createTaperedTubeGeometry(armPts, 0.018, 0.013, 12, 8)),
        brassMat,
      );
      arm.castShadow = true;
      cGroup.add(arm);

      const cup = new THREE.Mesh(bobecheGeo, brassMat);
      cup.position.set(side * 0.2, 0.545, 0);
      cGroup.add(cup);

      // Compute exact world position of bobeche cup seat for beeswax taper
      const cosR = Math.cos(spot.rotY);
      const sinR = Math.sin(spot.rotY);
      const localX = side * 0.2;
      const worldX = spot.x + localX * cosR;
      const worldZ = spot.z - localX * sinR;
      builder.addCandle(worldX, floorY + 0.555, worldZ, 0.032, 0.32, '#f7ecd3', '#ffbe4f', 0.42);
    }

    builder.group.add(cGroup);
  }

  // Intimate low single brass chamberstick candle near left writing desk
  const chamberX = -3.28;
  const chamberZ = 0.72;
  const chamberSaucer = new THREE.Mesh(
    builder.geo(new THREE.LatheGeometry(
      [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.11, 0),
        new THREE.Vector2(0.125, 0.028),
        new THREE.Vector2(0.055, 0.025),
        new THREE.Vector2(0.05, 0.06),
        new THREE.Vector2(0, 0.058),
      ],
      14,
    )),
    brassMat,
  );
  chamberSaucer.position.set(chamberX, floorY, chamberZ);
  chamberSaucer.castShadow = true;
  const chamberHandle = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.038, 0.008, 6, 12)),
    brassMat,
  );
  chamberHandle.position.set(chamberX - 0.135, floorY + 0.032, chamberZ);
  builder.group.add(chamberSaucer, chamberHandle);
  builder.addCandle(chamberX, floorY + 0.055, chamberZ, 0.038, 0.22, '#f6ead0', '#ffc154', 0.45);

  // ---- 4. Scattered Fallen Rose Petals (InstancedMesh around plinth & vignettes) ----
  const fallenPetalGeo = builder.geo(createCuppedRosePetalGeometry(0.072, 0.086, 0.014, 0.008));
  fallenPetalGeo.rotateX(Math.PI / 2);
  const fallenPetalMat = builder.stdMat({
    color: '#ffffff',
    roughness: 0.56,
    side: THREE.DoubleSide,
  });

  const petalCount = 115;
  const petalInst = new THREE.InstancedMesh(fallenPetalGeo, fallenPetalMat, petalCount);
  petalInst.receiveShadow = true;

  const petalPalette = [
    new THREE.Color('#a41b2b'),
    new THREE.Color('#c83040'),
    new THREE.Color('#df7c86'),
    new THREE.Color('#801220'),
  ];
  const pRng = createRng(20260214);
  const pDummy = new THREE.Object3D();

  for (let i = 0; i < petalCount; i++) {
    let px = 0;
    let pz = 0;
    if (i < 42) {
      // Cluster loosely around right rose vase
      const a = pRng() * Math.PI * 2;
      const d = 0.35 + pRng() * 0.95;
      px = 2.55 + Math.cos(a) * d;
      pz = 0.75 + Math.sin(a) * d;
    } else if (i < 72) {
      // Drift gently around left writing tray & rug
      const a = pRng() * Math.PI * 2;
      const d = 0.5 + pRng() * 0.85;
      px = -2.55 + Math.cos(a) * d;
      pz = 0.95 + Math.sin(a) * d;
    } else {
      // Loose ring just outside central plinth & along front edge (flat on floor)
      const a = pRng() * Math.PI * 2;
      const d = 2.12 + pRng() * 2.1;
      px = Math.cos(a) * d;
      pz = Math.sin(a) * d;
    }

    pDummy.position.set(px, floorY + 0.011 + pRng() * 0.005, pz);
    pDummy.rotation.set((pRng() - 0.5) * 0.16, pRng() * Math.PI * 2, (pRng() - 0.5) * 0.16);
    pDummy.scale.setScalar(0.72 + pRng() * 0.65);
    pDummy.updateMatrix();
    petalInst.setMatrixAt(i, pDummy.matrix);
    petalInst.setColorAt(i, petalPalette[i % petalPalette.length]);
  }
  petalInst.instanceMatrix.needsUpdate = true;
  if (petalInst.instanceColor) petalInst.instanceColor.needsUpdate = true;
  builder.group.add(petalInst);
}

function buildValentineDiorama(builder: DioramaBuilder, floorY: number): void {
  const roseAssets = createRoseSharedAssets(builder);
  buildValentineBackdrop(builder, floorY);
  buildRoseTrellisArch(builder, floorY, roseAssets);
  buildWritingTrayAndLetters(builder, floorY);
  buildRoseVaseAndCandles(builder, floorY, roseAssets);
}

// ============================================================================
// EVENT 2: Midsummer Solstice (`event-solstice-summer`)
// ============================================================================

function createMegalithStoneTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const rng = createRng(6212026);

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#9c927d');
  grad.addColorStop(0.68, '#857b67');
  grad.addColorStop(0.88, '#6f7356');
  grad.addColorStop(1, '#586d3e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Horizontal sedimentary rock strata lines
  for (let i = 0; i < 42; i++) {
    const y = rng() * 235;
    ctx.strokeStyle = rng() > 0.5 ? 'rgba(66, 58, 46, 0.25)' : 'rgba(222, 210, 180, 0.18)';
    ctx.lineWidth = 1 + rng() * 2.4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + (rng() - 0.5) * 8, 170, y + (rng() - 0.5) * 8, 256, y);
    ctx.stroke();
  }

  // Sunlit amber-gold lichen & emerald moss patches
  for (let i = 0; i < 65; i++) {
    const lx = rng() * 256;
    const ly = rng() * 256;
    const r = 3 + rng() * 11;
    ctx.fillStyle =
      ly > 192
        ? 'rgba(84, 114, 52, 0.36)'
        : rng() > 0.45
          ? 'rgba(198, 154, 72, 0.24)'
          : 'rgba(122, 134, 82, 0.24)';
    ctx.beginPath();
    ctx.arc(lx, ly, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return makeCanvasTexture(builder, canvas);
}

/**
 * Generates an organically chiseled, tapered weathered sarsen megalith geometry
 * grounded cleanly at y = 0.
 */
function createMegalithGeometry(
  builder: DioramaBuilder,
  w: number,
  h: number,
  d: number,
  seed: number,
): THREE.BufferGeometry {
  const rng = createRng(seed);
  const geo = builder.geo(new THREE.BoxGeometry(w, h, d, 5, 10, 4));
  const pos = geo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    let vx = pos.getX(i);
    let vy = pos.getY(i) + h * 0.5; // shift base to y = 0
    let vz = pos.getZ(i);

    const t = THREE.MathUtils.clamp(vy / h, 0, 1);
    const taper = 1 - 0.16 * t;
    const nx = vx / (w * 0.5);
    const nz = vz / (d * 0.5);

    // Round corners & add natural stone stratification chisel relief
    const cornerSoft = 1 - 0.08 * (nx * nx * nz * nz);
    const wave =
      Math.sin(vy * 3.8 + vx * 2.1 + seed) * 0.032 +
      Math.cos(vy * 6.5 - vz * 3.2) * 0.018 +
      (rng() - 0.5) * 0.012;

    vx = vx * taper * cornerSoft + Math.sign(vx) * wave * 0.55;
    vz = vz * taper * cornerSoft + Math.sign(vz) * wave * 0.55;
    if (t > 0.92) {
      vy += Math.sin(vx * 2.5 + vz * 2.5) * 0.035;
    }
    pos.setXYZ(i, vx, vy, vz);
  }
  geo.computeVertexNormals();
  return geo;
}

function createSundialFaceTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  const cx = 256;
  const cy = 256;

  // Burnished brass plate with subtle aged bronze verdigris bezel
  const grad = ctx.createRadialGradient(cx, cy, 30, cx, cy, 254);
  grad.addColorStop(0, '#ebd082');
  grad.addColorStop(0.68, '#d4a649');
  grad.addColorStop(0.88, '#a67b2f');
  grad.addColorStop(1, '#586d4c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Concentric engraved rings
  const ringRadii = [238, 224, 176, 152, 74];
  for (const r of ringRadii) {
    ctx.strokeStyle = 'rgba(54, 36, 12, 0.72)';
    ctx.lineWidth = r === 224 ? 3 : 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Fine degree graduation ticks around outer chapter ring
  ctx.strokeStyle = 'rgba(56, 38, 12, 0.68)';
  for (let d = 0; d < 72; d++) {
    const a = (d / 72) * Math.PI * 2;
    const r0 = d % 6 === 0 ? 224 : 230;
    ctx.lineWidth = d % 6 === 0 ? 2.6 : 1.3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * 238, cy + Math.sin(a) * 238);
    ctx.stroke();
  }

  // 8-point central compass / solstice sunburst
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const tipR = i % 2 === 0 ? 142 : 96;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(92, 60, 16, 0.65)' : 'rgba(130, 88, 26, 0.4)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a - 0.11) * 32, cy + Math.sin(a - 0.11) * 32);
    ctx.lineTo(cx + Math.cos(a) * tipR, cy + Math.sin(a) * tipR);
    ctx.lineTo(cx + Math.cos(a + 0.11) * 32, cy + Math.sin(a + 0.11) * 32);
    ctx.closePath();
    ctx.fill();
  }

  // Roman numerals across upper daylight chapter ring
  const numerals = ['VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'I', 'II', 'III', 'IV', 'V', 'VI'];
  ctx.fillStyle = '#36220a';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < numerals.length; i++) {
    const a = Math.PI + (i / (numerals.length - 1)) * Math.PI;
    const nr = 199;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * nr, cy + Math.sin(a) * nr);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(numerals[i], 0, 0);
    ctx.restore();
  }

  // Motto engraving along lower arc
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText('SOLSTITIUM · AESTIVUM', cx, cy + 196);

  return makeCanvasTexture(builder, canvas);
}

function createSunflowerDiscTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const cx = 128;
  const cy = 128;

  const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 126);
  grad.addColorStop(0, '#2a160b');
  grad.addColorStop(0.55, '#462612');
  grad.addColorStop(0.8, '#7a541a');
  grad.addColorStop(0.94, '#d18f1e');
  grad.addColorStop(1, '#5d4a18');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Golden-angle Fibonacci phyllotaxis seed florets
  const totalSeeds = 340;
  const goldenAngle = 2.3999632;
  for (let i = 1; i < totalSeeds; i++) {
    const r = Math.sqrt(i / totalSeeds) * 116;
    const a = i * goldenAngle;
    const sx = cx + Math.cos(a) * r;
    const sy = cy + Math.sin(a) * r;
    const dotR = r > 90 ? 3.2 : 2.3;
    ctx.fillStyle = r > 94 ? '#f2ba36' : r > 66 ? '#916322' : '#58341b';
    ctx.beginPath();
    ctx.arc(sx, sy, dotR, 0, Math.PI * 2);
    ctx.fill();
  }

  return makeCanvasTexture(builder, canvas);
}

function createLimestonePavingTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const rng = createRng(77206);
  ctx.fillStyle = '#ddd0a8';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 110; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(182, 158, 108, 0.22)' : 'rgba(255, 248, 224, 0.24)';
    ctx.beginPath();
    ctx.arc(rng() * 256, rng() * 256, 4 + rng() * 14, 0, Math.PI * 2);
    ctx.fill();
  }
  return makeCanvasTexture(builder, canvas);
}

function createArmillaryBandTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 64);
  ctx.fillStyle = '#d4a145';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#4e350d';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 4, 256, 56);
  for (let x = 0; x < 256; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x, 6);
    ctx.lineTo(x, x % 32 === 0 ? 22 : 14);
    ctx.stroke();
  }
  return makeCanvasTexture(builder, canvas, 3, 1);
}

function buildSolsticeBackdrop(builder: DioramaBuilder, floorY: number): void {
  // Radiant low golden Midsummer Sun + misty golden hills + meadow ground stage
  builder.addSun({
    x: -3.2,
    y: 4.5,
    z: -14.5,
    radius: 1.55,
    coreColor: '#fff8db',
    haloColor: '#ffa834',
    haloOpacity: 0.78,
  });

  builder.addGroundStage(floorY, 'meadow', '#e7d9b2', '#d7bd7e', '#c98830', 12.5);
  builder.addHorizonRidge(floorY, '#dfc188', 18, 0.7, 2.3, 10);

  // Ceremonial Golden Limestone Stepping Paving Arc leading toward the stone sanctuary
  const paveTex = createLimestonePavingTexture(builder);
  const paveMat = builder.stdMat({ map: paveTex, roughness: 0.88 });
  const flagGeo = builder.geo(new THREE.CylinderGeometry(0.44, 0.48, 0.025, 7));

  for (let i = 0; i < 14; i++) {
    const a = THREE.MathUtils.lerp(Math.PI * 1.05, Math.PI * 1.95, i / 13);
    const flag = new THREE.Mesh(flagGeo, paveMat);
    flag.position.set(Math.cos(a) * 3.15, floorY + 0.012, Math.sin(a) * 3.15);
    flag.rotation.y = a * 1.3;
    flag.scale.set(1.15, 1, 0.82);
    flag.receiveShadow = true;
    builder.group.add(flag);
  }

  // Organic multi-branched Meadow Oak Trees framing the outer sunlit meadow (leaving Sun clear!)
  const oakBarkTex = createTreeBarkTexture(builder, '#5b4733', '#38291b');
  const oakBarkMat = builder.stdMat({ map: oakBarkTex, roughness: 0.92 });
  const oakMossMat = builder.stdMat({ color: '#617a40', roughness: 0.94 });
  const oakLeafTex = createBotanicalLeafTexture(builder, '#6c8d3f', '#445d24', '#8fb059');
  const oakLeafMat = builder.stdMat({
    map: oakLeafTex,
    roughness: 0.62,
    side: THREE.DoubleSide,
  });
  const oakLeafGeo = builder.geo(createBotanicalLeafGeometry(0.22, 0.34, false));

  const oakSpots: [number, number, number, number][] = [
    [-6.9, -5.2, 1.05, 901],
    [6.8, -5.0, 1.08, 902],
    [8.1, -2.2, 0.95, 903],
    [5.1, -7.8, 1.05, 904],
  ];
  for (const [ox, oz, os, seed] of oakSpots) {
    buildMeadowOakTree(
      builder,
      oakBarkMat,
      oakMossMat,
      oakLeafGeo,
      oakLeafMat,
      ox,
      floorY,
      oz,
      os,
      seed,
    );
  }
}

function buildMegalithSanctuary(builder: DioramaBuilder, floorY: number): void {
  const stoneTex = createMegalithStoneTexture(builder);
  const stoneMat = builder.stdMat({
    map: stoneTex,
    roughness: 0.9,
    metalness: 0.03,
  });
  const mossMat = builder.stdMat({ color: '#617a40', roughness: 0.94 });
  const bronzeMat = builder.stdMat({
    color: '#c9933c',
    roughness: 0.34,
    metalness: 0.78,
  });

  // ---- Hero Carved Megalith Trilithon Arch (shifted to back-right stone circle arc so uprights clear the glass jar) ----
  const trilithon = new THREE.Group();
  trilithon.position.set(3.75, floorY, -5.45);
  trilithon.rotation.y = -0.44;

  const pillarGeoL = createMegalithGeometry(builder, 0.78, 3.05, 0.62, 101);
  const pillarGeoR = createMegalithGeometry(builder, 0.82, 3.05, 0.62, 102);

  const leftPillar = new THREE.Mesh(pillarGeoL, stoneMat);
  leftPillar.position.set(-1.25, 0, 0);
  leftPillar.castShadow = true;
  leftPillar.receiveShadow = true;

  const rightPillar = new THREE.Mesh(pillarGeoR, stoneMat);
  rightPillar.position.set(1.25, 0, 0);
  rightPillar.castShadow = true;
  rightPillar.receiveShadow = true;

  // Heavy weathered capstone lintel seated cleanly atop both pillars
  const lintelGeo = createMegalithGeometry(builder, 3.65, 0.62, 0.74, 103);
  const lintel = new THREE.Mesh(lintelGeo, stoneMat);
  lintel.position.set(0, 2.98, 0);
  lintel.castShadow = true;
  lintel.receiveShadow = true;

  // Recessed bronze solstice sun-wheel medallion inset into the front face of the lintel
  const sunRing = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.18, 0.022, 8, 24)),
    bronzeMat,
  );
  sunRing.position.set(0, 3.29, 0.358);
  const sunBoss = new THREE.Mesh(
    builder.geo(new THREE.SphereGeometry(0.065, 12, 10)),
    bronzeMat,
  );
  sunBoss.scale.set(1, 1, 0.45);
  sunBoss.position.set(0, 3.29, 0.358);
  const spokeGeo = builder.geo(new THREE.BoxGeometry(0.016, 0.34, 0.018));
  for (let s = 0; s < 4; s++) {
    const spoke = new THREE.Mesh(spokeGeo, bronzeMat);
    spoke.position.set(0, 3.29, 0.358);
    spoke.rotation.z = (s / 4) * Math.PI;
    trilithon.add(spoke);
  }

  trilithon.add(leftPillar, rightPillar, lintel, sunRing, sunBoss);

  // Mossy turf cushions grounding both trilithon pillar feet
  const moundGeo = builder.geo(new THREE.SphereGeometry(0.62, 12, 8));
  for (const sx of [-1.25, 1.25]) {
    const mound = new THREE.Mesh(moundGeo, mossMat);
    mound.position.set(sx, 0.04, 0);
    mound.scale.set(1.2, 0.24, 1.05);
    mound.receiveShadow = true;
    trilithon.add(mound);
  }
  builder.group.add(trilithon);

  // ---- Flanking Standing Stones of the Solstice Stone Circle (clear of center jar & Sun sightline) ----
  const standingStones: { x: number; z: number; w: number; h: number; d: number; rotY: number; seed: number }[] = [
    { x: -3.55, z: -4.65, w: 0.74, h: 2.15, d: 0.52, rotY: 0.48, seed: 201 },
    { x: -4.85, z: -2.55, w: 0.68, h: 1.92, d: 0.48, rotY: 0.92, seed: 203 },
    { x: -5.25, z: -0.35, w: 0.62, h: 1.58, d: 0.46, rotY: 1.42, seed: 205 },
    { x: 5.25, z: -2.35, w: 0.7, h: 2.02, d: 0.5, rotY: -0.96, seed: 204 },
    { x: 5.15, z: -0.25, w: 0.64, h: 1.68, d: 0.46, rotY: -1.38, seed: 206 },
  ];

  for (const st of standingStones) {
    const sGroup = new THREE.Group();
    sGroup.position.set(st.x, floorY, st.z);
    sGroup.rotation.y = st.rotY;

    const stoneMesh = new THREE.Mesh(
      createMegalithGeometry(builder, st.w, st.h, st.d, st.seed),
      stoneMat,
    );
    stoneMesh.castShadow = true;
    stoneMesh.receiveShadow = true;

    const baseMoss = new THREE.Mesh(moundGeo, mossMat);
    baseMoss.position.set(0, 0.03, 0);
    baseMoss.scale.set(0.95, 0.2, 0.85);
    baseMoss.receiveShadow = true;

    sGroup.add(stoneMesh, baseMoss);
    builder.group.add(sGroup);
  }

  // Low recumbent solstice altar stone centered quietly behind the sanctuary plinth
  const altarStone = new THREE.Mesh(
    createMegalithGeometry(builder, 1.55, 0.34, 0.74, 209),
    stoneMat,
  );
  altarStone.position.set(-0.25, floorY, -4.85);
  altarStone.rotation.y = 0.08;
  altarStone.castShadow = true;
  altarStone.receiveShadow = true;
  builder.group.add(altarStone);
}

function buildSolsticeSundial(builder: DioramaBuilder, floorY: number): void {
  const sundial = new THREE.Group();
  sundial.position.set(-2.65, floorY, 0.65);

  const stoneTex = createMegalithStoneTexture(builder);
  const stoneMat = builder.stdMat({ map: stoneTex, roughness: 0.82 });
  const brassMat = builder.stdMat({
    color: '#d4a246',
    roughness: 0.28,
    metalness: 0.82,
  });

  // Octagonal stepped limestone plinth grounded at floorY
  const plinth = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.46, 0.52, 0.12, 8)),
    stoneMat,
  );
  plinth.position.y = 0.06;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  sundial.add(plinth);

  // Turned & fluted stone baluster pedestal (y = 0.12..0.88)
  const pedPts = [
    new THREE.Vector2(0.0, 0.12),
    new THREE.Vector2(0.32, 0.12),
    new THREE.Vector2(0.3, 0.18),
    new THREE.Vector2(0.21, 0.24),
    new THREE.Vector2(0.17, 0.38),
    new THREE.Vector2(0.19, 0.52),
    new THREE.Vector2(0.15, 0.72),
    new THREE.Vector2(0.24, 0.81),
    new THREE.Vector2(0.36, 0.86),
    new THREE.Vector2(0.36, 0.9),
    new THREE.Vector2(0.0, 0.9),
  ];
  const ped = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(pedPts, 16)), stoneMat);
  ped.castShadow = true;
  ped.receiveShadow = true;
  sundial.add(ped);

  // Octagonal stone table cap
  const cap = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.45, 0.39, 0.08, 8)),
    stoneMat,
  );
  cap.position.y = 0.92;
  cap.castShadow = true;
  sundial.add(cap);

  // Engraved Brass Dial Plate + crisp top dial face (XII facing North/-Z, motto facing camera/+Z)
  const dialTex = createSundialFaceTexture(builder);
  const dialTopMat = builder.stdMat({
    map: dialTex,
    roughness: 0.34,
    metalness: 0.72,
  });
  const dialBezel = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.382, 0.392, 0.028, 36)),
    brassMat,
  );
  dialBezel.position.y = 0.974;
  dialBezel.castShadow = true;
  dialBezel.receiveShadow = true;

  const dialFaceGeo = builder.geo(new THREE.CircleGeometry(0.376, 36));
  dialFaceGeo.rotateX(-Math.PI / 2);
  const dialFace = new THREE.Mesh(dialFaceGeo, dialTopMat);
  dialFace.position.y = 0.99;
  dialFace.receiveShadow = true;
  sundial.add(dialBezel, dialFace);

  // Pierced Scrollwork Triangular Brass Gnomon bolted solidly onto dial center (acute tip South/+Z, style rising North/-Z)
  const gnomonShape = new THREE.Shape();
  gnomonShape.moveTo(-0.18, 0);
  gnomonShape.lineTo(0.18, 0);
  gnomonShape.lineTo(0.14, 0.29);
  gnomonShape.closePath();

  const cutHole = new THREE.Path();
  cutHole.absarc(0.06, 0.095, 0.046, 0, Math.PI * 2, true);
  gnomonShape.holes.push(cutHole);

  const gnomonGeo = builder.geo(
    new THREE.ExtrudeGeometry(gnomonShape, {
      depth: 0.014,
      bevelEnabled: true,
      bevelSize: 0.003,
      bevelThickness: 0.003,
      bevelSegments: 2,
      curveSegments: 16,
    }),
  );
  gnomonGeo.translate(0, 0, -0.007);
  gnomonGeo.rotateY(Math.PI / 2);

  const gnomon = new THREE.Mesh(gnomonGeo, brassMat);
  gnomon.position.y = 0.986;
  gnomon.castShadow = true;

  const saddlePlate = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(0.052, 0.012, 0.38)),
    brassMat,
  );
  saddlePlate.position.y = 0.992;
  sundial.add(gnomon, saddlePlate);

  builder.group.add(sundial);
}

function buildArmillarySphere(builder: DioramaBuilder, floorY: number): void {
  const armillary = new THREE.Group();
  armillary.position.set(3.55, floorY, -2.05);
  armillary.rotation.y = -0.45;

  const stoneTex = createMegalithStoneTexture(builder);
  const stoneMat = builder.stdMat({ map: stoneTex, roughness: 0.85 });
  const brassMat = builder.stdMat({
    color: '#d9a84c',
    roughness: 0.25,
    metalness: 0.84,
  });
  const bandTex = createArmillaryBandTexture(builder);
  const bandMat = builder.stdMat({
    map: bandTex,
    roughness: 0.3,
    metalness: 0.78,
    side: THREE.DoubleSide,
  });

  // Grounded stone plinth & pier
  const base = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.32, 0.38, 0.14, 12)),
    stoneMat,
  );
  base.position.y = 0.07;
  base.castShadow = true;

  const pier = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.2, 0.24, 0.78, 12)),
    stoneMat,
  );
  pier.position.y = 0.52;
  pier.castShadow = true;

  const cap = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.28, 0.22, 0.08, 12)),
    stoneMat,
  );
  cap.position.y = 0.94;
  armillary.add(base, pier, cap);

  // Brass cradle seat & sphere assembly
  const cradlePts = [
    new THREE.Vector2(0, 0.98),
    new THREE.Vector2(0.14, 0.98),
    new THREE.Vector2(0.08, 1.04),
    new THREE.Vector2(0.04, 1.12),
    new THREE.Vector2(0.025, 1.18),
  ];
  const cradleStem = new THREE.Mesh(
    builder.geo(new THREE.LatheGeometry(cradlePts, 12)),
    brassMat,
  );
  armillary.add(cradleStem);

  const sphereCenter = new THREE.Group();
  sphereCenter.position.y = 1.54;

  // Outer fixed meridian ring joined solidly to cradle stem
  const meridianRing = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.38, 0.018, 8, 36)),
    brassMat,
  );
  meridianRing.castShadow = true;
  sphereCenter.add(meridianRing);

  // Horizontal horizon collar ring
  const horizonRing = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.41, 0.015, 8, 36)),
    brassMat,
  );
  horizonRing.rotation.x = Math.PI / 2;
  sphereCenter.add(horizonRing);

  // Tilted astronomical assembly (equatorial ring + engraved ecliptic zodiac band + polar arrow)
  const tiltedAssembly = new THREE.Group();
  tiltedAssembly.rotation.z = 0.41; // ~23.5 deg solstice axial tilt!

  const eqRing = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.33, 0.012, 8, 32)),
    brassMat,
  );
  eqRing.rotation.x = Math.PI / 2;

  const eclipticBand = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.335, 0.335, 0.075, 32, 1, true)),
    bandMat,
  );
  eclipticBand.rotation.x = 0.38;

  const axisRod = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.009, 0.009, 0.96, 8)),
    brassMat,
  );
  const arrowTip = new THREE.Mesh(
    builder.geo(new THREE.ConeGeometry(0.026, 0.08, 8)),
    brassMat,
  );
  arrowTip.position.y = 0.5;

  const sunCore = new THREE.Mesh(
    builder.geo(new THREE.SphereGeometry(0.068, 16, 14)),
    builder.stdMat({
      color: '#ffce54',
      emissive: '#f5a125',
      emissiveIntensity: 0.45,
      roughness: 0.24,
      metalness: 0.65,
    }),
  );

  tiltedAssembly.add(eqRing, eclipticBand, axisRod, arrowTip, sunCore);
  sphereCenter.add(tiltedAssembly);
  armillary.add(sphereCenter);

  builder.group.add(armillary);
}

function buildSunflowerCluster(builder: DioramaBuilder, floorY: number): void {
  const stemMat = builder.stdMat({ color: '#4c6d33', roughness: 0.78 });
  const bractMat = builder.stdMat({
    color: '#4c6d33',
    roughness: 0.76,
    side: THREE.DoubleSide,
  });
  const leafTex = createBotanicalLeafTexture(builder, '#4a7032', '#2e4a1c', '#74984a');
  const leafMat = builder.stdMat({
    map: leafTex,
    roughness: 0.56,
    side: THREE.DoubleSide,
  });
  const discTex = createSunflowerDiscTexture(builder);
  const discMat = builder.stdMat({ map: discTex, roughness: 0.86 });
  const innerPetalMat = builder.stdMat({
    color: '#f5be2c',
    roughness: 0.52,
    side: THREE.DoubleSide,
  });
  const outerPetalMat = builder.stdMat({
    color: '#e5921d',
    roughness: 0.56,
    side: THREE.DoubleSide,
  });
  const mossMat = builder.stdMat({ color: '#617a40', roughness: 0.92 });

  const rayPetalGeo = builder.geo(createSunflowerPetalGeometry(0.072, 0.195));
  const bractGeo = builder.geo(createSunflowerPetalGeometry(0.054, 0.115));
  const heartLeafGeo = builder.geo(createBotanicalLeafGeometry(0.24, 0.32, true));

  // Disc dome profile facing +Y (so orientAlongTangent faces the flower smoothly)
  const discGeo = builder.geo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.046),
        new THREE.Vector2(0.09, 0.044),
        new THREE.Vector2(0.148, 0.026),
        new THREE.Vector2(0.155, 0.0),
        new THREE.Vector2(0.055, -0.028),
        new THREE.Vector2(0.0, -0.032),
      ],
      22,
    ),
  );

  // Soft mossy turf mound under sunflower roots
  const rootMound = new THREE.Mesh(
    builder.geo(new THREE.SphereGeometry(0.75, 14, 8)),
    mossMat,
  );
  rootMound.position.set(3.15, floorY + 0.02, 0.48);
  rootMound.scale.set(1.25, 0.18, 1.35);
  rootMound.receiveShadow = true;
  builder.group.add(rootMound);

  const specs: {
    x: number;
    z: number;
    h: number;
    leanX: number;
    leanZ: number;
    scale: number;
    bud: boolean;
  }[] = [
    { x: 3.12, z: 0.25, h: 1.72, leanX: -0.22, leanZ: 0.26, scale: 1.15, bud: false },
    { x: 2.68, z: 0.62, h: 1.38, leanX: -0.18, leanZ: 0.28, scale: 1.02, bud: false },
    { x: 3.48, z: 0.68, h: 1.54, leanX: -0.25, leanZ: 0.22, scale: 1.08, bud: false },
    { x: 2.86, z: 1.12, h: 1.12, leanX: -0.14, leanZ: 0.3, scale: 0.92, bud: false },
    { x: 3.68, z: 0.08, h: 1.32, leanX: -0.28, leanZ: 0.18, scale: 0.96, bud: false },
    { x: 3.28, z: 1.18, h: 1.02, leanX: -0.12, leanZ: 0.25, scale: 0.78, bud: true },
    { x: 2.55, z: 0.05, h: 1.18, leanX: -0.22, leanZ: 0.22, scale: 0.82, bud: true },
  ];

  for (let idx = 0; idx < specs.length; idx++) {
    const sp = specs[idx];
    const flowerPivot = new THREE.Group();
    flowerPivot.position.set(sp.x, floorY, sp.z);

    // Tall sturdy curved stem curving gracefully at the neck so bloom faces camera/sun
    const pts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(sp.leanX * 0.25, sp.h * 0.42, sp.leanZ * 0.25),
      new THREE.Vector3(sp.leanX * 0.65, sp.h * 0.84, sp.leanZ * 0.65),
      new THREE.Vector3(sp.leanX * 1.15, sp.h, sp.leanZ * 1.15),
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const stem = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(pts, 0.036 * sp.scale, 0.02 * sp.scale, 18, 8)),
      stemMat,
    );
    stem.castShadow = true;
    flowerPivot.add(stem);

    // Broad heart-shaped alternating leaves along the stem
    for (let l = 0; l < 4; l++) {
      const t = 0.24 + l * 0.17;
      const lp = curve.getPointAt(t);
      const leaf = new THREE.Mesh(heartLeafGeo, leafMat);
      leaf.position.copy(lp);
      leaf.scale.setScalar((1 - l * 0.12) * sp.scale);
      leaf.rotation.y = l * 2.15 + idx * 0.7;
      leaf.rotation.x = 0.18;
      leaf.castShadow = true;
      flowerPivot.add(leaf);
    }

    // Flower head or nodding bud oriented cleanly with stem tip tangent
    const head = new THREE.Group();
    head.position.copy(pts[3]);
    head.scale.setScalar(sp.scale);
    orientAlongTangent(head, curve.getTangentAt(1).clone().add(new THREE.Vector3(-0.35, -0.15, 0.45)));

    // Green calyx involucre bracts behind petals
    for (let b = 0; b < 12; b++) {
      const a = (b / 12) * Math.PI * 2;
      const br = new THREE.Group();
      br.position.set(Math.cos(a) * 0.075, -0.008, Math.sin(a) * 0.075);
      br.rotation.y = -a + Math.PI / 2;
      const brMesh = new THREE.Mesh(bractGeo, bractMat);
      brMesh.rotation.x = sp.bud ? 0.35 : 1.18;
      br.add(brMesh);
      head.add(br);
    }

    if (sp.bud) {
      const budCup = new THREE.Mesh(
        builder.geo(new THREE.SphereGeometry(0.072, 12, 10)),
        innerPetalMat,
      );
      budCup.position.y = 0.035;
      budCup.scale.set(1, 0.85, 1);
      const calyxCup = new THREE.Mesh(
        builder.geo(new THREE.SphereGeometry(0.074, 12, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55)),
        bractMat,
      );
      calyxCup.position.y = 0.02;
      head.add(budCup, calyxCup);
    } else {
      const disc = new THREE.Mesh(discGeo, discMat);
      disc.castShadow = true;
      head.add(disc);

      // Inner whorl of 18 golden ray petals
      for (let p = 0; p < 18; p++) {
        const a = (p / 18) * Math.PI * 2;
        const pHolder = new THREE.Group();
        pHolder.position.set(Math.cos(a) * 0.132, 0.014, Math.sin(a) * 0.132);
        pHolder.rotation.y = -a + Math.PI / 2;
        const pMesh = new THREE.Mesh(rayPetalGeo, innerPetalMat);
        pMesh.rotation.x = 1.24;
        pMesh.castShadow = true;
        pHolder.add(pMesh);
        head.add(pHolder);
      }

      // Staggered outer whorl of 18 amber-gold ray petals
      for (let p = 0; p < 18; p++) {
        const a = (p / 18) * Math.PI * 2 + Math.PI / 18;
        const pHolder = new THREE.Group();
        pHolder.position.set(Math.cos(a) * 0.14, 0.004, Math.sin(a) * 0.14);
        pHolder.rotation.y = -a + Math.PI / 2;
        const pMesh = new THREE.Mesh(rayPetalGeo, outerPetalMat);
        pMesh.rotation.x = 1.44;
        pMesh.scale.set(1.06, 1.08, 1);
        pMesh.castShadow = true;
        pHolder.add(pMesh);
        head.add(pHolder);
      }
    }

    flowerPivot.add(head);
    builder.swayingObjects.push({
      mesh: flowerPivot,
      phase: sp.x + sp.z * 1.4,
      amp: 0.025,
    });
    builder.group.add(flowerPivot);
  }
}

function buildWheatStalkGeometry(builder: DioramaBuilder): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Curved slender straw culm from y=0 to y=0.88
  const stalkPts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.015, 0.35, 0.008),
    new THREE.Vector3(0.045, 0.68, 0.02),
    new THREE.Vector3(0.085, 0.92, 0.032),
  ];
  parts.push(createTaperedTubeGeometry(stalkPts, 0.01, 0.004, 10, 5));

  // Two slender arching wheat leaves halfway up
  const blade1 = new THREE.ConeGeometry(0.018, 0.24, 3);
  blade1.translate(0, 0.12, 0);
  blade1.rotateZ(0.75);
  blade1.translate(0.014, 0.32, 0.008);
  parts.push(blade1);

  const blade2 = new THREE.ConeGeometry(0.016, 0.21, 3);
  blade2.translate(0, 0.105, 0);
  blade2.rotateZ(-0.62);
  blade2.rotateY(1.2);
  blade2.translate(0.03, 0.48, 0.015);
  parts.push(blade2);

  // Braided wheat ear (10 plump staggered spikelet grains + fine bearded awns)
  for (let k = 0; k < 10; k++) {
    const t = k / 9;
    const ey = 0.78 + t * 0.21;
    const ex = 0.062 + t * 0.034;
    const ez = 0.024 + t * 0.012;
    const side = k % 2 === 0 ? 1 : -1;

    const grain = new THREE.SphereGeometry(0.016, 5, 5);
    grain.scale(0.68, 1.45, 0.68);
    grain.rotateZ(side * 0.28 - 0.18);
    grain.translate(ex + side * 0.011, ey, ez);
    parts.push(grain);

    // Fine upward bearded wheat awn (whisker)
    const awn = new THREE.CylinderGeometry(0.001, 0.0022, 0.11, 3);
    awn.rotateZ(side * 0.12 - 0.16);
    awn.translate(ex + side * 0.016, ey + 0.065, ez);
    parts.push(awn);
  }

  return mergeAndTrack(builder, parts);
}

function buildGoldenWheatAndWildflowers(builder: DioramaBuilder, floorY: number): void {
  const wheatGeo = buildWheatStalkGeometry(builder);
  const wheatMat = builder.stdMat({
    color: '#e5bc55',
    roughness: 0.72,
    metalness: 0.05,
  });

  // 10 rooted wheat tuft InstancedMeshes pivoting right at floorY so breeze sways organically
  const tuftCoords: [number, number, number][] = [
    [-3.55, 1.28, 1.0],
    [-3.82, 0.12, 1.12],
    [-3.45, -1.15, 1.05],
    [-4.12, -2.1, 1.18],
    [-2.48, -2.35, 0.96],
    [3.52, 1.82, 1.0],
    [4.12, 0.58, 1.1],
    [3.92, -0.88, 1.08],
    [4.28, -2.18, 1.15],
    [2.45, -2.42, 0.95],
  ];

  const wheatPalette = [
    new THREE.Color('#ecc663'),
    new THREE.Color('#dfae42'),
    new THREE.Color('#f4d57c'),
  ];
  const rng = createRng(62199);
  const dummy = new THREE.Object3D();

  for (let tIdx = 0; tIdx < tuftCoords.length; tIdx++) {
    const [tx, tz, tScale] = tuftCoords[tIdx];
    const stalksPerTuft = 15;
    const inst = new THREE.InstancedMesh(wheatGeo, wheatMat, stalksPerTuft);
    inst.position.set(tx, floorY, tz);
    inst.castShadow = true;

    for (let s = 0; s < stalksPerTuft; s++) {
      const a = rng() * Math.PI * 2;
      const r = rng() * 0.34;
      dummy.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      dummy.rotation.set((rng() - 0.5) * 0.18, rng() * Math.PI * 2, (rng() - 0.5) * 0.18);
      dummy.scale.setScalar((0.78 + rng() * 0.44) * tScale);
      dummy.updateMatrix();
      inst.setMatrixAt(s, dummy.matrix);
      inst.setColorAt(s, wheatPalette[(s + tIdx) % wheatPalette.length]);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;

    builder.swayingObjects.push({
      mesh: inst,
      phase: tx * 0.65 + tz * 0.85,
      amp: 0.055,
    });
    builder.group.add(inst);
  }

  // Meadow Wildflower Clusters (sculpted 5-petal cupped blossoms tucked near sundial & stones)
  const wildStemGeo = builder.geo(new THREE.CylinderGeometry(0.006, 0.009, 0.24, 5));
  wildStemGeo.translate(0, 0.12, 0);

  const wildShape = new THREE.Shape();
  for (let p = 0; p < 5; p++) {
    const a0 = (p / 5) * Math.PI * 2;
    const aMid = a0 + (Math.PI * 2) / 10;
    const x1 = Math.cos(a0) * 0.012;
    const y1 = Math.sin(a0) * 0.012;
    const cx1 = Math.cos(a0 + 0.2) * 0.056;
    const cy1 = Math.sin(a0 + 0.2) * 0.056;
    const cx2 = Math.cos(aMid + 0.15) * 0.056;
    const cy2 = Math.sin(aMid + 0.15) * 0.056;
    const x2 = Math.cos(aMid * 2 - a0) * 0.012;
    const y2 = Math.sin(aMid * 2 - a0) * 0.012;
    if (p === 0) wildShape.moveTo(x1, y1);
    wildShape.bezierCurveTo(cx1, cy1, cx2, cy2, x2, y2);
  }
  wildShape.closePath();
  const blossomGeo = builder.geo(new THREE.ShapeGeometry(wildShape, 3));
  blossomGeo.rotateX(-Math.PI / 2);
  blossomGeo.translate(0, 0.242, 0);

  const wildStemMat = builder.stdMat({ color: '#4d6f32', roughness: 0.82 });
  const wildBloomMat = builder.stdMat({
    color: '#ffffff',
    roughness: 0.56,
    side: THREE.DoubleSide,
  });

  const flowerPatches: [number, number][] = [
    [-2.25, 1.18],
    [-3.18, 0.92],
    [-2.85, -1.65],
    [2.32, 1.25],
    [3.88, 1.22],
    [2.95, -2.55],
    [-1.45, -4.35],
    [1.45, -4.35],
  ];

  const totalWild = flowerPatches.length * 6;
  const stemInst = new THREE.InstancedMesh(wildStemGeo, wildStemMat, totalWild);
  const bloomInst = new THREE.InstancedMesh(blossomGeo, wildBloomMat, totalWild);
  const wildColors = [
    new THREE.Color('#fff5d6'),
    new THREE.Color('#e36a35'),
    new THREE.Color('#7393c4'),
    new THREE.Color('#f7c744'),
  ];

  let wIdx = 0;
  for (const [fx, fz] of flowerPatches) {
    for (let k = 0; k < 6; k++) {
      const a = rng() * Math.PI * 2;
      const d = rng() * 0.36;
      dummy.position.set(fx + Math.cos(a) * d, floorY, fz + Math.sin(a) * d);
      dummy.rotation.set((rng() - 0.5) * 0.25, rng() * Math.PI * 2, (rng() - 0.5) * 0.25);
      dummy.scale.setScalar(0.75 + rng() * 0.6);
      dummy.updateMatrix();
      stemInst.setMatrixAt(wIdx, dummy.matrix);
      bloomInst.setMatrixAt(wIdx, dummy.matrix);
      bloomInst.setColorAt(wIdx, wildColors[wIdx % wildColors.length]);
      wIdx++;
    }
  }
  stemInst.instanceMatrix.needsUpdate = true;
  bloomInst.instanceMatrix.needsUpdate = true;
  if (bloomInst.instanceColor) bloomInst.instanceColor.needsUpdate = true;
  builder.group.add(stemInst, bloomInst);
}

function buildSolsticeDiorama(builder: DioramaBuilder, floorY: number): void {
  buildSolsticeBackdrop(builder, floorY);
  buildMegalithSanctuary(builder, floorY);
  buildSolsticeSundial(builder, floorY);
  buildArmillarySphere(builder, floorY);
  buildSunflowerCluster(builder, floorY);
  buildGoldenWheatAndWildflowers(builder, floorY);
}

// ============================================================================
// ENTRYPOINT
// ============================================================================

export function buildHearthAndSunDiorama(
  builder: DioramaBuilder,
  atmosphereId: string,
  floorY: number,
): boolean {
  if (atmosphereId === 'event-valentine') {
    buildValentineDiorama(builder, floorY);
    return true;
  }
  if (atmosphereId === 'event-solstice-summer') {
    buildSolsticeDiorama(builder, floorY);
    return true;
  }
  return false;
}
