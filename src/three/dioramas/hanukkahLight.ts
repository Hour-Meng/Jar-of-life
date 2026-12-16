import * as THREE from 'three';
import {
  createRng,
  createTaperedTubeGeometry,
  type DioramaBuilder,
} from './dioramaKit';

type HebrewLetter = 'nun' | 'gimel' | 'hey' | 'shin';

function createCanvas2D(w: number, h: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx };
}

function finalizeTexture(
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

function createLimestoneTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  const size = 512;
  const { canvas, ctx } = createCanvas2D(size, size);
  const rng = createRng(25119);

  ctx.fillStyle = '#c9b496';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;
  const tones = ['#cbb696', '#bfa786', '#d6c4a7', '#c4ad8d', '#b79e7d'];

  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const colW = size / cols;
    const offset = r % 2 === 0 ? 0 : colW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + offset;
      const by = r * rowH;
      ctx.fillStyle = tones[Math.floor(rng() * tones.length)];
      ctx.fillRect(bx + 2, by + 2, colW - 4, rowH - 4);

      // Subtle warm highlight along top ashlar bevel
      ctx.fillStyle = 'rgba(248, 236, 212, 0.22)';
      ctx.fillRect(bx + 3, by + 2, colW - 6, 4);

      // Recessed mortar seam
      ctx.strokeStyle = 'rgba(104, 86, 62, 0.42)';
      ctx.lineWidth = 3;
      ctx.strokeRect(bx + 1, by + 1, colW - 2, rowH - 2);
    }
  }

  // Natural travertine mineral pitting
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = rng() > 0.45 ? 'rgba(98, 82, 60, 0.16)' : 'rgba(246, 236, 218, 0.18)';
    ctx.beginPath();
    ctx.arc(rng() * size, rng() * size, 1 + rng() * 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(builder, canvas, 2, 2);
}

function createBrushedBrassTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  const size = 256;
  const { canvas, ctx } = createCanvas2D(size, size);
  const rng = createRng(16818);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#e3be69');
  grad.addColorStop(0.5, '#cfa149');
  grad.addColorStop(1, '#dfb861');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 160; i++) {
    ctx.strokeStyle = rng() > 0.5 ? 'rgba(255, 244, 200, 0.18)' : 'rgba(128, 90, 26, 0.14)';
    ctx.lineWidth = 1 + rng() * 1.5;
    const y = rng() * size;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y + (rng() - 0.5) * 4);
    ctx.stroke();
  }

  return finalizeTexture(builder, canvas);
}

function createHanukkahCandleTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const { canvas, ctx } = createCanvas2D(w, h);

  ctx.fillStyle = '#f6f3eb';
  ctx.fillRect(0, 0, w, h);

  // Hand-dipped cobalt & sky-blue spiral stripes (drop matches 34px period for seamless wrap)
  ctx.save();
  for (let y = -w; y < h + w; y += 34) {
    ctx.fillStyle = '#1d4da1';
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y + 34);
    ctx.lineTo(w, y + 47);
    ctx.lineTo(0, y + 13);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#6093dc';
    ctx.beginPath();
    ctx.moveTo(0, y + 15);
    ctx.lineTo(w, y + 49);
    ctx.lineTo(w, y + 55);
    ctx.lineTo(0, y + 21);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Warm subsurface glow near top rim
  const topGlow = ctx.createLinearGradient(0, 0, 0, 48);
  topGlow.addColorStop(0, 'rgba(255, 232, 178, 0.48)');
  topGlow.addColorStop(1, 'rgba(255, 232, 178, 0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, w, 48);

  const tex = finalizeTexture(builder, canvas);
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function drawCalligraphicHebrewLetter(
  ctx: CanvasRenderingContext2D,
  letter: HebrewLetter,
  color: string,
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (letter === 'nun') {
    // Classic calligraphic Nun (נ): narrow crown roof, vertical right spine, clean horizontal base foot
    ctx.fillRect(94, 54, 62, 24);
    ctx.fillRect(132, 64, 24, 126);
    ctx.fillRect(82, 172, 74, 24);
    ctx.beginPath();
    ctx.moveTo(94, 54);
    ctx.lineTo(106, 48);
    ctx.lineTo(106, 82);
    ctx.lineTo(94, 78);
    ctx.closePath();
    ctx.fill();
  } else if (letter === 'gimel') {
    // Calligraphic Gimel (ג): top roof, right vertical leg, kicking left foot at bottom
    ctx.beginPath();
    ctx.moveTo(86, 54);
    ctx.lineTo(154, 54);
    ctx.lineTo(154, 78);
    ctx.lineTo(134, 78);
    ctx.lineTo(134, 132);
    ctx.lineTo(164, 194);
    ctx.lineTo(140, 196);
    ctx.lineTo(120, 154);
    ctx.lineTo(86, 196);
    ctx.lineTo(66, 184);
    ctx.lineTo(114, 128);
    ctx.lineTo(114, 76);
    ctx.lineTo(86, 76);
    ctx.closePath();
    ctx.fill();
    // Top-left serif drop
    ctx.fillRect(84, 52, 14, 30);
  } else if (letter === 'hey') {
    // Calligraphic Hey (ה): roof + right leg + disconnected left leg (clear top-left gap!)
    // Top horizontal bar
    ctx.fillRect(72, 54, 112, 24);
    // Left serif on top bar
    ctx.beginPath();
    ctx.moveTo(72, 54);
    ctx.lineTo(86, 46);
    ctx.lineTo(86, 78);
    ctx.lineTo(72, 78);
    ctx.closePath();
    ctx.fill();
    // Right vertical leg
    ctx.fillRect(160, 60, 24, 136);
    // Left inner leg with explicit gap below the top roof (y = 104..196)
    ctx.fillRect(74, 104, 24, 92);
    // Slight inward serif at top of left leg
    ctx.fillRect(68, 104, 30, 14);
  } else {
    // Calligraphic Shin (ש): 3 upward prongs uniting in a broad sweeping curved base
    // Curved bottom bowl
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(64, 68);
    ctx.lineTo(66, 144);
    ctx.quadraticCurveTo(68, 190, 128, 190);
    ctx.quadraticCurveTo(188, 190, 190, 142);
    ctx.lineTo(192, 68);
    ctx.stroke();

    // Middle stem curving into bottom-left
    ctx.lineWidth = 19;
    ctx.beginPath();
    ctx.moveTo(128, 66);
    ctx.lineTo(128, 130);
    ctx.quadraticCurveTo(128, 174, 94, 182);
    ctx.stroke();

    // Ornamental diamond finials (tagin heads) on each of the 3 tips
    for (const tx of [64, 128, 192]) {
      ctx.beginPath();
      ctx.moveTo(tx - 16, 66);
      ctx.lineTo(tx, 48);
      ctx.lineTo(tx + 16, 66);
      ctx.lineTo(tx, 82);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function createDreidelFaceTexture(
  builder: DioramaBuilder,
  letter: HebrewLetter,
  bgHex: string,
  borderHex: string,
  letterHex: string,
): THREE.CanvasTexture {
  const size = 256;
  const { canvas, ctx } = createCanvas2D(size, size);
  const rng = createRng(letter.charCodeAt(0) * 917 + bgHex.charCodeAt(1));

  // Rich lacquer / walnut base gradient
  const grad = ctx.createRadialGradient(size * 0.42, size * 0.38, 18, size * 0.5, size * 0.5, size * 0.72);
  grad.addColorStop(0, bgHex);
  grad.addColorStop(1, '#0d1936');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle grain / enamel shimmer
  for (let i = 0; i < 65; i++) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 1.5;
    const y = rng() * size;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y + (rng() - 0.5) * 8);
    ctx.stroke();
  }

  // Outer double gold inlay border + corner beads
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, size - 28, size - 28);
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, size - 48, size - 48);

  for (const [cx, cy] of [
    [24, 24],
    [size - 24, 24],
    [24, size - 24],
    [size - 24, size - 24],
  ]) {
    ctx.fillStyle = borderHex;
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp drop shadow + bright inlaid Hebrew letter
  ctx.save();
  ctx.translate(3, 4);
  drawCalligraphicHebrewLetter(ctx, letter, 'rgba(8, 12, 24, 0.55)');
  ctx.restore();
  drawCalligraphicHebrewLetter(ctx, letter, letterHex);

  return finalizeTexture(builder, canvas);
}

function createWovenMatTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  const size = 256;
  const { canvas, ctx } = createCanvas2D(size, size);
  const rng = createRng(7718);

  ctx.fillStyle = '#1a3263';
  ctx.fillRect(0, 0, size, size);

  // Fine woven linen threads
  for (let i = 0; i < size; i += 4) {
    ctx.fillStyle = i % 8 === 0 ? 'rgba(130, 175, 245, 0.1)' : 'rgba(12, 22, 48, 0.18)';
    ctx.fillRect(0, i, size, 2);
    ctx.fillRect(i, 0, 2, size);
  }
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fillRect(rng() * size, rng() * size, 3, 2);
  }

  // Gold embroidered double-ring trim near perimeter
  ctx.strokeStyle = '#dfb860';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.43, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#f2d991';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.39, 0, Math.PI * 2);
  ctx.stroke();

  return finalizeTexture(builder, canvas);
}

function createGeltFoilTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  const size = 256;
  const { canvas, ctx } = createCanvas2D(size, size);
  const c = size / 2;

  const grad = ctx.createRadialGradient(c - 18, c - 18, 12, c, c, size * 0.5);
  grad.addColorStop(0, '#ffe88a');
  grad.addColorStop(0.6, '#ebc04b');
  grad.addColorStop(1, '#ba881f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Milled coin border ridges
  ctx.strokeStyle = '#996a14';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(c, c, 114, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? '#ffe794' : '#966912';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * 104, c + Math.sin(a) * 104);
    ctx.lineTo(c + Math.cos(a) * 116, c + Math.sin(a) * 116);
    ctx.stroke();
  }

  // Stamped embossed miniature menorah silhouette in center
  ctx.strokeStyle = '#a87616';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(c, c + 44);
  ctx.lineTo(c, c - 36);
  ctx.moveTo(c - 26, c + 44);
  ctx.lineTo(c + 26, c + 44);
  ctx.stroke();
  for (const r of [22, 38, 54]) {
    ctx.beginPath();
    ctx.arc(c, c - 18, r, 0, Math.PI);
    ctx.stroke();
  }

  return finalizeTexture(builder, canvas);
}

function createCeramicPlateTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  const size = 256;
  const { canvas, ctx } = createCanvas2D(size, size);
  const c = size / 2;

  ctx.fillStyle = '#f4f0e6';
  ctx.fillRect(0, 0, size, size);

  // Cobalt glazed rim bands
  ctx.strokeStyle = '#1e4696';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(c, c, 108, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(c, c, 84, 0, Math.PI * 2);
  ctx.stroke();

  // Scalloped blue petal motifs around the rim
  ctx.fillStyle = '#3362ba';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(c + Math.cos(a) * 96, c + Math.sin(a) * 96, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(builder, canvas);
}

function createSufganiyaTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const { canvas, ctx } = createCanvas2D(w, h);
  const rng = createRng(4492);

  // Vertical gradient: powdered-sugar golden crown -> pale fry belt -> golden bottom
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#f4efe6');
  grad.addColorStop(0.22, '#cf8032');
  grad.addColorStop(0.45, '#e8bc72');
  grad.addColorStop(0.55, '#ebd09a');
  grad.addColorStop(0.68, '#d4873a');
  grad.addColorStop(1, '#a85a1c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Powdered sugar speckles near top dome
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = `rgba(255, 253, 248, ${0.35 + rng() * 0.5})`;
    ctx.beginPath();
    ctx.arc(rng() * w, rng() * (h * 0.34), 1 + rng() * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(builder, canvas);
}

function createChallahTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  const size = 256;
  const { canvas, ctx } = createCanvas2D(size, size);
  const rng = createRng(9931);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#e39e46');
  grad.addColorStop(0.5, '#c97b2c');
  grad.addColorStop(1, '#a35b1c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Toasted sesame seed flecks
  for (let i = 0; i < 190; i++) {
    ctx.save();
    ctx.translate(rng() * size, rng() * size);
    ctx.rotate(rng() * Math.PI);
    ctx.fillStyle = rng() > 0.3 ? '#f7ead0' : '#f0d8a8';
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.2, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return finalizeTexture(builder, canvas);
}

function createStarSpriteTexture(builder: DioramaBuilder, points: 4 | 6): THREE.CanvasTexture {
  const size = 128;
  const { canvas, ctx } = createCanvas2D(size, size);
  const c = size / 2;

  const glow = ctx.createRadialGradient(c, c, 2, c, c, 54);
  glow.addColorStop(0, 'rgba(255, 255, 255, 1)');
  glow.addColorStop(0.28, 'rgba(255, 250, 230, 0.55)');
  glow.addColorStop(0.65, 'rgba(200, 224, 255, 0.14)');
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  // Crisp diffraction rays
  ctx.save();
  ctx.translate(c, c);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  for (let i = 0; i < points; i++) {
    ctx.save();
    ctx.rotate((i / points) * Math.PI * 2);
    ctx.beginPath();
    ctx.moveTo(0, -56);
    ctx.quadraticCurveTo(3.2, -7, 0, 0);
    ctx.quadraticCurveTo(-3.2, -7, 0, -56);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  return finalizeTexture(builder, canvas);
}

function createStarOfDavidGeometry(
  outerR: number,
  barWidth: number,
  depth: number,
): THREE.BufferGeometry {
  // Build two interlocking equilateral hollow triangle frames via ExtrudeGeometry
  const makeTriangleMeshGeo = (rotOffset: number, triDepth: number): THREE.BufferGeometry => {
    const outer = new THREE.Shape();
    for (let i = 0; i < 3; i++) {
      const a = rotOffset + (i / 3) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * outerR;
      const y = Math.sin(a) * outerR;
      if (i === 0) outer.moveTo(x, y);
      else outer.lineTo(x, y);
    }
    outer.closePath();

    const innerR = Math.max(outerR * 0.25, outerR - barWidth * 2.0);
    const hole = new THREE.Path();
    for (let i = 2; i >= 0; i--) {
      const a = rotOffset + (i / 3) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * innerR;
      const y = Math.sin(a) * innerR;
      if (i === 2) hole.moveTo(x, y);
      else hole.lineTo(x, y);
    }
    hole.closePath();
    outer.holes.push(hole);

    const ext = new THREE.ExtrudeGeometry(outer, {
      depth: triDepth,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: triDepth * 0.28,
      bevelThickness: triDepth * 0.28,
    });
    ext.translate(0, 0, -triDepth * 0.5);
    const nonIdx = ext.index ? ext.toNonIndexed() : ext;
    if (nonIdx !== ext) ext.dispose();
    return nonIdx;
  };

  // Slightly stagger depth between the two triangles to prevent coplanar Z-fighting
  const g1 = makeTriangleMeshGeo(0, depth);
  const g2 = makeTriangleMeshGeo(Math.PI, depth * 1.14);

  // Merge both extruded triangles into one crisp single geometry
  const p1 = g1.attributes.position as THREE.BufferAttribute;
  const n1 = g1.attributes.normal as THREE.BufferAttribute;
  const u1 = g1.attributes.uv as THREE.BufferAttribute;
  const p2 = g2.attributes.position as THREE.BufferAttribute;
  const n2 = g2.attributes.normal as THREE.BufferAttribute;
  const u2 = g2.attributes.uv as THREE.BufferAttribute;

  const positions = new Float32Array((p1.count + p2.count) * 3);
  const normals = new Float32Array((n1.count + n2.count) * 3);
  const uvs = new Float32Array((u1.count + u2.count) * 2);
  positions.set(p1.array as Float32Array, 0);
  positions.set(p2.array as Float32Array, p1.count * 3);
  normals.set(n1.array as Float32Array, 0);
  normals.set(n2.array as Float32Array, n1.count * 3);
  uvs.set(u1.array as Float32Array, 0);
  uvs.set(u2.array as Float32Array, u1.count * 2);

  g1.dispose();
  g2.dispose();

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return merged;
}

function applyStoneBoxUVs(geo: THREE.BufferGeometry, tileSize = 2.1): THREE.BufferGeometry {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const norm = geo.attributes.normal as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute | undefined;
  if (!uv) return geo;
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (ny >= nx && ny >= nz) {
      uv.setXY(i, x / tileSize, z / tileSize);
    } else if (nx >= nz) {
      uv.setXY(i, z / tileSize, y / tileSize);
    } else {
      uv.setXY(i, x / tileSize, y / tileSize);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

function createDistantCityStoneTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  const size = 256;
  const { canvas, ctx } = createCanvas2D(size, size);
  const rng = createRng(19489);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#2a3a5e');
  grad.addColorStop(0.55, '#1f2d4c');
  grad.addColorStop(1, '#141e36');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle ashlar stone masonry courses for distant Jerusalem walls
  const rows = 12;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 6;
    const colW = size / cols;
    const offset = r % 2 === 0 ? 0 : colW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + offset;
      const by = r * rowH;
      const shade = rng() > 0.5 ? 'rgba(130, 160, 210, 0.08)' : 'rgba(10, 16, 32, 0.14)';
      ctx.fillStyle = shade;
      ctx.fillRect(bx + 1, by + 1, colW - 2, rowH - 2);
      ctx.strokeStyle = 'rgba(12, 18, 34, 0.28)';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, colW, rowH);
    }
  }

  return finalizeTexture(builder, canvas, 2, 2);
}

function createDomeFrostTexture(builder: DioramaBuilder): THREE.CanvasTexture {
  const w = 128;
  const h = 128;
  const { canvas, ctx } = createCanvas2D(w, h);
  const rng = createRng(7421);

  // Vertical gradient from twilight slate base up to softly snow-dusted crown
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#728bb5');
  grad.addColorStop(0.28, '#465d87');
  grad.addColorStop(0.62, '#273759');
  grad.addColorStop(1, '#1b2742');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle stone rib lines & light frost flecks on upper cap
  for (let i = 0; i < 8; i++) {
    ctx.strokeStyle = 'rgba(14, 22, 42, 0.25)';
    ctx.lineWidth = 1.5;
    const x = (i / 8) * w;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let i = 0; i < 80; i++) {
    ctx.fillStyle = `rgba(180, 205, 240, ${0.08 + rng() * 0.18})`;
    ctx.beginPath();
    ctx.arc(rng() * w, rng() * (h * 0.45), 1 + rng() * 2, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(builder, canvas);
}

function addTwinklingNightSky(builder: DioramaBuilder, floorY: number): void {
  // Subtle Kislev waning crescent moon positioned cleanly in open upper-left sky above stone arch
  builder.addMoon({
    x: -5.6,
    y: floorY + 8.05,
    z: -15.5,
    radius: 0.64,
    phase: 'crescent',
    crescentSide: 1,
    tint: '#f2f6ff',
    haloColor: '#9ec2ff',
    haloOpacity: 0.5,
    skyTint: '#182748',
  });

  // Twinkling 6-pointed & 4-pointed golden and ice-blue stars (fog: false!)
  const star6Tex = createStarSpriteTexture(builder, 6);
  const star4Tex = createStarSpriteTexture(builder, 4);
  const rng = createRng(20261225);

  const createTwinkleLayer = (
    tex: THREE.CanvasTexture,
    count: number,
    minSize: number,
    maxSize: number,
    seedOffset: number,
  ) => {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);

    const goldA = new THREE.Color('#ffd97d');
    const goldB = new THREE.Color('#f5c058');
    const iceA = new THREE.Color('#c2ddff');
    const iceB = new THREE.Color('#e6f2ff');

    for (let i = 0; i < count; i++) {
      // Spread across rear and flanking sky canopy
      const theta = THREE.MathUtils.lerp(-Math.PI * 0.92, -Math.PI * 0.08, rng());
      const dist = 14.5 + rng() * 9.5;
      const y = floorY + 2.6 + rng() * 7.8;

      positions[i * 3] = Math.cos(theta) * dist;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(theta) * dist;

      const paletteRoll = rng();
      const col =
        paletteRoll < 0.34
          ? goldA
          : paletteRoll < 0.56
            ? goldB
            : paletteRoll < 0.82
              ? iceA
              : iceB;
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;

      scales[i] = THREE.MathUtils.lerp(minSize, maxSize, rng());
      phases[i] = rng() * Math.PI * 2 + seedOffset;
    }

    const geo = builder.geo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    const mat = builder.mat(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
        uniforms: {
          uTime: { value: 0 },
          uMap: { value: tex },
        },
        vertexShader: `
          attribute vec3 aColor;
          attribute float aScale;
          attribute float aPhase;
          uniform float uTime;
          varying vec3 vColor;
          varying float vAlpha;

          void main() {
            vColor = aColor;
            float twinkle = 0.55 + 0.45 * sin(uTime * 2.2 + aPhase) * cos(uTime * 0.9 + aPhase * 0.6);
            vAlpha = clamp(twinkle, 0.25, 1.0);
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = aScale * (0.85 + 0.3 * twinkle) * (310.0 / -mvPosition.z);
            gl_Position = projectionMatrix * mvPosition;
          }
        `,
        fragmentShader: `
          uniform sampler2D uMap;
          varying vec3 vColor;
          varying float vAlpha;

          void main() {
            vec4 tex = texture2D(uMap, gl_PointCoord);
            gl_FragColor = vec4(vColor * tex.rgb, tex.a * vAlpha);
          }
        `,
      }),
    );

    builder.shaderMaterials.push(mat);
    const pts = new THREE.Points(geo, mat);
    builder.group.add(pts);
  };

  createTwinkleLayer(star6Tex, 46, 0.52, 0.98, 0.0);
  createTwinkleLayer(star4Tex, 84, 0.32, 0.68, 2.4);

  // Layered Jerusalem Old City skyline: stepped stone courtyards, rounded limestone/slate domes,
  // stone masonry relief & delicate warm arched/slit windows
  const cityStoneTex = createDistantCityStoneTexture(builder);
  const domeFrostTex = createDomeFrostTexture(builder);

  const cityStoneMat = builder.stdMat({
    map: cityStoneTex,
    roughness: 0.9,
    metalness: 0.04,
    emissive: '#101a32',
    emissiveIntensity: 0.55,
  });
  const trimStoneMat = builder.stdMat({
    color: '#2d3f66',
    roughness: 0.86,
    emissive: '#13203b',
    emissiveIntensity: 0.42,
  });
  const snowLedgeMat = builder.stdMat({
    color: '#677fa8',
    roughness: 0.74,
    emissive: '#22314f',
    emissiveIntensity: 0.35,
  });
  const domeMat = builder.stdMat({
    map: domeFrostTex,
    roughness: 0.78,
    emissive: '#162440',
    emissiveIntensity: 0.45,
  });
  const warmWinMatA = builder.mat(
    new THREE.MeshBasicMaterial({ color: '#e5b764', transparent: true, opacity: 0.88 }),
  );
  const warmWinMatB = builder.mat(
    new THREE.MeshBasicMaterial({ color: '#c99342', transparent: true, opacity: 0.72 }),
  );

  // Delicate arched lancet window silhouette & slim narrow slit window geometries
  const archWinShape = new THREE.Shape();
  archWinShape.moveTo(-0.042, 0);
  archWinShape.lineTo(0.042, 0);
  archWinShape.lineTo(0.042, 0.11);
  archWinShape.absarc(0, 0.11, 0.042, 0, Math.PI, false);
  archWinShape.closePath();
  const archWinGeo = builder.geo(new THREE.ShapeGeometry(archWinShape, 12));
  const slitWinGeo = builder.geo(new THREE.PlaneGeometry(0.042, 0.2));

  // Sculpted hemispherical-ogee Jerusalem stone dome LatheGeometry (base radius 1, height 0.92)
  const domePts = [
    new THREE.Vector2(1.0, 0.0),
    new THREE.Vector2(0.99, 0.24),
    new THREE.Vector2(0.9, 0.48),
    new THREE.Vector2(0.68, 0.71),
    new THREE.Vector2(0.36, 0.86),
    new THREE.Vector2(0.08, 0.92),
    new THREE.Vector2(0.0, 0.97),
  ];
  const domeGeo = builder.geo(new THREE.LatheGeometry(domePts, 20));

  const cityRng = createRng(19487);
  const clusterCount = 15;
  for (let i = 0; i < clusterCount; i++) {
    const theta = THREE.MathUtils.lerp(-Math.PI * 0.92, -Math.PI * 0.08, i / (clusterCount - 1));
    const rad = 14.8 + (i % 3) * 0.75 + cityRng() * 0.4;
    const bx = Math.cos(theta) * rad;
    const bz = Math.sin(theta) * rad;

    const cluster = new THREE.Group();
    cluster.position.set(bx, floorY, bz);
    cluster.rotation.y = -theta - Math.PI / 2;

    // 1. Lower stepped courtyard terrace mass
    const baseW = 1.65 + cityRng() * 0.85;
    const baseH = 0.85 + cityRng() * 0.55;
    const baseD = 1.25 + cityRng() * 0.45;
    const baseMass = new THREE.Mesh(
      applyStoneBoxUVs(builder.geo(new THREE.BoxGeometry(baseW, baseH, baseD)), 2.2),
      cityStoneMat,
    );
    baseMass.position.y = baseH * 0.5;
    cluster.add(baseMass);

    // Subtle stone parapet trim & thin winter frost rim on terrace edge
    const baseTrim = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(baseW + 0.06, 0.06, baseD + 0.06)),
      trimStoneMat,
    );
    baseTrim.position.y = baseH + 0.025;
    cluster.add(baseTrim);

    const baseFrost = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(baseW + 0.02, 0.032, baseD * 0.4)),
      snowLedgeMat,
    );
    baseFrost.position.set(0, baseH + 0.065, baseD * 0.28);
    cluster.add(baseFrost);

    // 2. Asymmetric upper stepped stone wing / tower rising cleanly from the terrace
    const upperW = baseW * (0.52 + cityRng() * 0.22);
    const upperH = 0.75 + cityRng() * 0.95;
    const upperD = baseD * 0.72;
    const upperX = (i % 2 === 0 ? -1 : 1) * baseW * 0.14;
    const upperMass = new THREE.Mesh(
      applyStoneBoxUVs(builder.geo(new THREE.BoxGeometry(upperW, upperH, upperD)), 2.0),
      cityStoneMat,
    );
    upperMass.position.set(upperX, baseH + upperH * 0.5, -baseD * 0.06);
    cluster.add(upperMass);

    // Corner limestone pilasters giving subtle facade depth
    for (const pSide of [-1, 1]) {
      const pilaster = new THREE.Mesh(
        builder.geo(new THREE.BoxGeometry(0.11, upperH, 0.08)),
        trimStoneMat,
      );
      pilaster.position.set(
        upperX + pSide * (upperW * 0.5 - 0.04),
        baseH + upperH * 0.5,
        -baseD * 0.06 + upperD * 0.5,
      );
      cluster.add(pilaster);
    }

    const upperRoofY = baseH + upperH;
    const upperTrim = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(upperW + 0.07, 0.06, upperD + 0.07)),
      trimStoneMat,
    );
    upperTrim.position.set(upperX, upperRoofY + 0.025, -baseD * 0.06);
    cluster.add(upperTrim);

    // Subtle snow dusting along upper roof parapet
    const upperFrost = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(upperW + 0.02, 0.035, 0.12)),
      snowLedgeMat,
    );
    upperFrost.position.set(upperX, upperRoofY + 0.068, -baseD * 0.06 + upperD * 0.44);
    cluster.add(upperFrost);

    // 3. Sculpted rounded limestone/slate domes with octagonal/cylindrical stone drum collars
    if (i % 2 === 0 || cityRng() > 0.35) {
      const domeR = upperW * (0.32 + cityRng() * 0.1);
      const drumH = 0.16;
      const drum = new THREE.Mesh(
        builder.geo(new THREE.CylinderGeometry(domeR * 1.04, domeR * 1.08, drumH, 12)),
        trimStoneMat,
      );
      drum.position.set(upperX, upperRoofY + 0.05 + drumH * 0.5, -baseD * 0.06);
      cluster.add(drum);

      const dome = new THREE.Mesh(domeGeo, domeMat);
      dome.scale.set(domeR, domeR * 0.95, domeR);
      dome.position.set(upperX, upperRoofY + 0.05 + drumH, -baseD * 0.06);
      cluster.add(dome);
    }

    // Secondary lower terrace dome on wider clusters
    if (i % 3 === 1) {
      const sideDomeR = baseW * 0.2;
      const sideX = -upperX * 1.4;
      const sideDrum = new THREE.Mesh(
        builder.geo(new THREE.CylinderGeometry(sideDomeR * 1.04, sideDomeR * 1.06, 0.1, 10)),
        trimStoneMat,
      );
      sideDrum.position.set(sideX, baseH + 0.09, baseD * 0.1);
      const sideDome = new THREE.Mesh(domeGeo, domeMat);
      sideDome.scale.set(sideDomeR, sideDomeR * 0.9, sideDomeR);
      sideDome.position.set(sideX, baseH + 0.14, baseD * 0.1);
      cluster.add(sideDrum, sideDome);
    }

    // 4. Delicate warm arched & narrow slit windows recessed along both facade tiers
    const upperFrontZ = -baseD * 0.06 + upperD * 0.5 + 0.012;
    const upperWinCount = i % 3 === 0 ? 2 : 1;
    for (let w = 0; w < upperWinCount; w++) {
      const wx = upperX + (w - (upperWinCount - 1) * 0.5) * 0.22;
      const wy = baseH + upperH * 0.46;
      const winMat = (i + w) % 2 === 0 ? warmWinMatA : warmWinMatB;
      const win = new THREE.Mesh(archWinGeo, winMat);
      win.position.set(wx, wy, upperFrontZ);
      cluster.add(win);
    }

    // Narrow vertical slit windows in the lower courtyard facade
    const baseFrontZ = baseD * 0.5 + 0.012;
    const slitCount = 1 + (i % 2);
    for (let s = 0; s < slitCount; s++) {
      const sx = -upperX * 0.7 + (s - (slitCount - 1) * 0.5) * 0.24;
      const sy = baseH * 0.56;
      const slit = new THREE.Mesh(slitWinGeo, (i + s) % 3 === 0 ? warmWinMatB : warmWinMatA);
      slit.position.set(sx, sy, baseFrontZ);
      cluster.add(slit);
    }

    builder.group.add(cluster);
  }
}

