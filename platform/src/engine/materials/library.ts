import * as THREE from 'three';

/** c colour · r roughness · m metalness · tex PBR set in /public/textures · rep repeat · e emissive */
export interface MatDef {
  c: string; r?: number; m?: number; tex?: string; rep?: [number, number]; nrm?: number; e?: string; ei?: number;
  glass?: boolean; o?: number; alpha?: string; ds?: boolean; clear?: number; env?: 'in' | 'out';
  /** vc: vertex colours · site: scenery outside the building (never cut by the dollhouse section) */
  vc?: boolean; site?: boolean;
}
export type StyleKey = 'scandi' | 'luxury' | 'family';
export interface StyleDef { name: string; nameAr: string; mats: Record<string, MatDef>; light: { lamp: string; lampI: number; exposure: number } }

/** Materials that do not change with the interior style (structure, facade, site). */
export const FIXED: Record<string, MatDef> = {
  wallExt: { c: '#ece4d9', r: 0.86, tex: 'stucco', rep: [0.5, 0.5], nrm: 0.5, env: 'out' }, accent: { c: '#6b5850', r: 0.6, env: 'out' },
  slab: { c: '#ece8e2', r: 0.88, env: 'out' }, frame: { c: '#2f3236', r: 0.38, m: 0.6 },
  glass: { c: '#7d97a6', r: 0.02, m: 0.35, glass: true, o: 0.34, env: 'out' }, railGlass: { c: '#b9cfd6', r: 0.03, glass: true, o: 0.22, env: 'out' },
  rail: { c: '#3a3d40', r: 0.32, m: 0.75, env: 'out' }, corridor: { c: '#ffffff', r: 0.5, tex: 'stone' }, stair: { c: '#d9d4cb', r: 0.55, tex: 'concrete', rep: [0.5, 0.5] },
  deck: { c: '#ffffff', r: 0.75, tex: 'deck', env: 'out' }, shopFloor: { c: '#ffffff', r: 0.45, tex: 'concrete' }, lobbyFloor: { c: '#ffffff', r: 0.12, tex: 'marble', clear: 0.6 },
  steel: { c: '#b9bdc1', r: 0.25, m: 0.9 }, led: { c: '#fff1d6', r: 1, e: '#ffe6b8', ei: 1.6, env: 'out' },
  woodBand: { c: '#8a6a4f', r: 0.6, tex: 'grain', env: 'out' }, grass: { c: '#ffffff', r: 0.95, tex: 'grass', env: 'out' },
  asphalt: { c: '#ffffff', r: 0.92, tex: 'asphalt', env: 'out' }, pavement: { c: '#ffffff', r: 0.85, tex: 'paving', env: 'out' }, roadMark: { c: '#e8e6df', r: 0.75, env: 'out' },
  trunk: { c: '#6b5240', r: 0.9, env: 'out' }, treeLeaf: { c: '#557d3d', r: 0.8, alpha: 'leaf', ds: true, env: 'out' }, treeLeaf2: { c: '#6f9447', r: 0.8, alpha: 'leaf', ds: true, env: 'out' },
  palm: { c: '#6a9142', r: 0.75, alpha: 'frond', ds: true, env: 'out' }, sign: { c: '#1f1f1f', r: 0.4, e: '#ffffff', ei: 0, env: 'out' },
  shopLight: { c: '#fff4dc', r: 1, e: '#ffe9c4', ei: 0.9 }, carBody: { c: '#5a6f8c', r: 0.22, m: 0.6, clear: 1, env: 'out' }, carBody2: { c: '#c9c7c2', r: 0.22, m: 0.6, clear: 1, env: 'out' },
  carGlass: { c: '#1d2328', r: 0.05, m: 0.4, env: 'out' }, tyre: { c: '#1b1b1b', r: 0.85, env: 'out' }, mannequin: { c: '#e9e4dc', r: 0.45 },
  black: { c: '#1a1a1a', r: 0.55 }, white: { c: '#f7f7f5', r: 0.55 }, downlight: { c: '#fffaf0', r: 0.6, e: '#fff1dc', ei: 0.15 },
  bollard: { c: '#2d2f31', r: 0.45, m: 0.6, env: 'out' },
  gymFloor: { c: '#4a4d51', r: 0.75, tex: 'concrete', rep: [0.6, 0.6], nrm: 0.4 }, prayCarpet: { c: '#7a3138', r: 1, tex: 'velvet', rep: [3, 3] }, carpetLine: { c: '#c9a86a', r: 0.9 },
  // --- site ---
  sand: { c: '#f1e9df', r: 1, tex: 'sand', nrm: 0.8, env: 'out', vc: true, site: true }, mountain: { c: '#b79f86', r: 1, env: 'out', vc: true, site: true },
  gravel: { c: '#ffffff', r: 1, tex: 'gravel', env: 'out', site: true }, kerb: { c: '#cfcac0', r: 0.9, tex: 'concrete', rep: [0.5, 0.5], env: 'out', site: true },
  roadMarkY: { c: '#d9b23c', r: 0.75, env: 'out', site: true },
  villaA: { c: '#f4efe6', r: 0.9, tex: 'stucco', rep: [0.35, 0.35], nrm: 0.6, env: 'out', site: true }, villaB: { c: '#ead9bd', r: 0.9, tex: 'stucco', rep: [0.35, 0.35], nrm: 0.6, env: 'out', site: true },
  villaC: { c: '#dcc4a2', r: 0.9, tex: 'stucco', rep: [0.35, 0.35], nrm: 0.6, env: 'out', site: true }, villaTrim: { c: '#b79c7b', r: 0.85, tex: 'stucco', rep: [0.4, 0.4], env: 'out', site: true },
  villaRoof: { c: '#b9b2a6', r: 0.95, tex: 'concrete', rep: [0.3, 0.3], env: 'out', site: true }, wallBoundary: { c: '#efe6d6', r: 0.9, tex: 'stucco', rep: [0.4, 0.4], nrm: 0.6, env: 'out', site: true },
  winDark: { c: '#1f2a33', r: 0.06, m: 0.7, env: 'out', site: true }, winFrame: { c: '#4a4037', r: 0.6, env: 'out', site: true }, gate: { c: '#5a4634', r: 0.5, m: 0.3, env: 'out', site: true },
  tank: { c: '#f1f0ec', r: 0.5, env: 'out', site: true }, dome: { c: '#f6f2ea', r: 0.35, env: 'out', site: true }, domeGold: { c: '#c9a24e', r: 0.3, m: 1, env: 'out', site: true },
  bark: { c: '#7d6a55', r: 1, tex: 'cladding', rep: [1, 3], nrm: 1.5, env: 'out', site: true }, bark2: { c: '#6a5947', r: 1, tex: 'cladding', rep: [1, 3], nrm: 1.5, env: 'out', site: true },
  palm2: { c: '#7f9a4c', r: 0.75, alpha: 'frond', ds: true, env: 'out', site: true }, scrub: { c: '#8b8f5c', r: 0.9, alpha: 'leaf', ds: true, env: 'out', site: true }, dates: { c: '#b0792e', r: 0.7, env: 'out', site: true },
  carWhite: { c: '#eef0f1', r: 0.25, m: 0.3, clear: 1, env: 'out', site: true }, carSilver: { c: '#aeb3b8', r: 0.25, m: 0.8, clear: 1, env: 'out', site: true },
  carDark: { c: '#2c3138', r: 0.25, m: 0.7, clear: 1, env: 'out', site: true }, carRed: { c: '#8e1f24', r: 0.25, m: 0.5, clear: 1, env: 'out', site: true },
  carTrim: { c: '#17191b', r: 0.6, env: 'out', site: true }, rim: { c: '#c4c7ca', r: 0.3, m: 0.9, env: 'out', site: true },
  headlight: { c: '#f4f6f8', r: 0.1, m: 0.2, e: '#fff6e0', ei: 0, env: 'out', site: true }, tailLight: { c: '#8f1418', r: 0.2, e: '#ff2a2a', ei: 0, env: 'out', site: true }
};
for (const k of ['grass', 'asphalt', 'pavement', 'roadMark', 'trunk', 'treeLeaf', 'treeLeaf2', 'palm', 'tyre', 'carGlass', 'bollard']) FIXED[k].site = true;

