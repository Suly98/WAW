import * as THREE from 'three';
import { GEO } from '../geometry/batch';

/** GLB furniture library: each mesh in a model is named after its material slot. */
export const MODEL_NAMES = ['sofa_scandi', 'sofa_luxury', 'sofa_family', 'chair_scandi', 'chair_luxury', 'chair_family', 'bedding', 'lamp_pendant', 'lamp_table', 'vase', 'bowl', 'pot', 'wc', 'basin_bowl'] as const;
export interface ModelPart { geo: string; mat: string }
export const MODELS: Record<string, ModelPart[]> = {};

let loading: Promise<void> | null = null;
/** Loads every model once (browser only). Resolves even if a file is missing. */
export function loadModels(base = '/models/'): Promise<void> {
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
    })));
  })();
  return loading;
}
export const modelsReady = () => Object.keys(MODELS).length > 0;
