// 1 unit = 1 metre
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const SKY = '#b9d3ea';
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
scene.fog = new THREE.Fog(SKY, 10, 250);

const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 5000);
camera.position.set(3, 2.2, 4);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(4000, 4000),
  new THREE.MeshStandardMaterial({ color: '#8f8f8c', roughness: 0.95 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

scene.add(new THREE.HemisphereLight('#cfe3f7', '#8a8577', 1.1));

const sun = new THREE.DirectionalLight('#fff2df', 2.6);
sun.position.set(6, 10, 4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 30 });
sun.shadow.normalBias = 0.01;
sun.shadow.radius = 4;
scene.add(sun);

const cube = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 }));
cube.position.y = 0.5;
cube.castShadow = cube.receiveShadow = true;
scene.add(cube);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.target.set(0, 0.5, 0);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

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

let ready = false;
renderer.setAnimationLoop(() => {
  controls.update();
  keepAboveGround();
  renderer.render(scene, camera);
  if (!ready) { ready = true; console.log('scene ready'); }
});
