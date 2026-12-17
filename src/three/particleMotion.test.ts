import { describe, expect, it } from 'vitest';
import { getAtmosphereById } from '../calendar/worldEvents';
import { createParticleFieldState, stepParticleField } from './particleMotion';

describe('particleMotion New Year Eve Finale and seasonal particles', () => {
  it('spawns New Year Eve Finale stars cleanly outside the jar around (0, 0)', () => {
    const nye = getAtmosphereById('event-nye');
    expect(nye).toBeDefined();
    expect(nye!.scene.particleStyle).toBe('stars');

    const state = createParticleFieldState(nye!);
    const count = nye!.scene.particleCount;
    expect(state.positions.length).toBe(count * 3);

    for (let i = 0; i < count; i++) {
      const x = state.positions[i * 3];
      const y = state.positions[i * 3 + 1];
      const z = state.positions[i * 3 + 2];
      const radialDist = Math.hypot(x, z);
      // Jar outer radius is 1.58 and plinth radius is 1.98
      expect(radialDist).toBeGreaterThanOrEqual(2.24);
      expect(y).toBeGreaterThanOrEqual(0.3);
      expect(y).toBeLessThanOrEqual(5.8);
    }
  });

  it('spins New Year Eve Finale star particles continuously around the jar without radial drift', () => {
    const nye = getAtmosphereById('event-nye')!;
    const state = createParticleFieldState(nye);
    const count = nye.scene.particleCount;

    const initialPositions = new Float32Array(state.positions);
    const initialRadii = Array.from({ length: count }, (_, i) =>
      Math.hypot(initialPositions[i * 3], initialPositions[i * 3 + 2]),
    );
    const initialAngles = Array.from({ length: count }, (_, i) =>
      Math.atan2(initialPositions[i * 3 + 2], initialPositions[i * 3]),
    );

    // Simulate 1.5 seconds at ~60fps (90 frames)
    const dt = 1 / 60;
    for (let frame = 1; frame <= 90; frame++) {
      stepParticleField(state, {
        style: 'stars',
        dt,
        elapsedSec: frame * dt,
        phase: 'active',
      });
    }

    for (let i = 0; i < count; i++) {
      const x = state.positions[i * 3];
      const y = state.positions[i * 3 + 1];
      const z = state.positions[i * 3 + 2];
      expect(Number.isFinite(x)).toBe(true);
      expect(Number.isFinite(y)).toBe(true);
      expect(Number.isFinite(z)).toBe(true);

      const newRadius = Math.hypot(x, z);
      expect(newRadius).toBeCloseTo(initialRadii[i], 4);
      expect(newRadius).toBeGreaterThan(2.0);

      const dx = x - initialPositions[i * 3];
      const dz = z - initialPositions[i * 3 + 2];
      expect(Math.hypot(dx, dz)).toBeGreaterThan(0.5);

      const newAngle = Math.atan2(z, x);
      const angularDiff = Math.abs(Math.atan2(Math.sin(newAngle - initialAngles[i]), Math.cos(newAngle - initialAngles[i])));
      expect(angularDiff).toBeGreaterThan(0.3);
    }
  });

  it('spins stars faster near midnight during countdown-lock', () => {
    const nye = getAtmosphereById('event-nye')!;
    const calmState = createParticleFieldState(nye);
    const urgentState = createParticleFieldState(nye);

    const angleBefore = calmState.angles[0];
    stepParticleField(calmState, {
      style: 'stars',
      dt: 0.05,
      elapsedSec: 1.0,
      phase: 'active',
    });
    stepParticleField(urgentState, {
      style: 'stars',
      dt: 0.05,
      elapsedSec: 1.0,
      phase: 'countdown-lock',
      secondsUntilNewYear: 5,
    });

    const calmDelta = Math.abs(Math.sin(calmState.angles[0] - angleBefore));
    const urgentDelta = Math.abs(Math.sin(urgentState.angles[0] - angleBefore));
    expect(urgentDelta).toBeGreaterThan(calmDelta * 1.5);
  });

  it('keeps falling and rising particle styles working properly', () => {
    const snow = getAtmosphereById('event-christmas')!;
    const snowState = createParticleFieldState(snow);
    const snowY0 = snowState.positions[1];
    stepParticleField(snowState, { style: 'snow', dt: 0.5, elapsedSec: 0.5 });
    expect(snowState.positions[1]).toBeLessThan(snowY0);

    const lanterns = getAtmosphereById('event-lunar-new-year')!;
    const lanternState = createParticleFieldState(lanterns);
    const lanternY0 = lanternState.positions[1];
    stepParticleField(lanternState, { style: 'lanterns', dt: 0.5, elapsedSec: 0.5 });
    expect(lanternState.positions[1]).toBeGreaterThan(lanternY0);

    const april = getAtmosphereById('month-04')!;
    expect(april.scene.particleStyle).toBe('rain');
    const rainState = createParticleFieldState(april);
    const rainY0 = rainState.positions[1];
    stepParticleField(rainState, { style: 'rain', dt: 0.2, elapsedSec: 0.2 });
    expect(rainState.positions[1]).toBeLessThan(rainY0);
    expect(Number.isFinite(rainState.positions[0])).toBe(true);
  });
});