const wood = (c: string, r = 0.5): MatDef => ({ c, r, tex: 'grain' });
const cloth = (c: string, tex = 'linen', r = 0.92): MatDef => ({ c, r, tex, rep: [3, 3] });
const common = (o: Record<string, MatDef>): Record<string, MatDef> => ({
  blob: { c: '#000000' }, playmat: { c: '#bfd8e8', r: 1, tex: 'boucle', rep: [2, 2] },
  toyA: { c: '#e76f51', r: 0.5 }, toyB: { c: '#2a9d8f', r: 0.5 }, toyC: { c: '#e9c46a', r: 0.5 },
  screen: { c: '#0f0f10', r: 0.12, m: 0.3, clear: 1 }, glassware: { c: '#c8dde2', r: 0.05, m: 0.2 },
  fruitA: { c: '#f08a2b', r: 0.45 }, fruitB: { c: '#c8342b', r: 0.4 }, fruitC: { c: '#9dbb3d', r: 0.45 }, ...o
});

export const STYLES: Record<StyleKey, StyleDef> = {
  scandi: {
    name: 'Scandinavian', nameAr: 'إسكندنافي',
    light: { lamp: '#ffd8aa', lampI: 5.5, exposure: 1.0 },
    mats: common({
      wallInt: { c: '#f6f3ee', r: 0.92, tex: 'plaster', rep: [0.6, 0.6], nrm: 0.12 }, ceiling: { c: '#f8f6f2', r: 0.95 },
      floorWood: { c: '#ffffff', r: 0.5, tex: 'oak' }, floorTile: { c: '#ffffff', r: 0.35, tex: 'tile' },
      door: wood('#e3cca8', 0.55), doorFrame: { c: '#f0ebe2', r: 0.6 }, entryDoor: wood('#b99b72', 0.5),
      fabric: cloth('#d8d2c6'), fabric2: cloth('#8fa58a'), fabric3: cloth('#d3a35a'),
      wood: wood('#dcc095'), woodDark: wood('#b08d63'), metal: { c: '#2a2a2a', r: 0.4, m: 0.7 },
      top: wood('#e9dcc6', 0.45), cabinet: { c: '#b6c9a3', r: 0.5 }, worktop: { c: '#efebe4', r: 0.3, tex: 'concrete', rep: [0.4, 0.4] },
      handle: { c: '#2b2b2b', r: 0.35, m: 0.8 }, appliance: { c: '#c9ccce', r: 0.25, m: 0.75 },
      bedding: cloth('#f4f2ec'), throw: cloth('#9b958c', 'boucle', 0.98), rug: cloth('#ece4d4', 'boucle', 1), rug2: cloth('#cdbfa6', 'linen', 1),
      curtain: cloth('#f3ede3', 'linen', 1), shade: { c: '#f3e9d6', r: 0.85, e: '#ffd9a0', ei: 0, tex: 'linen', rep: [2, 2] }, lampBody: { c: '#2a2a2a', r: 0.45, m: 0.5 },
      leaf: { c: '#4f7d3c', r: 0.7, alpha: 'leaf', ds: true }, leaf2: { c: '#6f9a48', r: 0.7, alpha: 'leaf', ds: true }, soil: { c: '#3f3126', r: 1 },
      pot: { c: '#e8e3da', r: 0.75, tex: 'concrete', rep: [0.5, 0.5] }, ceramic: { c: '#fbfbfa', r: 0.12, clear: 0.5 }, vase: { c: '#c98f6b', r: 0.35 },
      book1: { c: '#7d8f73', r: 0.8 }, book2: { c: '#d9b56f', r: 0.8 }, book3: { c: '#e7e2d8', r: 0.8 }
    })
  },
  luxury: {
    name: 'Modern Luxury', nameAr: 'فخامة عصرية',
    light: { lamp: '#ffcf9a', lampI: 6.5, exposure: 0.97 },
    mats: common({
      wallInt: { c: '#e9e2d8', r: 0.85, tex: 'plaster', rep: [0.6, 0.6], nrm: 0.12 }, ceiling: { c: '#f2ede5', r: 0.95 },
      floorWood: { c: '#ffffff', r: 0.35, tex: 'walnut', clear: 0.35 }, floorTile: { c: '#ffffff', r: 0.12, tex: 'marble', clear: 0.6 },
      door: wood('#5a3f2c', 0.4), doorFrame: { c: '#3a2a20', r: 0.45 }, entryDoor: wood('#3a2a1f', 0.38),
      fabric: cloth('#2f4c3c', 'velvet', 0.6), fabric2: cloth('#b6a184', 'velvet', 0.7), fabric3: cloth('#7a2f3a', 'velvet', 0.6),
      wood: wood('#6a4a33', 0.38), woodDark: wood('#3d2a1e', 0.35), metal: { c: '#c79c4c', r: 0.22, m: 1 },
      top: { c: '#ffffff', r: 0.1, tex: 'marble', rep: [0.6, 0.6], clear: 0.8 }, cabinet: wood('#5a3e2b', 0.35), worktop: { c: '#ffffff', r: 0.1, tex: 'marble', rep: [0.5, 0.5], clear: 0.8 },
      handle: { c: '#c79c4c', r: 0.2, m: 1 }, appliance: { c: '#1f1f21', r: 0.2, m: 0.7 },
      bedding: cloth('#f1ece3'), throw: cloth('#3b3f46', 'velvet', 0.7), rug: cloth('#4a4744', 'boucle', 1), rug2: cloth('#8c7a62', 'linen', 1),
      curtain: cloth('#d9ccb8', 'linen', 1), shade: { c: '#efe2c8', r: 0.8, e: '#ffcf8a', ei: 0, tex: 'linen', rep: [2, 2] }, lampBody: { c: '#c79c4c', r: 0.25, m: 1 },
      leaf: { c: '#3d6a35', r: 0.65, alpha: 'leaf', ds: true }, leaf2: { c: '#557f3f', r: 0.65, alpha: 'leaf', ds: true }, soil: { c: '#2f251d', r: 1 },
      pot: { c: '#1d1d1f', r: 0.3, clear: 0.6 }, ceramic: { c: '#f7f6f4', r: 0.08, clear: 0.8 }, vase: { c: '#c79c4c', r: 0.2, m: 1 },
      book1: { c: '#2c3a4a', r: 0.7 }, book2: { c: '#7a2f3a', r: 0.7 }, book3: { c: '#d5c7ad', r: 0.7 }
    })
  },
  family: {
    name: 'Family Friendly', nameAr: 'عائلي',
    light: { lamp: '#ffdcb0', lampI: 5.5, exposure: 1.05 },
    mats: common({
      wallInt: { c: '#fffaf1', r: 0.92, tex: 'plaster', rep: [0.6, 0.6], nrm: 0.12 }, ceiling: { c: '#ffffff', r: 0.95 },
      floorWood: { c: '#ffffff', r: 0.5, tex: 'maple' }, floorTile: { c: '#ffffff', r: 0.35, tex: 'tileblue' },
      door: { c: '#ffffff', r: 0.45 }, doorFrame: { c: '#ffffff', r: 0.55 }, entryDoor: { c: '#3d8fb8', r: 0.45 },
      fabric: cloth('#5aa3d2'), fabric2: cloth('#f2b544'), fabric3: cloth('#ef7b62'),
      wood: wood('#e8cb9f'), woodDark: wood('#cfa874'), metal: { c: '#f4f4f2', r: 0.35, m: 0.1 },
      top: { c: '#f7efe2', r: 0.4 }, cabinet: { c: '#f6d26a', r: 0.45 }, worktop: { c: '#ffffff', r: 0.3 },
      handle: { c: '#3d8fb8', r: 0.35, m: 0.1 }, appliance: { c: '#e8ecef', r: 0.25, m: 0.4 },
      bedding: cloth('#fdf6e6'), throw: cloth('#7cc6a6', 'boucle', 0.98), rug: cloth('#a8dadc', 'boucle', 1), rug2: cloth('#f4a261', 'boucle', 1),
      curtain: cloth('#fff4dc', 'linen', 1), shade: { c: '#fff1d0', r: 0.85, e: '#ffe1b0', ei: 0, tex: 'linen', rep: [2, 2] }, lampBody: { c: '#3d8fb8', r: 0.45, m: 0.1 },
      leaf: { c: '#5a9a43', r: 0.7, alpha: 'leaf', ds: true }, leaf2: { c: '#7fb257', r: 0.7, alpha: 'leaf', ds: true }, soil: { c: '#45372b', r: 1 },
      pot: { c: '#ef7b62', r: 0.6 }, ceramic: { c: '#ffffff', r: 0.15, clear: 0.4 }, vase: { c: '#4f9fd1', r: 0.35 },
      book1: { c: '#ef7b62', r: 0.8 }, book2: { c: '#4f9fd1', r: 0.8 }, book3: { c: '#f2b544', r: 0.8 }
    })
  }
};

