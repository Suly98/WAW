import * as THREE from 'three';
import { GEO } from '../geometry/batch';

/** GLB furniture library: each mesh in a model is named after its material slot. */
export const MODEL_NAMES = ['sofa_scandi', 'sofa_luxury', 'sofa_family', 'chair_scandi', 'chair_luxury', 'chair_family', 'bedding', 'lamp_pendant', 'lamp_table', 'vase', 'bowl', 'pot', 'wc', 'basin_bowl'] as const;
export interface ModelPart { geo: string; mat: string }
export const MODELS: Record<string, ModelPart[]> = {};

/** Scanned models (Poly Haven, CC0) that keep their own textured materials. */
export const SCANNED = ['modern_arm_chair_01', 'mid_century_lounge_chair', 'modern_coffee_table_01', 'modern_coffee_table_02', 'coffee_table_round_01', 'side_table_01', 'modern_wooden_cabinet',
  'potted_plant_01', 'potted_plant_02', 'modern_ceiling_lamp_01', 'throw_pillows_01', 'ceramic_vase_01', 'ceramic_vase_02', 'brass_vase_01', 'wicker_basket_01', 'Ottoman_01', 'exterior_aircon_unit'] as const;

let loading: Promise<void> | null = null;
/** Loads every model once (browser only). Resolves even if a file is missing. */
export function loadModels(adopt?: (key: string, m: THREE.Material) => void, base = '/models/'): Promise<void> {
  if (loading) return loading;
  loading = (async () => {
    const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
    const loader = new GLTFLoader();
    await Promise.all(MODEL_NAMES.map(name => new Promise<void>(res => {
      loader.load(base + name + '.glb', gltf => {
        const parts: ModelPart[] = [];
        gltf.scene.updateMatrixWorld(true);
        gltf.scene.traverse(o => {
          const m = o as THREE.Mesh; if (!m.isMesh) return;
          const g = m.geometry.clone(); g.applyMatrix4(m.matrixWorld);
          const key = `glb:${name}:${m.name}`; GEO[key] = g; parts.push({ geo: key, mat: m.name.replace(/_\d+$/, '') });
        });
        MODELS[name] = parts; res();
      }, undefined, () => res());
    })).concat(SCANNED.map(name => new Promise<void>(res => {
      loader.load(base + 'ph/' + name + '.glb', gltf => {
        const parts: ModelPart[] = [];
        gltf.scene.updateMatrixWorld(true);
        let i = 0;
        gltf.scene.traverse(o => {
          const m = o as THREE.Mesh; if (!m.isMesh) return;
          const g = m.geometry.clone(); g.applyMatrix4(m.matrixWorld);
          const key = `glb:${name}:${i}`, mk = `ph:${name}:${i++}`, mat = m.material as THREE.MeshStandardMaterial;
          if (mat.transparent) { mat.transparent = false; mat.alphaTest = 0.5; mat.depthWrite = true; }   // foliage: cut-out, so it sorts and shadows correctly
          mat.envMapIntensity = 1;
          GEO[key] = g; adopt?.(mk, mat); parts.push({ geo: key, mat: mk });
        });
        MODELS[name] = parts; res();
      }, undefined, () => res());
    }))));
  })();
  return loading;
}
export const modelsReady = () => Object.keys(MODELS).length > 0;