function addCourtyardPlanterUrn(
  builder: DioramaBuilder,
  x: number,
  floorY: number,
  z: number,
  stoneMat: THREE.MeshStandardMaterial,
  snowMat: THREE.MeshStandardMaterial,
): void {
  const g = new THREE.Group();
  g.position.set(x, floorY, z);

  const urnPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.28, 0),
    new THREE.Vector2(0.26, 0.08),
    new THREE.Vector2(0.14, 0.18),
    new THREE.Vector2(0.16, 0.34),
    new THREE.Vector2(0.32, 0.56),
    new THREE.Vector2(0.36, 0.72),
    new THREE.Vector2(0.41, 0.78),
    new THREE.Vector2(0.34, 0.8),
    new THREE.Vector2(0.29, 0.68),
    new THREE.Vector2(0, 0.65),
  ];
  const urn = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(urnPts, 20)), stoneMat);
  urn.castShadow = true;
  urn.receiveShadow = true;
  g.add(urn);

  // Dark soil mound inside urn
  const soil = new THREE.Mesh(
    builder.geo(new THREE.SphereGeometry(0.28, 12, 8)),
    builder.stdMat({ color: '#2b221a', roughness: 0.94 }),
  );
  soil.scale.set(1, 0.32, 1);
  soil.position.y = 0.68;
  g.add(soil);

  // Sculpted Mediterranean olive-winter boughs emerging cleanly from soil
  const barkMat = builder.stdMat({ color: '#3b2e26', roughness: 0.9 });
  const leafMat = builder.stdMat({ color: '#ffffff', roughness: 0.72, side: THREE.DoubleSide });
  const rng = createRng(Math.round((x + 11) * 101));

  const boughCurves = [
    [new THREE.Vector3(0, 0.66, 0), new THREE.Vector3(-0.18, 1.05, 0.08), new THREE.Vector3(-0.34, 1.38, 0.16)],
    [new THREE.Vector3(0, 0.66, 0), new THREE.Vector3(0.16, 1.12, -0.06), new THREE.Vector3(0.32, 1.48, -0.14)],
    [new THREE.Vector3(0, 0.68, 0), new THREE.Vector3(0.02, 1.24, 0.12), new THREE.Vector3(-0.08, 1.62, 0.04)],
  ];

  const tipAnchors: THREE.Vector3[] = [];
  for (const pts of boughCurves) {
    const bough = new THREE.Mesh(
      builder.geo(createTaperedTubeGeometry(pts, 0.038, 0.012, 10, 7)),
      barkMat,
    );
    bough.castShadow = true;
    g.add(bough);
    tipAnchors.push(pts[1], pts[2]);
  }

  // Instanced slender olive/laurel foliage leaves dusted with silvery frost
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, -0.055);
  leafShape.quadraticCurveTo(0.026, 0, 0, 0.055);
  leafShape.quadraticCurveTo(-0.026, 0, 0, -0.055);
  const leafGeo = builder.geo(new THREE.ShapeGeometry(leafShape, 4));
  const inst = new THREE.InstancedMesh(leafGeo, leafMat, tipAnchors.length * 22);
  const leafPalette = [
    new THREE.Color('#4a6953'),
    new THREE.Color('#5d7e65'),
    new THREE.Color('#809d8b'),
    new THREE.Color('#b6c8bf'),
  ];
  const dummy = new THREE.Object3D();
  let idx = 0;
  for (const anchor of tipAnchors) {
    for (let k = 0; k < 22; k++) {
      dummy.position.set(
        anchor.x + (rng() - 0.5) * 0.36,
        anchor.y + (rng() - 0.5) * 0.28,
        anchor.z + (rng() - 0.5) * 0.36,
      );
      dummy.rotation.set((rng() - 0.5) * 2.2, rng() * Math.PI * 2, (rng() - 0.5) * 2.2);
      dummy.scale.setScalar(0.85 + rng() * 0.65);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
      inst.setColorAt(idx, leafPalette[idx % leafPalette.length]);
      idx++;
    }
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.castShadow = true;
  g.add(inst);

  // Light frost rim patch on urn lip
  const snowPatch = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.35, 0.032, 8, 20, Math.PI * 1.1)),
    snowMat,
  );
  snowPatch.rotation.x = Math.PI / 2;
  snowPatch.rotation.z = x < 0 ? 0.5 : -1.2;
  snowPatch.position.y = 0.79;
  g.add(snowPatch);

  builder.group.add(g);
}