/* ---------------- shared shader state ----------------
   uLevelOffset[i]  world offset for level i (animated floor separation)
   uIsoRect / uIsoLevel  apartment isolation: everything else is dimmed
   back faces of cut geometry render a flat section colour (dollhouse)       */
export const MAX_LEVELS = 16;
export const SHARED = {
  uLevelOffset: { value: Array.from({ length: MAX_LEVELS }, () => new THREE.Vector3()) },
  uIsoRect: { value: new THREE.Vector4(0, 0, 0, 0) },
  uIsoLevel: { value: -1 },
  uIsoAmount: { value: 0 },
  uHideLod: { value: -1 },
  uDissolve: { value: 0 },     // 0..1: everything outside the isolated residence melts into uFade (render director)
  uFade: { value: new THREE.Color('#0d1a3a') },   // studio backdrop colour (linear)
  uIsoBand: { value: new THREE.Vector2(0, -1) },   // optional world-height band that also counts as inside (roof crown, parapets)
  uSolo: { value: -1 },        // when >= 0 only this level is drawn (floating floor-plate view)     // level whose light furniture is replaced by the detailed set
  uLevelY: { value: new Array(MAX_LEVELS).fill(0) }, uLevelH: { value: new Array(MAX_LEVELS).fill(2.75) }   // floor height and clear height per level (wall shading)
};
export const cutPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e6);

