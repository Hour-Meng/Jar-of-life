import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { JarEntry, JarMood, SeasonAtmosphere, YearEndPhase } from '../types/jar';
import {
  createParticleFieldState,
  getParticlePointSize,
  hashString,
  stepParticleField,
  type ParticleFieldState,
  type ParticleStyle,
} from './particleMotion';
import {
  isOrbitDrag,
  resolveClickedToken,
  scheduleSelectionAfterClick,
} from './pointerSelection';
import { buildSeasonalDiorama, type SeasonalDiorama } from './seasonalProps';

const MOOD_COLORS: Record<JarMood, string> = {
  milestone: '#c75b34',
  craft: '#3e6d73',
  quiet: '#7b8794',
  kinship: '#b87642',
  motion: '#557a55',
  wonder: '#695c8c',
};

const PAPER_TINTS = ['#f7f1e5', '#f2eadb', '#efe6d4', '#f6efe3'];

interface TokenMeshRecord {
  entryId: string;
  mesh: THREE.Group;
  settledPos: THREE.Vector3;
  settledRot: THREE.Euler;
  velocity: THREE.Vector3;
  angVel: THREE.Vector3;
  dropProgress: number; // 1 = settled, < 1 = currently dropping in
}

interface GlassShard {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  angVel: THREE.Vector3;
}

/**
 * Crisp high-contrast studio reflection map with sharp vertical softboxes
 * so clear glass catches bright grazing edge reflections without milky haze.
 */
function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const bg = ctx.createLinearGradient(0, 0, 0, 256);
    bg.addColorStop(0, '#18202c');
    bg.addColorStop(0.55, '#0d1118');
    bg.addColorStop(1, '#121010');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 256);

    // Sharp vertical studio strip lights for crisp optical glass highlights
    const drawStrip = (x: number, y: number, w: number, h: number, color: string) => {
      const grad = ctx.createLinearGradient(x, 0, x + w, 0);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.35, color);
      grad.addColorStop(0.65, color);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);
    };

    drawStrip(52, 20, 28, 190, 'rgba(255, 253, 248, 0.98)');
    drawStrip(112, 34, 10, 160, 'rgba(225, 240, 255, 0.8)');
    drawStrip(356, 24, 24, 185, 'rgba(255, 236, 205, 0.92)');
    drawStrip(416, 40, 12, 150, 'rgba(255, 255, 255, 0.72)');

    ctx.fillStyle = 'rgba(255, 252, 245, 0.6)';
    ctx.fillRect(190, 12, 110, 16);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(tex).texture;
  tex.dispose();
  pmrem.dispose();
  return env;
}