function addWallHangingLantern(
  builder: DioramaBuilder,
  x: number,
  y: number,
  z: number,
  rotY: number,
  brassMat: THREE.MeshStandardMaterial,
  ironMat: THREE.MeshStandardMaterial,
): void {
  const root = new THREE.Group();
  root.position.set(x, y, z);
  root.rotation.y = rotY;

  // Wall scroll bracket projecting forward (+Z in local bracket space)
  const bracket = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(0, -0.14, 0),
          new THREE.Vector3(0, 0.06, 0.16),
          new THREE.Vector3(0, 0.16, 0.42),
          new THREE.Vector3(0, 0.08, 0.52),
        ],
        0.024,
        0.014,
        14,
        6,
      ),
    ),
    ironMat,
  );
  root.add(bracket);

  // Swaying brass lantern
  const lantern = new THREE.Group();
  lantern.position.set(0, 0.06, 0.52);

  const rod = new THREE.Mesh(builder.geo(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6)), brassMat);
  rod.position.y = -0.09;
  lantern.add(rod);

  const domeRoof = new THREE.Mesh(
    builder.geo(new THREE.LatheGeometry([
      new THREE.Vector2(0, -0.18),
      new THREE.Vector2(0.03, -0.2),
      new THREE.Vector2(0.14, -0.27),
      new THREE.Vector2(0.18, -0.29),
    ], 6)),
    brassMat,
  );
  lantern.add(domeRoof);

  const glassMat = builder.stdMat({
    color: '#ffd584',
    emissive: '#ffaa38',
    emissiveIntensity: 1.5,
    roughness: 0.25,
    transparent: true,
    opacity: 0.88,
  });
  const glassCore = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.13, 0.1, 0.28, 6)),
    glassMat,
  );
  glassCore.position.y = -0.43;
  lantern.add(glassCore);

  // 6 slim corner brass ribs framing the glass lantern
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rib = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(0.009, 0.009, 0.3, 6)),
      brassMat,
    );
    rib.position.set(Math.cos(a) * 0.125, -0.43, Math.sin(a) * 0.125);
    lantern.add(rib);
  }

  const cupBase = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.12, 0.04, 0.1, 6)),
    brassMat,
  );
  cupBase.position.y = -0.61;
  const finial = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.026, 8, 8)), brassMat);
  finial.position.y = -0.68;
  lantern.add(cupBase, finial);

  const pt = new THREE.PointLight('#ffbe5e', 0.85, 5.2, 1.7);
  pt.position.y = -0.43;
  lantern.add(pt);

  root.add(lantern);
  builder.swayingObjects.push({ mesh: lantern, phase: x * 1.4 + z, amp: 0.045 });
  builder.group.add(root);
}

