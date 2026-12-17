import * as THREE from 'three';
import type { SeasonAtmosphere, YearEndPhase } from '../types/jar';

export type ParticleStyle = SeasonAtmosphere['scene']['particleStyle'];

export interface ParticleFieldState {
  positions: Float32Array;
  colors: Float32Array;
  speeds: Float32Array;
  phases: Float32Array;
  radii: Float32Array;
  angles: Float32Array;
  baseY: Float32Array;
}

export interface ParticleStepOptions {
  style: ParticleStyle;
  dt: number;
  elapsedSec: number;
  phase?: YearEndPhase;
  secondsUntilNewYear?: number;
}

const TWO_PI = Math.PI * 2;
// Outer glass jar radius is 1.58 and plinth radius is 1.98; keep particles clearly outside both.
const MIN_JAR_CLEARANCE_RADIUS = 2.25;

/**
 * Deterministic FNV-1a hash normalized to [0, 1].
 */
export function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

/**
 * Returns point sprite size tuned for each seasonal particle style.
 */
export function getParticlePointSize(style: ParticleStyle): number {
  if (style === 'lanterns') return 0.28;
  if (style === 'rain') return 0.22;
  if (style === 'leaves' || style === 'petals') return 0.17;
  if (style === 'stars') return 0.16;
  return 0.14;
}

/**
 * Initializes deterministic particle positions, colors, and polar orbit parameters centered on the jar.
 */
export function createParticleFieldState(atmosphere: SeasonAtmosphere): ParticleFieldState {
  const { particleCount: count, particleStyle: style, particleColor, particleSecondary } =
    atmosphere.scene;

  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  const phases = new Float32Array(count);
  const radii = new Float32Array(count);
  const angles = new Float32Array(count);
  const baseY = new Float32Array(count);

  const c1 = new THREE.Color(particleColor);
  const c2 = new THREE.Color(particleSecondary);

  for (let i = 0; i < count; i++) {
    const angle = (i / Math.max(1, count)) * TWO_PI + hashString(`p-${i}`) * 0.7;
    const rHash = hashString(`r-${i}`);
    const radius =
      style === 'stars'
        ? MIN_JAR_CLEARANCE_RADIUS + Math.pow(rHash, 1.3) * 6.35
        : 2.3 + rHash * 6.7;
    const y =
      style === 'stars'
        ? 0.3 + hashString(`y-${i}`) * 5.5
        : 0.2 + hashString(`y-${i}`) * 8.0;

    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(angle) * radius;

    const mix = hashString(`c-${i}`) > 0.5 ? c1 : c2;
    colors[i * 3] = mix.r;
    colors[i * 3 + 1] = mix.g;
    colors[i * 3 + 2] = mix.b;

    speeds[i] = 0.28 + hashString(`s-${i}`) * 0.55;
    phases[i] = hashString(`ph-${i}`) * TWO_PI;
    radii[i] = radius;
    angles[i] = ((angle % TWO_PI) + TWO_PI) % TWO_PI;
    baseY[i] = y;
  }

  return { positions, colors, speeds, phases, radii, angles, baseY };
}

/**
 * Advances ambient particles by one frame; 'stars' orbit around the jar's vertical axis.
 */
export function stepParticleField(state: ParticleFieldState, options: ParticleStepOptions): void {
  const { style, dt, elapsedSec, phase, secondsUntilNewYear } = options;
  if (dt <= 0) return;

  const { positions, speeds, phases, radii, angles, baseY } = state;
  const count = speeds.length;

  const urgency =
    phase === 'countdown-lock'
      ? 1 - Math.min(1, Math.max(0, secondsUntilNewYear ?? 600) / 600)
      : 0;
  const starSpeedBoost = 1 + urgency * 0.85;

  for (let i = 0; i < count; i++) {
    const idx = i * 3;
    const spd = speeds[i];
    const ph = phases[i];

    if (style === 'stars') {
      const r = radii[i];
      const angularSpeed =
        ((0.28 + spd * 0.52) / Math.pow(Math.max(2.2, r) / 2.8, 0.55)) * starSpeedBoost;
      const nextAngle = (((angles[i] - angularSpeed * dt) % TWO_PI) + TWO_PI) % TWO_PI;
      angles[i] = nextAngle;

      positions[idx] = Math.cos(nextAngle) * r;
      positions[idx + 1] = Math.max(0.15, baseY[i] + Math.sin(elapsedSec * 1.15 + ph) * 0.18);
      positions[idx + 2] = Math.sin(nextAngle) * r;
    } else if (style === 'lanterns' || style === 'embers') {
      positions[idx + 1] += spd * dt * 0.9;
      positions[idx] += Math.sin(elapsedSec * 0.9 + ph) * dt * 0.22;
      if (positions[idx + 1] > 8.2) positions[idx + 1] = 0.2;
    } else if (style === 'rain') {
      positions[idx + 1] -= (2.5 + spd * 2.0) * dt;
      positions[idx] -= (0.28 + spd * 0.12) * dt;
      if (positions[idx + 1] < 0.0) {
        positions[idx + 1] = 8.0;
        positions[idx] = Math.cos(angles[i]) * radii[i];
      }
    } else {
      positions[idx + 1] -= spd * dt * 0.85;
      positions[idx] += Math.sin(elapsedSec * 1.1 + ph) * dt * 0.32;
      if (positions[idx + 1] < 0.0) positions[idx + 1] = 8.0;
    }
  }
}
