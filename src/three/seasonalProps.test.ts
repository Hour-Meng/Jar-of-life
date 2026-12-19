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

  it('orders ground stages, water surfaces, overlays, and creek normals safely across all seasons', () => {
    const WATER_SURFACE_NAMES = new Set([
      'diorama-water-pool',
      'july-bay-water',
      'april-catch-basin-water',
      'may-birdbath-water',
    ]);
    const WATER_OVERLAY_NAMES = new Set([
      'april-puddle-ripples',
      'mid-autumn-moon-shimmer',
      'january-pond-ice-cracks',
    ]);
    const HORIZONTAL_SURFACE_NAMES = new Set([
      ...WATER_SURFACE_NAMES,
      ...WATER_OVERLAY_NAMES,
      'tanabata-celestial-stream',
      'hanami-reflection-pond',
      'october-pebble-creek',
    ]);

    const seenWaterOrStream = new Set<string>();
    const allPresets = [...WORLD_EVENTS, ...MONTHLY_BASELINES];

    for (const preset of allPresets) {
      const floorY = -0.18;
      const diorama = buildSeasonalDiorama(preset.id, floorY);

      let groundStage: THREE.Mesh | null = null;
      const meshes: THREE.Mesh[] = [];
      diorama.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          meshes.push(obj);
          if (obj.name === 'diorama-ground-stage') {
            groundStage = obj;
          }
        }
      });

      expect(groundStage, `${preset.id} should include ground stage`).not.toBeNull();
      const stage = groundStage!;
      const stageMat = stage.material as THREE.Material;
      expect(stageMat.transparent).toBe(true);
      expect(stageMat.depthWrite).toBe(false);
      expect(stage.renderOrder).toBeLessThan(0);

      for (const mesh of meshes) {
        if (mesh === stage) continue;
        const mat = mesh.material as THREE.Material;

        if (WATER_SURFACE_NAMES.has(mesh.name)) {
          seenWaterOrStream.add(preset.id);
          expect(mat.depthWrite, `${preset.id}:${mesh.name}`).toBe(false);
          expect(mesh.renderOrder, `${preset.id}:${mesh.name}`).toBeGreaterThan(stage.renderOrder);
          expect(mesh.renderOrder, `${preset.id}:${mesh.name}`).toBeLessThan(0);
        }

        if (WATER_OVERLAY_NAMES.has(mesh.name)) {
          seenWaterOrStream.add(preset.id);
          expect(mat.depthWrite, `${preset.id}:${mesh.name}`).toBe(false);
          expect(mesh.renderOrder, `${preset.id}:${mesh.name}`).toBeGreaterThan(-4);
          expect(mesh.renderOrder, `${preset.id}:${mesh.name}`).toBeLessThan(0);
        }

        mesh.updateWorldMatrix(true, false);
        const worldQuat = new THREE.Quaternion();
        const worldPos = new THREE.Vector3();
        const worldScale = new THREE.Vector3();
        mesh.matrixWorld.decompose(worldPos, worldQuat, worldScale);

        if (HORIZONTAL_SURFACE_NAMES.has(mesh.name)) {
          seenWaterOrStream.add(preset.id);
          const normalAttr = mesh.geometry.getAttribute('normal');
          expect(normalAttr, `${preset.id}:${mesh.name} normals`).toBeDefined();
          const n = new THREE.Vector3();
          for (let i = 0; i < normalAttr.count; i++) {
            n.fromBufferAttribute(normalAttr, i).applyQuaternion(worldQuat).normalize();
            expect(n.y, `${preset.id}:${mesh.name} world normal.y`).toBeGreaterThan(0.9);
          }
        }

        // Any ground-hugging transparent mesh must draw after the transparent ground stage
        if (!Array.isArray(mat) && mat.transparent) {
          if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
          const localBox = mesh.geometry.boundingBox;
          if (localBox) {
            const worldBox = localBox.clone().applyMatrix4(mesh.matrixWorld);
            if (worldBox.min.y >= floorY - 0.05 && worldBox.max.y <= floorY + 0.08) {
              expect(
                mesh.renderOrder,
                `${preset.id}:${mesh.name || 'transparent-floor-mesh'}`,
              ).toBeGreaterThan(stage.renderOrder);
            }
          }
        }
      }

      if (preset.id === 'month-07') {
        const bayMesh = meshes.find((m) => m.name === 'july-bay-water');
        expect(bayMesh).toBeDefined();
        const bayMat = bayMesh!.material as THREE.ShaderMaterial;
        expect(bayMat.fragmentShader).toContain('uEdge');
      }

      diorama.dispose();
    }

    // Verify every season known to feature outdoor/vessel water or creek geometry was checked
    for (const expectedId of [
      'event-mid-autumn',
      'event-tanabata',
      'event-hanami',
      'month-01',
      'month-02',
      'month-04',
      'month-05',
      'month-07',
      'month-10',
      'month-11',
    ]) {
      expect(seenWaterOrStream.has(expectedId), expectedId).toBe(true);
    }
  });
});