function addArchedWindowBay(
  builder: DioramaBuilder,
  cx: number,
  floorY: number,
  cz: number,
  rotY: number,
  bayWidth: number,
  springH: number,
  archInnerR: number,
  stoneMat: THREE.MeshStandardMaterial,
  snowMat: THREE.MeshStandardMaterial,
  ironMat: THREE.MeshStandardMaterial,
  glassMat: THREE.MeshStandardMaterial,
  includeHangingStar: boolean,
  brassMat: THREE.MeshStandardMaterial,
): void {
  const bay = new THREE.Group();
  bay.position.set(cx, floorY, cz);
  bay.rotation.y = rotY;

  const sillH = 0.76;
  const wallDepth = 0.44;
  const pillarW = (bayWidth - archInnerR * 2) * 0.5;
  const archSpanCenterY = springH;
  const headerH = archInnerR + 0.32;

  const stoneBox = (w: number, h: number, d: number) =>
    applyStoneBoxUVs(builder.geo(new THREE.BoxGeometry(w, h, d)));

  // Carved lower ashlar stone sill wall
  const sillWall = new THREE.Mesh(stoneBox(bayWidth, sillH, wallDepth), stoneMat);
  sillWall.position.y = sillH * 0.5;
  sillWall.castShadow = true;
  sillWall.receiveShadow = true;
  bay.add(sillWall);

  // Projecting molded sill cap ledge
  const sillCap = new THREE.Mesh(stoneBox(bayWidth + 0.14, 0.11, wallDepth + 0.14), stoneMat);
  sillCap.position.y = sillH + 0.045;
  sillCap.castShadow = true;
  sillCap.receiveShadow = true;
  bay.add(sillCap);

  // Soft snow pillow settled along window sill
  const sillSnow = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(archInnerR * 1.94, 0.05, wallDepth * 0.62)),
    snowMat,
  );
  sillSnow.position.set(0, sillH + 0.115, 0.08);
  bay.add(sillSnow);

  // Flanking carved pillars with stepped plinths & capitals
  const shaftH = springH - (sillH + 0.09);
  for (const side of [-1, 1]) {
    const px = side * (archInnerR + pillarW * 0.5);

    const plinth = new THREE.Mesh(stoneBox(pillarW + 0.1, 0.16, wallDepth + 0.12), stoneMat);
    plinth.position.set(px, sillH + 0.17, 0);
    plinth.castShadow = true;
    bay.add(plinth);

    const shaft = new THREE.Mesh(stoneBox(pillarW, shaftH, wallDepth), stoneMat);
    shaft.position.set(px, sillH + 0.09 + shaftH * 0.5, 0);
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    bay.add(shaft);

    // Subtle vertical pilaster trim molding on front face
    const pilaster = new THREE.Mesh(stoneBox(pillarW * 0.56, shaftH * 0.84, 0.06), stoneMat);
    pilaster.position.set(px, sillH + 0.09 + shaftH * 0.5, wallDepth * 0.5 + 0.02);
    bay.add(pilaster);

    const capital = new THREE.Mesh(stoneBox(pillarW + 0.14, 0.16, wallDepth + 0.14), stoneMat);
    capital.position.set(px, springH - 0.05, 0);
    capital.castShadow = true;
    bay.add(capital);
  }

  // Extruded semicircular stone spandrel & arch header
  const archShape = new THREE.Shape();
  const halfW = bayWidth * 0.5;
  archShape.moveTo(-halfW, 0);
  archShape.lineTo(-archInnerR, 0);
  archShape.absarc(0, 0, archInnerR, Math.PI, 0, true);
  archShape.lineTo(halfW, 0);
  archShape.lineTo(halfW, headerH);
  archShape.lineTo(-halfW, headerH);
  archShape.closePath();

  const archGeo = builder.geo(
    new THREE.ExtrudeGeometry(archShape, {
      depth: wallDepth,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
      curveSegments: 28,
    }),
  );
  archGeo.translate(0, 0, -wallDepth * 0.5);
  applyStoneBoxUVs(archGeo);
  const archMesh = new THREE.Mesh(archGeo, stoneMat);
  archMesh.position.y = archSpanCenterY;
  archMesh.castShadow = true;
  archMesh.receiveShadow = true;
  bay.add(archMesh);

  // Carved projecting cornice & frost cap along top of arch header
  const cornice = new THREE.Mesh(stoneBox(bayWidth + 0.18, 0.14, wallDepth + 0.16), stoneMat);
  cornice.position.y = archSpanCenterY + headerH + 0.05;
  cornice.castShadow = true;
  bay.add(cornice);

  const roofSnow = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(bayWidth + 0.14, 0.06, wallDepth + 0.12)),
    snowMat,
  );
  roofSnow.position.y = archSpanCenterY + headerH + 0.14;
  bay.add(roofSnow);

  // Carved protruding Keystone block at the arch crest
  const keystoneGeo = builder.geo(new THREE.CylinderGeometry(0.14, 0.095, 0.34, 4));
  keystoneGeo.rotateY(Math.PI / 4);
  const keystone = new THREE.Mesh(keystoneGeo, stoneMat);
  keystone.scale.set(1.1, 1, 1.75);
  keystone.position.set(0, archSpanCenterY + archInnerR + 0.08, wallDepth * 0.28);
  keystone.castShadow = true;
  bay.add(keystone);

  // Horizontal transom bar at springline separating tall lancets & diamond-pane arch lunette
  const transomBar = new THREE.Mesh(
    builder.geo(new THREE.BoxGeometry(archInnerR * 2 + 0.02, 0.085, 0.14)),
    ironMat,
  );
  transomBar.position.set(0, archSpanCenterY, 0);
  bay.add(transomBar);

  // Slim vertical wrought-iron window muntins in lower opening (cleanly letting cobalt sky shine through)
  const lowerOpenH = archSpanCenterY - (sillH + 0.1);
  for (const mx of [-archInnerR * 0.42, archInnerR * 0.42]) {
    const muntin = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(0.016, 0.016, lowerOpenH, 6)),
      ironMat,
    );
    muntin.position.set(mx, sillH + 0.1 + lowerOpenH * 0.5, 0);
    bay.add(muntin);
  }

  // Leaded diamond-pane transom mullions analytically clipped inside the semicircular arch lunette!
  const diagStep = 0.38;
  const rClip = archInnerR - 0.015;
  for (const slope of [-1, 1]) {
    for (let offset = -archInnerR * 1.45; offset <= archInnerR * 1.45; offset += diagStep) {
      // Intersect line y = slope * x + offset with circle x^2 + y^2 = rClip^2
      // 2 * x^2 + 2 * slope * offset * x + (offset^2 - rClip^2) = 0
      const a = 2;
      const b = 2 * slope * offset;
      const c = offset * offset - rClip * rClip;
      const disc = b * b - 4 * a * c;
      if (disc <= 0.01) continue;
      const sqrtD = Math.sqrt(disc);
      const x1 = (-b - sqrtD) / (2 * a);
      const x2 = (-b + sqrtD) / (2 * a);
      const y1 = slope * x1 + offset;
      const y2 = slope * x2 + offset;

      // Clip to upper semicircle y >= 0
      if (y1 < 0 && y2 < 0) continue;
      let sx1 = x1;
      let sy1 = y1;
      let sx2 = x2;
      let sy2 = y2;
      if (sy1 < 0) {
        sx1 = -offset / slope;
        sy1 = 0;
      }
      if (sy2 < 0) {
        sx2 = -offset / slope;
        sy2 = 0;
      }

      const len = Math.hypot(sx2 - sx1, sy2 - sy1);
      if (len < 0.08) continue;

      const leadBar = new THREE.Mesh(
        builder.geo(new THREE.CylinderGeometry(0.011, 0.011, len, 6)),
        ironMat,
      );
      leadBar.position.set((sx1 + sx2) * 0.5, archSpanCenterY + (sy1 + sy2) * 0.5, 0);
      leadBar.rotation.z = Math.atan2(sy2 - sy1, sx2 - sx1) - Math.PI / 2;
      bay.add(leadBar);
    }
  }

  // Subtle frosty translucent transom glass catching winter sky sheen
  const transomShape = new THREE.Shape();
  transomShape.moveTo(-archInnerR, 0);
  transomShape.absarc(0, 0, archInnerR, Math.PI, 0, true);
  transomShape.closePath();
  const transomGlass = new THREE.Mesh(
    builder.geo(new THREE.ShapeGeometry(transomShape, 24)),
    glassMat,
  );
  transomGlass.position.set(0, archSpanCenterY, -0.01);
  bay.add(transomGlass);

  // Brass Star of David hanging medallion in the central arch crest
  if (includeHangingStar) {
    const crestApexY = archSpanCenterY + archInnerR;
    const medallionGroup = new THREE.Group();
    medallionGroup.position.set(0, crestApexY - 0.03, 0.05);

    // Fine brass suspension chain rod
    const chainLen = 0.14;
    const chainRod = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(0.009, 0.009, chainLen, 6)),
      brassMat,
    );
    chainRod.position.y = -chainLen * 0.5;
    medallionGroup.add(chainRod);

    const starR = 0.22;
    const ringY = -chainLen - starR * 1.08;

    // Outer filigree bezel ring + eyelet
    const eyelet = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.028, 0.008, 6, 12)), brassMat);
    eyelet.position.y = -chainLen + 0.008;
    medallionGroup.add(eyelet);

    const bezelRing = new THREE.Mesh(
      builder.geo(new THREE.TorusGeometry(starR * 1.07, 0.015, 10, 32)),
      brassMat,
    );
    bezelRing.position.y = ringY;
    medallionGroup.add(bezelRing);

    const starMesh = new THREE.Mesh(
      builder.geo(createStarOfDavidGeometry(starR, 0.028, 0.02)),
      brassMat,
    );
    starMesh.position.y = ringY;
    starMesh.castShadow = true;
    medallionGroup.add(starMesh);

    builder.swayingObjects.push({
      mesh: medallionGroup,
      phase: 0.7,
      amp: 0.035,
      axis: 'z',
    });
    bay.add(medallionGroup);
  }

  builder.group.add(bay);
}

function addArchedStoneGallery(
  builder: DioramaBuilder,
  floorY: number,
  brassMat: THREE.MeshStandardMaterial,
): void {
  const stoneTex = createLimestoneTexture(builder);
  const stoneMat = builder.stdMat({
    map: stoneTex,
    roughness: 0.88,
    metalness: 0.04,
  });
  const snowMat = builder.stdMat({
    color: '#e6effa',
    roughness: 0.65,
    metalness: 0.05,
  });
  const ironMat = builder.stdMat({
    color: '#252c3d',
    roughness: 0.42,
    metalness: 0.72,
  });
  const frostedGlassMat = builder.stdMat({
    color: '#a9c8f5',
    emissive: '#3b5d96',
    emissiveIntensity: 0.22,
    transparent: true,
    opacity: 0.14,
    roughness: 0.16,
    metalness: 0.28,
    side: THREE.DoubleSide,
  });

  // Grand Center Bay (tall arch crowning above the glass jar with brass Star of David medallion!)
  addArchedWindowBay(
    builder,
    0,
    floorY,
    -4.45,
    0,
    3.3,
    4.75,
    1.38,
    stoneMat,
    snowMat,
    ironMat,
    frostedGlassMat,
    true,
    brassMat,
  );

  // Angled Left & Right Wing Bays forming a warm continuous Jerusalem courtyard loggia
  // Joined cleanly at shared corner piers (±1.65, -4.45) angled forward at ±25°
  const wingAngle = 0.44;
  const wingW = 2.65;
  const wingCenterX = 1.65 + (wingW * 0.5) * Math.cos(wingAngle);
  const wingCenterZ = -4.45 + (wingW * 0.5) * Math.sin(wingAngle);

  addArchedWindowBay(
    builder,
    -wingCenterX,
    floorY,
    wingCenterZ,
    wingAngle,
    wingW,
    3.55,
    1.02,
    stoneMat,
    snowMat,
    ironMat,
    frostedGlassMat,
    false,
    brassMat,
  );
  addArchedWindowBay(
    builder,
    wingCenterX,
    floorY,
    wingCenterZ,
    -wingAngle,
    wingW,
    3.55,
    1.02,
    stoneMat,
    snowMat,
    ironMat,
    frostedGlassMat,
    false,
    brassMat,
  );

  // Corner octagonal junction piers masking the angled seam cleanly
  for (const side of [-1, 1]) {
    const pier = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(0.28, 0.31, 5.2, 8)),
      stoneMat,
    );
    pier.position.set(side * 1.66, floorY + 2.6, -4.45);
    pier.castShadow = true;
    pier.receiveShadow = true;
    builder.group.add(pier);

    const pierCap = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(0.36, 0.3, 0.2, 8)),
      stoneMat,
    );
    pierCap.position.set(side * 1.66, floorY + 5.26, -4.45);
    builder.group.add(pierCap);
  }

  // Hanging courtyard brass lanterns mounted onto the two corner junction piers
  addWallHangingLantern(builder, -1.72, floorY + 2.85, -4.16, 0.25, brassMat, ironMat);
  addWallHangingLantern(builder, 1.72, floorY + 2.85, -4.16, -0.25, brassMat, ironMat);

  // Flanking carved limestone planter urns with frosted olive/laurel boughs
  addCourtyardPlanterUrn(builder, -4.35, floorY, -2.55, stoneMat, snowMat);
  addCourtyardPlanterUrn(builder, 4.35, floorY, -2.55, stoneMat, snowMat);
}

