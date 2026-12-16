import * as THREE from 'three';
import {
  createRng,
  createTaperedTubeGeometry,
  type DioramaBuilder,
} from './dioramaKit';

/* -------------------------------------------------------------------------- */
/*  Procedural CanvasTextures                                                 */
/* -------------------------------------------------------------------------- */

function createSandstoneTexture(
  baseHex: string,
  veinHex: string,
  mortarHex: string,
  seed: number,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rng = createRng(seed);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    // Subtle mineral strata & sedimentary grain
    for (let i = 0; i < 48; i++) {
      const y = rng() * size;
      const h = 4 + rng() * 14;
      ctx.globalAlpha = 0.08 + rng() * 0.12;
      ctx.fillStyle = rng() > 0.5 ? veinHex : '#ffffff';
      ctx.fillRect(0, y, size, h);
    }

    // Chiseled sandstone micro-pitting
    for (let i = 0; i < 420; i++) {
      ctx.globalAlpha = 0.08 + rng() * 0.14;
      ctx.fillStyle = rng() > 0.45 ? veinHex : mortarHex;
      const w = 1 + rng() * 3;
      ctx.fillRect(rng() * size, rng() * size, w, 1 + rng() * 2);
    }

    // Subtle ashlar masonry courses
    ctx.globalAlpha = 0.24;
    ctx.strokeStyle = mortarHex;
    ctx.lineWidth = 1.5;
    const rows = 4;
    const rh = size / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();

      const offset = r % 2 === 0 ? 0 : size * 0.25;
      for (let c = 0; c < 2; c++) {
        const x = (c * (size * 0.5) + offset) % size;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + rh);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createJaliPanelTexture(stoneHex: string, voidHex: string): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Deep shadow backing
    ctx.fillStyle = voidHex;
    ctx.fillRect(0, 0, size, size);

    // Carved Rajasthani octagonal star lattice ribs
    const step = 64;
    ctx.strokeStyle = stoneHex;
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';

    for (let gy = 0; gy < size; gy += step) {
      for (let gx = 0; gx < size; gx += step) {
        const cx = gx + step / 2;
        const cy = gy + step / 2;
        const rOuter = step * 0.42;
        const rInner = step * 0.2;

        ctx.beginPath();
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          const r = i % 2 === 0 ? rOuter : rInner;
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();

        // Central rosette hub
        ctx.fillStyle = stoneHex;
        ctx.beginPath();
        ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Outer stone frame border
    ctx.strokeStyle = stoneHex;
    ctx.lineWidth = 18;
    ctx.strokeRect(9, 9, size - 18, size - 18);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHammeredBrassTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rng = createRng(40812);
    const base = ctx.createLinearGradient(0, 0, 0, size);
    base.addColorStop(0, '#e5b856');
    base.addColorStop(0.5, '#cfa03f');
    base.addColorStop(1, '#b5842a');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);

    // Subtle concentric lathe-turned sheen lines
    for (let y = 0; y < size; y += 6) {
      ctx.globalAlpha = 0.08 + rng() * 0.08;
      ctx.strokeStyle = y % 12 === 0 ? '#fff0bd' : '#734f12';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }

    // Hammered dimple planishing facets
    for (let i = 0; i < 360; i++) {
      const cx = rng() * size;
      const cy = rng() * size;
      const r = 4 + rng() * 7;
      const grad = ctx.createRadialGradient(cx - 1, cy - 1, 0.5, cx, cy, r);
      if (rng() > 0.45) {
        grad.addColorStop(0, 'rgba(255, 236, 173, 0.28)');
        grad.addColorStop(1, 'rgba(255, 236, 173, 0)');
      } else {
        grad.addColorStop(0, 'rgba(110, 72, 16, 0.24)');
        grad.addColorStop(1, 'rgba(110, 72, 16, 0)');
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPowderGrainTexture(
  baseHex: string,
  highlightHex: string,
  shadowHex: string,
  seed: number,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rng = createRng(seed);
    // Vertical gradient: bright sunlit peak at top (v=1 -> y=0) to rich shaded base
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, highlightHex);
    grad.addColorStop(0.55, baseHex);
    grad.addColorStop(1, shadowHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Powdery mineral clumps & soft velvet micro-speckles
    for (let i = 0; i < 650; i++) {
      ctx.globalAlpha = 0.08 + rng() * 0.24;
      ctx.fillStyle = rng() > 0.5 ? highlightHex : shadowHex;
      const r = 1 + rng() * 3.5;
      ctx.beginPath();
      ctx.arc(rng() * size, rng() * size, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPaintedClayTexture(
  clayHex: string,
  splashHexA: string,
  splashHexB: string,
  seed: number,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rng = createRng(seed);
    ctx.fillStyle = clayHex;
    ctx.fillRect(0, 0, size, size);

    // Hand-painted whitewash rim stripes
    ctx.fillStyle = 'rgba(247, 238, 224, 0.72)';
    ctx.fillRect(0, 34, size, 7);
    ctx.fillRect(0, 50, size, 3);

    // Colorful gulal handprint / splash streaks down clay sides
    const splashes = [splashHexA, splashHexB];
    for (let i = 0; i < 18; i++) {
      const col = splashes[i % splashes.length];
      const cx = rng() * size;
      const cy = 60 + rng() * 140;
      const rx = 10 + rng() * 24;
      ctx.globalAlpha = 0.52 + rng() * 0.35;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * 0.7, rx * 1.4, (rng() - 0.5) * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGulalSplashTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rng = createRng(20260304);
    const cx = size / 2;
    const cy = size / 2;

    const palette = [
      { color: '#d94d7a', rgb: '217, 77, 122' }, // Magenta
      { color: '#e39a32', rgb: '227, 154, 50' }, // Saffron
      { color: '#2d8a84', rgb: '45, 138, 132' }, // Peacock teal
      { color: '#ee6c24', rgb: '238, 108, 36' }, // Marigold orange
      { color: '#d63b2f', rgb: '214, 59, 47' },  // Vermilion
    ];

    // Broad organic powder clouds around plinth & foreground platter zones
    const heroCenters = [
      { x: cx - 235, y: cy + 145, idx: 0, r: 155 }, // Front-left magenta platter zone
      { x: cx - 290, y: cy + 45, idx: 1, r: 135 },  // Mid-left saffron bowl zone
      { x: cx + 235, y: cy + 145, idx: 2, r: 155 }, // Front-right peacock teal platter zone
      { x: cx + 290, y: cy + 45, idx: 4, r: 135 },  // Mid-right vermilion bowl zone
      { x: cx - 120, y: cy - 220, idx: 3, r: 145 }, // Back-left marigold splash
      { x: cx + 140, y: cy - 210, idx: 0, r: 140 }, // Back-right magenta splash
      { x: cx, y: cy - 245, idx: 1, r: 130 },       // Rear center saffron halo
    ];

    for (const hc of heroCenters) {
      const p = palette[hc.idx];
      const grad = ctx.createRadialGradient(hc.x, hc.y, hc.r * 0.08, hc.x, hc.y, hc.r);
      grad.addColorStop(0, `rgba(${p.rgb}, 0.72)`);
      grad.addColorStop(0.45, `rgba(${p.rgb}, 0.36)`);
      grad.addColorStop(1, `rgba(${p.rgb}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(hc.x, hc.y, hc.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Radial powder bursts radiating around the plinth perimeter (r = 195..390px)
    for (let i = 0; i < 42; i++) {
      const p = palette[i % palette.length];
      const angle = (i / 42) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const dist = 195 + rng() * 175;
      const sx = cx + Math.cos(angle) * dist;
      const sy = cy + Math.sin(angle) * dist;
      const rx = 28 + rng() * 68;
      const ry = 16 + rng() * 34;

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(angle + (rng() - 0.5) * 0.5);
      ctx.scale(1, ry / rx);
      const grad = ctx.createRadialGradient(0, 0, rx * 0.06, 0, 0, rx);
      grad.addColorStop(0, `rgba(${p.rgb}, ${0.42 + rng() * 0.28})`);
      grad.addColorStop(0.6, `rgba(${p.rgb}, 0.16)`);
      grad.addColorStop(1, `rgba(${p.rgb}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Directional powder throw streaks
      const streakCount = 3 + Math.floor(rng() * 4);
      for (let s = 0; s < streakCount; s++) {
        const sa = angle + (rng() - 0.5) * 0.45;
        const len = 35 + rng() * 85;
        ctx.strokeStyle = `rgba(${p.rgb}, ${0.24 + rng() * 0.26})`;
        ctx.lineWidth = 2 + rng() * 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(sa) * len, sy + Math.sin(sa) * len);
        ctx.stroke();
      }
    }

    // Fine chalky powder droplets & mineral speckles
    for (let i = 0; i < 950; i++) {
      const p = palette[i % palette.length];
      const angle = rng() * Math.PI * 2;
      const dist = 175 + Math.pow(rng(), 0.72) * 290;
      const x = cx + Math.cos(angle) * dist;
      const y = cy + Math.sin(angle) * dist;
      const r = 1.2 + rng() * 4.5;
      ctx.fillStyle = `rgba(${p.rgb}, ${0.28 + rng() * 0.55})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft radial fade out near outer rim so decal blends effortlessly onto sandstone
    ctx.globalCompositeOperation = 'destination-in';
    const mask = ctx.createRadialGradient(cx, cy, size * 0.25, cx, cy, size * 0.49);
    mask.addColorStop(0, 'rgba(255,255,255,1)');
    mask.addColorStop(0.74, 'rgba(255,255,255,0.92)');
    mask.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, size, size);
    ctx.globalCompositeOperation = 'source-over';
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRangoliMandalaTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;
    const rng = createRng(20261108);

    const drawRingDots = (radius: number, count: number, dotR: number, color: string, offset = 0) => {
      ctx.fillStyle = color;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + offset;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, dotR, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    // Rich deep plum-burgundy base disk extending cleanly out to r = 498px
    const baseGrad = ctx.createRadialGradient(cx, cy, 180, cx, cy, 502);
    baseGrad.addColorStop(0, 'rgba(46, 20, 48, 0.94)');
    baseGrad.addColorStop(0.72, 'rgba(58, 22, 50, 0.92)');
    baseGrad.addColorStop(0.95, 'rgba(34, 15, 36, 0.85)');
    baseGrad.addColorStop(1, 'rgba(34, 15, 36, 0)');
    ctx.fillStyle = baseGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 502, 0, Math.PI * 2);
    ctx.fill();

    // Inner plinth-hugging gold & crimson ring (r = 250..308px, visible right outside r=286px plinth)
    ctx.strokeStyle = '#f7cb45';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 294, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#d93870';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(cx, cy, 305, 0, Math.PI * 2);
    ctx.stroke();
    drawRingDots(305, 48, 3.2, '#fff5de');

    // Ring 1 (r = 310..388px): 16-petal vibrant lotus crown (magenta & saffron alternating)
    const lotusCount = 16;
    for (let i = 0; i < lotusCount; i++) {
      const a = (i / lotusCount) * Math.PI * 2;
      const isSaffron = i % 2 === 0;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);

      const pGrad = ctx.createLinearGradient(0, -310, 0, -390);
      if (isSaffron) {
        pGrad.addColorStop(0, '#f2821e');
        pGrad.addColorStop(0.6, '#f7b938');
        pGrad.addColorStop(1, '#ffe694');
      } else {
        pGrad.addColorStop(0, '#9c1c4e');
        pGrad.addColorStop(0.6, '#d93870');
        pGrad.addColorStop(1, '#ff85b3');
      }
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.moveTo(0, -306);
      ctx.bezierCurveTo(46, -326, 42, -368, 0, -390);
      ctx.bezierCurveTo(-42, -368, -46, -326, 0, -306);
      ctx.closePath();
      ctx.fill();

      // Rice-flour ivory petal border & inner stamen vein
      ctx.strokeStyle = '#fff5de';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.strokeStyle = isSaffron ? '#b8252a' : '#ffd86b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, -318);
      ctx.lineTo(0, -368);
      ctx.stroke();

      // Tiny teardrop jewel in petal center
      ctx.fillStyle = '#fff5de';
      ctx.beginPath();
      ctx.arc(0, -342, 4.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // Ring 2 (r = 388..444px): Emerald & peacock-teal paisley (ambi) garland
    const paisleyBand = ctx.createRadialGradient(cx, cy, 384, cx, cy, 444);
    paisleyBand.addColorStop(0, '#14543d');
    paisleyBand.addColorStop(0.5, '#1d7552');
    paisleyBand.addColorStop(1, '#124a38');
    ctx.fillStyle = paisleyBand;
    ctx.beginPath();
    ctx.arc(cx, cy, 444, 0, Math.PI * 2);
    ctx.arc(cx, cy, 384, 0, Math.PI * 2, true);
    ctx.fill();

    // Crisp gold borders enclosing emerald band
    ctx.strokeStyle = '#f7cb45';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 386, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 442, 0, Math.PI * 2);
    ctx.stroke();

    // 16 curved paisley / peacock-feather motifs inside the emerald band
    for (let i = 0; i < 16; i++) {
      const a = ((i + 0.5) / 16) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);

      // Gold-outlined curved paisley drop
      ctx.fillStyle = i % 2 === 0 ? '#f29b29' : '#d93870';
      ctx.strokeStyle = '#fff5de';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-18, -405);
      ctx.bezierCurveTo(-18, -430, 8, -434, 18, -418);
      ctx.bezierCurveTo(26, -406, 12, -392, -6, -396);
      ctx.bezierCurveTo(-14, -398, -18, -400, -18, -405);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Peacock eye dot
      ctx.fillStyle = '#248f8a';
      ctx.beginPath();
      ctx.arc(2, -412, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd966';
      ctx.beginPath();
      ctx.arc(2, -412, 2.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // Ring 3 (r = 442..498px): Outer scalloped crimson-saffron lotus border & rice-flour lace dots
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);

      ctx.fillStyle = i % 2 === 0 ? '#c9342b' : '#f29b29';
      ctx.strokeStyle = '#fff5de';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-28, -442);
      ctx.quadraticCurveTo(0, -496, 28, -442);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Triple ivory dot crown at each outer scallop peak
      ctx.fillStyle = '#fff5de';
      ctx.beginPath();
      ctx.arc(0, -478, 3.6, 0, Math.PI * 2);
      ctx.arc(-9, -472, 2.5, 0, Math.PI * 2);
      ctx.arc(9, -472, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    drawRingDots(443, 72, 2.6, '#fff5de', Math.PI / 72);
    drawRingDots(492, 48, 3.0, '#ffd466');

    // Subtle hand-drawn colored sand grain texture across the rangoli
    for (let i = 0; i < 1600; i++) {
      const a = rng() * Math.PI * 2;
      const dist = 285 + rng() * 208;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255, 245, 222, 0.14)' : 'rgba(20, 8, 22, 0.16)';
      ctx.fillRect(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, 1.8, 1.8);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createKandeelPaperTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;

    // Warm sunlit tissue-paper radial gradient
    const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, size * 0.49);
    bg.addColorStop(0, '#fff7cf');
    bg.addColorStop(0.28, '#ffbe4a');
    bg.addColorStop(0.6, '#e84378');
    bg.addColorStop(0.84, '#f58426');
    bg.addColorStop(1, '#9c1c3e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // 8-fold radial star fold ribs & glowing cutout diamond patterns
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);

      // Dark crimson structural paper rib along star ridge
      ctx.strokeStyle = '#5c1026';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -size * 0.49);
      ctx.stroke();

      // Translucent emerald & gold cutout diamond motifs on each star wing
      ctx.fillStyle = '#2cb886';
      ctx.strokeStyle = '#fff5cf';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -90);
      ctx.lineTo(24, -140);
      ctx.lineTo(0, -190);
      ctx.lineTo(-24, -140);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing ivory pinholes along paper edge
      ctx.fillStyle = '#fff8dc';
      for (let k = 0; k < 5; k++) {
        ctx.beginPath();
        ctx.arc(0, -205 - k * 10, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Concentric mandala rings around lantern center hub
    ctx.strokeStyle = '#fff5cf';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 46, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#6b122b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, 72, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* -------------------------------------------------------------------------- */
/*  Custom Sculpted Geometries                                                */
/* -------------------------------------------------------------------------- */

function createCuspedArchGeometry(
  frameW: number,
  frameH: number,
  archW: number,
  springY: number,
  apexY: number,
  depth: number,
  cuspsPerSide = 4,
): THREE.ExtrudeGeometry {
  const outer = new THREE.Shape();
  outer.moveTo(-frameW / 2, 0);
  outer.lineTo(frameW / 2, 0);
  outer.lineTo(frameW / 2, frameH);
  outer.lineTo(-frameW / 2, frameH);
  outer.closePath();

  const hole = new THREE.Path();
  const halfArch = archW * 0.5;
  const rise = apexY - springY;
  const cuspDepth = Math.min(0.055, archW * 0.055);
  const stepsPerCusp = 6;
  const totalHalfSteps = cuspsPerSide * stepsPerCusp;

  const evalArchPoint = (t: number): { x: number; y: number } => {
    // Base pointed ogee profile (t=0 at left spring, t=1 at apex)
    const bx = -halfArch * Math.pow(1 - t, 0.86);
    const by = springY + rise * Math.sin(t * Math.PI * 0.5);
    const cuspProgress = (t * cuspsPerSide) % 1;
    const scallop = Math.sin(cuspProgress * Math.PI) * cuspDepth;
    // Push inward along approximate normal toward center-bottom
    const nx = 0.65;
    const ny = -0.76;
    return {
      x: Math.min(-0.002, bx + nx * scallop),
      y: by + ny * scallop,
    };
  };

  // Trace inner opening clockwise so outer CCW + inner CW stay crisp
  hole.moveTo(-halfArch, 0);
  hole.lineTo(-halfArch, springY);

  for (let i = 1; i < totalHalfSteps; i++) {
    const t = i / totalHalfSteps;
    const pt = evalArchPoint(t);
    hole.lineTo(pt.x, pt.y);
  }
  hole.lineTo(0, apexY);
  for (let i = totalHalfSteps - 1; i >= 1; i--) {
    const t = i / totalHalfSteps;
    const pt = evalArchPoint(t);
    hole.lineTo(-pt.x, pt.y);
  }
  hole.lineTo(halfArch, springY);
  hole.lineTo(halfArch, 0);
  hole.closePath();

  outer.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

function createMarigoldFlowerGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.056, 16, 10);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const a = Math.atan2(vz, vx);
    const r = Math.hypot(vx, vz);
    // Ruffled carnation-like petal pleats
    const ruffle = 1 + 0.24 * Math.sin(a * 7 + vy * 38) + 0.1 * Math.cos(a * 14);
    const flatten = 0.72 - 0.18 * Math.exp(-(r * r) / 0.0012);
    const petalCrest = 0.007 * Math.cos(a * 14);
    pos.setXYZ(i, vx * ruffle, vy * flatten + petalCrest, vz * ruffle);
  }
  geo.computeVertexNormals();
  return geo;
}

function createJasmineBudGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.012, 0.012),
    new THREE.Vector2(0.022, 0.032),
    new THREE.Vector2(0.016, 0.054),
    new THREE.Vector2(0.0, 0.078),
  ];
  return new THREE.LatheGeometry(pts, 8);
}

function createMangoLeafGeometry(): THREE.ShapeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(0.036, 0.06, 0.042, 0.14, 0, 0.22);
  s.bezierCurveTo(-0.042, 0.14, -0.036, 0.06, 0, 0);
  return new THREE.ShapeGeometry(s, 6);
}

function buildFacetedStarGeometry(
  outerR: number,
  innerR: number,
  depth: number,
  points = 8,
): THREE.BufferGeometry {
  const totalRing = points * 2;
  const ring: { x: number; y: number }[] = [];
  for (let i = 0; i < totalRing; i++) {
    const a = (i / totalRing) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    ring.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
  }

  const positions: number[] = [];
  const uvs: number[] = [];

  const pushTri = (
    ax: number,
    ay: number,
    az: number,
    au: number,
    av: number,
    bx: number,
    by: number,
    bz: number,
    bu: number,
    bv: number,
    cx: number,
    cy: number,
    cz: number,
    cu: number,
    cv: number,
  ) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    uvs.push(au, av, bu, bv, cu, cv);
  };

  const toU = (x: number) => 0.5 + 0.47 * (x / outerR);
  const toV = (y: number) => 0.5 + 0.47 * (y / outerR);

  for (let i = 0; i < totalRing; i++) {
    const curr = ring[i];
    const next = ring[(i + 1) % totalRing];
    // Front (+Z) facet
    pushTri(
      0,
      0,
      depth,
      0.5,
      0.5,
      curr.x,
      curr.y,
      0,
      toU(curr.x),
      toV(curr.y),
      next.x,
      next.y,
      0,
      toU(next.x),
      toV(next.y),
    );
    // Back (-Z) facet
    pushTri(
      0,
      0,
      -depth,
      0.5,
      0.5,
      next.x,
      next.y,
      0,
      toU(next.x),
      toV(next.y),
      curr.x,
      curr.y,
      0,
      toU(curr.x),
      toV(curr.y),
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/* -------------------------------------------------------------------------- */
/*  Shared Floral Garland & Tassel Helpers                                    */
/* -------------------------------------------------------------------------- */

interface GarlandAssets {
  marigoldGeo: THREE.BufferGeometry;
  marigoldMat: THREE.MeshStandardMaterial;
  jasmineGeo: THREE.BufferGeometry;
  jasmineMat: THREE.MeshStandardMaterial;
  cordMat: THREE.MeshStandardMaterial;
  crimsonSilkMat: THREE.MeshStandardMaterial;
  goldMat: THREE.MeshStandardMaterial;
}

function createGarlandAssets(builder: DioramaBuilder): GarlandAssets {
  return {
    marigoldGeo: builder.geo(createMarigoldFlowerGeometry()),
    marigoldMat: builder.stdMat({ color: '#ffffff', roughness: 0.72 }),
    jasmineGeo: builder.geo(createJasmineBudGeometry()),
    jasmineMat: builder.stdMat({ color: '#fffdf5', roughness: 0.6 }),
    cordMat: builder.stdMat({ color: '#456133', roughness: 0.85 }),
    crimsonSilkMat: builder.stdMat({ color: '#bf263d', roughness: 0.65 }),
    goldMat: builder.stdMat({ color: '#e5b84b', roughness: 0.28, metalness: 0.78 }),
  };
}

function addHangingFloralTassel(
  builder: DioramaBuilder,
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  length: number,
  hasJasmine: boolean,
  assets: GarlandAssets,
  phase: number,
): void {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);

  const cord = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.008, 0.008, length, 6)),
    assets.cordMat,
  );
  cord.position.y = -length * 0.5;
  pivot.add(cord);

  const count = Math.max(4, Math.round(length / 0.085));
  const inst = new THREE.InstancedMesh(assets.marigoldGeo, assets.marigoldMat, count);
  builder.trackDisposable(inst);
  const colors = [new THREE.Color('#f58216'), new THREE.Color('#f8be28'), new THREE.Color('#eb6314')];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < count; i++) {
    const ty = -0.05 - (i / count) * (length - 0.1);
    dummy.position.set(0, ty, 0);
    dummy.rotation.set(0, i * 0.9, 0);
    dummy.scale.setScalar(0.85);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    inst.setColorAt(i, colors[i % colors.length]);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  pivot.add(inst);

  if (hasJasmine) {
    const budCount = 4;
    const budInst = new THREE.InstancedMesh(assets.jasmineGeo, assets.jasmineMat, budCount);
    builder.trackDisposable(budInst);
    for (let b = 0; b < budCount; b++) {
      const a = (b / budCount) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * 0.018, -length + 0.05, Math.sin(a) * 0.018);
      dummy.rotation.set(Math.PI + 0.25, a, 0);
      dummy.scale.setScalar(0.95);
      dummy.updateMatrix();
      budInst.setMatrixAt(b, dummy.matrix);
    }
    budInst.instanceMatrix.needsUpdate = true;
    pivot.add(budInst);
  }

  // Crimson silk bell cap at tassel bottom
  const bellCap = new THREE.Mesh(
    builder.geo(new THREE.ConeGeometry(0.042, 0.075, 10)),
    assets.crimsonSilkMat,
  );
  bellCap.position.y = -length - 0.025;
  const bead = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.02, 8, 8)), assets.goldMat);
  bead.position.y = -length - 0.07;
  pivot.add(bellCap, bead);

  parent.add(pivot);
  builder.swayingObjects.push({ mesh: pivot, phase, amp: 0.05 });
}

function addMarigoldGarland(
  builder: DioramaBuilder,
  parent: THREE.Group,
  pStart: THREE.Vector3,
  pEnd: THREE.Vector3,
  sag: number,
  hasJasmine: boolean,
  assets: GarlandAssets,
  seed: number,
): void {
  const rng = createRng(seed);
  const mid = new THREE.Vector3().addVectors(pStart, pEnd).multiplyScalar(0.5);
  mid.y -= sag;
  const q1 = new THREE.Vector3().lerpVectors(pStart, pEnd, 0.25);
  q1.y -= sag * 0.72;
  const q3 = new THREE.Vector3().lerpVectors(pStart, pEnd, 0.75);
  q3.y -= sag * 0.72;

  const curve = new THREE.CatmullRomCurve3([pStart, q1, mid, q3, pEnd]);
  const cord = new THREE.Mesh(
    builder.geo(new THREE.TubeGeometry(curve, 28, 0.012, 6, false)),
    assets.cordMat,
  );
  parent.add(cord);

  const length = curve.getLength();
  const marigoldCount = Math.max(12, Math.round(length * 14));
  const inst = new THREE.InstancedMesh(assets.marigoldGeo, assets.marigoldMat, marigoldCount);
  inst.castShadow = true;
  builder.trackDisposable(inst);

  const palette = [
    new THREE.Color('#f58216'),
    new THREE.Color('#f8be28'),
    new THREE.Color('#eb6314'),
    new THREE.Color('#fca31c'),
  ];

  const dummy = new THREE.Object3D();
  for (let i = 0; i < marigoldCount; i++) {
    const t = i / (marigoldCount - 1);
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    dummy.position.copy(pt);
    dummy.lookAt(pt.x + tan.x, pt.y + tan.y, pt.z + tan.z);
    dummy.rotateX(Math.PI * 0.5 + (rng() - 0.5) * 0.45);
    dummy.rotateY(rng() * Math.PI * 2);
    dummy.scale.setScalar(0.85 + rng() * 0.35);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    inst.setColorAt(i, palette[(i + Math.floor(rng() * 2)) % palette.length]);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  parent.add(inst);

  if (hasJasmine) {
    const jasmineBands = Math.max(3, Math.floor(marigoldCount / 5));
    const budsPerBand = 4;
    const budInst = new THREE.InstancedMesh(
      assets.jasmineGeo,
      assets.jasmineMat,
      jasmineBands * budsPerBand,
    );
    builder.trackDisposable(budInst);
    let bIdx = 0;
    for (let band = 0; band < jasmineBands; band++) {
      const t = (band + 0.5) / jasmineBands;
      const pt = curve.getPointAt(t);
      for (let k = 0; k < budsPerBand; k++) {
        const a = (k / budsPerBand) * Math.PI * 2 + band * 0.5;
        dummy.position.set(
          pt.x + Math.cos(a) * 0.03,
          pt.y - 0.015,
          pt.z + Math.sin(a) * 0.03,
        );
        dummy.rotation.set(Math.PI * 0.72, a, 0);
        dummy.scale.setScalar(0.95 + rng() * 0.2);
        dummy.updateMatrix();
        budInst.setMatrixAt(bIdx++, dummy.matrix);
      }
    }
    budInst.instanceMatrix.needsUpdate = true;
    parent.add(budInst);
  }
}

/* -------------------------------------------------------------------------- */
/*  Holi Architectural & Hero Prop Builders                                   */
/* -------------------------------------------------------------------------- */

function addRajasthaniJharokhaPavilion(
  builder: DioramaBuilder,
  x: number,
  floorY: number,
  z: number,
  rotY: number,
  sandstoneMat: THREE.MeshStandardMaterial,
  sandstoneTrimMat: THREE.MeshStandardMaterial,
  jaliMat: THREE.MeshStandardMaterial,
  brassMat: THREE.MeshStandardMaterial,
  garlandAssets: GarlandAssets,
  seed: number,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, floorY, z);
  g.rotation.y = rotY;

  // Stepped sandstone base plinth grounded cleanly at y = 0
  const base1 = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(2.38, 0.16, 0.72)), sandstoneTrimMat);
  base1.position.y = 0.08;
  base1.castShadow = true;
  base1.receiveShadow = true;

  const base2 = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(2.18, 0.16, 0.58)), sandstoneMat);
  base2.position.y = 0.24;
  base2.castShadow = true;
  base2.receiveShadow = true;
  g.add(base1, base2);

  // Two carved fluted Rajasthani pillars flanking the central cusped arch
  const pillarProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.16, 0.0),
    new THREE.Vector2(0.16, 0.14),
    new THREE.Vector2(0.11, 0.24),
    new THREE.Vector2(0.13, 0.34),
    new THREE.Vector2(0.095, 0.44),
    new THREE.Vector2(0.088, 1.48),
    new THREE.Vector2(0.125, 1.58),
    new THREE.Vector2(0.095, 1.66),
    new THREE.Vector2(0.155, 1.82),
    new THREE.Vector2(0.17, 1.92),
    new THREE.Vector2(0.0, 1.92),
  ];
  const pillarGeo = builder.geo(new THREE.LatheGeometry(pillarProfile, 12));
  const corbelGeo = builder.geo(new THREE.BoxGeometry(0.32, 0.14, 0.32));

  for (const sx of [-0.72, 0.72]) {
    const p = new THREE.Mesh(pillarGeo, sandstoneMat);
    p.position.set(sx, 0.32, 0);
    p.castShadow = true;
    p.receiveShadow = true;

    const corbel = new THREE.Mesh(corbelGeo, sandstoneTrimMat);
    corbel.position.set(sx, 2.28, 0);
    corbel.castShadow = true;
    g.add(p, corbel);
  }

  // Scalloped cusped Mughal/Rajasthani Mehrab arch hugging seamlessly into pillar shafts
  const archGeo = builder.geo(createCuspedArchGeometry(1.44, 0.92, 1.26, 0.08, 0.78, 0.22, 4));
  const archMesh = new THREE.Mesh(archGeo, sandstoneMat);
  archMesh.position.set(0, 1.42, 0);
  archMesh.castShadow = true;
  archMesh.receiveShadow = true;
  g.add(archMesh);

  // Carved jali lattice flanking wings on outer sides
  const jaliWingGeo = builder.geo(new THREE.BoxGeometry(0.34, 1.85, 0.09));
  const outerPierGeo = builder.geo(new THREE.BoxGeometry(0.14, 2.02, 0.26));
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(jaliWingGeo, jaliMat);
    wing.position.set(side * 0.92, 1.24, -0.02);
    wing.castShadow = true;

    const outerPier = new THREE.Mesh(outerPierGeo, sandstoneTrimMat);
    outerPier.position.set(side * 1.09, 1.33, 0);
    outerPier.castShadow = true;
    g.add(wing, outerPier);
  }

  // Overhanging sloped chhajja eave & parapet frieze
  const chhajjaGeo = builder.geo(new THREE.BoxGeometry(2.44, 0.1, 0.62));
  const chhajja = new THREE.Mesh(chhajjaGeo, sandstoneTrimMat);
  chhajja.position.set(0, 2.38, 0.1);
  chhajja.rotation.x = 0.24;
  chhajja.castShadow = true;

  const frieze = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(2.26, 0.22, 0.44)), sandstoneMat);
  frieze.position.set(0, 2.48, 0);
  frieze.castShadow = true;
  g.add(chhajja, frieze);

  // Kangura crenellation merlons along roof parapet
  const merlonGeo = builder.geo(new THREE.CylinderGeometry(0.0, 0.08, 0.14, 4));
  for (let m = -4; m <= 4; m++) {
    if (Math.abs(m) <= 1) continue;
    const merlon = new THREE.Mesh(merlonGeo, sandstoneTrimMat);
    merlon.position.set(m * 0.24, 2.66, 0.16);
    merlon.rotation.y = Math.PI * 0.25;
    g.add(merlon);
  }

  // Central Chhatri cupola (octagonal drum + lotus dome + brass kalash finial)
  const drum = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.36, 0.4, 0.22, 8)),
    sandstoneTrimMat,
  );
  drum.position.set(0, 2.7, 0);
  drum.castShadow = true;

  const domeProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.38, 0.0),
    new THREE.Vector2(0.45, 0.12),
    new THREE.Vector2(0.41, 0.28),
    new THREE.Vector2(0.24, 0.44),
    new THREE.Vector2(0.08, 0.54),
    new THREE.Vector2(0.0, 0.58),
  ];
  const dome = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(domeProfile, 16)), sandstoneMat);
  dome.position.set(0, 2.81, 0);
  dome.castShadow = true;

  const kalashProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.055, 0.02),
    new THREE.Vector2(0.028, 0.06),
    new THREE.Vector2(0.048, 0.11),
    new THREE.Vector2(0.015, 0.16),
    new THREE.Vector2(0.0, 0.21),
  ];
  const kalash = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(kalashProfile, 12)), brassMat);
  kalash.position.set(0, 3.38, 0);
  g.add(drum, dome, kalash);

  // Draped marigold & jasmine toran garlands across arch & flanking panels
  addMarigoldGarland(
    builder,
    g,
    new THREE.Vector3(-0.74, 2.24, 0.19),
    new THREE.Vector3(0.74, 2.24, 0.19),
    0.34,
    true,
    garlandAssets,
    seed + 11,
  );
  addMarigoldGarland(
    builder,
    g,
    new THREE.Vector3(-1.08, 2.26, 0.16),
    new THREE.Vector3(-0.74, 2.24, 0.19),
    0.16,
    true,
    garlandAssets,
    seed + 23,
  );
  addMarigoldGarland(
    builder,
    g,
    new THREE.Vector3(0.74, 2.24, 0.19),
    new THREE.Vector3(1.08, 2.26, 0.16),
    0.16,
    true,
    garlandAssets,
    seed + 37,
  );

  // Swaying vertical floral tassels from pillar capitals
  addHangingFloralTassel(builder, g, -0.74, 2.22, 0.19, 0.62, true, garlandAssets, x + 0.4);
  addHangingFloralTassel(builder, g, 0.74, 2.22, 0.19, 0.62, true, garlandAssets, x + 1.8);

  builder.group.add(g);
  return g;
}

function addGulalPlatterSet(
  builder: DioramaBuilder,
  x: number,
  floorY: number,
  z: number,
  style: 'thali' | 'bowl',
  powderBaseHex: string,
  powderHighHex: string,
  powderShadowHex: string,
  brassMat: THREE.MeshStandardMaterial,
  seed: number,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, floorY, z);

  // Sculpted hammered brass thali platter or flared brass bowl via LatheGeometry
  const vesselProfile =
    style === 'thali'
      ? [
          new THREE.Vector2(0.0, 0.015),
          new THREE.Vector2(0.28, 0.015),
          new THREE.Vector2(0.32, 0.028),
          new THREE.Vector2(0.38, 0.068),
          new THREE.Vector2(0.41, 0.078),
          new THREE.Vector2(0.4, 0.088),
          new THREE.Vector2(0.365, 0.072),
          new THREE.Vector2(0.3, 0.025),
          new THREE.Vector2(0.26, 0.0),
          new THREE.Vector2(0.0, 0.0),
        ]
      : [
          new THREE.Vector2(0.0, 0.032),
          new THREE.Vector2(0.16, 0.032),
          new THREE.Vector2(0.24, 0.072),
          new THREE.Vector2(0.31, 0.135),
          new THREE.Vector2(0.34, 0.15),
          new THREE.Vector2(0.328, 0.162),
          new THREE.Vector2(0.29, 0.125),
          new THREE.Vector2(0.22, 0.058),
          new THREE.Vector2(0.17, 0.018),
          new THREE.Vector2(0.175, 0.0),
          new THREE.Vector2(0.0, 0.0),
        ];

  const vessel = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(vesselProfile, 32)), brassMat);
  vessel.castShadow = true;
  vessel.receiveShadow = true;
  g.add(vessel);

  // Sculpted organic conical mound of vivid gulal pigment
  const rng = createRng(seed);
  const moundR = style === 'thali' ? 0.285 : 0.27;
  const moundH = style === 'thali' ? 0.245 : 0.275;
  const baseFloor = style === 'thali' ? 0.014 : 0.032;

  const coneGeo = builder.geo(new THREE.ConeGeometry(moundR, moundH, 28, 8));
  const pos = coneGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const radial = Math.hypot(vx, vz);
    const a = Math.atan2(vz, vx);
    const normH = THREE.MathUtils.clamp((vy + moundH * 0.5) / moundH, 0, 1);
    // Natural sloped powder angle + subtle organic powder ripples
    const flare = 1 + 0.1 * Math.sin(normH * Math.PI) + 0.06 * Math.sin(a * 5 + normH * 4);
    const rippleY = (rng() - 0.5) * 0.012 * (1 - normH * 0.5);
    const roundTip = normH > 0.88 ? -0.018 * Math.pow((normH - 0.88) / 0.12, 2) : 0;
    pos.setXYZ(
      i,
      radial > 0.005 ? vx * flare : vx,
      vy + rippleY + roundTip,
      radial > 0.005 ? vz * flare : vz,
    );
  }
  coneGeo.computeVertexNormals();

  const powderTex = builder.tex(
    createPowderGrainTexture(powderBaseHex, powderHighHex, powderShadowHex, seed + 5),
  );
  const powderMat = builder.stdMat({
    map: powderTex,
    roughness: 0.96,
    metalness: 0.0,
  });
  const mound = new THREE.Mesh(coneGeo, powderMat);
  mound.position.y = baseFloor + moundH * 0.5;
  mound.castShadow = true;
  mound.receiveShadow = true;
  g.add(mound);

  // Fine pigment spills & mini powder puffs resting cleanly around platter rim at floorY
  const spillCanvas = document.createElement('canvas');
  spillCanvas.width = 128;
  spillCanvas.height = 128;
  const sctx = spillCanvas.getContext('2d');
  if (sctx) {
    for (let i = 0; i < 24; i++) {
      const sa = rng() * Math.PI * 2;
      const dist = 34 + rng() * 24;
      const sx = 64 + Math.cos(sa) * dist;
      const sy = 64 + Math.sin(sa) * dist;
      const sr = 6 + rng() * 11;
      const grad = sctx.createRadialGradient(sx, sy, 1, sx, sy, sr);
      grad.addColorStop(0, powderHighHex);
      grad.addColorStop(0.55, powderBaseHex);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      sctx.fillStyle = grad;
      sctx.beginPath();
      sctx.arc(sx, sy, sr, 0, Math.PI * 2);
      sctx.fill();
    }
  }
  const spillTex = builder.tex(new THREE.CanvasTexture(spillCanvas));
  spillTex.colorSpace = THREE.SRGBColorSpace;

  const spillGeo = builder.geo(new THREE.CircleGeometry(style === 'thali' ? 0.58 : 0.48, 28));
  spillGeo.rotateX(-Math.PI / 2);
  const spillMat = builder.stdMat({
    map: spillTex,
    transparent: true,
    depthWrite: false,
    roughness: 0.95,
  });
  const spill = new THREE.Mesh(spillGeo, spillMat);
  spill.position.y = 0.012;
  spill.renderOrder = 2;
  g.add(spill);

  // 3 tiny physical spilled pigment pinches beside vessel base
  const pinchGeo = builder.geo(new THREE.ConeGeometry(0.042, 0.036, 10));
  for (let p = 0; p < 3; p++) {
    const a = p * 2.1 + seed * 0.7;
    const dist = (style === 'thali' ? 0.41 : 0.31) + rng() * 0.07;
    const pinch = new THREE.Mesh(pinchGeo, powderMat);
    pinch.position.set(Math.cos(a) * dist, 0.018, Math.sin(a) * dist);
    pinch.scale.set(1.1 + rng() * 0.4, 0.75 + rng() * 0.4, 0.9 + rng() * 0.4);
    pinch.receiveShadow = true;
    g.add(pinch);
  }

  builder.group.add(g);
  return g;
}

function addBrassPichkari(
  builder: DioramaBuilder,
  x: number,
  floorY: number,
  z: number,
  rotY: number,
  brassMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, floorY, z);
  g.rotation.y = rotY;

  const woodMat = builder.stdMat({ color: '#4a2a1a', roughness: 0.78 });
  const wetTintMat = builder.stdMat({
    color: '#d94d7a',
    roughness: 0.2,
    metalness: 0.15,
    emissive: '#751836',
    emissiveIntensity: 0.18,
  });

  // Two carved wooden cradle blocks grounded cleanly at y = 0 supporting the brass barrel
  const standOffsets = [-0.14, 0.14];
  for (const sx of standOffsets) {
    const saddleShape = new THREE.Shape();
    saddleShape.moveTo(-0.07, 0);
    saddleShape.lineTo(0.07, 0);
    saddleShape.lineTo(0.055, 0.11);
    saddleShape.absarc(0, 0.135, 0.054, -0.45, Math.PI + 0.45, true);
    saddleShape.lineTo(-0.055, 0.11);
    saddleShape.closePath();

    const saddleGeo = builder.geo(
      new THREE.ExtrudeGeometry(saddleShape, {
        depth: 0.042,
        bevelEnabled: true,
        bevelThickness: 0.006,
        bevelSize: 0.006,
        bevelSegments: 2,
      }),
    );
    saddleGeo.translate(0, 0, -0.021);
    saddleGeo.rotateY(Math.PI / 2);

    const cradle = new THREE.Mesh(saddleGeo, woodMat);
    cradle.position.set(sx, 0, 0);
    cradle.castShadow = true;
    cradle.receiveShadow = true;
    g.add(cradle);
  }

  // Syringe assembly aligned along local X axis, centered at y = 0.135 inside cradles
  const syringe = new THREE.Group();
  syringe.position.y = 0.135;

  // Sculpted brass barrel + tapered rose-sprinkler nozzle (Lathe along Y, rotated onto X)
  const barrelProfile = [
    new THREE.Vector2(0.0, -0.34),   // Nozzle tip center
    new THREE.Vector2(0.036, -0.34), // Rose sprinkler cap face
    new THREE.Vector2(0.038, -0.32),
    new THREE.Vector2(0.02, -0.29),  // Tapered nozzle neck
    new THREE.Vector2(0.038, -0.22),
    new THREE.Vector2(0.055, -0.2),  // Front flared collar
    new THREE.Vector2(0.048, -0.18),
    new THREE.Vector2(0.048, -0.05),
    new THREE.Vector2(0.056, -0.03), // Center chased ring
    new THREE.Vector2(0.048, -0.01),
    new THREE.Vector2(0.048, 0.19),
    new THREE.Vector2(0.058, 0.21),  // Rear threaded end-cap
    new THREE.Vector2(0.058, 0.24),
    new THREE.Vector2(0.02, 0.245),  // Plunger gland nut
    new THREE.Vector2(0.012, 0.25),
    new THREE.Vector2(0.012, 0.46),  // Extended brass plunger rod
    new THREE.Vector2(0.028, 0.475), // Ring boss collar
    new THREE.Vector2(0.0, 0.485),
  ];
  const barrelGeo = builder.geo(new THREE.LatheGeometry(barrelProfile, 20));
  barrelGeo.rotateZ(-Math.PI / 2); // Aligns +Y of lathe onto +X
  const barrel = new THREE.Mesh(barrelGeo, brassMat);
  barrel.castShadow = true;
  barrel.receiveShadow = true;
  syringe.add(barrel);

  // Ornate circular pull-ring handle at rear of plunger rod
  const ringHandle = new THREE.Mesh(
    builder.geo(new THREE.TorusGeometry(0.056, 0.011, 10, 20)),
    brassMat,
  );
  ringHandle.position.set(0.535, 0, 0);
  ringHandle.rotation.x = Math.PI * 0.22;
  ringHandle.castShadow = true;
  syringe.add(ringHandle);

  // Wet magenta rosewater sheen at sprinkler tip
  const nozzleFace = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.032, 0.032, 0.008, 16)),
    wetTintMat,
  );
  nozzleFace.rotation.z = Math.PI / 2;
  nozzleFace.position.set(-0.342, 0, 0);
  syringe.add(nozzleFace);

  g.add(syringe);
  builder.group.add(g);
  return g;
}

function addBrassLotaWithLeaves(
  builder: DioramaBuilder,
  x: number,
  floorY: number,
  z: number,
  brassMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, floorY, z);

  // Classic bulbous Indian brass lota pitcher via LatheGeometry (grounded at y=0)
  const lotaProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.115, 0.0),
    new THREE.Vector2(0.13, 0.025),
    new THREE.Vector2(0.225, 0.12),
    new THREE.Vector2(0.235, 0.21),
    new THREE.Vector2(0.155, 0.3),
    new THREE.Vector2(0.112, 0.345),
    new THREE.Vector2(0.165, 0.405),
    new THREE.Vector2(0.185, 0.422),
    new THREE.Vector2(0.168, 0.432),
    new THREE.Vector2(0.142, 0.405),
    new THREE.Vector2(0.098, 0.345),
    new THREE.Vector2(0.12, 0.28),
    new THREE.Vector2(0.0, 0.28),
  ];
  const lota = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(lotaProfile, 28)), brassMat);
  lota.castShadow = true;
  lota.receiveShadow = true;
  g.add(lota);

  // Tinted rose-saffron water disc inside neck
  const waterMat = builder.stdMat({
    color: '#e65a7e',
    roughness: 0.1,
    metalness: 0.15,
    emissive: '#6e142f',
    emissiveIntensity: 0.15,
  });
  const water = new THREE.Mesh(builder.geo(new THREE.CircleGeometry(0.116, 20)), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.335;
  g.add(water);

  // Three crisp mango leaves tucked cleanly inside the lota neck
  const leafGeo = builder.geo(createMangoLeafGeometry());
  const leafMat = builder.stdMat({
    color: '#347338',
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.position.set(Math.cos(a) * 0.055, 0.33, Math.sin(a) * 0.055);
    leaf.rotation.y = -a + Math.PI * 0.5;
    leaf.rotation.x = 0.72;
    leaf.castShadow = true;
    g.add(leaf);
  }

  // Fresh marigold bloom tucked beside the leaves
  const bloom = new THREE.Mesh(
    builder.geo(createMarigoldFlowerGeometry()),
    builder.stdMat({ color: '#f58216', roughness: 0.72 }),
  );
  bloom.position.set(0.03, 0.44, 0.02);
  bloom.scale.setScalar(1.25);
  g.add(bloom);

  builder.group.add(g);
  return g;
}

function addPaintedMatkaPot(
  builder: DioramaBuilder,
  x: number,
  floorY: number,
  z: number,
  splashHexA: string,
  splashHexB: string,
  seed: number,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, floorY, z);

  const clayTex = builder.tex(createPaintedClayTexture('#a85636', splashHexA, splashHexB, seed));
  const clayMat = builder.stdMat({ map: clayTex, roughness: 0.84 });

  const potProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.12, 0.0),
    new THREE.Vector2(0.24, 0.14),
    new THREE.Vector2(0.26, 0.28),
    new THREE.Vector2(0.17, 0.4),
    new THREE.Vector2(0.125, 0.45),
    new THREE.Vector2(0.165, 0.49),
    new THREE.Vector2(0.145, 0.5),
    new THREE.Vector2(0.112, 0.45),
    new THREE.Vector2(0.112, 0.36),
    new THREE.Vector2(0.0, 0.36),
  ];
  const pot = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(potProfile, 24)), clayMat);
  pot.castShadow = true;
  pot.receiveShadow = true;
  g.add(pot);

  // Colored Holi water fill inside pot mouth
  const fill = new THREE.Mesh(
    builder.geo(new THREE.CircleGeometry(0.125, 16)),
    builder.stdMat({ color: splashHexA, roughness: 0.12, metalness: 0.1 }),
  );
  fill.rotation.x = -Math.PI / 2;
  fill.position.y = 0.42;
  g.add(fill);

  builder.group.add(g);
  return g;
}

function addScatteredPetals(
  builder: DioramaBuilder,
  floorY: number,
  count: number,
  paletteHexes: string[],
  seed: number,
): void {
  const rng = createRng(seed);
  const petalShape = new THREE.Shape();
  petalShape.moveTo(0, -0.045);
  petalShape.bezierCurveTo(0.032, -0.02, 0.034, 0.025, 0, 0.045);
  petalShape.bezierCurveTo(-0.034, 0.025, -0.032, -0.02, 0, -0.045);

  const petalGeo = builder.geo(new THREE.ShapeGeometry(petalShape, 4));
  petalGeo.rotateX(-Math.PI / 2);
  const petalMat = builder.stdMat({
    color: '#ffffff',
    roughness: 0.72,
    side: THREE.DoubleSide,
  });

  const inst = new THREE.InstancedMesh(petalGeo, petalMat, count);
  builder.trackDisposable(inst);

  const colors = paletteHexes.map((hex) => new THREE.Color(hex));
  const dummy = new THREE.Object3D();

  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const r = 2.08 + Math.pow(rng(), 0.75) * 2.4;
    const px = Math.cos(a) * r;
    const pz = Math.sin(a) * r;
    dummy.position.set(px, floorY + 0.015 + rng() * 0.004, pz);
    dummy.rotation.set((rng() - 0.5) * 0.16, rng() * Math.PI * 2, (rng() - 0.5) * 0.16);
    dummy.scale.setScalar(0.75 + rng() * 0.75);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    inst.setColorAt(i, colors[i % colors.length]);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  builder.group.add(inst);
}

/* -------------------------------------------------------------------------- */
/*  Distant Horizon Palace Silhouettes & Night Starfield                      */
/* -------------------------------------------------------------------------- */

function addDistantPalaceSkyline(
  builder: DioramaBuilder,
  floorY: number,
  silhouetteHex: string,
  litWindowHex: string | null,
  seed: number,
): void {
  const rng = createRng(seed);
  const mat = builder.mat(new THREE.MeshBasicMaterial({ color: silhouetteHex }));
  const windowMat = litWindowHex
    ? builder.mat(new THREE.MeshBasicMaterial({ color: litWindowHex, fog: false }))
    : null;

  const palaceArcAngles = [-2.55, -2.05, -1.58, -1.12, -0.62];
  for (let i = 0; i < palaceArcAngles.length; i++) {
    const a = palaceArcAngles[i];
    const dist = 16.5 + (rng() - 0.5) * 1.4;
    const px = Math.cos(a) * dist;
    const pz = Math.sin(a) * dist;

    const pal = new THREE.Group();
    pal.position.set(px, floorY - 0.05, pz);
    pal.rotation.y = -a + Math.PI * 0.5;

    const w = 2.2 + rng() * 1.3;
    const h = 1.6 + rng() * 1.2;
    const block = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(w, h, 0.8)), mat);
    block.position.y = h * 0.5;
    pal.add(block);

    // Onion domes & flanking chhatri spires
    const domeR = 0.45 + rng() * 0.25;
    const dome = new THREE.Mesh(
      builder.geo(new THREE.SphereGeometry(domeR, 14, 12)),
      mat,
    );
    dome.scale.set(1, 1.25, 1);
    dome.position.set(0, h + domeR * 0.72, 0);
    const spire = new THREE.Mesh(builder.geo(new THREE.ConeGeometry(0.06, 0.45, 6)), mat);
    spire.position.set(0, h + domeR * 1.55, 0);
    pal.add(dome, spire);

    for (const sx of [-w * 0.36, w * 0.36]) {
      const sideDome = new THREE.Mesh(
        builder.geo(new THREE.SphereGeometry(domeR * 0.58, 10, 8)),
        mat,
      );
      sideDome.position.set(sx, h + domeR * 0.42, 0);
      pal.add(sideDome);
    }

    if (windowMat) {
      const winGeo = builder.geo(new THREE.PlaneGeometry(0.11, 0.16));
      for (let wi = -1; wi <= 1; wi++) {
        const win = new THREE.Mesh(winGeo, windowMat);
        win.position.set(wi * (w * 0.26), h * 0.58, 0.41);
        pal.add(win);
      }
    }

    builder.group.add(pal);
  }
}

function addNightStarfield(builder: DioramaBuilder, count: number, seed: number): void {
  const rng = createRng(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);

  const palette = [
    new THREE.Color('#fff5d6'),
    new THREE.Color('#ffe0a3'),
    new THREE.Color('#e6d9ff'),
  ];

  for (let i = 0; i < count; i++) {
    const theta = rng() * Math.PI * 2;
    const phi = 0.18 + rng() * 0.92; // Upper hemisphere
    const r = 24 + rng() * 8;
    positions[i * 3] = Math.cos(theta) * Math.sin(phi) * r;
    positions[i * 3 + 1] = Math.cos(phi) * r + 3.2;
    positions[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * r;

    const c = palette[i % palette.length];
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  const geo = builder.geo(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = builder.mat(
    new THREE.PointsMaterial({
      size: 0.18,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      fog: false,
      depthWrite: false,
    }),
  );
  const stars = new THREE.Points(geo, mat);
  builder.group.add(stars);
}

/* -------------------------------------------------------------------------- */
/*  Diwali Temple Arch Pillars, Stepped Parapets & Kandeel Lanterns           */
/* -------------------------------------------------------------------------- */

function addIndianTempleArchPillar(
  builder: DioramaBuilder,
  x: number,
  floorY: number,
  z: number,
  rotY: number,
  stoneMat: THREE.MeshStandardMaterial,
  trimMat: THREE.MeshStandardMaterial,
  brassMat: THREE.MeshStandardMaterial,
  garlandAssets: GarlandAssets,
  seed: number,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, floorY, z);
  g.rotation.y = rotY;

  // Stepped adhishthana temple pedestal with recessed glowing niche (aala)
  const plinth = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.98, 0.18, 0.98)), trimMat);
  plinth.position.y = 0.09;
  plinth.castShadow = true;
  plinth.receiveShadow = true;

  const pedestal = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.8, 0.78, 0.72)), stoneMat);
  pedestal.position.set(0, 0.57, -0.1);
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  g.add(plinth, pedestal);

  // Cusped arch niche frame projecting forward on pedestal front (+Z faces inward toward jar)
  const nicheFrame = new THREE.Mesh(
    builder.geo(createCuspedArchGeometry(0.76, 0.64, 0.44, 0.12, 0.52, 0.18, 3)),
    trimMat,
  );
  nicheFrame.position.set(0, 0.24, 0.35);
  nicheFrame.castShadow = true;
  g.add(nicheFrame);

  // Niche floor ledge + glowing diya tucked cleanly inside the arch niche
  const nicheLedge = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.56, 0.06, 0.28)), trimMat);
  nicheLedge.position.set(0, 0.21, 0.38);
  g.add(nicheLedge);

  const nicheDiya = builder.addClayDiya(0, 0, 0, 0.62, 0, false);
  builder.group.remove(nicheDiya);
  nicheDiya.position.set(0, 0.24, 0.38);
  g.add(nicheDiya);

  // Warm ambient bounce light inside the niche
  const nicheGlow = new THREE.PointLight('#ffb142', 0.85, 3.4, 1.8);
  nicheGlow.position.set(0, 0.46, 0.48);
  g.add(nicheGlow);

  // Carved temple shaft (ghata-pallava vase & lotus capital)
  const shaftProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.28, 0.0),
    new THREE.Vector2(0.26, 0.1),
    new THREE.Vector2(0.18, 0.22),
    new THREE.Vector2(0.22, 0.36),
    new THREE.Vector2(0.16, 0.48),
    new THREE.Vector2(0.15, 1.24),
    new THREE.Vector2(0.21, 1.38),
    new THREE.Vector2(0.16, 1.5),
    new THREE.Vector2(0.26, 1.68),
    new THREE.Vector2(0.28, 1.78),
    new THREE.Vector2(0.0, 1.78),
  ];
  const shaft = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(shaftProfile, 12)), stoneMat);
  shaft.position.y = 0.96;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  // Overhanging temple cornice eave + carved stone kalash pinnacle
  const cornice = new THREE.Mesh(builder.geo(new THREE.BoxGeometry(0.92, 0.14, 0.92)), trimMat);
  cornice.position.y = 2.81;
  cornice.castShadow = true;

  const capDome = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.16, 0.34, 0.26, 8)),
    stoneMat,
  );
  capDome.position.y = 3.01;
  capDome.castShadow = true;

  const finial = new THREE.Mesh(
    builder.geo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, 0.0),
          new THREE.Vector2(0.08, 0.04),
          new THREE.Vector2(0.04, 0.1),
          new THREE.Vector2(0.065, 0.18),
          new THREE.Vector2(0.0, 0.28),
        ],
        12,
      ),
    ),
    brassMat,
  );
  finial.position.y = 3.14;
  g.add(cornice, capDome, finial);

  // Projecting carved bracket arm supporting a hanging pierced-brass temple bell (ghanta)
  const bracketArm = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(0, 2.55, 0.2),
          new THREE.Vector3(0, 2.66, 0.44),
          new THREE.Vector3(0, 2.58, 0.62),
        ],
        0.075,
        0.045,
        10,
        8,
      ),
    ),
    trimMat,
  );
  bracketArm.castShadow = true;
  g.add(bracketArm);

  const bellPivot = new THREE.Group();
  bellPivot.position.set(0, 2.56, 0.62);

  // Brass suspension chain links
  const chainGeo = builder.geo(new THREE.TorusGeometry(0.022, 0.006, 6, 12));
  for (let c = 0; c < 4; c++) {
    const link = new THREE.Mesh(chainGeo, brassMat);
    link.position.y = -0.025 - c * 0.032;
    link.rotation.y = c % 2 === 0 ? 0 : Math.PI / 2;
    bellPivot.add(link);
  }

  // Sculpted pierced-brass temple bell body via LatheGeometry
  const bellProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.038, -0.02),
    new THREE.Vector2(0.072, -0.08),
    new THREE.Vector2(0.092, -0.17),
    new THREE.Vector2(0.135, -0.25),
    new THREE.Vector2(0.155, -0.275),
    new THREE.Vector2(0.135, -0.285),
    new THREE.Vector2(0.11, -0.24),
    new THREE.Vector2(0.055, -0.11),
    new THREE.Vector2(0.0, -0.07),
  ];
  const bellMesh = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(bellProfile, 20)), brassMat);
  bellMesh.position.y = -0.13;
  bellMesh.castShadow = true;

  // Bell decorative sound rings & inner clapper
  const ring = new THREE.Mesh(builder.geo(new THREE.TorusGeometry(0.095, 0.012, 8, 18)), brassMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.3;

  const clapperStem = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 6)),
    brassMat,
  );
  clapperStem.position.y = -0.34;
  const clapperBall = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.026, 10, 10)), brassMat);
  clapperBall.position.y = -0.415;

  bellPivot.add(bellMesh, ring, clapperStem, clapperBall);
  g.add(bellPivot);
  builder.swayingObjects.push({ mesh: bellPivot, phase: x * 0.9 + 0.6, amp: 0.042 });

  // Draped fresh marigold garlands hugging the upper capital & cornice
  addMarigoldGarland(
    builder,
    g,
    new THREE.Vector3(-0.36, 2.74, 0.36),
    new THREE.Vector3(0.36, 2.74, 0.36),
    0.26,
    false,
    garlandAssets,
    seed + 3,
  );
  addMarigoldGarland(
    builder,
    g,
    new THREE.Vector3(-0.36, 2.74, 0.36),
    new THREE.Vector3(-0.36, 1.32, 0.32),
    0.18,
    false,
    garlandAssets,
    seed + 19,
  );
  addMarigoldGarland(
    builder,
    g,
    new THREE.Vector3(0.36, 2.74, 0.36),
    new THREE.Vector3(0.36, 1.32, 0.32),
    0.18,
    false,
    garlandAssets,
    seed + 29,
  );

  builder.group.add(g);
  return g;
}

function addSteppedDiyaParapet(
  builder: DioramaBuilder,
  x: number,
  floorY: number,
  z: number,
  rotY: number,
  sideSign: -1 | 1,
  stoneMat: THREE.MeshStandardMaterial,
  trimMat: THREE.MeshStandardMaterial,
  brassMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, floorY, z);
  g.rotation.y = rotY;

  // Three grounded sandstone stepped terrace ledges rising smoothly outward from jar
  const inward = -sideSign;
  const steps = [
    { x: inward * 0.2, z: 0.38, w: 0.68, h: 0.22, d: 0.52 },
    { x: 0.0, z: 0.0, w: 0.72, h: 0.42, d: 0.56 },
    { x: -inward * 0.16, z: -0.44, w: 0.76, h: 0.64, d: 0.56 },
  ];

  for (let i = 0; i < steps.length; i++) {
    const st = steps[i];
    const body = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(st.w, st.h, st.d)),
      stoneMat,
    );
    body.position.set(st.x, st.h * 0.5, st.z);
    body.castShadow = true;
    body.receiveShadow = true;

    const coping = new THREE.Mesh(
      builder.geo(new THREE.BoxGeometry(st.w + 0.06, 0.055, st.d + 0.06)),
      trimMat,
    );
    coping.position.set(st.x, st.h + 0.027, st.z);
    coping.castShadow = true;
    coping.receiveShadow = true;
    g.add(body, coping);

    // Place a glowing sculpted clay diya cleanly on top of each parapet ledge facing inward
    const diyaTopY = st.h + 0.055;
    const diyaRot = Math.atan2(inward * 0.9, 0.5);
    const diya = builder.addClayDiya(0, 0, 0, 0.88, diyaRot, false);
    builder.group.remove(diya);
    diya.position.set(st.x + inward * 0.08, diyaTopY, st.z + 0.06);
    g.add(diya);
  }

  // Ceremonial brass kalash / oil ewer on highest outer parapet ledge
  const kalashProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.08, 0.0),
    new THREE.Vector2(0.14, 0.09),
    new THREE.Vector2(0.13, 0.16),
    new THREE.Vector2(0.065, 0.22),
    new THREE.Vector2(0.095, 0.265),
    new THREE.Vector2(0.0, 0.265),
  ];
  const kalash = new THREE.Mesh(builder.geo(new THREE.LatheGeometry(kalashProfile, 18)), brassMat);
  kalash.position.set(-inward * 0.26, 0.695, -0.52);
  kalash.castShadow = true;
  g.add(kalash);

  builder.group.add(g);
  return g;
}

function addKandeelLanternStand(
  builder: DioramaBuilder,
  x: number,
  floorY: number,
  z: number,
  rotY: number,
  paperTex: THREE.CanvasTexture,
  brassMat: THREE.MeshStandardMaterial,
  stoneMat: THREE.MeshStandardMaterial,
  phase: number,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, floorY, z);
  g.rotation.y = rotY;

  const darkIronMat = builder.stdMat({ color: '#2b1e24', roughness: 0.45, metalness: 0.68 });

  // Grounded stone & brass pedestal base
  const stoneFoot = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.2, 0.25, 0.14, 12)),
    stoneMat,
  );
  stoneFoot.position.y = 0.07;
  stoneFoot.castShadow = true;

  const brassCollar = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.085, 0.13, 0.12, 12)),
    brassMat,
  );
  brassCollar.position.y = 0.19;
  g.add(stoneFoot, brassCollar);

  // Scrolled iron & brass crane bracket rising to y = 2.95 and curving inward (+X in local space)
  const post = new THREE.Mesh(
    builder.geo(
      createTaperedTubeGeometry(
        [
          new THREE.Vector3(0, 0.22, 0),
          new THREE.Vector3(0, 1.65, 0),
          new THREE.Vector3(0.04, 2.75, 0),
          new THREE.Vector3(0.28, 3.04, 0),
          new THREE.Vector3(0.54, 2.95, 0),
        ],
        0.05,
        0.022,
        24,
        8,
      ),
    ),
    darkIronMat,
  );
  post.castShadow = true;

  const tipBall = new THREE.Mesh(builder.geo(new THREE.SphereGeometry(0.04, 10, 10)), brassMat);
  tipBall.position.set(0.54, 2.95, 0);
  g.add(post, tipBall);

  // Swaying pendulum pivot suspended cleanly from bracket tip
  const swayPivot = new THREE.Group();
  swayPivot.position.set(0.54, 2.95, 0);

  const cord = new THREE.Mesh(
    builder.geo(new THREE.CylinderGeometry(0.008, 0.008, 0.24, 6)),
    brassMat,
  );
  cord.position.y = -0.12;
  swayPivot.add(cord);

  // 3D Faceted 8-point Star Kandeel Paper Lantern (center at y = -0.64)
  const outerR = 0.41;
  const innerR = 0.2;
  const lanternCenterY = -0.24 - outerR;

  const starGroup = new THREE.Group();
  starGroup.position.y = lanternCenterY;

  const starGeo = builder.geo(buildFacetedStarGeometry(outerR, innerR, 0.19, 8));
  const paperMat = builder.stdMat({
    map: paperTex,
    emissive: '#ffaa44',
    emissiveMap: paperTex,
    emissiveIntensity: 1.4,
    roughness: 0.55,
  });
  builder.pulsingEmissives.push({
    material: paperMat,
    baseIntensity: 1.4,
    amp: 0.16,
    speed: 2.2,
    phase,
  });

  const starMesh = new THREE.Mesh(starGeo, paperMat);
  starMesh.castShadow = true;
  starGroup.add(starMesh);

  // Brass top cap connecting cord cleanly to top star vertex
  const topCap = new THREE.Mesh(
    builder.geo(new THREE.ConeGeometry(0.048, 0.06, 8)),
    brassMat,
  );
  topCap.position.y = outerR - 0.015;
  starGroup.add(topCap);

  // Warm inner lantern PointLight
  const lanternLight = new THREE.PointLight('#ffb84d', 1.15, 5.2, 1.7);
  starGroup.add(lanternLight);

  // Flowing patterned paper ribbon streamers hanging cleanly from lower 3 star tips
  const streamerColors = ['#f58216', '#d93870', '#f7cb45', '#2cb886', '#f58216'];
  const streamerPoints = [
    { x: -outerR * 0.707, y: -outerR * 0.707, len: 0.44, w: 0.044 },
    { x: -innerR * 0.38, y: -innerR * 0.92, len: 0.54, w: 0.04 },
    { x: 0, y: -outerR, len: 0.66, w: 0.052 },
    { x: innerR * 0.38, y: -innerR * 0.92, len: 0.54, w: 0.04 },
    { x: outerR * 0.707, y: -outerR * 0.707, len: 0.44, w: 0.044 },
  ];

  for (let i = 0; i < streamerPoints.length; i++) {
    const sp = streamerPoints[i];
    const ribbonMat = builder.stdMat({
      color: streamerColors[i],
      emissive: streamerColors[i],
      emissiveIntensity: 0.25,
      roughness: 0.65,
      side: THREE.DoubleSide,
    });
    const ribbonShape = new THREE.Shape();
    ribbonShape.moveTo(-sp.w * 0.5, 0);
    ribbonShape.lineTo(sp.w * 0.5, 0);
    ribbonShape.lineTo(sp.w * 0.38, -sp.len);
    ribbonShape.lineTo(0, -sp.len + 0.065); // Classic swallow-tail V notch
    ribbonShape.lineTo(-sp.w * 0.38, -sp.len);
    ribbonShape.closePath();

    const ribbonGeo = builder.geo(new THREE.ShapeGeometry(ribbonShape));
    const ribbon = new THREE.Mesh(ribbonGeo, ribbonMat);
    ribbon.position.set(sp.x, sp.y + 0.02, (i % 2 === 0 ? 1 : -1) * 0.015);
    starGroup.add(ribbon);

    builder.swayingObjects.push({
      mesh: ribbon,
      phase: phase + i * 0.7,
      amp: 0.075,
      axis: 'x',
    });
  }

  swayPivot.add(starGroup);
  g.add(swayPivot);
  builder.swayingObjects.push({ mesh: swayPivot, phase, amp: 0.045 });

  builder.group.add(g);
  return g;
}

/* -------------------------------------------------------------------------- */
/*  Festival Builders: Holi & Diwali                                          */
/* -------------------------------------------------------------------------- */

function buildHoliDiorama(builder: DioramaBuilder, floorY: number): void {
  // Warm sunlit sandstone courtyard terrace + distant palace skyline
  builder.addGroundStage(floorY, 'terrace', '#eadfd1', '#e0cab5', '#d95382', 12.5);
  builder.addHorizonRidge(floorY, '#d9c1ae', 18, 0.7, 2.0, 12);
  addDistantPalaceSkyline(builder, floorY, '#d9c1ae', null, 7102);

  // Soft golden spring morning sun high behind the courtyard
  builder.addSun({
    x: 8.6,
    y: 8.8,
    z: -16.2,
    radius: 0.95,
    coreColor: '#fff9e8',
    haloColor: '#f5be78',
    haloOpacity: 0.38,
  });

  // Overlaid custom sunlit gulal pigment splash ground decal
  const splashTex = builder.tex(createGulalSplashTexture());
  const splashGeo = builder.geo(new THREE.CircleGeometry(5.2, 64));
  splashGeo.rotateX(-Math.PI / 2);
  const splashMat = builder.stdMat({
    map: splashTex,
    transparent: true,
    depthWrite: false,
    roughness: 0.94,
  });
  const splashMesh = new THREE.Mesh(splashGeo, splashMat);
  splashMesh.position.y = floorY + 0.008;
  splashMesh.receiveShadow = true;
  splashMesh.renderOrder = 1;
  builder.group.add(splashMesh);

  // Shared materials
  const sandstoneTex = builder.tex(createSandstoneTexture('#e8d0ba', '#cca787', '#ad8365', 301));
  const sandstoneMat = builder.stdMat({ map: sandstoneTex, roughness: 0.85 });
  const sandstoneTrimMat = builder.stdMat({ color: '#d9b99c', roughness: 0.82 });
  const jaliTex = builder.tex(createJaliPanelTexture('#e2c6ad', '#5e4032'));
  const jaliMat = builder.stdMat({ map: jaliTex, roughness: 0.86 });
  const brassTex = builder.tex(createHammeredBrassTexture());
  const brassMat = builder.stdMat({ map: brassTex, roughness: 0.28, metalness: 0.78 });
  const garlandAssets = createGarlandAssets(builder);

  // Midground: Carved Rajasthani sandstone jharokha arches draped with marigold & jasmine torans
  addRajasthaniJharokhaPavilion(
    builder,
    -3.9,
    floorY,
    -2.6,
    0.28,
    sandstoneMat,
    sandstoneTrimMat,
    jaliMat,
    brassMat,
    garlandAssets,
    1001,
  );
  addRajasthaniJharokhaPavilion(
    builder,
    3.9,
    floorY,
    -2.6,
    -0.28,
    sandstoneMat,
    sandstoneTrimMat,
    jaliMat,
    brassMat,
    garlandAssets,
    2002,
  );

  // Foreground Hero Props (r ~ 2.6..3.2, keeping |x| < 1.85 for z > 0.5 completely clear!)
  // Four hammered brass thali platters & flared bowls overflowing with vivid gulal mounds
  addGulalPlatterSet(
    builder,
    -2.42,
    floorY,
    1.48,
    'thali',
    '#d94d7a',
    '#f27ea3',
    '#9c244c',
    brassMat,
    401,
  );
  addGulalPlatterSet(
    builder,
    -2.96,
    floorY,
    0.48,
    'bowl',
    '#e39a32',
    '#ffd05c',
    '#ad6510',
    brassMat,
    402,
  );
  addGulalPlatterSet(
    builder,
    2.42,
    floorY,
    1.48,
    'thali',
    '#2d8a84',
    '#52bdb6',
    '#145450',
    brassMat,
    403,
  );
  addGulalPlatterSet(
    builder,
    2.96,
    floorY,
    0.48,
    'bowl',
    '#d63b2f',
    '#f56c58',
    '#8f1c14',
    brassMat,
    404,
  );

  // Ornate brass pichkari water-color syringe & brass lota water pitcher beside the trays
  addBrassPichkari(builder, -2.26, floorY, 2.24, 0.56, brassMat);
  addBrassLotaWithLeaves(builder, 2.28, floorY, 2.22, brassMat);

  // Painted clay matka color pots framing the courtyard sides cleanly
  addPaintedMatkaPot(builder, -3.45, floorY, -0.52, '#d94d7a', '#e39a32', 501);
  addPaintedMatkaPot(builder, 3.45, floorY, -0.52, '#2d8a84', '#ee6c24', 502);

  // Scattered fresh marigold & rose petals across the sunlit terrace
  addScatteredPetals(
    builder,
    floorY,
    85,
    ['#f58216', '#f8be28', '#d94d7a', '#eb5b40'],
    604,
  );
}

function buildDiwaliDiorama(builder: DioramaBuilder, floorY: number): void {
  // Deep plum stone courtyard & distant twilight palace domes
  builder.addGroundStage(floorY, 'terrace', '#211324', '#341c38', '#f0a642', 12.5);
  builder.addHorizonRidge(floorY, '#170d1c', 18, 0.7, 2.2, 14);
  addDistantPalaceSkyline(builder, floorY, '#170d1c', '#f5b84d', 8204);
  addNightStarfield(builder, 95, 9103);

  // High-res radial lotus Rangoli floor mandala centered around the plinth (r = 3.55)
  const rangoliTex = builder.tex(createRangoliMandalaTexture());
  const rangoliGeo = builder.geo(new THREE.CircleGeometry(3.55, 72));
  rangoliGeo.rotateX(-Math.PI / 2);
  const rangoliMat = builder.stdMat({
    map: rangoliTex,
    emissive: '#ffffff',
    emissiveMap: rangoliTex,
    emissiveIntensity: 0.16,
    transparent: true,
    depthWrite: false,
    roughness: 0.9,
  });
  const rangoliMesh = new THREE.Mesh(rangoliGeo, rangoliMat);
  rangoliMesh.position.y = floorY + 0.009;
  rangoliMesh.receiveShadow = true;
  rangoliMesh.renderOrder = 1;
  builder.group.add(rangoliMesh);

  // Shared materials & textures
  const stoneTex = builder.tex(createSandstoneTexture('#6b4846', '#4a2f32', '#301d22', 411));
  const stoneMat = builder.stdMat({ map: stoneTex, roughness: 0.86 });
  const trimMat = builder.stdMat({ color: '#7d5650', roughness: 0.82 });
  const brassTex = builder.tex(createHammeredBrassTexture());
  const brassMat = builder.stdMat({ map: brassTex, roughness: 0.28, metalness: 0.8 });
  const paperTex = builder.tex(createKandeelPaperTexture());
  const garlandAssets = createGarlandAssets(builder);

  // Circle of 10 sculpted pinched-spout terracotta diyas along outer rangoli petals
  // Keeps front center corridor |x| < 1.85 for z > 0.5 completely clear while framing the jar
  const diyaAnglesDeg = [126, 156, 186, 216, 248, 292, 324, 354, 24, 54];
  const rangoliRingR = 3.22;
  for (let i = 0; i < diyaAnglesDeg.length; i++) {
    const rad = (diyaAnglesDeg[i] * Math.PI) / 180;
    const dx = Math.cos(rad) * rangoliRingR;
    const dz = Math.sin(rad) * rangoliRingR;
    const rotOut = Math.atan2(dx, dz);
    // Activate warm point lights on 4 evenly spaced hero diyas for balanced illumination
    const withLight = i === 0 || i === 2 || i === 7 || i === 9;
    builder.addClayDiya(dx, floorY, dz, 0.96, rotOut, withLight);
  }

  // Stepped sandstone parapet ledges flanking the scene with extra glowing diyas
  addSteppedDiyaParapet(builder, -3.95, floorY, 0.65, 0.26, -1, stoneMat, trimMat, brassMat);
  addSteppedDiyaParapet(builder, 3.95, floorY, 0.65, -0.26, 1, stoneMat, trimMat, brassMat);

  // Carved Indian temple/courtyard archway pillars with glowing niches, garlands & brass bells
  addIndianTempleArchPillar(
    builder,
    -3.8,
    floorY,
    -2.5,
    0.34,
    stoneMat,
    trimMat,
    brassMat,
    garlandAssets,
    3001,
  );
  addIndianTempleArchPillar(
    builder,
    3.8,
    floorY,
    -2.5,
    -0.34,
    stoneMat,
    trimMat,
    brassMat,
    garlandAssets,
    3002,
  );

  // Two glowing star-shaped 3D kandeel paper lanterns suspended from curved brackets
  addKandeelLanternStand(
    builder,
    -3.36,
    floorY,
    -1.35,
    0.16,
    paperTex,
    brassMat,
    stoneMat,
    0.4,
  );
  addKandeelLanternStand(
    builder,
    3.36,
    floorY,
    -1.35,
    Math.PI - 0.16,
    paperTex,
    brassMat,
    stoneMat,
    2.1,
  );

  // Scattered celebratory marigold petals around the rangoli rim
  addScatteredPetals(builder, floorY, 56, ['#f58216', '#f8be28', '#d93870'], 707);
}

/* -------------------------------------------------------------------------- */
/*  Exported Dispatcher                                                       */
/* -------------------------------------------------------------------------- */

export function buildSouthAsianFestivalsDiorama(
  builder: DioramaBuilder,
  atmosphereId: string,
  floorY: number,
): boolean {
  if (atmosphereId === 'event-holi') {
    buildHoliDiorama(builder, floorY);
    return true;
  }
  if (atmosphereId === 'event-diwali') {
    buildDiwaliDiorama(builder, floorY);
    return true;
  }
  return false;
}
