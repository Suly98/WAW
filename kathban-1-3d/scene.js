// 1 unit = 1 metre
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const SKY = '#b4d0ea';
const MIN_CAMERA_HEIGHT = 0.3;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(SKY);
scene.fog = new THREE.Fog(SKY, 8, 160); // same colour as the sky, so the ground fades into it

const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 5000);
camera.position.set(2.6, 1.7, 4.2);

// Light
scene.add(new THREE.HemisphereLight('#cfe3f7', '#8c8c88', 1.3));
const sun = new THREE.DirectionalLight('#fff3e2', 2.6);
sun.position.set(5, 7, 1.5);
sun.castShadow = true;
// PCFSoftShadowMap ignores shadow.radius: the softness of the edge comes from the size of a shadow pixel
sun.shadow.mapSize.set(512, 512);
Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 });
sun.shadow.normalBias = 0.045;
scene.add(sun);

// Ground, 4 km wide
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(4000, 4000),
  new THREE.MeshStandardMaterial({ color: '#8d8e90', roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// 1 m test cube. Its sunny faces cast the shadow (not its base, which lies on the ground and leaves a light gap)
const cube = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, shadowSide: THREE.FrontSide }));
cube.position.y = 0.5;
cube.castShadow = cube.receiveShadow = true;
scene.add(cube);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.target.set(0, 0.5, 0);

// Clamp the height instead of using maxPolarAngle, which would move shots that look upwards.
// The distance to the target is kept, so dragging against the ground never pulls the camera in.
function keepAboveGround() {
  if (camera.position.y >= MIN_CAMERA_HEIGHT) return;
  const { target } = controls;
  const distance = camera.position.distanceTo(target);
  const dx = camera.position.x - target.x, dz = camera.position.z - target.z, dy = MIN_CAMERA_HEIGHT - target.y;
  const scale = Math.sqrt(Math.max(distance ** 2 - dy ** 2, 0)) / (Math.hypot(dx, dz) || 1);
  camera.position.set(target.x + dx * scale, MIN_CAMERA_HEIGHT, target.z + dz * scale);
  camera.lookAt(target);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

let ready = false;
renderer.setAnimationLoop(() => {
  controls.update();
  keepAboveGround();
  renderer.render(scene, camera);
  if (!ready) { ready = true; console.log('scene ready'); }
});