function addHanukkiah(
  builder: DioramaBuilder,
  x: number,
  baseY: number,
  z: number,
  rotY: number,
  brassMat: THREE.MeshStandardMaterial,
): void {
  const menorah = new THREE.Group();
  menorah.position.set(x, baseY, z);
  menorah.rotation.y = rotY;

  // 1. Molded stepped cast-brass pedestal base (LatheGeometry + octagonal base rim)
  const plinth = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.31, 0.34, 0.045, 8)),
    brassMat,
  );
  plinth.scale.set(1.16, 1, 0.88);
  plinth.position.y = 0.022;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  menorah.add(plinth);

  const pedestalPts = [
    new THREE.Vector2(0, 0.04),
    new THREE.Vector2(0.3, 0.04),
    new THREE.Vector2(0.28, 0.08),
    new THREE.Vector2(0.22, 0.115),
    new THREE.Vector2(0.16, 0.155),
    new THREE.Vector2(0.115, 0.2),
    new THREE.Vector2(0.088, 0.24),
  ];
  const pedestal = new THREE.Mesh(
    builder.geo(new THREE.LatheGeometry(pedestalPts, 24)),
    brassMat,
  );
  pedestal.scale.set(1.14, 1, 0.88);
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  menorah.add(pedestal);

  // 2. Fluted central stem with ornamental knops & branch junction rings
  const stemPts = [
    new THREE.Vector2(0.086, 0.235),
    new THREE.Vector2(0.056, 0.28),
    new THREE.Vector2(0.088, 0.345),
    new THREE.Vector2(0.062, 0.41),
    new THREE.Vector2(0.056, 0.78),
    new THREE.Vector2(0.044, 0.84),
    new THREE.Vector2(0.044, 1.04),
    new THREE.Vector2(0.076, 1.095),
    new THREE.Vector2(0.04, 1.15),
    new THREE.Vector2(0.032, 1.185),
  ];
  const stem = new THREE.Mesh(
    builder.geo(new THREE.LatheGeometry(stemPts, 20)),
    brassMat,
  );
  stem.castShadow = true;
  menorah.add(stem);

  // Sculpted vertical fluting ribs on the central urn swell
  const fluteGeo = builder.geo(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 6));
  for (let f = 0; f < 10; f++) {
    const a = (f / 10) * Math.PI * 2;
    const rib = new THREE.Mesh(fluteGeo, brassMat);
    rib.position.set(Math.cos(a) * 0.072, 0.345, Math.sin(a) * 0.072);
    menorah.add(rib);
  }

  // Decorative Star-of-David collar ring directly beneath the raised Shamash cup
  const shamashCollar = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.072, 0.01, 8, 20)),
    brassMat,
  );
  shamashCollar.rotation.x = Math.PI / 2;
  shamashCollar.position.y = 1.02;
  menorah.add(shamashCollar);

  // 3. Shared flared tulip candle cup & drip bobèche geometry (LatheGeometry)
  const cupPts = [
    new THREE.Vector2(0.017, -0.018),
    new THREE.Vector2(0.032, 0.0),
    new THREE.Vector2(0.058, 0.008),
    new THREE.Vector2(0.056, 0.014),
    new THREE.Vector2(0.024, 0.02),
    new THREE.Vector2(0.027, 0.042),
    new THREE.Vector2(0.046, 0.074),
    new THREE.Vector2(0.049, 0.082),
    new THREE.Vector2(0.031, 0.079),
    new THREE.Vector2(0.025, 0.026),
    new THREE.Vector2(0, 0.024),
  ];
  const cupGeo = builder.geo(new THREE.LatheGeometry(cupPts, 18));

  // Shared blue-and-white striped tapered wax candle geometry
  const candleTex = createHanukkahCandleTexture(builder);
  const candleMat = builder.stdMat({
    map: candleTex,
    roughness: 0.42,
    emissive: '#3d240b',
    emissiveIntensity: 0.14,
  });
  const wickMat = builder.stdMat({ color: '#211915', roughness: 0.9 });

  const makeCandleAndFlame = (
    cx: number,
    cupBaseY: number,
    candleH: number,
    lightIntensity: number,
  ) => {
    const cup = new THREE.Mesh(cupGeo, brassMat);
    cup.position.set(cx, cupBaseY, 0);
    cup.castShadow = true;
    menorah.add(cup);

    const waxPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.024, 0),
      new THREE.Vector2(0.023, candleH * 0.45),
      new THREE.Vector2(0.018, candleH * 0.94),
      new THREE.Vector2(0.015, candleH),
      new THREE.Vector2(0.007, candleH * 0.97),
      new THREE.Vector2(0, candleH * 0.96),
    ];
    const candleGeo = builder.geo(new THREE.LatheGeometry(waxPts, 14));
    const candle = new THREE.Mesh(candleGeo, candleMat);
    candle.position.set(cx, cupBaseY + 0.022, 0);
    candle.rotation.y = cx * 3.1;
    candle.castShadow = true;
    menorah.add(candle);

    const wick = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(0.0038, 0.0038, 0.024, 6)),
      wickMat,
    );
    wick.position.set(cx, cupBaseY + 0.022 + candleH + 0.006, 0);
    menorah.add(wick);

    builder.addFlame(
      cx,
      cupBaseY + 0.022 + candleH + 0.016,
      0,
      '#ffc652',
      lightIntensity,
      0.78,
      menorah,
    );
  };

  // 4. 4 Pairs of graceful S-curved brass branches (createTaperedTubeGeometry)
  const branchSpecs = [
    { xTip: 0.19, yStart: 0.74, yBelly: 0.67, hL: 0.35, hR: 0.36 },
    { xTip: 0.36, yStart: 0.64, yBelly: 0.54, hL: 0.34, hR: 0.33 },
    { xTip: 0.53, yStart: 0.54, yBelly: 0.42, hL: 0.36, hR: 0.35 },
    { xTip: 0.70, yStart: 0.44, yBelly: 0.31, hL: 0.33, hR: 0.34 },
  ];
  const cupLineY = 0.98;

  for (let i = 0; i < branchSpecs.length; i++) {
    const spec = branchSpecs[i];
    // Decorative ring collar around the central stem at branch origin
    const hubRing = new THREE.Mesh(
      builder.geo(new THREE.TorusGeometry(0.06, 0.01, 8, 16)),
      brassMat,
    );
    hubRing.rotation.x = Math.PI / 2;
    hubRing.position.y = spec.yStart;
    menorah.add(hubRing);

    for (const side of [-1, 1]) {
      const tipX = side * spec.xTip;
      const pts = [
        new THREE.Vector3(side * 0.044, spec.yStart, 0),
        new THREE.Vector3(side * spec.xTip * 0.46, spec.yBelly, 0),
        new THREE.Vector3(side * spec.xTip * 0.88, (spec.yBelly + cupLineY) * 0.52, 0),
        new THREE.Vector3(tipX, cupLineY - 0.09, 0),
        new THREE.Vector3(tipX, cupLineY, 0),
      ];
      const branch = new THREE.Mesh(
        builder.geo(createTaperedTubeGeometry(pts, 0.026, 0.017, 24, 10)),
        brassMat,
      );
      branch.castShadow = true;
      menorah.add(branch);

      const candleH = side < 0 ? spec.hL : spec.hR;
      const lightAmp = i === 2 ? 0.5 : 0;
      makeCandleAndFlame(tipX, cupLineY, candleH, lightAmp);
    }
  }

  // Raised central Shamash candle with key warm PointLight
  makeCandleAndFlame(0, 1.18, 0.38, 1.35);

  builder.group.add(menorah);
}

function addOilCruetAndCandles(
  builder: DioramaBuilder,
  matTopY: number,
  brassMat: THREE.MeshStandardMaterial,
): void {
  // Authentic small terracotta-and-brass Kad HaShemen (Hanukkah oil cruet pitcher)
  const cruet = new THREE.Group();
  cruet.position.set(-2.36, matTopY, 1.14);
  cruet.rotation.y = 0.55;

  const clayMat = builder.stdMat({ color: '#b56c43', roughness: 0.62 });
  const amphoraPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.085, 0),
    new THREE.Vector2(0.092, 0.03),
    new THREE.Vector2(0.145, 0.13),
    new THREE.Vector2(0.13, 0.22),
    new THREE.Vector2(0.055, 0.29),
    new THREE.Vector2(0.048, 0.35),
    new THREE.Vector2(0.072, 0.39),
    new THREE.Vector2(0.058, 0.395),
    new THREE.Vector2(0.038, 0.34),
    new THREE.Vector2(0, 0.31),
  ];
  const body = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(amphoraPts, 18)), clayMat);
  body.castShadow = true;
  body.receiveShadow = true;
  cruet.add(body);

  // Brass neck band & gracefully arched handle
  const band = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.052, 0.008, 8, 16)),
    brassMat,
  );
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.33;
  cruet.add(band);

  const handle = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(-0.05, 0.34, 0),
          new THREE.Vector3(-0.14, 0.32, 0),
          new THREE.Vector3(-0.16, 0.21, 0),
          new THREE.Vector3(-0.125, 0.14, 0),
        ],
        0.015,
        0.013,
        14,
        8,
      ),
    ),
    clayMat,
  );
  handle.castShadow = true;
  cruet.add(handle);

  // Pinched pouring spout on opposite side
  const spout = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(0.048, 0.36, 0),
          new THREE.Vector3(0.095, 0.385, 0),
        ],
        0.022,
        0.01,
        8,
        8,
      ),
    ),
    clayMat,
  );
  cruet.add(spout);

  // Golden oil sheen meniscus glimpsed at neck
  const oilMat = builder.stdMat({ color: '#e6b843', roughness: 0.14, metalness: 0.15 });
  const oilDisc = new THREE.Mesh(builder.geo(new THREE.CircleGeometry(0.04, 14)), oilMat);
  oilDisc.rotation.x = -Math.PI / 2;
  oilDisc.position.y = 0.35;
  cruet.add(oilDisc);

  builder.group.add(cruet);

  // Spare blue-and-white taper candles tied neatly with a silver ribbon
  const candleTex = createHanukkahCandleTexture(builder);
  const candleMat = builder.stdMat({ map: candleTex, roughness: 0.44 });
  const silverRibbonMat = builder.stdMat({ color: '#dce6f5', roughness: 0.28, metalness: 0.48 });

  const bundle = new THREE.Group();
  bundle.position.set(-3.42, matTopY + 0.022, 1.05);
  bundle.rotation.y = 0.48;

  for (const [dy, dz] of [
    [0, -0.022],
    [0, 0.022],
    [0.036, 0],
  ]) {
    const c = new THREE.Mesh(
      builder.geo(new THREE.CylinderGeometry(0.018, 0.021, 0.36, 12)),
      candleMat,
    );
    c.rotation.z = Math.PI / 2;
    c.position.set(0, dy, dz);
    c.castShadow = true;
    bundle.add(c);
  }
  const tie = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.042, 0.008, 8, 16)),
    silverRibbonMat,
  );
  tie.rotation.y = Math.PI / 2;
  bundle.add(tie);

  builder.group.add(bundle);
}

