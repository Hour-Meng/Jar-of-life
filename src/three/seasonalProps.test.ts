import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MONTHLY_BASELINES, WORLD_EVENTS } from '../calendar/worldEvents';
import { buildSeasonalDiorama } from './seasonalProps';

function createMockCanvas2dContext() {
  const gradientStub = { addColorStop: () => undefined };
  const noop = () => undefined;
  return new Proxy(
    {
      canvas: { width: 512, height: 512 },
      createLinearGradient: () => gradientStub,
      createRadialGradient: () => gradientStub,
      createPattern: () => ({}),
      measureText: () => ({ width: 24 }),
      getImageData: (_x: number, _y: number, w = 1, h = 1) => ({
        data: new Uint8ClampedArray(w * h * 4),
        width: w,
        height: h,
      }),
    } as Record<string, unknown>,
    {
      get(target, prop: string) {
        if (prop in target) return target[prop];
        return noop;
      },
      set(target, prop: string, value: unknown) {
        target[prop] = value;
        return true;
      },
    },
  );
}

describe('buildSeasonalDiorama', () => {
  const originalDocument = globalThis.document;

  beforeAll(() => {
    (globalThis as unknown as { document: unknown }).document = {
      createElement: (tag: string) => {
        if (tag === 'canvas') {
          return {
            width: 512,
            height: 512,
            getContext: () => createMockCanvas2dContext(),
          };
        }
        return {};
      },
    };
  });

  afterAll(() => {
    (globalThis as unknown as { document: unknown }).document = originalDocument;
  });

  it('constructs, animates, and disposes every special world event diorama cleanly', () => {
    for (const event of WORLD_EVENTS) {
      const diorama = buildSeasonalDiorama(event.id, -0.18);
      expect(diorama.group).toBeInstanceOf(THREE.Group);
      expect(diorama.group.children.length).toBeGreaterThanOrEqual(4);

      for (const t of [0, 1.25, 4.75]) {
        diorama.update(t);
      }

      diorama.group.traverse((obj) => {
        expect(Number.isFinite(obj.position.x)).toBe(true);
        expect(Number.isFinite(obj.position.y)).toBe(true);
        expect(Number.isFinite(obj.position.z)).toBe(true);
        expect(Number.isFinite(obj.scale.x)).toBe(true);
        expect(Number.isFinite(obj.scale.y)).toBe(true);
        expect(Number.isFinite(obj.scale.z)).toBe(true);
      });

      expect(() => diorama.dispose()).not.toThrow();
    }
  });

  it('constructs, animates, and disposes all 12 monthly baseline dioramas cleanly with full population', () => {
    for (const month of MONTHLY_BASELINES) {
      const diorama = buildSeasonalDiorama(month.id, -0.18);
      expect(diorama.group).toBeInstanceOf(THREE.Group);
      expect(diorama.group.children.length).toBeGreaterThanOrEqual(12);

      for (const t of [0, 1.25, 4.75]) {
        diorama.update(t);
      }

      let pointLightCount = 0;
      diorama.group.traverse((obj) => {
        expect(Number.isFinite(obj.position.x)).toBe(true);
        expect(Number.isFinite(obj.position.y)).toBe(true);
        expect(Number.isFinite(obj.position.z)).toBe(true);
        expect(Number.isFinite(obj.scale.x)).toBe(true);
        expect(Number.isFinite(obj.scale.y)).toBe(true);
        expect(Number.isFinite(obj.scale.z)).toBe(true);
        if (obj instanceof THREE.PointLight) {
          pointLightCount++;
        }
        if (obj instanceof THREE.InstancedMesh) {
          const arr = obj.instanceMatrix.array;
          for (let i = 0; i < arr.length; i++) {
            expect(Number.isFinite(arr[i])).toBe(true);
          }
        }
      });

      expect(pointLightCount).toBeLessThanOrEqual(2);
      expect(() => diorama.dispose()).not.toThrow();
    }
  });
});