const NO_SECTION = new Set(['gymFloor', 'prayCarpet', 'floorWood', 'floorTile', 'corridor', 'deck', 'shopFloor', 'lobbyFloor', 'ceiling', 'grass', 'asphalt', 'pavement', 'leaf', 'leaf2', 'palm', 'treeLeaf', 'treeLeaf2', 'led', 'shopLight', 'downlight', 'sign', 'shade', 'roadMark']);

const WALL_AO = new Set(['wallInt']);
function patch(key: string, m: THREE.Material, site = false) {
  const section = !site && !NO_SECTION.has(key) && !m.transparent && m.side !== THREE.DoubleSide;
  const wallAO = WALL_AO.has(key);   // soft darkening where walls meet floor and ceiling (stands in for bounced-light falloff)
  if (section) m.side = THREE.DoubleSide;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, SHARED);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float aLevel;\nattribute float aLod;\nuniform float uHideLod;\nuniform float uSolo;\nuniform vec3 uLevelOffset[${MAX_LEVELS}];\nvarying vec3 vBasePos;\nvarying float vLevel;`)
      .replace('#include <project_vertex>', `vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
mvPosition = instanceMatrix * mvPosition;
#endif
vec4 wPos = modelMatrix * mvPosition; vBasePos = wPos.xyz; vLevel = aLevel;
wPos.xyz += uLevelOffset[int(aLevel + 0.5)];
mvPosition = viewMatrix * wPos;
gl_Position = projectionMatrix * mvPosition;
if ((aLod > 0.5 && abs(aLevel - uHideLod) < 0.5) || (uSolo > -0.5 && abs(aLevel - uSolo) > 0.5)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec4 uIsoRect;\nuniform float uIsoLevel;\nuniform float uIsoAmount;\nuniform float uDissolve;\nuniform vec3 uFade;\nuniform vec2 uIsoBand;\nuniform float uLevelY[${MAX_LEVELS}];\nuniform float uLevelH[${MAX_LEVELS}];\nvarying vec3 vBasePos;\nvarying float vLevel;\nbool cinInside() { return (abs(vLevel - uIsoLevel) < 0.5 || (vBasePos.y > uIsoBand.x && vBasePos.y < uIsoBand.y)) && vBasePos.x > uIsoRect.x && vBasePos.x < uIsoRect.z && vBasePos.z > uIsoRect.y && vBasePos.z < uIsoRect.w; }`)
      .replace('#include <clipping_planes_fragment>', section ? '#include <clipping_planes_fragment>\n\tif (!gl_FrontFacing) { vec3 poche = vec3(0.63, 0.605, 0.57); if ((uDissolve > 0.0 || uIsoAmount > 1.5) && !cinInside()) { if (uDissolve > 0.995 || uIsoAmount > 1.5) discard; poche = mix(poche, uFade, uDissolve); } gl_FragColor = vec4(poche, 1.0); return; }' : '#include <clipping_planes_fragment>')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
${wallAO ? 'int li = int(vLevel + 0.5); float hh = vBasePos.y - uLevelY[li]; float ao = 1.0 - 0.2 * exp(-max(hh, 0.0) * 4.5) - 0.16 * exp(-max(uLevelH[li] - hh, 0.0) * 5.5); gl_FragColor.rgb *= ao;' : ''}
if (uIsoAmount > 0.0 || uDissolve > 0.0) {
  bool inside = cinInside();
  // cinematic dissolve: everything but the chosen residence melts into the studio backdrop colour, then is dropped
  if (!inside && uDissolve > 0.0) { if (uDissolve > 0.995) discard; gl_FragColor.rgb = mix(gl_FragColor.rgb, uFade, uDissolve); gl_FragColor.a = mix(gl_FragColor.a, 1.0, uDissolve * uDissolve); }
  if (!inside && uIsoAmount > 0.0) { if (uIsoAmount > 1.5) discard;   // amount 2 = show the residence alone (used to render marketing references)
    float g = dot(gl_FragColor.rgb, vec3(0.3, 0.59, 0.11)); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(g) * 0.42, uIsoAmount); }
}`);
  };
  m.customProgramCacheKey = () => (section ? 'tower-s' : 'tower') + (wallAO ? '-w' : '');
}