function addSculptedDreidel(
  builder: DioramaBuilder,
  x: number,
  baseY: number,
  z: number,
  upright: boolean,
  rotY: number,
  woodTone: 'cobalt' | 'walnut',
  faceTextures: Record<HebrewLetter, THREE.CanvasTexture>,
  brassMat: THREE.MeshStandardMaterial,
): void {
  const dreidelRoot = new THREE.Group();
  const dreidelInner = new THREE.Group();

  const bodyColor = woodTone === 'cobalt' ? '#173168' : '#7a4722';
  const bodyMat = builder.stdMat({
    color: bodyColor,
    roughness: woodTone === 'cobalt' ? 0.3 : 0.56,
    metalness: woodTone === 'cobalt' ? 0.14 : 0.05,
  });

  // 1. Chamfered square prism body (ExtrudeGeometry with rounded bevel edges)
  const half = 0.098;
  const ch = 0.022;
  const sq = new THREE.Shape();
  sq.moveTo(-half + ch, -half);
  sq.lineTo(half - ch, -half);
  sq.lineTo(half, -half + ch);
  sq.lineTo(half, half - ch);
  sq.lineTo(half - ch, half);
  sq.lineTo(-half + ch, half);
  sq.lineTo(-half, half - ch);
  sq.lineTo(-half, -half + ch);
  sq.closePath();

  const bodyDepth = 0.18;
  const bodyGeo = builder.geo(
    new THREE.ExtrudeGeometry(sq, {
      depth: bodyDepth,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.014,
      bevelSegments: 2,
    }),
  );
  bodyGeo.rotateX(-Math.PI / 2);
  bodyGeo.translate(0, -bodyDepth * 0.5, 0);

  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  dreidelInner.add(bodyMesh);

  // 2. Four flush engraved Hebrew letter face panels (נ, ג, ה, ש)
  const faceDist = half + 0.0145;
  const faceGeo = builder.geo(new THREE.PlaneGeometry(0.156, 0.156));
  const faces: { letter: HebrewLetter; ry: number }[] = [
    { letter: 'gimel', ry: 0 },
    { letter: 'hey', ry: Math.PI / 2 },
    { letter: 'nun', ry: Math.PI },
    { letter: 'shin', ry: -Math.PI / 2 },
  ];
  for (const f of faces) {
    const faceMat = builder.stdMat({
      map: faceTextures[f.letter],
      roughness: 0.34,
      metalness: 0.12,
    });
    const plaque = new THREE.Mesh(faceGeo, faceMat);
    plaque.position.set(Math.sin(f.ry) * faceDist, 0, Math.cos(f.ry) * faceDist);
    plaque.rotation.y = f.ry;
    dreidelInner.add(plaque);
  }

  // 3. Seamless 8-sided tapered bottom funnel converging to a pointed brass spinning tip
  // Radius R = 0.122 -> flat side distance R * cos(PI/8) = 0.1125 matching body face flush!
  const bottomPts = [
    new THREE.Vector2(0.121, -0.095),
    new THREE.Vector2(0.106, -0.128),
    new THREE.Vector2(0.068, -0.165),
    new THREE.Vector2(0.03, -0.195),
  ];
  const bottomGeo = builder.geo(new THREE.LatheGeometry(bottomPts, 8));
  bottomGeo.rotateY(Math.PI / 8);
  const bottomMesh = new THREE.Mesh(bottomGeo, bodyMat);
  bottomMesh.castShadow = true;
  dreidelInner.add(bottomMesh);

  // Turned brass spinning point cap (-0.192 down to -0.236)
  const tipPts = [
    new THREE.Vector2(0.032, -0.192),
    new THREE.Vector2(0.022, -0.212),
    new THREE.Vector2(0.008, -0.232),
    new THREE.Vector2(0, -0.238),
  ];
  const tipMesh = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(tipPts, 14)), brassMat);
  tipMesh.castShadow = true;
  dreidelInner.add(tipMesh);

  // 4. Turned spindle handle crowning the top beveled shoulder
  const handlePts = [
    new THREE.Vector2(0, 0.1),
    new THREE.Vector2(0.044, 0.1),
    new THREE.Vector2(0.038, 0.122),
    new THREE.Vector2(0.021, 0.148),
    new THREE.Vector2(0.021, 0.195),
    new THREE.Vector2(0.036, 0.222),
    new THREE.Vector2(0.028, 0.244),
    new THREE.Vector2(0, 0.252),
  ];
  const handleMesh = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(handlePts, 18)), bodyMat);
  handleMesh.castShadow = true;
  dreidelInner.add(handleMesh);

  // Decorative brass collar ring at spindle neck
  const collar = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.036, 0.006, 8, 18)),
    brassMat,
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.112;
  dreidelInner.add(collar);

  if (upright) {
    // Pivot exactly at the spinning tip (y = -0.238) so gentle spin stays grounded!
    dreidelInner.position.y = 0.238;
    dreidelInner.rotation.z = 0.045;
    dreidelRoot.add(dreidelInner);
    dreidelRoot.position.set(x, baseY, z);
    dreidelRoot.rotation.y = rotY;
    builder.floatingObjects.push({
      mesh: dreidelRoot,
      phase: 0,
      ampY: 0,
      speed: 1,
      baseY,
      spinY: 2.2,
    });
  } else {
    // Resting casually tilted on its side: compute exact lowest vertex Y via Box3 so ZERO floating/sinking
    dreidelInner.rotation.set(Math.PI / 2 - 0.14, 0.15, -0.18);
    dreidelInner.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(dreidelInner);
    dreidelInner.position.y = -bounds.min.y;
    dreidelRoot.add(dreidelInner);
    dreidelRoot.position.set(x, baseY, z);
    dreidelRoot.rotation.y = rotY;
  }

  builder.group.add(dreidelRoot);
}

