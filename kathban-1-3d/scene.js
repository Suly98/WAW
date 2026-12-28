// 1 unit = 1 metre
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { info, buildSubject } from './subject.js';

const SKY = '#b4d0ea';
const MIN_CAMERA_HEIGHT = 0.3;
const SUN = new THREE.Vector3(3.5, 7, 5.5).normalize(); // direction towards the sun, lights the street front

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
scene.fog = new THREE.Fog(SKY); // same colour as the sky, so the ground fades into it

const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 5000);

// Light
scene.add(new THREE.HemisphereLight('#cfe3f7', '#8c8c88', 1.3));
const sun = new THREE.DirectionalLight('#fff3e2', 2.6);
sun.castShadow = true;
// PCFSoftShadowMap ignores shadow.radius: the softness of the edge comes from the size of a shadow pixel
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.normalBias = 0.015;
scene.add(sun, sun.target);

// Ground, 4 km wide
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(4000, 4000),
  new THREE.MeshStandardMaterial({ color: '#8d8e90', roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const subject = buildSubject();
scene.add(subject.root);
const box = new THREE.Box3().setFromObject(subject.root);
const size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());

// Camera: three-quarter view from about 30 degrees above, far enough for the whole subject
const VIEW = new THREE.Vector3(-0.6, 0.67, 1).normalize();
const halfFov = THREE.MathUtils.degToRad(camera.fov / 2);
const narrowest = Math.min(halfFov, Math.atan(Math.tan(halfFov) * camera.aspect)); // the width decides on a phone
const dist = size.length() / 2 / Math.sin(narrowest) * 1.1;
camera.position.copy(centre).addScaledVector(VIEW, dist);
camera.near = dist / 200;
camera.far = dist * 50;
camera.updateProjectionMatrix();
scene.fog.near = dist * 1.5;
scene.fog.far = dist * 14;

fitShadow();

// Shadow box: the corners of the subject seen from the sun, and deep enough to reach the ground behind it
function fitShadow() {
  const reach = size.length();
  sun.target.position.copy(centre);
  sun.position.copy(centre).addScaledVector(SUN, reach);
  sun.updateMatrixWorld();
  sun.target.updateMatrixWorld();
  const cam = sun.shadow.camera;
  const toSun = new THREE.Matrix4().lookAt(sun.position, centre, cam.up).setPosition(sun.position).invert();
  const seen = new THREE.Box3();
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z])
    seen.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(toSun));
  Object.assign(cam, { left: seen.min.x - 1, right: seen.max.x + 1, bottom: seen.min.y - 1, top: seen.max.y + 1,
    near: 1, far: reach + centre.y / SUN.y + size.length() });
  cam.updateProjectionMatrix();
}

const metres = v => v.toArray().map(n => n.toFixed(1)).join(' x ');
console.log(`subject ready: ${info.name}, ${metres(size)} m`);
for (const [name, group] of Object.entries(subject.parts))
  console.log(`  ${name}: ${metres(new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3()))} m`);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.target.copy(centre);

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