/* ---------------- textures ---------------- */
const loader = typeof window !== 'undefined' ? new THREE.TextureLoader() : null;
const TEX: Record<string, THREE.Texture> = {};
export let maxAnisotropy = 8;
export const setMaxAnisotropy = (n: number) => { maxAnisotropy = n; };
function tex(file: string, srgb: boolean, rep?: [number, number], clampEdge = false): THREE.Texture | null {
  if (!loader) return null;
  const key = file + (rep ? rep.join('x') : '');
  if (TEX[key]) return TEX[key];
  const t = loader.load('/textures/' + file);
  t.wrapS = t.wrapT = clampEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (rep) t.repeat.set(rep[0], rep[1]);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = maxAnisotropy;
  return (TEX[key] = t);
}

/* ---------------- registry ---------------- */
export class MaterialLibrary {
  readonly mats: Record<string, THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial | THREE.MeshBasicMaterial> = {};
  readonly envSide: Record<string, 'in' | 'out'> = {};
  style: StyleKey = 'luxury';
  constructor(private quality: { physical: boolean } = { physical: true }) {
    for (const [k, d] of Object.entries(FIXED)) this.create(k, d);
    for (const [k, d] of Object.entries(STYLES.luxury.mats)) this.create(k, d);
  }
  private create(key: string, d: MatDef) {
    let m: any;
    if (key === 'blob') {
      m = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false, alphaMap: tex('blob.png', false, undefined, true) ?? undefined });
      m.polygonOffset = true; m.polygonOffsetFactor = -2;
    } else {
      const anyClear = d.clear || Object.values(STYLES).some(st => st.mats[key]?.clear);
      m = anyClear && this.quality.physical ? new THREE.MeshPhysicalMaterial({ clearcoat: d.clear ?? 0, clearcoatRoughness: 0.12 }) : new THREE.MeshStandardMaterial();
      this.assign(m, d);
      if (d.glass) { m.transparent = true; m.opacity = d.o ?? 0.25; m.depthWrite = false; }
    }
    if (!d.site) { m.clippingPlanes = [cutPlane]; m.clipShadows = true; }   // the section cut applies to shadows too (cutaway rooms stay open to the sun)
    patch(key, m, key === 'blob' || !!d.site);
    this.envSide[key] = d.env ?? 'in';
    this.mats[key] = m;
  }
  private assign(m: THREE.MeshStandardMaterial, d: MatDef) {
    m.color.set(d.c); m.roughness = d.r ?? 0.8; m.metalness = d.m ?? 0; m.envMapIntensity = 0.6;
    const rep = d.rep;
    const prevMap = m.map, prevAlpha = m.alphaTest;
    if (d.alpha) { m.map = tex(d.alpha + '.png', true, undefined, true); m.alphaTest = 0.5; m.normalMap = null; m.roughnessMap = null; }
    else if (d.tex) { m.map = tex(d.tex + '_a.webp', true, rep); m.normalMap = tex(d.tex + '_n.webp', false, rep); m.roughnessMap = tex(d.tex + '_r.webp', false, rep); m.alphaTest = 0; const n = d.nrm ?? 1; m.normalScale.set(n, n); }
    else { m.map = null; m.normalMap = null; m.roughnessMap = null; m.alphaTest = 0; }
    if (d.ds) m.side = THREE.DoubleSide;
    m.vertexColors = !!d.vc;
    if ((m as any).isMeshPhysicalMaterial) (m as THREE.MeshPhysicalMaterial).clearcoat = d.clear ?? 0;
    if (d.e) { m.emissive.set(d.e); m.emissiveIntensity = d.ei ?? 0; }
    if (m.map !== prevMap || m.alphaTest !== prevAlpha) m.needsUpdate = true;
  }
  /** Registers a material that arrives with a model (own textures): same section cut, isolation and floor-separation behaviour. */
  adopt(key: string, m: THREE.Material, env: 'in' | 'out' = 'in') {
    if (this.mats[key]) return;
    m.clippingPlanes = [cutPlane]; m.clipShadows = true;
    patch(key, m, false);
    this.envSide[key] = env; (this.mats as any)[key] = m;
  }
  applyStyle(style: StyleKey) {
    this.style = style;
    for (const [k, d] of Object.entries(STYLES[style].mats)) { const m = this.mats[k]; if (m && !(m instanceof THREE.MeshBasicMaterial)) this.assign(m as THREE.MeshStandardMaterial, d); }
  }
}