function addGeltAndSufganiyotVignette(
  builder: DioramaBuilder,
  floorY: number,
  matTopY: number,
  brassMat: THREE.MeshStandardMaterial,
): void {
  // 1. Foil-wrapped golden Gelt coins with embossed minted rims
  const geltTex = createGeltFoilTexture(builder);
  const foilTopMat = builder.stdMat({
    map: geltTex,
    roughness: 0.22,
    metalness: 0.85,
  });
  const foilEdgeMat = builder.stdMat({
    color: '#e6b83c',
    roughness: 0.26,
    metalness: 0.88,
  });

  const coinR = 0.095;
  const coinH = 0.022;
  const coinGeo = builder.geo(new THREE.CylinderGeometry(coinR, coinR, coinH, 24));
  const coinRimGeo = builder.geo(new THREE.TorusGeometry(coinR * 0.92, 0.005, 6, 24));
  coinRimGeo.rotateX(Math.PI / 2);

  const addCoin = (cx: number, cy: number, cz: number, rotX = 0, rotZ = 0, rotY = 0) => {
    const coin = new THREE.Group();
    coin.position.set(cx, cy, cz);
    coin.rotation.set(rotX, rotY, rotZ);

    const disc = new THREE.Mesh(coinGeo, [foilEdgeMat, foilTopMat, foilTopMat]);
    disc.castShadow = true;
    disc.receiveShadow = true;
    coin.add(disc);

    const topRim = new THREE.Mesh(coinRimGeo, foilEdgeMat);
    topRim.position.y = coinH * 0.5;
    coin.add(topRim);

    builder.group.add(coin);
  };

  // Stack 1 (5 staggered coins)
  for (let i = 0; i < 5; i++) {
    addCoin(
      2.34 + (i % 2 === 0 ? 0.005 : -0.006),
      matTopY + coinH * 0.5 + i * coinH,
      0.42 + (i % 3 === 1 ? 0.005 : -0.004),
      0,
      0,
      i * 0.55,
    );
  }
  // Stack 2 (3 staggered coins)
  for (let i = 0; i < 3; i++) {
    addCoin(
      2.57 + (i === 1 ? -0.006 : 0.004),
      matTopY + coinH * 0.5 + i * coinH,
      0.31,
      0,
      0,
      0.4 + i * 0.7,
    );
  }
  // Two casual coins (one flat, one leaning cleanly against the taller stack)
  addCoin(2.49, matTopY + coinH * 0.5, 0.57, 0, 0, 1.1);
  const leanCoin = new THREE.Group();
  const leanMesh = new THREE.Mesh(coinGeo, [foilEdgeMat, foilTopMat, foilTopMat]);
  leanMesh.castShadow = true;
  const leanRim = new THREE.Mesh(coinRimGeo, foilEdgeMat);
  leanRim.position.y = coinH * 0.5;
  leanCoin.add(leanMesh, leanRim);
  leanCoin.rotation.set(0.15, 0.25, -0.78);
  leanCoin.updateMatrixWorld(true);
  const leanBounds = new THREE.Box3().setFromObject(leanCoin);
  leanCoin.position.set(2.21, matTopY - leanBounds.min.y, 0.52);
  builder.group.add(leanCoin);

  // 2. Blue-and-white porcelain plate with golden powdered-sugar Sufganiyot
  const plateCenter = { x: 3.16, z: 0.24 };
  const plateTex = createCeramicPlateTexture(builder);
  const plateMat = builder.stdMat({
    map: plateTex,
    roughness: 0.18,
    metalness: 0.06,
  });
  const platePts = [
    new THREE.Vector2(0, 0.015),
    new THREE.Vector2(0.24, 0.015),
    new THREE.Vector2(0.25, 0.0),
    new THREE.Vector2(0.28, 0.008),
    new THREE.Vector2(0.39, 0.048),
    new THREE.Vector2(0.42, 0.056),
    new THREE.Vector2(0.415, 0.065),
    new THREE.Vector2(0.37, 0.055),
    new THREE.Vector2(0.26, 0.026),
    new THREE.Vector2(0, 0.024),
  ];
  const plateGeo = builder.geo(new THREE.LatheGeometry(platePts, 32));
  // Remap Lathe UVs to top-down planar disc coordinates so concentric porcelain rings wrap cleanly
  const platePos = plateGeo.attributes.position as THREE.BufferAttribute;
  const plateUv = plateGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < platePos.count; i++) {
    plateUv.setXY(
      i,
      0.5 + platePos.getX(i) / (0.42 * 2.15),
      0.5 + platePos.getZ(i) / (0.42 * 2.15),
    );
  }
  plateUv.needsUpdate = true;
  const plate = new THREE.Mesh(plateGeo, plateMat);
  plate.position.set(plateCenter.x, matTopY, plateCenter.z);
  plate.castShadow = true;
  plate.receiveShadow = true;
  builder.group.add(plate);

  // 3 plump golden Sufganiyot resting on the plate floor (y = matTopY + 0.025)
  const doughTex = createSufganiyaTexture(builder);
  const doughMat = builder.stdMat({ map: doughTex, roughness: 0.74 });
  const jamMat = builder.stdMat({ color: '#b5142a', roughness: 0.12, metalness: 0.08 });

  const sufGeo = builder.geo(new THREE.SphereGeometry(0.115, 22, 16));
  const sufPositions = [
    [plateCenter.x - 0.11, matTopY + 0.024 + 0.065, plateCenter.z + 0.08],
    [plateCenter.x + 0.12, matTopY + 0.024 + 0.065, plateCenter.z + 0.07],
    [plateCenter.x + 0.01, matTopY + 0.024 + 0.065, plateCenter.z - 0.12],
  ];
  for (const [sx, sy, sz] of sufPositions) {
    const suf = new THREE.Group();
    suf.position.set(sx, sy, sz);

    const bun = new THREE.Mesh(sufGeo, doughMat);
    bun.scale.set(1.06, 0.64, 1.06);
    bun.castShadow = true;
    bun.receiveShadow = true;
    suf.add(bun);

    // Ruby raspberry jam filling dollop peeking on top crown
    const jam = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.025, 10, 8)), jamMat);
    jam.scale.set(1.1, 0.65, 1.1);
    jam.position.y = 0.072;
    suf.add(jam);

    builder.group.add(suf);
  }

  // 3. Olive-wood breadboard with braided golden Challah loaf beside the plate (seated cleanly on floorY)
  const boardGroup = new THREE.Group();
  boardGroup.position.set(3.42, floorY, -0.58);
  boardGroup.rotation.y = -0.35;

  const woodMat = builder.stdMat({ color: '#6b4427', roughness: 0.72 });
  const boardShape = new THREE.Shape();
  boardShape.moveTo(-0.28, -0.17);
  boardShape.lineTo(0.28, -0.17);
  boardShape.quadraticCurveTo(0.34, -0.17, 0.34, 0);
  boardShape.quadraticCurveTo(0.34, 0.17, 0.28, 0.17);
  boardShape.lineTo(-0.28, 0.17);
  boardShape.quadraticCurveTo(-0.34, 0.17, -0.34, 0);
  boardShape.quadraticCurveTo(-0.34, -0.17, -0.28, -0.17);
  const boardGeo = builder.geo(
    new THREE.ExtrudeGeometry(boardShape, {
      depth: 0.024,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
    }),
  );
  boardGeo.rotateX(-Math.PI / 2);
  const board = new THREE.Mesh(boardGeo, woodMat);
  board.position.y = 0.006;
  board.castShadow = true;
  board.receiveShadow = true;
  boardGroup.add(board);

  // 3-strand sculpted braided Challah loaf
  const challahTex = createChallahTexture(builder);
  const challahMat = builder.stdMat({ map: challahTex, roughness: 0.38 });
  for (let strand = 0; strand < 3; strand++) {
    const phase = (strand / 3) * Math.PI * 2;
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 18; s++) {
      const u = s / 18;
      const lx = THREE.MathUtils.lerp(-0.24, 0.24, u);
      const swell = Math.sin(u * Math.PI);
      const ly = 0.056 + Math.sin(u * Math.PI * 4.2 + phase) * 0.022 * swell + swell * 0.038;
      const lz = Math.cos(u * Math.PI * 4.2 + phase) * 0.044 * (0.35 + 0.65 * swell);
      pts.push(new THREE.Vector3(lx, ly, lz));
    }
    const strandGeo = builder.geo(createTaperedTubeGeometry(pts, 0.026, 0.026, 22, 10));
    const strandMesh = new THREE.Mesh(strandGeo, challahMat);
    strandMesh.castShadow = true;
    boardGroup.add(strandMesh);
  }

  // Tiny brass kiddush / blessing cup accent beside the challah board
  const cupPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.045, 0),
    new THREE.Vector2(0.036, 0.015),
    new THREE.Vector2(0.014, 0.045),
    new THREE.Vector2(0.016, 0.075),
    new THREE.Vector2(0.052, 0.135),
    new THREE.Vector2(0.058, 0.185),
    new THREE.Vector2(0.052, 0.185),
    new THREE.Vector2(0.042, 0.12),
    new THREE.Vector2(0, 0.095),
  ];
  const kiddushCup = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(cupPts, 18)), brassMat);
  kiddushCup.position.set(-0.26, 0.03, 0.14);
  kiddushCup.castShadow = true;
  boardGroup.add(kiddushCup);

  builder.group.add(boardGroup);
}

function addFestiveTableMats(builder: DioramaBuilder, floorY: number): number {
  const matTex = createWovenMatTexture(builder);
  const matMaterial = builder.stdMat({
    map: matTex,
    roughness: 0.84,
    metalness: 0.04,
  });
  const matHeight = 0.014;
  const matGeo = builder.geo(new THREE.CylinderGeometry(0.84, 0.86, matHeight, 36));

  // Left festive runner mat beneath the Hanukkiah & oil cruet (keeps r >= 2.15 & |x| >= 1.85)
  const leftMat = new THREE.Mesh(matGeo, matMaterial);
  leftMat.scale.set(1.06, 1, 0.84);
  leftMat.position.set(-2.98, floorY + matHeight * 0.5, 0.72);
  leftMat.rotation.y = 0.36;
  leftMat.receiveShadow = true;
  builder.group.add(leftMat);

  // Right festive runner mat beneath the dreidels, gelt, sufganiyot & challah
  const rightMat = new THREE.Mesh(matGeo, matMaterial);
  rightMat.scale.set(1.16, 1, 0.94);
  rightMat.position.set(2.96, floorY + matHeight * 0.5, 0.44);
  rightMat.rotation.y = -0.26;
  rightMat.receiveShadow = true;
  builder.group.add(rightMat);

  return floorY + matHeight;
}

function addHanukkahGifts(builder: DioramaBuilder, floorY: number): void {
  // Wrapped blue-and-silver & royal-sapphire-and-gold Hanukkah gifts placed neatly beside the table mats
  builder.addGiftBox(3.92, floorY, 0.88, 0.44, 0.32, 0.4, '#1b3f88', '#dce6f5', -0.42);
  builder.addGiftBox(4.08, floorY, 0.34, 0.36, 0.26, 0.36, '#9ebae6', '#e6bf5e', 0.26);
  builder.addGiftBox(3.56, floorY, -1.08, 0.46, 0.38, 0.44, '#152754', '#eef4fc', -0.22);
  builder.addGiftBox(-3.55, floorY, -0.58, 0.42, 0.3, 0.42, '#224c9b', '#e5c165', 0.34);
}

/**
 * Builds the bespoke Hanukkah · Festival of Lights 3D seasonal diorama around the jar plinth.
 */
export function buildHanukkahDiorama(
  builder: DioramaBuilder,
  atmosphereId: string,
  floorY: number,
): boolean {
  if (atmosphereId !== 'event-hanukkah') {
    return false;
  }

  // 1. Ground stage & distant horizon ridge
  builder.addGroundStage(floorY, 'zellige', '#16213b', '#203054', '#d9b566', 12.5);
  builder.addHorizonRidge(floorY, '#141d35', 18, 0.7, 2.0, 12);

  // 2. Deep cobalt wintry night sky with twinkling 6- & 4-pointed stars and winter rooftops
  addTwinklingNightSky(builder, floorY);

  // Shared heirloom burnished brass material
  const brassTex = createBrushedBrassTexture(builder);
  const brassMat = builder.stdMat({
    map: brassTex,
    color: '#e5bf68',
    roughness: 0.24,
    metalness: 0.86,
  });

  // 3. Midground warm arched Jerusalem-stone window gallery with Star of David medallion
  addArchedStoneGallery(builder, floorY, brassMat);

  // 4. Woven table mats anchoring left & right foreground vignettes (leaving r<2.15 & front corridor open)
  const matTopY = addFestiveTableMats(builder, floorY);

  // 5. Left foreground hero: Heirloom 9-branched brass Hanukkiah + ceramic oil cruet & spare candles
  addHanukkiah(builder, -2.96, matTopY, 0.62, 0.38, brassMat);
  addOilCruetAndCandles(builder, matTopY, brassMat);

  // 6. Right foreground heroes: Two sculpted 4-sided Dreidels with crisp Hebrew letters
  const cobaltDreidelFaces: Record<HebrewLetter, THREE.CanvasTexture> = {
    nun: createDreidelFaceTexture(builder, 'nun', '#1c3c7a', '#e6c164', '#f7e1a3'),
    gimel: createDreidelFaceTexture(builder, 'gimel', '#1c3c7a', '#e6c164', '#f7e1a3'),
    hey: createDreidelFaceTexture(builder, 'hey', '#1c3c7a', '#e6c164', '#f7e1a3'),
    shin: createDreidelFaceTexture(builder, 'shin', '#1c3c7a', '#e6c164', '#f7e1a3'),
  };
  const walnutDreidelFaces: Record<HebrewLetter, THREE.CanvasTexture> = {
    nun: createDreidelFaceTexture(builder, 'nun', '#6e3f1f', '#e5be60', '#f7e6bd'),
    gimel: createDreidelFaceTexture(builder, 'gimel', '#6e3f1f', '#e5be60', '#f7e6bd'),
    hey: createDreidelFaceTexture(builder, 'hey', '#6e3f1f', '#e5be60', '#f7e6bd'),
    shin: createDreidelFaceTexture(builder, 'shin', '#6e3f1f', '#e5be60', '#f7e6bd'),
  };

  addSculptedDreidel(builder, 2.35, matTopY, 0.95, true, -0.35, 'cobalt', cobaltDreidelFaces, brassMat);
  addSculptedDreidel(builder, 2.75, matTopY, 0.72, false, -0.22, 'walnut', walnutDreidelFaces, brassMat);

  // 7. Stacked foil-wrapped golden gelt coins, plate of sufganiyot, braided challah & gifts
  addGeltAndSufganiyotVignette(builder, floorY, matTopY, brassMat);
  addHanukkahGifts(builder, floorY);

  return true;
}