function createParticleStyleTexture(style: ParticleStyle): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    if (style === 'snow') {
      const glow = ctx.createRadialGradient(32, 32, 2, 32, 32, 28);
      glow.addColorStop(0, 'rgba(255,255,255,0.95)');
      glow.addColorStop(0.45, 'rgba(255,255,255,0.35)');
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 64, 64);

      ctx.save();
      ctx.translate(32, 32);
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 22);
        ctx.moveTo(-4, 13);
        ctx.lineTo(0, 17);
        ctx.lineTo(4, 13);
        ctx.stroke();
      }
      ctx.restore();
    } else if (style === 'stars') {
      const glow = ctx.createRadialGradient(32, 32, 1, 32, 32, 28);
      glow.addColorStop(0, 'rgba(255,255,255,1)');
      glow.addColorStop(0.35, 'rgba(255,255,255,0.45)');
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 64, 64);

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(32, 6);
      ctx.quadraticCurveTo(34, 30, 58, 32);
      ctx.quadraticCurveTo(34, 34, 32, 58);
      ctx.quadraticCurveTo(30, 34, 6, 32);
      ctx.quadraticCurveTo(30, 30, 32, 6);
      ctx.closePath();
      ctx.fill();
    } else if (style === 'petals') {
      ctx.fillStyle = 'rgba(255,255,255,0.94)';
      ctx.save();
      ctx.translate(32, 32);
      ctx.rotate(-0.35);
      ctx.beginPath();
      ctx.moveTo(0, -22);
      ctx.bezierCurveTo(18, -14, 18, 14, 0, 22);
      ctx.bezierCurveTo(-18, 14, -18, -14, 0, -22);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (style === 'leaves') {
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.save();
      ctx.translate(32, 32);
      ctx.rotate(0.25);
      ctx.beginPath();
      ctx.moveTo(0, -23);
      ctx.quadraticCurveTo(15, -4, 0, 22);
      ctx.quadraticCurveTo(-15, -4, 0, -23);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (style === 'confetti') {
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.save();
      ctx.translate(32, 32);
      ctx.rotate(0.45);
      ctx.fillRect(-9, -16, 18, 32);
      ctx.restore();
    } else if (style === 'rain') {
      const grad = ctx.createLinearGradient(36, 8, 28, 56);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.32, 'rgba(255,255,255,0.68)');
      grad.addColorStop(0.84, 'rgba(255,255,255,0.96)');
      grad.addColorStop(1, 'rgba(255,255,255,0.18)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(36, 8);
      ctx.lineTo(28, 56);
      ctx.stroke();
    } else if (style === 'lanterns') {
      const glow = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
      glow.addColorStop(0, 'rgba(255,255,255,1)');
      glow.addColorStop(0.55, 'rgba(255,255,255,0.52)');
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 64, 64);

      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.roundRect(21, 16, 22, 28, 8);
      ctx.fill();
    } else {
      const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.45, 'rgba(255,255,255,0.68)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkyBackdropTexture(top: string, bottom: string, glow: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, top);
    grad.addColorStop(0.56, bottom);
    grad.addColorStop(0.76, glow);
    grad.addColorStop(1, bottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 16, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNoteSlipTexture(
  colorHex: string,
  moodHex: string,
  isGolden = false,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    if (isGolden) {
      const grad = ctx.createLinearGradient(0, 0, 128, 96);
      grad.addColorStop(0, '#fae29c');
      grad.addColorStop(0.5, '#d69d34');
      grad.addColorStop(1, '#f4cf6a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 96);

      ctx.strokeStyle = 'rgba(110, 72, 10, 0.55)';
      ctx.lineWidth = 3;
      ctx.strokeRect(6, 6, 116, 84);

      ctx.fillStyle = 'rgba(72, 46, 8, 0.34)';
    } else {
      ctx.fillStyle = colorHex;
      ctx.fillRect(0, 0, 128, 96);
      ctx.fillStyle = 'rgba(40, 35, 30, 0.16)';
    }

    ctx.fillRect(14, 24, 96, 3);
    ctx.fillRect(14, 38, 84, 3);
    ctx.fillRect(14, 52, 92, 3);
    ctx.fillRect(14, 66, 62, 3);

    ctx.fillStyle = isGolden ? '#8c2d19' : moodHex;
    ctx.beginPath();
    ctx.arc(104, 74, 9, 0, Math.PI * 2);
    ctx.fill();

    if (isGolden) {
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath();
      ctx.arc(101, 71, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface JarSceneCallbacks {
  onSelectEntry?: (entryId: string) => void;
  onHoverEntry?: (entryId: string | null, clientX: number, clientY: number) => void;
  onLidToggle?: (isOpen: boolean) => void;
  onExplosionFinished?: () => void;
}

export class JarScene {
  private container: HTMLElement;
  private callbacks: JarSceneCallbacks;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;

  private envTexture: THREE.Texture;
  private skyMesh: THREE.Mesh;
  private plinthGroup: THREE.Group;
  private dioramaRoot: THREE.Group;
  private activeDiorama: SeasonalDiorama | null = null;

  private jarRoot: THREE.Group;
  private glassGroup: THREE.Group;
  private glassMaterial: THREE.MeshPhysicalMaterial;
  private glassRimMaterial: THREE.ShaderMaterial;
  private lidGroup: THREE.Group;
  private tokensGroup: THREE.Group;
  private shardsGroup: THREE.Group;
  private lockCoreLight: THREE.PointLight;

  private keyLight: THREE.DirectionalLight;
  private fillLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private floorMesh: THREE.Mesh;

  private particles: THREE.Points | null = null;
  private particleState: ParticleFieldState | null = null;
  private currentAtmosphere: SeasonAtmosphere | null = null;

  private tokenRecords: TokenMeshRecord[] = [];
  private photoTextureCache = new Map<string, THREE.Texture>();
  private noteTextureCache = new Map<string, THREE.CanvasTexture>();
  private noteMaterialCache = new Map<string, THREE.MeshStandardMaterial>();
  private polaroidFrameMat = new THREE.MeshStandardMaterial({
    color: '#f8f5ef',
    roughness: 0.72,
    metalness: 0.02,
  });
  private goldenPolaroidFrameMat = new THREE.MeshStandardMaterial({
    color: '#e8bf5a',
    roughness: 0.26,
    metalness: 0.7,
    emissive: '#6e4b0c',
    emissiveIntensity: 0.22,
  });
  private hitProxyMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    colorWrite: false,
    depthWrite: false,
  });
  private glassShards: GlassShard[] = [];

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };
  private pointerDownEntryId: string | null = null;
  private hoveredEntryId: string | null = null;

  private lidOpen = false;
  private lidTargetY = 0;
  private lidTargetTilt = 0;
  private lidAutoCloseTimer: number | null = null;
  private explosionNotifyTimer: number | null = null;
  private selectTimer: number | null = null;

  private phase: YearEndPhase = 'active';
  private isExploded = false;
  private explosionAge = 0;
  private explosionStartedAt = 0;
  private explosionNotified = false;
  private reduceMotion = false;
  private secondsUntilNewYear = 999999;

  private frameId: number | null = null;
  private lastTime = performance.now();
  private resizeObserver: ResizeObserver;

  // Shared lightweight geometries
  private noteGeo = new THREE.BoxGeometry(0.42, 0.032, 0.28);
  private polaroidFrameGeo = new THREE.BoxGeometry(0.42, 0.48, 0.024);
  private polaroidPhotoGeo = new THREE.PlaneGeometry(0.35, 0.35);
  private hitProxyGeo = new THREE.BoxGeometry(0.58, 0.58, 0.34);

  constructor(container: HTMLElement, callbacks: JarSceneCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(300, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(width, height, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute(
      'aria-label',
      'Interactive 3D glass jar canvas. Drag to orbit, scroll to zoom, and click slips inside to inspect.',
    );
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2('#16161c', 0.032);
    this.envTexture = createStudioEnvironment(this.renderer);
    this.scene.environment = this.envTexture;

    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 120);
    this.camera.position.set(0.3, 2.95, 10.6);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.target.set(0, 1.95, 0);
    this.controls.minDistance = 4.6;
    this.controls.maxDistance = 16;
    this.controls.minPolarAngle = 0.22;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.enablePan = false;

    // Sky backdrop dome
    const skyGeo = new THREE.SphereGeometry(52, 32, 24);
    const skyMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyMesh);

    // Three-point studio lighting
    this.fillLight = new THREE.HemisphereLight('#fffdf8', '#6e7682', 0.95);
    this.scene.add(this.fillLight);

    this.keyLight = new THREE.DirectionalLight('#fff6e9', 1.8);
    this.keyLight.position.set(3.2, 9.8, 4.6);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 24;
    const d = 6.5;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight('#e8a378', 1.35);
    this.rimLight.position.set(-5.8, 5.4, -4.8);
    this.scene.add(this.rimLight);

    // Expansive seamless studio tabletop ground (blends into FogExp2 horizon)
    const floorGeo = new THREE.CircleGeometry(46, 64);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#221c20',
      roughness: 0.9,
      metalness: 0.04,
    });
    this.floorMesh = new THREE.Mesh(floorGeo, floorMat);
    this.floorMesh.position.y = -0.18;
    this.floorMesh.receiveShadow = true;
    this.scene.add(this.floorMesh);

    this.plinthGroup = this.buildPlinth();
    this.scene.add(this.plinthGroup);

    this.dioramaRoot = new THREE.Group();
    this.scene.add(this.dioramaRoot);

    this.jarRoot = new THREE.Group();
    this.scene.add(this.jarRoot);

    this.tokensGroup = new THREE.Group();
    this.jarRoot.add(this.tokensGroup);

    this.shardsGroup = new THREE.Group();
    this.jarRoot.add(this.shardsGroup);

    this.lockCoreLight = new THREE.PointLight('#f5c060', 0, 5.5);
    this.lockCoreLight.position.set(0, 2.0, 0);
    this.jarRoot.add(this.lockCoreLight);

    // Crystal-clear optical glass materials (no milky mipmapped transmission blur!)
    this.glassMaterial = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#f4faff'),
      transparent: true,
      opacity: 0.085,
      roughness: 0.012,
      metalness: 0.04,
      ior: 1.52,
      reflectivity: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.015,
      envMapIntensity: 1.75,
      side: THREE.FrontSide,
      depthWrite: false,
    });

    this.glassRimMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      uniforms: {
        uRimColor: { value: new THREE.Color('#eef7ff') },
      },
      vertexShader: `
        varying vec3 vNormalW;
        varying vec3 vViewDirW;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vNormalW = normalize(mat3(modelMatrix) * normal);
          vViewDirW = normalize(cameraPosition - worldPos.xyz);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uRimColor;
        varying vec3 vNormalW;
        varying vec3 vViewDirW;
        void main() {
          float ndotv = clamp(abs(dot(normalize(vNormalW), normalize(vViewDirW))), 0.0, 1.0);
          float fresnel = pow(1.0 - ndotv, 4.0);
          gl_FragColor = vec4(uRimColor, fresnel * 0.48);
        }
      `,
    });

    this.glassGroup = this.buildGlassJarGroup();
    this.jarRoot.add(this.glassGroup);

    this.lidGroup = this.buildLidAssembly();
    this.jarRoot.add(this.lidGroup);

    // Bind pointer interactions
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointercancel', this.handlePointerCancel);
    dom.addEventListener('pointerleave', this.handlePointerLeave);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.animate();
  }

  private buildPlinth(): THREE.Group {
    const group = new THREE.Group();
    const baseGeo = new THREE.CylinderGeometry(1.88, 1.98, 0.18, 56);
    const baseMat = new THREE.MeshStandardMaterial({
      color: '#262321',
      roughness: 0.58,
      metalness: 0.18,
    });
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.y = -0.09;
    base.receiveShadow = true;
    base.castShadow = true;
    group.add(base);

    const ringGeo = new THREE.TorusGeometry(1.74, 0.018, 12, 64);
    ringGeo.rotateX(Math.PI / 2);
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#c8a15e',
      roughness: 0.3,
      metalness: 0.85,
    });
    const ring = new THREE.Mesh(ringGeo, brassMat);
    ring.position.y = 0.005;
    group.add(ring);

    return group;
  }

  private buildGlassJarGroup(): THREE.Group {
    const group = new THREE.Group();
    // Open-ended profile from outer heel up to lip so no opaque bottom-center radial spoke artifacts appear
    const profile: THREE.Vector2[] = [
      new THREE.Vector2(1.42, 0.01),
      new THREE.Vector2(1.54, 0.08),
      new THREE.Vector2(1.58, 0.24),
      new THREE.Vector2(1.58, 3.38),
      new THREE.Vector2(1.52, 3.68),
      new THREE.Vector2(1.26, 3.92),
      new THREE.Vector2(1.08, 4.05),
      new THREE.Vector2(1.08, 4.30),
      new THREE.Vector2(1.16, 4.34),
      new THREE.Vector2(1.16, 4.41),
      new THREE.Vector2(1.02, 4.41),
    ];
    const geo = new THREE.LatheGeometry(profile, 64);

    // Primary clear specular glass shell
    const outerMesh = new THREE.Mesh(geo, this.glassMaterial);
    outerMesh.renderOrder = 4;
    group.add(outerMesh);

    // Fresnel edge highlight pass for unmistakable clear glass curvature
    const rimMesh = new THREE.Mesh(geo, this.glassRimMaterial);
    rimMesh.renderOrder = 5;
    group.add(rimMesh);

    // Thick polished glass heel & rim optical rings
    const heelGeo = new THREE.TorusGeometry(1.52, 0.045, 16, 64);
    heelGeo.rotateX(Math.PI / 2);
    const heelRing = new THREE.Mesh(heelGeo, this.glassRimMaterial);
    heelRing.position.y = 0.06;
    heelRing.renderOrder = 5;
    group.add(heelRing);

    const lipGeo = new THREE.TorusGeometry(1.12, 0.032, 14, 56);
    lipGeo.rotateX(Math.PI / 2);
    const lipRing = new THREE.Mesh(lipGeo, this.glassRimMaterial);
    lipRing.position.y = 4.37;
    lipRing.renderOrder = 5;
    group.add(lipRing);

    // Clear glass floor disc
    const basePuckGeo = new THREE.CylinderGeometry(1.44, 1.44, 0.08, 48);
    const basePuckMat = new THREE.MeshPhysicalMaterial({
      color: '#e6f4f8',
      transparent: true,
      opacity: 0.22,
      roughness: 0.04,
      metalness: 0.05,
      clearcoat: 1,
      depthWrite: false,
    });
    const basePuck = new THREE.Mesh(basePuckGeo, basePuckMat);
    basePuck.position.y = 0.045;
    basePuck.renderOrder = 3;
    group.add(basePuck);

    return group;
  }

  private buildLidAssembly(): THREE.Group {
    const group = new THREE.Group();
    group.position.set(0, 4.34, 0);

    const corkGeo = new THREE.CylinderGeometry(1.02, 0.94, 0.34, 48);
    const corkMat = new THREE.MeshStandardMaterial({
      color: '#b6895b',
      roughness: 0.88,
      metalness: 0.02,
    });
    const cork = new THREE.Mesh(corkGeo, corkMat);
    cork.position.y = -0.02;
    cork.castShadow = true;
    cork.userData.isLid = true;
    group.add(cork);

    const capGeo = new THREE.CylinderGeometry(1.18, 1.15, 0.16, 56);
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#c7a05e',
      roughness: 0.3,
      metalness: 0.85,
    });
    const cap = new THREE.Mesh(capGeo, brassMat);
    cap.position.y = 0.19;
    cap.castShadow = true;
    cap.userData.isLid = true;
    group.add(cap);

    const knobGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.14, 32);
    const knob = new THREE.Mesh(knobGeo, brassMat);
    knob.position.y = 0.32;
    knob.userData.isLid = true;
    group.add(knob);

    return group;
  }

  public setReduceMotion(reduce: boolean): void {
    this.reduceMotion = reduce;
    this.controls.enableDamping = !reduce;
  }

  public resetCamera(): void {
    this.camera.position.set(0.3, 2.95, 10.6);
    this.controls.target.set(0, 1.95, 0);
    this.controls.update();
  }

  public setCameraPreset(preset: 'front' | 'top' | 'detail'): void {
    if (preset === 'top') {
      this.camera.position.set(0, 7.1, 3.8);
      this.controls.target.set(0, 2.1, 0);
    } else if (preset === 'detail') {
      this.camera.position.set(2.8, 2.4, 5.2);
      this.controls.target.set(0, 1.9, 0);
    } else {
      this.resetCamera();
      return;
    }
    this.controls.update();
  }

  public toggleLid(forceState?: boolean): void {
    if (this.isExploded) return;
    this.lidOpen = forceState ?? !this.lidOpen;
    this.lidTargetY = this.lidOpen ? 0.95 : 0;
    this.lidTargetTilt = this.lidOpen ? 0.28 : 0;
    this.callbacks.onLidToggle?.(this.lidOpen);
  }

  public applyAtmosphere(atmosphere: SeasonAtmosphere): void {
    if (this.currentAtmosphere?.id === atmosphere.id) return;
    this.currentAtmosphere = atmosphere;

    const skyMat = this.skyMesh.material as THREE.MeshBasicMaterial;
    const prevMap = skyMat.map;
    skyMat.map = createSkyBackdropTexture(
      atmosphere.scene.skyTop,
      atmosphere.scene.skyBottom,
      atmosphere.scene.horizonGlow,
    );
    skyMat.needsUpdate = true;
    prevMap?.dispose();

    this.scene.fog = new THREE.FogExp2(atmosphere.scene.skyBottom, 0.032);
    this.keyLight.color.set(atmosphere.scene.keyLight);
    this.fillLight.color.set(atmosphere.scene.keyLight);
    this.fillLight.groundColor.set(atmosphere.scene.fillLight);
    this.fillLight.intensity = atmosphere.scene.ambientIntensity;
    this.rimLight.color.set(atmosphere.scene.rimLight);
    (this.floorMesh.material as THREE.MeshStandardMaterial).color.set(atmosphere.scene.floorTint);

    this.glassRimMaterial.uniforms.uRimColor.value.set(
      atmosphere.preferredSurface === 'dark' ? atmosphere.scene.keyLight : '#ffffff',
    );

    // Rebuild 3D seasonal diorama around the plinth
    if (this.activeDiorama) {
      this.dioramaRoot.remove(this.activeDiorama.group);
      this.activeDiorama.dispose();
      this.activeDiorama = null;
    }
    this.activeDiorama = buildSeasonalDiorama(atmosphere.id, -0.18);
    this.dioramaRoot.add(this.activeDiorama.group);

    this.rebuildParticles(atmosphere);
  }

  private clearParticles(): void {
    if (!this.particles) return;
    this.scene.remove(this.particles);
    this.particles.geometry.dispose();
    const mat = this.particles.material as THREE.PointsMaterial;
    mat.map?.dispose();
    mat.dispose();
    this.particles = null;
    this.particleState = null;
  }

  private rebuildParticles(atmosphere: SeasonAtmosphere): void {
    this.clearParticles();

    const state = createParticleFieldState(atmosphere);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(state.positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(state.colors, 3));

    const spriteTex = createParticleStyleTexture(atmosphere.scene.particleStyle);
    const mat = new THREE.PointsMaterial({
      size: getParticlePointSize(atmosphere.scene.particleStyle),
      map: spriteTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending:
        atmosphere.preferredSurface === 'dark' ? THREE.AdditiveBlending : THREE.NormalBlending,
    });

    this.particles = new THREE.Points(geo, mat);
    this.particleState = state;
    this.scene.add(this.particles);
  }

  public syncEntries(entries: JarEntry[], daysInYear: number, newlyAddedId?: string): void {
    for (const rec of this.tokenRecords) {
      this.tokensGroup.remove(rec.mesh);
    }
    this.tokenRecords = [];

    const sorted = entries
      .toSorted((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));

    const totalCount = sorted.length;
    const fillRatio = Math.min(1, totalCount / Math.max(1, daysInYear));
    const maxFillHeight = 0.25 + fillRatio * 3.35;

    for (let i = 0; i < totalCount; i++) {
      const entry = sorted[i];
      const seed = hashString(entry.id);
      const t = totalCount <= 1 ? 0 : i / Math.max(1, totalCount - 1);

      const yBase = 0.22 + t * Math.max(0.15, maxFillHeight - 0.22);
      const goldenAngle = i * 2.399963229728653;
      const radialNorm = Math.sqrt((i % 9 + 0.5) / 9);
      const radius = Math.min(1.16, 0.12 + radialNorm * 1.04);

      const settledPos = new THREE.Vector3(
        Math.cos(goldenAngle) * radius,
        Math.min(3.62, yBase + (seed - 0.5) * 0.08),
        Math.sin(goldenAngle) * radius,
      );

      const settledRot = new THREE.Euler(
        (seed - 0.5) * 0.45,
        goldenAngle + seed * 1.4,
        (hashString(entry.date) - 0.5) * 0.42,
      );

      const tokenGroup = this.createTokenMesh(entry, seed);
      const isDropping = Boolean(newlyAddedId && entry.id === newlyAddedId && !this.reduceMotion);

      if (this.isExploded) {
        const burstAngle = goldenAngle + 0.4;
        const burstRadius = 2.4 + (i % 7) * 0.42;
        tokenGroup.position.set(
          Math.cos(burstAngle) * burstRadius,
          0.9 + t * 3.4,
          Math.sin(burstAngle) * burstRadius,
        );
        tokenGroup.rotation.set(seed * 0.8, burstAngle + Math.PI / 2, (seed - 0.5) * 0.5);
      } else if (isDropping) {
        tokenGroup.position.set(settledPos.x * 0.25, 5.4, settledPos.z * 0.25);
        tokenGroup.rotation.copy(settledRot);
      } else {
        tokenGroup.position.copy(settledPos);
        tokenGroup.rotation.copy(settledRot);
      }

      this.tokensGroup.add(tokenGroup);
      this.tokenRecords.push({
        entryId: entry.id,
        mesh: tokenGroup,
        settledPos,
        settledRot,
        velocity: new THREE.Vector3(),
        angVel: new THREE.Vector3(),
        dropProgress: isDropping ? 0 : 1,
      });
    }

    if (newlyAddedId && !this.isExploded && !this.reduceMotion) {
      this.toggleLid(true);
      if (this.lidAutoCloseTimer !== null) window.clearTimeout(this.lidAutoCloseTimer);
      this.lidAutoCloseTimer = window.setTimeout(() => {
        this.toggleLid(false);
      }, 1150);
    }
  }

  private createTokenMesh(entry: JarEntry, seed: number): THREE.Group {
    const group = new THREE.Group();
    group.userData.entryId = entry.id;

    // Generous invisible hit proxy so hovering & clicking thin slips in 3D never misses
    const proxy = new THREE.Mesh(this.hitProxyGeo, this.hitProxyMat);
    proxy.userData.entryId = entry.id;
    group.add(proxy);

    const moodHex = MOOD_COLORS[entry.mood] ?? MOOD_COLORS.craft;

    if (entry.photo) {
      const frame = new THREE.Mesh(
        this.polaroidFrameGeo,
        entry.isGolden ? this.goldenPolaroidFrameMat : this.polaroidFrameMat,
      );
      frame.userData.entryId = entry.id;
      group.add(frame);

      let tex = this.photoTextureCache.get(entry.photo.id);
      if (!tex) {
        tex = new THREE.TextureLoader().load(entry.photo.thumbUrl);
        tex.colorSpace = THREE.SRGBColorSpace;
        this.photoTextureCache.set(entry.photo.id, tex);
      }

      const photoMat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.5,
        metalness: 0.02,
      });
      const frontPhoto = new THREE.Mesh(this.polaroidPhotoGeo, photoMat);
      frontPhoto.position.set(0, 0.032, 0.013);
      frontPhoto.userData.entryId = entry.id;
      group.add(frontPhoto);

      const backPhoto = new THREE.Mesh(this.polaroidPhotoGeo, photoMat);
      backPhoto.rotation.y = Math.PI;
      backPhoto.position.set(0, 0.032, -0.013);
      backPhoto.userData.entryId = entry.id;
      group.add(backPhoto);
    } else {
      const isGolden = Boolean(entry.isGolden);
      const tint = isGolden
        ? '#f2cb68'
        : PAPER_TINTS[Math.floor(seed * PAPER_TINTS.length) % PAPER_TINTS.length];
      const key = `${tint}-${moodHex}-${isGolden ? 'gold' : 'paper'}`;
      let noteTex = this.noteTextureCache.get(key);
      if (!noteTex) {
        noteTex = createNoteSlipTexture(tint, moodHex, isGolden);
        this.noteTextureCache.set(key, noteTex);
      }
      let noteMat = this.noteMaterialCache.get(key);
      if (!noteMat) {
        noteMat = new THREE.MeshStandardMaterial({
          map: noteTex,
          roughness: isGolden ? 0.26 : 0.82,
          metalness: isGolden ? 0.65 : 0.01,
          emissive: isGolden ? new THREE.Color('#7a5410') : new THREE.Color('#000000'),
          emissiveIntensity: isGolden ? 0.24 : 0,
        });
        this.noteMaterialCache.set(key, noteMat);
      }
      const slip = new THREE.Mesh(this.noteGeo, noteMat);
      slip.userData.entryId = entry.id;
      group.add(slip);
    }

    return group;
  }

  public setPhase(phase: YearEndPhase, secondsUntilNewYear: number): void {
    const prevPhase = this.phase;
    this.phase = phase;
    this.secondsUntilNewYear = secondsUntilNewYear;

    if (phase === 'exploded' && prevPhase !== 'exploded' && !this.isExploded) {
      this.triggerExplosion();
    } else if (phase !== 'exploded' && this.isExploded) {
      this.resetIntactJar();
    }
  }

  public triggerExplosion(): void {
    if (this.isExploded) return;
    this.isExploded = true;
    this.explosionAge = 0;
    this.explosionStartedAt = performance.now();
    this.explosionNotified = false;
    this.glassGroup.visible = false;
    this.lockCoreLight.intensity = 3.5;

    this.clearShards();

    const shardGeo = new THREE.ConeGeometry(0.28, 0.56, 4);
    for (let i = 0; i < 32; i++) {
      const angle = (i / 32) * Math.PI * 2 + hashString(`sh-${i}`) * 0.4;
      const y = 0.4 + (i % 5) * 0.72;
      const r = 1.48;
      const shard = new THREE.Mesh(shardGeo, this.glassMaterial);
      shard.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
      shard.rotation.set(i * 0.7, angle, i * 0.35);

      const speed = 3.2 + hashString(`sp-${i}`) * 4.4;
      const velocity = new THREE.Vector3(
        Math.cos(angle) * speed,
        1.8 + hashString(`vy-${i}`) * 3.8,
        Math.sin(angle) * speed,
      );
      const angVel = new THREE.Vector3(
        (hashString(`ax-${i}`) - 0.5) * 9,
        (hashString(`ay-${i}`) - 0.5) * 9,
        (hashString(`az-${i}`) - 0.5) * 9,
      );

      this.shardsGroup.add(shard);
      this.glassShards.push({ mesh: shard, velocity, angVel });
    }

    for (let i = 0; i < this.tokenRecords.length; i++) {
      const rec = this.tokenRecords[i];
      const angle = i * 2.399963 + 0.5;
      const speed = 1.6 + (i % 5) * 0.55;
      rec.velocity.set(
        Math.cos(angle) * speed,
        1.2 + hashString(`tv-${i}`) * 2.4,
        Math.sin(angle) * speed,
      );
      rec.angVel.set(
        (hashString(`rx-${i}`) - 0.5) * 3.5,
        (hashString(`ry-${i}`) - 0.5) * 3.5,
        (hashString(`rz-${i}`) - 0.5) * 3.5,
      );
    }

    if (this.reduceMotion) {
      for (const s of this.glassShards) s.mesh.visible = false;
      this.lidGroup.visible = false;
      this.explosionAge = 3.0;
      this.explosionNotified = true;
      this.callbacks.onExplosionFinished?.();
    } else {
      if (this.explosionNotifyTimer !== null) window.clearTimeout(this.explosionNotifyTimer);
      this.explosionNotifyTimer = window.setTimeout(() => {
        if (!this.explosionNotified) {
          this.explosionNotified = true;
          this.callbacks.onExplosionFinished?.();
        }
      }, 2400);
    }
  }

  public resetIntactJar(): void {
    this.isExploded = false;
    this.explosionAge = 0;
    this.explosionNotified = false;
    this.glassGroup.visible = true;
    this.lidGroup.visible = true;
    this.lidGroup.position.set(0, 4.34, 0);
    this.lidGroup.rotation.set(0, 0, 0);
    this.lidOpen = false;
    this.lidTargetY = 0;
    this.lidTargetTilt = 0;
    this.lockCoreLight.intensity = 0;
    this.jarRoot.position.set(0, 0, 0);
    this.clearShards();

    for (const rec of this.tokenRecords) {
      rec.mesh.position.copy(rec.settledPos);
      rec.mesh.rotation.copy(rec.settledRot);
      rec.velocity.set(0, 0, 0);
      rec.angVel.set(0, 0, 0);
      rec.dropProgress = 1;
    }
  }

  private clearShards(): void {
    for (const s of this.glassShards) {
      this.shardsGroup.remove(s.mesh);
    }
    if (this.glassShards[0]) {
      this.glassShards[0].mesh.geometry.dispose();
    }
    this.glassShards = [];
  }

  private updatePointer(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private findEntryIdOnAncestor(obj: THREE.Object3D | null): string | null {
    let curr: THREE.Object3D | null = obj;
    while (curr) {
      if (typeof curr.userData.entryId === 'string') {
        return curr.userData.entryId;
      }
      curr = curr.parent;
    }
    return null;
  }

  private pickTokenOrLid(): { entryId: string | null; isLid: boolean } {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const tokenHits = this.raycaster.intersectObjects(this.tokensGroup.children, true);
    for (const hit of tokenHits) {
      const entryId = this.findEntryIdOnAncestor(hit.object);
      if (entryId) return { entryId, isLid: false };
    }
    if (!this.isExploded) {
      const lidHits = this.raycaster.intersectObjects(this.lidGroup.children, true);
      if (lidHits.length > 0) return { entryId: null, isLid: true };
    }
    return { entryId: null, isLid: false };
  }

  private handlePointerDown = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.updatePointer(e);
    this.pointerDownEntryId = this.pickTokenOrLid().entryId ?? this.hoveredEntryId;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    this.updatePointer(e);
    const { entryId, isLid } = this.pickTokenOrLid();
    this.renderer.domElement.style.cursor = entryId || isLid ? 'pointer' : 'grab';

    if (entryId !== this.hoveredEntryId) {
      this.hoveredEntryId = entryId;
    }
    this.callbacks.onHoverEntry?.(entryId, e.clientX, e.clientY);
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (isOrbitDrag(this.pointerDownPos, { x: e.clientX, y: e.clientY })) {
      this.pointerDownEntryId = null;
      this.handlePointerMove(e);
      return; // Was an orbit drag
    }

    this.updatePointer(e);
    const { entryId, isLid } = this.pickTokenOrLid();
    const resolvedEntryId = resolveClickedToken(entryId, this.pointerDownEntryId, this.hoveredEntryId);
    this.pointerDownEntryId = null;

    if (resolvedEntryId) {
      if (this.hoveredEntryId !== null) {
        this.hoveredEntryId = null;
        this.callbacks.onHoverEntry?.(null, 0, 0);
      }
      this.selectTimer = scheduleSelectionAfterClick(
        window.setTimeout.bind(window),
        window.clearTimeout.bind(window),
        this.selectTimer,
        () => {
          this.selectTimer = null;
          this.callbacks.onSelectEntry?.(resolvedEntryId);
        },
      );
    } else if (isLid) {
      this.toggleLid();
    }
  };

  private handlePointerCancel = (): void => {
    this.pointerDownEntryId = null;
    this.handlePointerLeave();
  };

  private handlePointerLeave = (): void => {
    if (this.hoveredEntryId !== null) {
      this.hoveredEntryId = null;
      this.callbacks.onHoverEntry?.(null, 0, 0);
    }
  };

  private handleResize(): void {
    const w = Math.max(240, this.container.clientWidth);
    const h = Math.max(240, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private animate = (): void => {
    this.frameId = requestAnimationFrame(this.animate);
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const t = now * 0.001;

    this.controls.update();

    if (!this.reduceMotion) {
      this.activeDiorama?.update(t);
    }

    if (!this.isExploded) {
      const targetY = 4.34 + this.lidTargetY;
      this.lidGroup.position.y += (targetY - this.lidGroup.position.y) * Math.min(1, dt * 8);
      this.lidGroup.position.x += ((this.lidOpen ? 0.45 : 0) - this.lidGroup.position.x) * Math.min(1, dt * 7);
      this.lidGroup.rotation.z += (this.lidTargetTilt - this.lidGroup.rotation.z) * Math.min(1, dt * 8);
    }

    if (this.phase === 'countdown-lock' && !this.isExploded) {
      const urgency = 1 - Math.min(1, this.secondsUntilNewYear / 600);
      const pulseSpeed = 2.5 + urgency * 7.5;
      this.lockCoreLight.intensity = 1.1 + urgency * 2.2 + Math.sin(t * pulseSpeed) * 0.55;
      if (!this.reduceMotion && this.secondsUntilNewYear <= 15) {
        const shake = (1 - this.secondsUntilNewYear / 15) * 0.032;
        this.jarRoot.position.x = Math.sin(t * 48) * shake;
        this.jarRoot.position.z = Math.cos(t * 42) * shake;
      } else {
        this.jarRoot.position.set(0, 0, 0);
      }
    } else if (!this.isExploded) {
      this.lockCoreLight.intensity *= Math.max(0, 1 - dt * 5);
      this.jarRoot.position.set(0, 0, 0);
    }

    if (!this.isExploded) {
      for (const rec of this.tokenRecords) {
        if (rec.dropProgress < 1) {
          rec.dropProgress = Math.min(1, rec.dropProgress + dt * 1.45);
          const ease = 1 - Math.pow(1 - rec.dropProgress, 3);
          const startY = 5.4;
          rec.mesh.position.x = THREE.MathUtils.lerp(rec.settledPos.x * 0.25, rec.settledPos.x, ease);
          rec.mesh.position.z = THREE.MathUtils.lerp(rec.settledPos.z * 0.25, rec.settledPos.z, ease);
          rec.mesh.position.y = THREE.MathUtils.lerp(startY, rec.settledPos.y, ease);
        }
        const targetScale = rec.entryId === this.hoveredEntryId ? 1.18 : 1.0;
        rec.mesh.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), Math.min(1, dt * 12));
      }
    } else if (!this.reduceMotion) {
      this.explosionAge += dt;

      this.lidGroup.position.y += dt * 7.5;
      this.lidGroup.rotation.x += dt * 3.2;
      this.lidGroup.rotation.z += dt * 2.1;
      if (this.lidGroup.position.y > 16) this.lidGroup.visible = false;

      for (const s of this.glassShards) {
        s.velocity.y -= 9.5 * dt;
        s.mesh.position.addScaledVector(s.velocity, dt);
        s.mesh.rotation.x += s.angVel.x * dt;
        s.mesh.rotation.y += s.angVel.y * dt;
        s.mesh.rotation.z += s.angVel.z * dt;
        if (s.mesh.position.y < -0.1) {
          s.mesh.position.y = -0.1;
          s.velocity.multiplyScalar(0.5);
          s.velocity.y = 0;
          s.angVel.multiplyScalar(0.4);
        }
      }

      for (let i = 0; i < this.tokenRecords.length; i++) {
        const rec = this.tokenRecords[i];
        if (this.explosionAge < 1.1) {
          rec.velocity.multiplyScalar(Math.max(0, 1 - dt * 1.45));
          rec.mesh.position.addScaledVector(rec.velocity, dt);
          rec.mesh.rotation.x += rec.angVel.x * dt * 0.35;
          rec.mesh.rotation.y += rec.angVel.y * dt * 0.35;
        } else {
          rec.mesh.position.y += Math.sin(t * 1.4 + i) * 0.0022;
        }
        const targetScale = rec.entryId === this.hoveredEntryId ? 1.24 : 1.0;
        rec.mesh.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), Math.min(1, dt * 12));
      }

      if (performance.now() - this.explosionStartedAt >= 2300 && !this.explosionNotified) {
        this.explosionNotified = true;
        this.callbacks.onExplosionFinished?.();
      }
    }

    if (this.particles && this.particleState && !this.reduceMotion && this.currentAtmosphere) {
      const posAttr = this.particles.geometry.getAttribute('position') as THREE.BufferAttribute;
      stepParticleField(this.particleState, {
        style: this.currentAtmosphere.scene.particleStyle,
        dt,
        elapsedSec: t,
        phase: this.phase,
        secondsUntilNewYear: this.secondsUntilNewYear,
      });
      posAttr.needsUpdate = true;
    }

    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    if (this.frameId !== null) cancelAnimationFrame(this.frameId);
    if (this.lidAutoCloseTimer !== null) window.clearTimeout(this.lidAutoCloseTimer);
    if (this.explosionNotifyTimer !== null) window.clearTimeout(this.explosionNotifyTimer);
    if (this.selectTimer !== null) window.clearTimeout(this.selectTimer);
    this.resizeObserver.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointercancel', this.handlePointerCancel);
    dom.removeEventListener('pointerleave', this.handlePointerLeave);

    this.controls.dispose();
    this.noteGeo.dispose();
    this.polaroidFrameGeo.dispose();
    this.polaroidPhotoGeo.dispose();
    this.hitProxyGeo.dispose();
    this.envTexture.dispose();
    this.clearParticles();
    this.activeDiorama?.dispose();
    for (const t of this.photoTextureCache.values()) t.dispose();
    for (const t of this.noteTextureCache.values()) t.dispose();
    for (const m of this.noteMaterialCache.values()) m.dispose();
    this.polaroidFrameMat.dispose();
    this.goldenPolaroidFrameMat.dispose();
    this.hitProxyMat.dispose();
    this.glassMaterial.dispose();
    this.glassRimMaterial.dispose();
    this.clearShards();

    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
